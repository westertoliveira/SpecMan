import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe, writeJsonAtomic, writeFileAtomic } from '../utils/json-safe.js';
import { loadProjectConfig, updateTomlKey } from '../utils/config-loader.js';
import {
  animateModeSwitch,
  animateSquadEntrance,
  clearTerminalForLogo,
  renderArcadeHeader,
  renderFactoryHeader,
  renderFactoryLogo,
  renderLearnHeader,
  renderLearnLogo,
  renderLogo,
} from '../utils/banner.js';

export const VALID_MODES = ['control', 'factory', 'learn'];

export function normalizeMode(input) {
  if (!input) return null;
  const clean = String(input).trim().toLowerCase().replace(/^--+/, '');
  if (['control', 'specman', 'spec-man', 'dev', 'controle', 'enterprise', 'empresa'].includes(clean)) {
    return 'control';
  }
  if (['factory', 'specman-factory', 'specfactory', 'spec-factory', 'fabrica', 'fábrica'].includes(clean)) {
    return 'factory';
  }
  if (['learn', 'speclearn', 'spec-learn', 'specman-learn', 'aprender', 'estudo', 'mentor'].includes(clean)) {
    return 'learn';
  }
  return null;
}

export function switchProjectMode(projectRoot, rawTargetMode) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    return { ok: false, error: 'O spec-man não está instalado neste diretório.' };
  }

  const target = normalizeMode(rawTargetMode);
  if (!target) {
    return { ok: false, error: `Modo inválido: "${rawTargetMode}". Use: control | factory | learn.` };
  }

  const loaded = loadProjectConfig(projectRoot);
  const allowFactory = loaded.config.mode?.allow_factory_mode !== false;
  const allowLearn = loaded.config.mode?.allow_learn_mode !== false;
  if (target === 'factory' && !allowFactory) {
    return {
      ok: false,
      blocked: true,
      error: 'Modo SpecMan Factory bloqueado pela política deste repositório (mode.allow_factory_mode = false em .specman/config.toml).',
    };
  }
  if (target === 'learn' && !allowLearn) {
    return {
      ok: false,
      blocked: true,
      error: 'Modo SpecLearn bloqueado pela política deste repositório (mode.allow_learn_mode = false em .specman/config.toml).',
    };
  }

  const statePath = join(projectRoot, '.specman', 'state.json');
  const configPath = join(projectRoot, '.specman', 'config.toml');
  const state = readJsonSafe(statePath);
  const previousMode = state.mode ?? 'control';

  state.mode = target;
  if (target === 'learn') {
    state.learn_mode = true;
    if (!state.learn_level) state.learn_level = loaded.config.learn?.default_level || 'beginner';
  } else if (previousMode === 'learn') {
    state.learn_mode = false;
  }
  writeJsonAtomic(statePath, state);

  if (existsSync(configPath)) {
    const nextCfg = updateTomlKey(readFileSync(configPath, 'utf8'), 'mode', 'active', target);
    writeFileAtomic(configPath, nextCfg);
  }

  return {
    ok: true,
    previous_mode: previousMode,
    mode: target,
    learn_mode: Boolean(state.learn_mode),
    allow_factory_mode: allowFactory,
    allow_learn_mode: allowLearn,
  };
}

function formatModeBadge(chalk, mode) {
  if (mode === 'factory') return chalk.hex('#e879f9').bold('factory (SpecMan Factory)');
  if (mode === 'learn') return chalk.hex('#10b981').bold('learn (SpecLearn)');
  return chalk.cyan.bold('control (SpecMan)');
}

function renderModeHeader(chalk, mode) {
  if (mode === 'factory') return renderFactoryHeader(chalk);
  if (mode === 'learn') return renderLearnHeader(chalk);
  return renderArcadeHeader(chalk);
}

function renderModeLogo(chalk, mode) {
  if (mode === 'factory') return renderFactoryLogo(chalk);
  if (mode === 'learn') return renderLearnLogo(chalk);
  return renderLogo(chalk);
}

