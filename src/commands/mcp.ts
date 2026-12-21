import { existsSync, readFileSync, appendFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { MCP_CATALOG, HARNESS_MCP_TARGETS, findMcpById, type McpCatalogEntry } from '../installer/mcp-catalog.js';
import { readJsonSafe, writeJsonAtomic, writeFileAtomic } from '../utils/json-safe.js';

function mergeMcpIntoFile(absPath: string, format: string, selectedMcps: McpCatalogEntry[]): void {
  let current: Record<string, Record<string, unknown>> = {};
  if (existsSync(absPath)) {
    try {
      current = readJsonSafe<Record<string, Record<string, unknown>>>(absPath);
    } catch {
      current = {};
    }
  }

  if (format === 'opencode') {
    current.mcp = current.mcp ?? {};
    for (const mcp of selectedMcps) {
      const entry: Record<string, unknown> = {
        type: 'local',
        command: [mcp.command, ...mcp.args],
        enabled: true,
      };
      if (mcp.env && Object.keys(mcp.env).length > 0) entry.environment = mcp.env;
      current.mcp[mcp.id] = entry;
    }
  } else if (format === 'vscodeServers') {
    current.servers = current.servers ?? {};
    for (const mcp of selectedMcps) {
      const entry: Record<string, unknown> = { type: 'stdio', command: mcp.command, args: mcp.args };
      if (mcp.env && Object.keys(mcp.env).length > 0) entry.env = mcp.env;
      current.servers[mcp.id] = entry;
    }
  } else {
    current.mcpServers = current.mcpServers ?? {};
    for (const mcp of selectedMcps) {
      const entry: Record<string, unknown> = { command: mcp.command, args: mcp.args };
      if (mcp.env && Object.keys(mcp.env).length > 0) entry.env = mcp.env;
      current.mcpServers[mcp.id] = entry;
    }
  }

  writeJsonAtomic(absPath, current);
}

function writeEnvExample(projectRoot: string, selectedMcps: McpCatalogEntry[]): string | null {
  const vars: Array<{ key: string; mcpName: string; notes: string }> = [];
  for (const mcp of selectedMcps) {
    for (const key of Object.keys(mcp.env ?? {})) {
      if (!vars.some((v) => v.key === key)) {
        vars.push({ key, mcpName: mcp.name, notes: mcp.notes });
      }
    }
  }
  if (vars.length === 0) return null;

  const envExamplePath = join(projectRoot, '.specman', 'mcp.env.example');
  const lines = [
    '# Variáveis de ambiente para os MCPs configurados pelo Spec-Man',
    '# Copie para seu shell (~/.zshrc, ~/.bashrc) ou .env local (NUNCA commite tokens reais!).',
    '',
  ];
  for (const v of vars) {
    lines.push(`# ${v.mcpName} — ${v.notes}`);
    lines.push(`${v.key}=`);
    lines.push('');
  }
  writeFileAtomic(envExamplePath, lines.join('\n'));

  const gitignorePath = join(projectRoot, '.gitignore');
  if (existsSync(gitignorePath)) {
    const content = readFileSync(gitignorePath, 'utf8');
    if (!content.includes('.specman/mcp.env')) {
      appendFileSync(gitignorePath, '\n.specman/mcp.env\n', 'utf8');
    }
  }
  return '.specman/mcp.env.example';
}

export function configureMcpsForProject(
  projectRoot: string,
  state: Record<string, unknown>,
  selectedMcps: McpCatalogEntry[]
): { writtenFiles: string[]; envExample: string | null; state: Record<string, unknown> } {
  const installedEngines = (state.engines as string[] | undefined) ?? [];
  const writtenFiles: string[] = [];
  const seenPaths = new Set<string>();

  for (const engId of installedEngines) {
    const target = HARNESS_MCP_TARGETS[engId];
    if (!target || seenPaths.has(target.path)) continue;
    seenPaths.add(target.path);
    mergeMcpIntoFile(join(projectRoot, target.path), target.format, selectedMcps);
    writtenFiles.push(target.path);
  }

  if (writtenFiles.length === 0) {
    const fallback = '.agents/mcp_config.json';
    mergeMcpIntoFile(join(projectRoot, fallback), 'mcpServers', selectedMcps);
    writtenFiles.push(fallback);
  }

  const envExample = writeEnvExample(projectRoot, selectedMcps);

  const statePath = join(projectRoot, '.specman', 'state.json');
  const freshState = readJsonSafe<Record<string, unknown>>(statePath);
  const prevMcps = Array.isArray(freshState.mcps) ? (freshState.mcps as string[]) : [];
  freshState.mcps = [...new Set([...prevMcps, ...selectedMcps.map((m) => m.id)])];
  writeJsonAtomic(statePath, freshState);

  return { writtenFiles, envExample, state: freshState };
}

export default async function mcpCommand(args: string[] = []): Promise<void> {
  const { default: chalk } = await import('chalk');
  const projectRoot = resolve(process.cwd());
  const sub = args[0];

  if (sub === 'list' || sub === '--list') {
    console.log(chalk.bold('\n  spec-man: Catálogo de MCPs para Desenvolvimento\n'));
    const byCategory = new Map<string, McpCatalogEntry[]>();
    for (const item of MCP_CATALOG) {
      if (!byCategory.has(item.category)) byCategory.set(item.category, []);
      byCategory.get(item.category)!.push(item);
    }
    for (const [cat, items] of byCategory) {
      console.log(chalk.cyan.bold(`  ${cat}`));
      for (const item of items) {
        console.log(`    • ${chalk.bold(item.id.padEnd(16))} ${item.name} — ${chalk.gray(item.description)}`);
      }
      console.log('');
    }
    console.log(chalk.gray('  Use "npx @wester.toliveira/spec-man mcp add jira,figma,intellij" ou "npx @wester.toliveira/spec-man mcp" para configurar.\n'));
    return;
  }

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    console.log(chalk.yellow('\n  O spec-man não está instalado neste diretório.'));
    console.log('  Execute ' + chalk.bold('npx @wester.toliveira/spec-man install') + ' primeiro.\n');
    return;
  }

  let selectedMcps: McpCatalogEntry[] = [];

  if (sub === 'add' && args[1]) {
    const rawIds = args.slice(1).join(',').split(',').map((s) => s.trim()).filter(Boolean);
    const invalid: string[] = [];
    for (const id of rawIds) {
      const found = findMcpById(id);
      if (found) {
        if (!selectedMcps.some((m) => m.id === found.id)) selectedMcps.push(found);
      } else {
        invalid.push(id);
      }
    }
    if (invalid.length > 0) {
      console.error(chalk.red(`\n  MCP(s) desconhecido(s): ${invalid.join(', ')}`));
      console.error('  Execute "npx @wester.toliveira/spec-man mcp list" para ver os IDs disponíveis.\n');
      process.exitCode = 1;
      return;
    }
  } else {
    const { default: inquirer } = await import('inquirer');
    const configured = new Set((existing.state.mcps as string[] | undefined) ?? []);
    const choices = MCP_CATALOG.map((item) => ({
      name: `[${item.category.split(' ')[0]}] ${item.name} — ${item.description}`,
      value: item.id,
      checked: configured.has(item.id),
    }));
    const { ids } = await inquirer.prompt<{ ids: string[] }>([
      {
        type: 'checkbox',
        name: 'ids',
        message: 'Selecione os MCPs que deseja conectar aos harnesses deste projeto:',
        choices,
      },
    ]);
    if (ids.length === 0) {
      console.log(chalk.gray('\n  Nenhum MCP selecionado.\n'));
      return;
    }
    selectedMcps = ids.map(findMcpById).filter((m): m is McpCatalogEntry => Boolean(m));
  }

  const { writtenFiles, envExample } = configureMcpsForProject(projectRoot, existing.state, selectedMcps);

  console.log(chalk.cyan(`\n  ✓ ${selectedMcps.length} MCP(s) configurados com sucesso:`));
  for (const m of selectedMcps) {
    console.log(`    • ${chalk.bold(m.name)} (${m.id}) — ${chalk.gray(m.notes)}`);
  }
  console.log('');
  console.log(chalk.bold('  Arquivos atualizados (merge seguro):'));
  for (const f of writtenFiles) {
    console.log(chalk.gray(`    → ${f}`));
  }
  if (envExample) {
    console.log(chalk.yellow(`\n  Atenção: defina suas chaves de ambiente conforme ${envExample} (nunca commite tokens).`));
  }
  console.log('');
}
