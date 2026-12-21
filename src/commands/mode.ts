import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import type { ChalkInstance } from 'chalk';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe, writeJsonAtomic, writeFileAtomic } from '../utils/json-safe.js';
import { loadProjectConfig, updateTomlKey } from '../utils/config-loader.js';
import {
  animateModeSwitch,
  animateSquadEntrance,
  clearTerminalForLogo,
  renderArcadeHeader,
  renderLearnHeader,
  renderLearnLogo,
  renderLogo,
} from '../utils/banner.js';

export const VALID_MODES = ['control', 'learn'] as const;
export const VALID_TRACKS = ['lite', 'control'] as const;
export type SpecManTrack = (typeof VALID_TRACKS)[number];
export type SpecManMode = (typeof VALID_MODES)[number];

export function normalizeMode(input: unknown): SpecManMode | null {
  if (!input) return null;
  const clean = String(input).trim().toLowerCase().replace(/^--+/, '');
  if (['learn', 'speclearn', 'spec-learn', 'specman-learn', 'aprender', 'estudo', 'mentor'].includes(clean)) {
    return 'learn';
  }
  if ([
    'control', 'lite', 'supervised', 'supervisioned', 'supervisionado', 'autopilot', 'auto',
    'piloto', 'piloto-automatico', 'piloto-automático', 'piloto_automatico',
    'specman', 'spec-man', 'dev', 'controle', 'enterprise', 'empresa', 'task',
  ].includes(clean)) {
    return 'control';
  }
  return null;
}

/** Trilha dentro do modo control (learn é combinável com ambas). */
export function normalizeTrack(input: unknown): SpecManTrack | null {
  if (!input) return null;
  const clean = String(input).trim().toLowerCase().replace(/^--+/, '');
  if (clean === 'lite') return 'lite';
  if (['control', 'supervised', 'supervisioned', 'supervisionado', 'autopilot', 'auto', 'controle'].includes(clean)) return 'control';
  return null;
}

/** Alias legado que também implica ritmo de gates contínuo. */
export function impliesAutopilotGate(input: unknown): boolean {
  const clean = String(input ?? '').trim().toLowerCase().replace(/^--+/, '');
  return ['autopilot', 'auto', 'piloto', 'piloto-automatico', 'piloto-automático', 'piloto_automatico'].includes(clean);
}

export function switchProjectMode(projectRoot: string, rawTargetMode: unknown):
  | { ok: true; previous_mode: string; mode: SpecManMode; learn_mode: boolean; allow_learn_mode: boolean; track: string; gate_mode: string }
  | { ok: false; blocked?: boolean; error: string } {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    return { ok: false, error: 'O spec-man não está instalado neste diretório.' };
  }

  const target = normalizeMode(rawTargetMode);
  if (!target) {
    return { ok: false, error: `Modo inválido: "${String(rawTargetMode)}". Use: control | learn (lite é trilha dentro de control).` };
  }

  const loaded = loadProjectConfig(projectRoot);
  const allowLearn = loaded.config.mode?.allow_learn_mode !== false;
  if (target === 'learn' && !allowLearn) {
    return {
      ok: false,
      blocked: true,
      error: 'Modo SpecLearn bloqueado pela política deste repositório (mode.allow_learn_mode = false em .specman/config.toml).',
    };
  }

  const statePath = join(projectRoot, '.specman', 'state.json');
  const configPath = join(projectRoot, '.specman', 'config.toml');
  const state = readJsonSafe<Record<string, unknown>>(statePath);
  const previousMode = String(state.mode ?? 'control');

  state.mode = target;
  if (normalizeTrack(rawTargetMode) === 'lite') state.track = 'lite';
  else if (!normalizeTrack(state.track)) state.track = 'control';
  if (impliesAutopilotGate(rawTargetMode)) state.gate_mode = 'autopilot';
  else if (target === 'learn' || !state.gate_mode) state.gate_mode = state.gate_mode || 'task';
  if (target === 'learn') {
    state.learn_mode = true;
    if (!state.learn_level) state.learn_level = loaded.config.learn?.default_level || 'beginner';
  } else {
    state.learn_mode = false;
  }
  writeJsonAtomic(statePath, state);

  if (existsSync(configPath)) {
    let nextCfg = updateTomlKey(readFileSync(configPath, 'utf8'), 'mode', 'active', target);
    nextCfg = updateTomlKey(nextCfg, 'gates', 'execution_level', state.gate_mode);
    writeFileAtomic(configPath, nextCfg);
  }

  return {
    ok: true,
    previous_mode: previousMode,
    mode: target,
    learn_mode: Boolean(state.learn_mode),
    track: String(state.track || 'control'),
    gate_mode: String(state.gate_mode || 'task'),
    allow_learn_mode: allowLearn,
  };
}

