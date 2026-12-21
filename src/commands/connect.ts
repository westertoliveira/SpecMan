import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { findMcpById } from '../installer/mcp-catalog.js';
import { commandExists } from '../installer/detector.js';
import { configureMcpsForProject } from './mcp.js';
import { readJsonSafe, writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';
import { updateTomlKey } from '../utils/config-loader.js';
import { setupSuperboard } from './superboard.js';

const TRACKER_PROVIDERS = ['jira', 'trello', 'linear', 'github', 'superboard'];
const DESIGN_PROVIDERS = ['penpot', 'pencil', 'pendev', 'figcraft', 'stitch', 'figma'];
const ALL_CONNECTORS = [...TRACKER_PROVIDERS, ...DESIGN_PROVIDERS];

function checkProviderAuth(provider: string): { ready: boolean; hint: string } {
  if (provider === 'jira') {
    const cli = commandExists('acli') || commandExists('jira');
    const env = Boolean(process.env.JIRA_BASE_URL && process.env.JIRA_API_TOKEN);
    return {
      ready: cli || env,
      hint: 'O MCP do Jira usa OAuth automático no navegador na primeira chamada (ou configure JIRA_BASE_URL + JIRA_API_TOKEN).',
    };
  }
  if (provider === 'trello') {
    const env = Boolean(process.env.TRELLO_API_KEY && process.env.TRELLO_TOKEN);
    return {
      ready: env,
      hint: 'Defina TRELLO_API_KEY e TRELLO_TOKEN no seu shell (veja .specman/mcp.env.example).',
    };
  }
  if (provider === 'linear') {
    const env = Boolean(process.env.LINEAR_API_KEY);
    return {
      ready: env,
      hint: 'O MCP do Linear autentica via OAuth na primeira conexão (ou defina LINEAR_API_KEY).',
    };
  }
  if (provider === 'github' || provider === 'superboard') {
    const ready = commandExists('gh') || Boolean(process.env.GITHUB_PERSONAL_ACCESS_TOKEN);
    return {
      ready,
      hint: provider === 'superboard'
        ? 'Autentique com "gh auth login && gh auth refresh -s project,read:project,repo" e rode "/super-board onboard".'
        : 'Autentique com "gh auth login" ou defina GITHUB_PERSONAL_ACCESS_TOKEN.',
    };
  }
  if (provider === 'stitch') {
    return {
      ready: Boolean(process.env.STITCH_API_KEY),
      hint: 'Defina STITCH_API_KEY no seu shell (veja .specman/mcp.env.example).',
    };
  }
  if (provider === 'figma') {
    return {
      ready: Boolean(process.env.FIGMA_API_KEY),
      hint: 'Defina FIGMA_API_KEY no seu shell (veja .specman/mcp.env.example).',
    };
  }
  if (provider === 'figcraft') {
    return {
      ready: commandExists('figcraft-cli'),
      hint: 'Instale o binário local "figcraft-cli" (ArtCraft) no PATH.',
    };
  }
  if (provider === 'penpot') {
    return {
      ready: true,
      hint: 'Abra o Penpot (cloud ou self-hosted) com o plugin MCP ativo para sincronizar frames e tokens.',
    };
  }
  if (provider === 'pencil') {
    return {
      ready: true,
      hint: 'Mantenha o app Pen.dev / OpenPencil aberto localmente para o MCP @open-pencil/mcp conectar.',
    };
  }
  return { ready: false, hint: '' };
}

export function connectTracker(projectRoot: string, providerId: string | undefined) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    return { ok: false as const, error: 'O spec-man não está instalado neste diretório.' };
  }

  const raw = String(providerId ?? '').trim().toLowerCase();
  const mcp = findMcpById(raw);
  const canonicalId = mcp ? mcp.id : raw;

  if (!ALL_CONNECTORS.includes(raw) && !ALL_CONNECTORS.includes(canonicalId)) {
    return {
      ok: false as const,
      error: `Provedor inválido: "${providerId ?? ''}". Use: ${[...TRACKER_PROVIDERS, 'penpot', 'pendev', 'figcraft', 'stitch', 'figma'].join(' | ')}.`,
    };
  }

  const isTracker = TRACKER_PROVIDERS.includes(canonicalId);
  if (canonicalId === 'superboard') {
    const setupRes = setupSuperboard(projectRoot);
    const auth = checkProviderAuth('superboard');
    return {
      ok: true as const,
      provider: 'superboard',
      kind: 'tracker' as const,
      category: 'tracker',
      auth_ready: auth.ready,
      auth_hint: auth.hint,
      auth,
      written_files: [setupRes.guardrailsPath],
      env_example: null as string | null,
      superboard: setupRes,
    };
  }
  const { writtenFiles, envExample } = mcp
    ? configureMcpsForProject(projectRoot, existing.state, [mcp])
    : { writtenFiles: [] as string[], envExample: null as string | null };

  if (isTracker) {
    const statePath = join(projectRoot, '.specman', 'state.json');
    const configPath = join(projectRoot, '.specman', 'config.toml');
    const state = readJsonSafe<Record<string, unknown>>(statePath);
    const prevTracker = (state.tracker && typeof state.tracker === 'object' ? state.tracker : {}) as Record<string, unknown>;
    state.tracker = { ...prevTracker, provider: canonicalId };
    writeJsonAtomic(statePath, state);

    if (existsSync(configPath)) {
      const nextCfg = updateTomlKey(readFileSync(configPath, 'utf8'), 'scribber', 'provider', canonicalId);
      writeFileAtomic(configPath, nextCfg);
    }
  }

  const auth = checkProviderAuth(canonicalId);
  return {
    ok: true as const,
    provider: canonicalId,
    kind: (isTracker ? 'tracker' : 'design') as 'tracker' | 'design',
    mcp_configured: Boolean(mcp),
    written_files: writtenFiles,
    env_example: envExample,
    auth,
  };
}

