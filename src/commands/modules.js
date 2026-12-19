import { existsSync, readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { execFileSync } from 'child_process';
import { checkExistingInstallation } from '../installer/validator.js';

function parseModuleFrontmatter(content) {
  const normalized = String(content ?? '').replace(/\r\n/g, '\n');
  const m = normalized.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const fm = m[1];
  const meta = {};

  const modMatch = fm.match(/^module:\s*(.+)$/m);
  if (modMatch) meta.module = modMatch[1].trim().replace(/^["']|["']$/g, '');

  const commitMatch = fm.match(/^last_excavated_commit:\s*(.+)$/m);
  if (commitMatch) meta.last_excavated_commit = commitMatch[1].trim().replace(/^["']|["']$/g, '');

  const updatedMatch = fm.match(/^updated_at:\s*(.+)$/m);
  if (updatedMatch) meta.updated_at = updatedMatch[1].trim().replace(/^["']|["']$/g, '');

  const pathsMatch = fm.match(/^paths:\s*\[([^\]]*)\]/m);
  if (pathsMatch) {
    meta.paths = pathsMatch[1]
      .split(',')
      .map((s) => s.trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean);
  }

  return meta;
}

function countCommitsSince(projectRoot, commit, paths = []) {
  if (!commit || !/^[0-9a-f]{4,40}$/i.test(commit)) return null;
  try {
    const cleanPaths = paths
      .map((p) => p.replace(/\/\*\*.*$/, '').replace(/\*.*$/, '').replace(/\/$/, ''))
      .filter(Boolean);
    const gitArgs = ['log', '--oneline', `${commit}..HEAD`];
    if (cleanPaths.length > 0) gitArgs.push('--', ...cleanPaths);
    const out = execFileSync('git', gitArgs, {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return out ? out.split('\n').length : 0;
  } catch {
    return null;
  }
}

export function scanMappedModules(projectRoot, outputFolder = '.specman') {
  const modulesDir = join(projectRoot, outputFolder, 'steering', 'modules');
  if (!existsSync(modulesDir)) {
    return { dir: `${outputFolder}/steering/modules`, modules: [], staleCount: 0 };
  }

  const modules = [];
  for (const file of readdirSync(modulesDir).sort()) {
    if (!file.endsWith('.md') || file.toUpperCase() === 'INDEX.MD') continue;
    const abs = join(modulesDir, file);
    const content = readFileSync(abs, 'utf8');
    const lines = content.replace(/\r\n/g, '\n').split('\n').length;
    const meta = parseModuleFrontmatter(content);
    const paths = meta.paths ?? [];
    const commitsSince = countCommitsSince(projectRoot, meta.last_excavated_commit, paths);
    const stale = typeof commitsSince === 'number' && commitsSince > 0;

    modules.push({
      file,
      module: meta.module || file.replace(/\.md$/i, ''),
      paths,
      last_excavated_commit: meta.last_excavated_commit || null,
      updated_at: meta.updated_at || null,
      lines,
      over_limit: lines > 50,
      commits_since: commitsSince,
      status: stale ? 'stale' : 'fresh',
    });
  }

  return {
    dir: `${outputFolder}/steering/modules`,
    modules,
    staleCount: modules.filter((m) => m.status === 'stale').length,
  };
}

export default async function modulesCommand(args = []) {
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);

  if (!existing.installed) {
    if (jsonOutput) {
      console.log(JSON.stringify({ ok: false, error: 'O spec-man não está instalado neste projeto.' }, null, 2));
      process.exitCode = 1;
      return;
    }
    const { default: chalk } = await import('chalk');
    console.log(chalk.yellow('\n  O spec-man não está instalado neste projeto.\n'));
    process.exitCode = 1;
    return;
  }

  const outputFolder = existing.state.output_folder || '.specman';
  const result = scanMappedModules(projectRoot, outputFolder);

  if (jsonOutput) {
    console.log(JSON.stringify({ ok: true, ...result }, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  console.log(chalk.bold('\n  spec-man: Módulos Mapeados (Aprendizado Progressivo)\n'));
  if (result.modules.length === 0) {
    console.log(chalk.gray(`  Nenhum módulo escavado ainda em ${result.dir}/.`));
    console.log(chalk.gray('  Ao criar uma feature em um módulo, o Escavador documentará automaticamente em .specman/steering/modules/<modulo>.md.\n'));
    return;
  }

  for (const mod of result.modules) {
    const badge = mod.status === 'stale'
      ? chalk.yellow(`DESATUALIZADO (+${mod.commits_since} commit(s))`)
      : chalk.green('atualizado');
    const pathsStr = mod.paths.length > 0 ? chalk.gray(` · paths: ${mod.paths.join(', ')}`) : '';
    console.log(`  • ${chalk.bold(mod.module)} [${badge}] (${mod.lines}/50 linhas)${pathsStr}`);
  }
  console.log('');
}
