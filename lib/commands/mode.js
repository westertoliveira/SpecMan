import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe, writeJsonAtomic, writeFileAtomic } from '../utils/json-safe.js';
import { loadProjectConfig, updateTomlKey } from '../utils/config-loader.js';
import { animateModeSwitch, renderFactoryLogo, renderLogo } from '../utils/banner.js';

export const VALID_MODES = ['control', 'factory'];

export function normalizeMode(input) {
  if (!input) return null;
  const clean = String(input).trim().toLowerCase();
  if (['control', 'specman', 'spec-man', 'controle', 'enterprise', 'empresa'].includes(clean)) {
    return 'control';
  }
  if (['factory', 'specfactory', 'spec-factory', 'fabrica', 'fábrica'].includes(clean)) {
    return 'factory';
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
    return { ok: false, error: `Modo inválido: "${rawTargetMode}". Use: control | factory.` };
  }

  const loaded = loadProjectConfig(projectRoot);
  const allowFactory = loaded.config.mode?.allow_factory_mode !== false;
  if (target === 'factory' && !allowFactory) {
    return {
      ok: false,
      blocked: true,
      error: 'Modo SpecFactory bloqueado pela política deste repositório (mode.allow_factory_mode = false em .specman/config.toml).',
    };
  }

  const statePath = join(projectRoot, '.specman', 'state.json');
  const configPath = join(projectRoot, '.specman', 'config.toml');
  const state = readJsonSafe(statePath);
  const previousMode = state.mode ?? 'control';

  state.mode = target;
  writeJsonAtomic(statePath, state);

  if (existsSync(configPath)) {
    const nextCfg = updateTomlKey(readFileSync(configPath, 'utf8'), 'mode', 'active', target);
    writeFileAtomic(configPath, nextCfg);
  }

  return {
    ok: true,
    previous_mode: previousMode,
    mode: target,
    allow_factory_mode: allowFactory,
  };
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
  const rawTarget = positional[0];

  if (!rawTarget) {
    const loaded = loadProjectConfig(projectRoot);
    const current = existing.state.mode ?? loaded.config.mode?.active ?? 'control';
    const allowFactory = loaded.config.mode?.allow_factory_mode !== false;
    if (jsonOutput) {
      console.log(JSON.stringify({
        ok: true,
        mode: current,
        allow_factory_mode: allowFactory,
        factory: loaded.config.factory ?? {},
      }, null, 2));
      return;
    }
    const { default: chalk } = await import('chalk');
    console.log(chalk.bold('\n  spec-man: Modo Operacional\n'));
    console.log(`  Modo ativo:         ${current === 'factory' ? chalk.hex('#e879f9').bold('factory (SpecFactory)') : chalk.cyan.bold('control (SpecMan)')}`);
    console.log(`  Factory permitida:  ${allowFactory ? chalk.green('sim') : chalk.red('bloqueada (allow_factory_mode = false)')}\n`);
    console.log('  Alternar a qualquer momento:');
    console.log('    npx spec-man mode control  ' + chalk.gray('(máximo controle, empresa/manutenção)'));
    console.log('    npx spec-man mode factory  ' + chalk.gray('(fábrica de software: ideia → produção)\n'));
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
  if (!noAnim) {
    await animateModeSwitch(chalk, result.mode);
  }
  console.log(result.mode === 'factory' ? renderFactoryLogo(chalk) : renderLogo(chalk));
  console.log('');
  if (result.mode === 'factory') {
    console.log(chalk.hex('#e879f9').bold(`  ⚙ Modo alternado: ${result.previous_mode} → factory (SpecFactory — Camada de Idealização)`));
    console.log(chalk.gray('    Fluxo ativo: Entrevista PO (business) → Discussão CTO (cto) → Handoff para SpecMan (Arquiteto → Planner → Ondas → CI/QA/Review).'));
    console.log(chalk.gray('    Use "npx spec-man factory \"<sua ideia>\"" ou "/specman factory <ideia>".'));
    console.log(chalk.gray('    Volte para modo control direto a qualquer hora com "npx spec-man mode control".\n'));
  } else {
    console.log(chalk.cyan.bold(`  ◐ Modo alternado: ${result.previous_mode} → control (SpecMan)`));
    console.log(chalk.gray('    Fluxo ativo: Controle rigoroso, diffs curtos, gates humanos e enforcement no PR.\n'));
  }
}
