import { existsSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { execFileSync } from 'child_process';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadManifest, fileStatus } from '../installer/manifest.js';
import { commandExists, ENGINES } from '../installer/detector.js';
import { validateAgainstSchema } from '../utils/schema-validator.js';
import { loadProjectConfig } from '../utils/config-loader.js';
import { listBackups } from '../installer/backup.js';
import { scanMappedModules } from './modules.js';
import { getHooksStatus } from './hooks.js';

function checkGit(projectRoot: string): { ok: boolean; branch?: string; dirtyCount?: number; message: string } {
  if (!existsSync(join(projectRoot, '.git'))) {
    return { ok: false, message: 'Repositório Git não inicializado (.git ausente)' };
  }
  try {
    const branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
      cwd: projectRoot,
      stdio: 'pipe',
      encoding: 'utf8',
    }).trim();
    const porcelain = execFileSync('git', ['status', '--porcelain'], {
      cwd: projectRoot,
      stdio: 'pipe',
      encoding: 'utf8',
    }).trim();
    const dirtyCount = porcelain ? porcelain.split('\n').length : 0;
    return {
      ok: true,
      branch,
      dirtyCount,
      message: `Branch "${branch}"${dirtyCount > 0 ? ` (${dirtyCount} alteração(ões) pendente(s))` : ' (árvore limpa)'}`,
    };
  } catch {
    return { ok: false, message: 'Git instalado, mas não foi possível ler a branch atual' };
  }
}