export default async function connectCommand(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);

  if (!existing.installed) {
    if (jsonOutput) {
      console.log(JSON.stringify({ ok: false, error: 'O spec-man não está instalado neste diretório.' }, null, 2));
      process.exitCode = 1;
      return;
    }
    const { default: chalk } = await import('chalk');
    console.log(chalk.yellow('\n  O spec-man não está instalado neste diretório.'));
    console.log('  Execute ' + chalk.bold('npx @wester.toliveira/spec-man install') + ' primeiro.\n');
    process.exitCode = 1;
    return;
  }

  const positional = args.filter((a) => !a.startsWith('-'));
  let provider: string | undefined = positional[0];

  if (!provider && !jsonOutput) {
    const { default: inquirer } = await import('inquirer');
    const answer = await inquirer.prompt<{ provider: string }>([
      {
        type: 'list',
        name: 'provider',
        message: 'Qual ferramenta (Backlog ou Design) deseja conectar agora?',
        choices: [
          { name: '[Backlog] Jira (Atlassian MCP + OAuth)', value: 'jira' },
          { name: '[Backlog] Trello (MCP + API Key/Token)', value: 'trello' },
          { name: '[Backlog] Linear (MCP + OAuth)', value: 'linear' },
          { name: '[Backlog] GitHub Issues / Projects (gh CLI / MCP)', value: 'github' },
          { name: '[Design]  Penpot (MCP oficial @penpot/mcp — open-source)', value: 'penpot' },
          { name: '[Design]  Pen.dev / OpenPencil (@open-pencil/mcp)', value: 'pendev' },
          { name: '[Design]  FigCraft — ArtCraft (figcraft-cli mcp local-first)', value: 'figcraft' },
          { name: '[Design]  Google Stitch (MCP proxy + Design DNA)', value: 'stitch' },
          { name: '[Design]  Figma (MCP oficial/dev)', value: 'figma' },
        ],
      },
    ]);
    provider = answer.provider;
  }

  const result = connectTracker(projectRoot, provider);
  if (!result.ok) {
    if (jsonOutput) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      const { default: chalk } = await import('chalk');
      console.error(chalk.red(`\n  ✗ ${result.error}\n`));
    }
    process.exitCode = 1;
    return;
  }

  if (jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  const label = result.kind === 'design' ? 'Conector de Design' : 'Tracker';
  console.log(chalk.green(`\n  ✓ ${result.provider.toUpperCase()} conectado ao Spec-Man (${label})!`));
  if (result.kind === 'tracker') {
    console.log(chalk.gray('    Tracker ativo atualizado em .specman/state.json e .specman/config.toml.'));
  }
  if (result.written_files.length > 0) {
    console.log(chalk.gray(`    MCP configurado em: ${result.written_files.join(', ')}`));
  }
  if (result.env_example) {
    console.log(chalk.yellow(`    Template de variáveis: ${result.env_example}`));
  }
  console.log(result.auth.ready
    ? chalk.green(`    ✓ Ambiente pronto: ${result.auth.hint}`)
    : chalk.cyan(`    → Próximo passo: ${result.auth.hint}`));
  console.log('');
}
