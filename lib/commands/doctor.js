import { existsSync } from 'fs';
import { join, resolve } from 'path';
import { execFileSync } from 'child_process';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadManifest, fileStatus } from '../installer/manifest.js';
import { commandExists, ENGINES } from '../installer/detector.js';

function checkGit(projectRoot) {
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
      message: `Branch "${branch}"${dirtyCount > 0 ? ` (${dirtyCount} alteração(ões) pendente(s))` : ' (árvore limpa)'}`,
    };
  } catch {
    return { ok: false, message: 'Git instalado, mas não foi possível ler a branch atual' };
  }
}

export default async function doctor() {
  const { default: chalk } = await import('chalk');
  const projectRoot = resolve(process.cwd());

  console.log(chalk.bold('\n  spec-man: Doctor (Diagnóstico do Ambiente)\n'));

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    console.log(chalk.red('  ✗ sdd-flow não instalado neste diretório.'));
    console.log('    Execute ' + chalk.bold('npx spec-man install') + '.\n');
    process.exitCode = 1;
    return;
  }

  console.log(chalk.green(`  ✓ Instalação detectada (v${existing.version})`));

  // 1. Integridade do manifest SHA-256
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
  if (missing === 0) {
    console.log(chalk.green(`  ✓ Arquivos íntegros: ${intact} intacto(s), ${modified} customizado(s), 0 ausente(s)`));
  } else {
    console.log(chalk.yellow(`  ! Integridade: ${intact} intacto(s), ${modified} customizado(s), ${missing} ausente(s) — rode "npx spec-man update"`));
  }

  // 2. Harnesses
  const installedIds = existing.state.engines ?? [];
  const installedNames = ENGINES.filter((e) => installedIds.includes(e.id)).map((e) => e.name);
  console.log(chalk.green(`  ✓ Harnesses configurados: ${installedNames.join(', ') || 'nenhum'}`));

  // 3. Git
  const git = checkGit(projectRoot);
  console.log(git.ok ? chalk.green(`  ✓ Git: ${git.message}`) : chalk.yellow(`  ! Git: ${git.message}`));

  // 4. Conectores do Scribber
  const connectors = [
    { label: 'GitHub CLI (gh)', available: commandExists('gh') },
    { label: 'Atlassian/Jira CLI (acli ou jira)', available: commandExists('acli') || commandExists('jira') },
    { label: 'Variáveis Jira (JIRA_BASE_URL + JIRA_API_TOKEN)', available: Boolean(process.env.JIRA_BASE_URL && process.env.JIRA_API_TOKEN) },
    { label: 'Variáveis Trello (TRELLO_API_KEY + TRELLO_TOKEN)', available: Boolean(process.env.TRELLO_API_KEY && process.env.TRELLO_TOKEN) },
  ];

  console.log(chalk.bold('\n  Conectores do Scribber:'));
  for (const c of connectors) {
    console.log(c.available ? chalk.green(`    ✓ ${c.label}`) : chalk.gray(`    ○ ${c.label} (não detectado — MCP ou Board local será usado)`));
  }
  console.log(chalk.green('    ✓ Board local (_sdd/demands/<id>/board.md + exports CSV/JSON) sempre disponível'));

  const mcps = existing.state.mcps ?? [];
  console.log(chalk.bold('\n  MCPs conectados via sdd-flow:'));
  if (mcps.length > 0) {
    console.log(chalk.green(`    ✓ ${mcps.join(', ')}`));
  } else {
    console.log(chalk.gray('    ○ Nenhum ainda — execute "npx spec-man mcp" para conectar Jira, Trello, Figma, IntelliJ, Pencil.dev, Playwright, etc.'));
  }

  console.log('');
}
