import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { findMcpById } from '../installer/mcp-catalog.js';
import { commandExists } from '../installer/detector.js';
import { configureMcpsForProject } from './mcp.js';
import { readJsonSafe, writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';
import { updateTomlKey } from '../utils/config-loader.js';

const SUPPORTED_TRACKERS = ['jira', 'trello', 'linear', 'github'];

function checkProviderAuth(provider) {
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
  if (provider === 'github') {
    const ready = commandExists('gh') || Boolean(process.env.GITHUB_PERSONAL_ACCESS_TOKEN);
    return {
      ready,
      hint: 'Autentique com "gh auth login" ou defina GITHUB_PERSONAL_ACCESS_TOKEN.',
    };
  }
  return { ready: false, hint: '' };
}

export function connectTracker(projectRoot, providerId) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    return { ok: false, error: 'O spec-man não está instalado neste diretório.' };
  }

  const provider = String(providerId ?? '').trim().toLowerCase();
  if (!SUPPORTED_TRACKERS.includes(provider)) {
    return {
      ok: false,
      error: `Provedor inválido: "${providerId ?? ''}". Use: ${SUPPORTED_TRACKERS.join(' | ')}.`,
    };
  }

  const mcp = findMcpById(provider);
  const { writtenFiles, envExample } = mcp
    ? configureMcpsForProject(projectRoot, existing.state, [mcp])
    : { writtenFiles: [], envExample: null };

  const statePath = join(projectRoot, '.specman', 'state.json');
  const configPath = join(projectRoot, '.specman', 'config.toml');
  const state = readJsonSafe(statePath);
  state.tracker = { ...(state.tracker ?? {}), provider };
  writeJsonAtomic(statePath, state);

  if (existsSync(configPath)) {
    const nextCfg = updateTomlKey(readFileSync(configPath, 'utf8'), 'scribber', 'provider', provider);
    writeFileAtomic(configPath, nextCfg);
  }

  const auth = checkProviderAuth(provider);
  return {
    ok: true,
    provider,
    mcp_configured: Boolean(mcp),
    written_files: writtenFiles,
    env_example: envExample,
    auth,
  };
}

export default async function connectCommand(args = []) {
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
    console.log('  Execute ' + chalk.bold('npx spec-man install') + ' primeiro.\n');
    process.exitCode = 1;
    return;
  }

  const positional = args.filter((a) => !a.startsWith('-'));
  let provider = positional[0];

  if (!provider && !jsonOutput) {
    const { default: inquirer } = await import('inquirer');
    const answer = await inquirer.prompt([
      {
        type: 'list',
        name: 'provider',
        message: 'Qual ferramenta de backlog deseja conectar agora?',
        choices: [
          { name: 'Jira (Atlassian MCP + OAuth)', value: 'jira' },
          { name: 'Trello (MCP + API Key/Token)', value: 'trello' },
          { name: 'Linear (MCP + OAuth)', value: 'linear' },
          { name: 'GitHub Issues / Projects (gh CLI / MCP)', value: 'github' },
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
  console.log(chalk.green(`\n  ✓ ${result.provider.toUpperCase()} conectado ao Spec-Man!`));
  console.log(chalk.gray(`    Tracker ativo atualizado em .specman/state.json e .specman/config.toml.`));
  if (result.written_files.length > 0) {
    console.log(chalk.gray(`    MCP configurado em: ${result.written_files.join(', ')}`));
  }
  if (result.env_example) {
    console.log(chalk.yellow(`    Template de variáveis: ${result.env_example}`));
  }
  console.log(result.auth.ready
    ? chalk.green(`    ✓ Autenticação detectada no ambiente.`)
    : chalk.cyan(`    → Próximo passo: ${result.auth.hint}`));
  console.log('');
}