export default async function doctor(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);

  if (!existing.installed || !existing.state) {
    if (jsonOutput) {
      console.log(JSON.stringify({ ok: false, installed: false, error: 'Spec-Man não instalado neste diretório.' }, null, 2));
      process.exitCode = 1;
      return;
    }
    const { default: chalk } = await import('chalk');
    console.log(chalk.bold('\n  spec-man: Doctor (Diagnóstico do Ambiente)\n'));
    console.log(chalk.red('  ✗ Spec-Man não instalado neste diretório.'));
    console.log('    Execute ' + chalk.bold('npx @wester.toliveira/spec-man install') + '.\n');
    process.exitCode = 1;
    return;
  }

  const manifest = loadManifest(projectRoot);
  let intact = 0;
  let modified = 0;
  let missing = 0;
  for (const [relPath, hash] of Object.entries(manifest)) {
    const st = fileStatus(projectRoot, relPath, hash);
    if (st === 'intact') intact++;
    else if (st === 'modified') modified++;
    else missing++;
  }

  const stateSchema = validateAgainstSchema(existing.state, 'state');
  const configSchema = loadProjectConfig(projectRoot);
  const installedIds = (existing.state.engines as string[] | undefined) ?? [];
  const installedNames = ENGINES.filter((e) => installedIds.includes(e.id)).map((e) => e.name);
  const git = checkGit(projectRoot);
  const backups = listBackups(projectRoot);
  const mappedMods = scanMappedModules(projectRoot, String(existing.state.output_folder || '.specman'));
  const hooks = getHooksStatus(projectRoot);
  const activeMode = String(existing.state.mode ?? configSchema.config.mode?.active ?? 'control');
  const allowLearn = configSchema.config.mode?.allow_learn_mode !== false;

  const connectors = [
    { id: 'gh', label: 'GitHub CLI (gh)', available: commandExists('gh') },
    { id: 'glab', label: 'GitLab CLI (glab)', available: commandExists('glab') },
    { id: 'az', label: 'Azure CLI (az)', available: commandExists('az') },
    { id: 'jira-cli', label: 'Atlassian/Jira CLI (acli ou jira)', available: commandExists('acli') || commandExists('jira') },
    { id: 'jira-env', label: 'Variáveis Jira (JIRA_BASE_URL + JIRA_API_TOKEN)', available: Boolean(process.env.JIRA_BASE_URL && process.env.JIRA_API_TOKEN) },
    { id: 'trello-env', label: 'Variáveis Trello (TRELLO_API_KEY + TRELLO_TOKEN)', available: Boolean(process.env.TRELLO_API_KEY && process.env.TRELLO_TOKEN) },
    { id: 'linear-env', label: 'Variável Linear (LINEAR_API_KEY)', available: Boolean(process.env.LINEAR_API_KEY) },
  ];

  const mcps = (existing.state.mcps as string[] | undefined) ?? [];
  const expectedAgents = Array.isArray(existing.state.agents) ? (existing.state.agents as string[]) : [];
  const subagentsManifestPath = join(projectRoot, '.specman', '_config', 'subagents.json');
  const subagentsManifestExists = existsSync(subagentsManifestPath);
  const subagentDirs = [...new Set(
    ENGINES
      .filter((e) => installedIds.includes(e.id))
      .map((e) => {
        if (e.skillsDir === '.claude/skills') return '.claude/agents';
        if (e.skillsDir === '.agents/skills') return '.agents/agents';
        if (e.skillsDir === '.gemini/skills') return '.gemini/agents';
        return null;
      })
      .filter((d): d is '.claude/agents' | '.agents/agents' | '.gemini/agents' => d !== null)
  )];
  const subagentsStatus = subagentDirs.map((dir) => {
    const abs = join(projectRoot, dir);
    const present = existsSync(abs)
      ? readdirSync(abs).filter((f) => f.endsWith('.md')).length
      : 0;
    return { dir, present, expected: expectedAgents.length, ok: expectedAgents.length === 0 || present >= expectedAgents.length };
  });
  const subagentsHealthy = subagentsManifestExists && subagentsStatus.every((s) => s.ok);
  const ok = missing === 0 && stateSchema.valid && configSchema.valid;

  if (jsonOutput) {
    console.log(JSON.stringify({
      ok,
      installed: true,
      version: existing.version,
      schema_version: existing.state.schema_version ?? null,
      mode: activeMode,
      allow_learn_mode: allowLearn,
      offline_capable: true,
      telemetry: false,
      manifest: { intact, modified, missing },
      schemas: {
        state: stateSchema,
        config: { valid: configSchema.valid, errors: configSchema.errors },
      },
      engines: installedIds,
      git,
      backups_count: backups.length,
      pre_push_hook: hooks.pre_push_installed,
      mapped_modules: mappedMods.modules.length,
      stale_modules: mappedMods.staleCount,
      connectors,
      mcps,
      subagents: {
        manifest: subagentsManifestExists,
        healthy: subagentsHealthy,
        dirs: subagentsStatus,
      },
    }, null, 2));
    if (!ok) process.exitCode = 1;
    return;
  }

  const { default: chalk } = await import('chalk');
  console.log(chalk.bold('\n  spec-man: Doctor (Diagnóstico do Ambiente)\n'));
  console.log(chalk.green(`  ✓ Instalação detectada (v${existing.version} · schema ${String(existing.state.schema_version ?? 'legacy')} · modo ${activeMode})`));
  console.log(chalk.green('  ✓ Modo local/offline: zero telemetria, zero envio externo de dados pelo CLI'));

  if (missing === 0) {
    console.log(chalk.green(`  ✓ Arquivos íntegros: ${intact} intacto(s), ${modified} customizado(s), 0 ausente(s)`));
  } else {
    console.log(chalk.yellow(`  ! Integridade: ${intact} intacto(s), ${modified} customizado(s), ${missing} ausente(s) — rode "npx @wester.toliveira/spec-man update"`));
  }

  if (stateSchema.valid && configSchema.valid) {
    console.log(chalk.green('  ✓ Schemas válidos: state.json e config.toml conformes'));
  } else {
    for (const err of [...stateSchema.errors, ...configSchema.errors]) {
      console.log(chalk.red(`  ✗ Schema: ${err}`));
    }
    process.exitCode = 1;
  }

  console.log(chalk.green(`  ✓ Harnesses configurados: ${installedNames.join(', ') || 'nenhum'}`));
  if (subagentsHealthy) {
    const summary = subagentsStatus.map((s) => `${s.dir} (${s.present}/${s.expected})`).join(', ') || 'ok';
    console.log(chalk.green(`  ✓ Subagentes nativos: ${summary}`));
  } else {
    const missingDesc = !subagentsManifestExists
      ? '.specman/_config/subagents.json ausente'
      : subagentsStatus.filter((s) => !s.ok).map((s) => `${s.dir} (${s.present}/${s.expected})`).join(', ');
    console.log(chalk.yellow(`  ! Subagentes nativos incompletos: ${missingDesc} — rode "npx @wester.toliveira/spec-man update"`));
  }
  console.log(git.ok ? chalk.green(`  ✓ Git: ${git.message}`) : chalk.yellow(`  ! Git: ${git.message}`));
  console.log(chalk.gray(`  ○ Backups disponíveis: ${backups.length} (veja com "npx @wester.toliveira/spec-man install --list-backups")`));
  console.log(chalk.gray(`  ○ Módulos mapeados: ${mappedMods.modules.length} (${mappedMods.staleCount} desatualizado(s) — rode "npx @wester.toliveira/spec-man modules")`));
  console.log(hooks.pre_push_installed
    ? chalk.green('  ✓ Git hook pre-push ativo (.git/hooks/pre-push)')
    : chalk.gray('  ○ Git hook pre-push inativo (ative com "npx @wester.toliveira/spec-man hooks install")'));

  console.log(chalk.bold('\n  Conectores de Backlog & Git:'));
  for (const c of connectors) {
    console.log(c.available ? chalk.green(`    ✓ ${c.label}`) : chalk.gray(`    ○ ${c.label} (não detectado — MCP ou Board local será usado)`));
  }
  console.log(chalk.green('    ✓ Board local (.specman/specs/<id>/board.md + exports CSV/JSON) sempre disponível'));

  console.log(chalk.bold('\n  MCPs conectados via Spec-Man:'));
  if (mcps.length > 0) {
    console.log(chalk.green(`    ✓ ${mcps.join(', ')}`));
  } else {
    console.log(chalk.gray('    ○ Nenhum ainda — execute "npx @wester.toliveira/spec-man mcp" para conectar Jira, Trello, Figma, IntelliJ, Pencil.dev, Playwright, etc.'));
  }

  console.log('');
}
