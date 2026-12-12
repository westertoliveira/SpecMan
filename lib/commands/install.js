import { join, resolve, dirname } from 'path';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { detectEngines, ENGINES } from '../installer/detector.js';
import { checkExistingInstallation, normalizeGateMode } from '../installer/validator.js';
import { runInstallPrompts, buildDefaultAnswers, ALL_AGENTS } from '../installer/prompts.js';
import { Writer } from '../installer/writer.js';
import { buildManifest, saveManifest, loadManifest } from '../installer/manifest.js';
import { readJsonSafe, writeJsonAtomic } from '../utils/json-safe.js';
import { clearTerminalForLogo, renderLogo, renderGhost, AGENT_GHOSTS, animateSplash } from '../utils/banner.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');

function getVersion() {
  try {
    return readJsonSafe(join(REPO_ROOT, 'package.json')).version ?? '1.0.0';
  } catch {
    return '1.0.0';
  }
}

function parseFlags(args = []) {
  const flags = { yes: false, noAnim: false, engines: null, gate: null };
  for (const arg of args) {
    if (arg === '--yes' || arg === '-y') flags.yes = true;
    else if (arg === '--no-anim') flags.noAnim = true;
    else if (arg.startsWith('--engines=')) {
      flags.engines = arg.slice('--engines='.length).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (arg.startsWith('--gate=')) {
      flags.gate = normalizeGateMode(arg.slice('--gate='.length));
    }
  }
  return flags;
}

export default async function install(args = []) {
  const { default: chalk } = await import('chalk');
  const { default: ora } = await import('ora');

  const flags = parseFlags(args);
  const projectRoot = resolve(process.cwd());
  const version = getVersion();

  clearTerminalForLogo();
  console.log(renderLogo(chalk));
  console.log('');
  if (!flags.yes && !flags.noAnim) {
    await animateSplash(chalk);
  }
  console.log(chalk.hex('#38bdf8').bold('  [1/3] Ambiente & Detecção'));
  console.log(chalk.gray(`  Diretório: ${projectRoot}\n`));

  const existing = checkExistingInstallation(projectRoot);
  if (existing.installed && !flags.yes) {
    console.log(chalk.yellow(`  O spec-man já está instalado (v${existing.version}) neste projeto.\n`));
    const { default: inquirer } = await import('inquirer');
    const { proceed } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'proceed',
        message: 'Deseja reinstalar ou atualizar a configuração?',
        default: false,
      },
    ]);
    if (!proceed) {
      console.log(chalk.gray('\n  Instalação cancelada.\n'));
      return;
    }
  }

  const detectedEngines = detectEngines(projectRoot);
  const detectedNames = detectedEngines.filter((e) => e.detected).map((e) => e.name);
  if (detectedNames.length > 0 && !flags.yes) {
    console.log(chalk.green(`  ✓ Harnesses detectados: ${detectedNames.join(', ')}\n`));
  } else if (!flags.yes) {
    console.log(chalk.gray('  ○ Nenhum harness pré-detectado — selecione abaixo os que você usa.\n'));
  }

  if (!flags.yes) {
    console.log(chalk.hex('#38bdf8').bold('  [2/3] Configuração do Squad\n'));
  }

  let answers;
  if (flags.yes) {
    answers = buildDefaultAnswers(projectRoot, detectedEngines);
    if (flags.engines && flags.engines.length > 0) {
      const validIds = new Set(ENGINES.map((e) => e.id));
      answers.engines = flags.engines.filter((id) => validIds.has(id));
      if (answers.engines.length === 0) answers.engines = ['claude-code', 'antigravity', 'codex'];
    }
    if (flags.gate) answers.gate_mode = flags.gate;
  } else {
    try {
      answers = await runInstallPrompts(projectRoot, detectedEngines);
    } catch (err) {
      if (err.isTtyError || err.message?.includes('cancel')) {
        console.log(chalk.gray('\n  Instalação cancelada.\n'));
        return;
      }
      throw err;
    }
  }

  console.log('');
  console.log(chalk.hex('#38bdf8').bold('  [3/3] Instalando agentes, templates e manifesto\n'));
  const selectedEngines = ENGINES.filter((e) => answers.engines.includes(e.id));
  const writer = new Writer(projectRoot);
  const agentCount = Math.max(1, answers.agents.length - 1);
  const spinner = ora({ text: `Instalando os ${agentCount} agentes e guia de ajuda...`, color: 'cyan' }).start();

  try {
    for (const agent of answers.agents) {
      for (const engine of selectedEngines) {
        await writer.installSkill(agent, engine.skillsDir);
        if (engine.universalSkillsDir && engine.universalSkillsDir !== engine.skillsDir) {
          await writer.installSkill(agent, engine.universalSkillsDir);
        }
      }
    }

    spinner.stop();

    const seenEntryFiles = new Set();
    for (const engine of selectedEngines) {
      if (!engine.entryFile || seenEntryFiles.has(engine.entryFile)) continue;
      seenEntryFiles.add(engine.entryFile);
      await writer.installEntryFile(engine, {
        nonInteractive: flags.yes,
        outputFolder: answers.output_folder,
        gateMode: answers.gate_mode,
        gitStrategy: answers.git_strategy,
      });
    }

    spinner.start('Criando estrutura .specman/ e _sdd/...');
    writer.createStateAndConfig(answers, version);

    if (existing.installed) {
      const statePath = join(projectRoot, '.specman', 'state.json');
      if (existsSync(statePath)) {
        const s = readJsonSafe(statePath);
        s.engines = answers.engines;
        s.agents = answers.agents;
        s.gate_mode = answers.gate_mode;
        s.git_strategy = answers.git_strategy;
        s.tracker = { ...(s.tracker ?? {}), provider: answers.tracker_provider };
        writeJsonAtomic(statePath, s);
      }
    }

    writer.updateGitignore(answers.output_folder, answers.git_artifacts === 'gitignore');
    writer.saveCreatedFiles();

    spinner.text = 'Gerando manifest SHA-256...';
    const existingManifest = existing.installed ? loadManifest(projectRoot) : {};
    const newManifest = buildManifest(projectRoot, writer.manifestPaths);
    saveManifest(projectRoot, { ...existingManifest, ...newManifest });

    spinner.succeed(chalk.cyan('Instalação do Spec-Man concluída!'));
  } catch (err) {
    spinner.fail(chalk.red('Erro durante a instalação.'));
    throw err;
  }

  const hasSlash = selectedEngines.some((e) => e.slashCommands);
  const startCmd = hasSlash ? '/specman' : 'specman';

  console.log('');
  console.log(chalk.hex('#2563eb')('  ────────────────────────────────────────────────────────────────────'));
  console.log(`  ${chalk.hex('#facc15').bold('ᗧ')} ${chalk.bold('Resumo da Instalação · Spec-Man')} ${chalk.gray(`v${version}`)}`);
  console.log(chalk.hex('#2563eb')('  ────────────────────────────────────────────────────────────────────'));
  console.log(`  ${chalk.cyan('Projeto:')}    ${answers.project_name}`);
  console.log(`  ${chalk.cyan('Harnesses:')}  ${selectedEngines.map((e) => e.name).join(', ')}`);
  console.log(`  ${chalk.cyan('Agentes:')}    ${ALL_AGENTS.length} instalados (14 agentes + Ajuda)`);
  const squadItems = Object.entries(AGENT_GHOSTS)
    .filter(([id]) => id !== 'specman-help')
    .map(([id, info]) => `${renderGhost(chalk, id)} ${chalk.hex(info.color)(info.persona.padEnd(8))}`);
  console.log(`  ${chalk.cyan('Squad:')}      ${squadItems.slice(0, 7).join(' ')}`);
  console.log(`              ${squadItems.slice(7).join(' ')}`);
  console.log(`  ${chalk.cyan('Gate atual:')} ${answers.gate_mode} (altere a qualquer momento com "npx spec-man gate task|autopilot")`);
  console.log(`  ${chalk.cyan('Git:')}        ${answers.git_strategy}`);
  console.log(`  ${chalk.cyan('Scribber:')}   ${answers.tracker_provider} + Board local`);
  console.log(chalk.hex('#2563eb')('  ────────────────────────────────────────────────────────────────────'));
  console.log('');
  console.log(chalk.cyan(`  → Abra seu harness e digite "${startCmd}" para começar uma nova demanda.`));
  console.log(chalk.gray(`  → Execute "npx spec-man doctor" para checar o ambiente e conectores.`));
  console.log(chalk.hex('#a855f7')(`  → Execute "npx spec-man squad" para ver o squad neon animado.\n`));
}