export default async function modeCommand(args = []) {
  const jsonOutput = args.includes('--json');
  const noAnim = args.includes('--no-anim');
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
  const rawTarget = positional[0] || (args.includes('--learn') ? 'learn' : (args.includes('--factory') ? 'factory' : null));

  if (!rawTarget) {
    const loaded = loadProjectConfig(projectRoot);
    const current = existing.state.mode ?? loaded.config.mode?.active ?? 'control';
    const allowFactory = loaded.config.mode?.allow_factory_mode !== false;
    const allowLearn = loaded.config.mode?.allow_learn_mode !== false;
    if (jsonOutput) {
      console.log(JSON.stringify({
        ok: true,
        mode: current,
        learn_mode: Boolean(existing.state.learn_mode || current === 'learn'),
        allow_factory_mode: allowFactory,
        allow_learn_mode: allowLearn,
        factory: loaded.config.factory ?? {},
        learn: loaded.config.learn ?? {},
      }, null, 2));
      return;
    }
    const { default: chalk } = await import('chalk');
    console.log(chalk.bold('\n  spec-man: Modos Operacionais\n'));
    console.log(`  Modo ativo:         ${formatModeBadge(chalk, current)}`);
    console.log(`  Factory permitida:  ${allowFactory ? chalk.green('sim') : chalk.red('bloqueada (allow_factory_mode = false)')}`);
    console.log(`  Learn permitido:    ${allowLearn ? chalk.green('sim') : chalk.red('bloqueado (allow_learn_mode = false)')}\n`);
    console.log('  Alternar a qualquer momento:');
    console.log('    npx spec-man mode control  ' + chalk.gray('(SpecMan — desenvolvimento com IA, controle e diffs)'));
    console.log('    npx spec-man mode factory  ' + chalk.gray('(SpecMan Factory — idealização e produto com IA)'));
    console.log('    npx spec-man mode learn    ' + chalk.gray('(SpecLearn — aprendizado guiado por fases com Mentor)\n'));
    return;
  }

  const result = switchProjectMode(projectRoot, rawTarget);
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
  const canAnimate = !noAnim && process.stdout.isTTY && !process.env.CI && !process.env.NO_COLOR;
  clearTerminalForLogo();
  if (canAnimate) {
    console.log(renderModeHeader(chalk, result.mode));
    console.log('');
    await animateModeSwitch(chalk, result.mode);
    await animateSquadEntrance(chalk, process.stdout, { mode: result.mode });
  } else {
    console.log(renderModeLogo(chalk, result.mode));
  }
  console.log('');
  if (result.mode === 'factory') {
    console.log(chalk.hex('#e879f9').bold(`  ⚙ Modo alternado: ${result.previous_mode} → factory (SpecMan Factory — Idealização & Produto)`));
    console.log(chalk.gray('    Fluxo ativo: Market (evidence.md) → PO (business-case.md) → CTO (cto-blueprint.md) → Handoff SpecMan → Release.'));
    console.log(chalk.gray('    Use "specman-factory \"<sua ideia>\"" ou "/specman-factory <ideia>".'));
    console.log(chalk.gray('    Volte a qualquer hora com "npx spec-man mode control" ou "npx spec-man mode learn".\n'));
  } else if (result.mode === 'learn') {
    console.log(chalk.hex('#10b981').bold(`  🎓 Modo alternado: ${result.previous_mode} → learn (SpecLearn — Aprendizado Guiado com IA)`));
    console.log(chalk.gray('    Fluxo ativo: Diagnóstico → Roadmap em Fases (sem overengineering) → Guia Didático → Checkpoint → Fixação.'));
    console.log(chalk.gray('    Use "speclearn \"<tema|tecnologia|projeto|demanda>\"" ou "/speclearn <assunto>".'));
    console.log(chalk.gray('    Volte a qualquer hora com "npx spec-man mode control" ou "npx spec-man mode factory".\n'));
  } else {
    console.log(chalk.cyan.bold(`  ◐ Modo alternado: ${result.previous_mode} → control (SpecMan — Desenvolvimento com IA)`));
    console.log(chalk.gray('    Fluxo ativo: Controle rigoroso, diffs curtos, gates humanos e enforcement no PR.\n'));
  }
}