function formatModeBadge(chalk: ChalkInstance, mode: string): string {
  if (mode === 'learn') return chalk.hex('#10b981').bold('learn (SpecLearn — Guia Detalhado da Task)');
  return chalk.cyan.bold('control (SpecMan — lite ou control, gates task|autopilot)');
}

function renderModeHeader(chalk: ChalkInstance, mode: string): string {
  if (mode === 'learn') return renderLearnHeader(chalk);
  return renderArcadeHeader(chalk);
}

function renderModeLogo(chalk: ChalkInstance, mode: string): string {
  if (mode === 'learn') return renderLearnLogo(chalk);
  return renderLogo(chalk);
}

export default async function modeCommand(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const noAnim = args.includes('--no-anim');
  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);

  if (!existing.installed || !existing.state) {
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
  const rawTarget =
    positional[0] ||
    (args.includes('--learn') ? 'learn' : (args.includes('--lite') ? 'lite' : (args.includes('--autopilot') ? 'autopilot' : (args.includes('--supervised') ? 'control' : null))));

  if (!rawTarget) {
    const loaded = loadProjectConfig(projectRoot);
    const current = normalizeMode(existing.state.mode ?? loaded.config.mode?.active) ?? 'control';
    const allowLearn = loaded.config.mode?.allow_learn_mode !== false;
    if (jsonOutput) {
      console.log(JSON.stringify({
        ok: true,
        mode: current,
        learn_mode: Boolean(existing.state.learn_mode || current === 'learn'),
        allow_learn_mode: allowLearn,
        learn: loaded.config.learn ?? {},
      }, null, 2));
      return;
    }
    const { default: chalk } = await import('chalk');
    console.log(chalk.bold('\n  spec-man: Modos Operacionais\n'));
    console.log(`  Modo ativo:         ${formatModeBadge(chalk, current)}`);
    console.log(`  Learn permitido:    ${allowLearn ? chalk.green('sim') : chalk.red('bloqueado (allow_learn_mode = false)')}\n`);
    console.log('  Alternar a qualquer momento:');
    console.log('    npx @wester.toliveira/spec-man mode control     ' + chalk.gray('(desenvolvimento guiado por specs; lite = 1 task, control = fatiado)'));
    console.log('    npx @wester.toliveira/spec-man gate autopilot   ' + chalk.gray('(ritmo contínuo após plano aprovado até gates obrigatórios)'));
    console.log('    npx @wester.toliveira/spec-man mode learn       ' + chalk.gray('(escreve a implementação passo a passo + código-fonte + motivos/decisões em Markdown)\n'));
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
  if (result.mode === 'learn') {
    console.log(chalk.hex('#10b981').bold(`  🎓 Modo alternado: ${result.previous_mode} → learn (Guia Detalhado em Markdown)`));
    console.log(chalk.gray('    O agente gera toda a implementação passo a passo e o código-fonte da task em .specman/learn/, explicando decisões, motivos e para que serve cada parte.\n'));
  } else {
    console.log(chalk.cyan.bold(`  ◐ Modo alternado: ${result.previous_mode} → control`));
    console.log(chalk.gray('    Fluxo ativo: controle rigoroso, diffs curtos, revisão humana por task e enforcement determinístico.\n'));
  }
}
