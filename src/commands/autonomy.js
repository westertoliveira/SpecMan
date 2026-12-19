import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { AUTONOMY_LEVELS } from '../agents/registry.js';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadProjectConfig, updateTomlKey } from '../utils/config-loader.js';
import { writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';

function resolveTargetLevel(raw) {
  const token = String(raw ?? '').trim().toLowerCase();
  if (/^[0-6]$/.test(token)) {
    return AUTONOMY_LEVELS.find((a) => a.level === Number(token)) || null;
  }
  const bySlug = AUTONOMY_LEVELS.find((a) => a.slug === token);
  if (bySlug) return bySlug;
  // Aliases legados
  if (token === 'lite' || token === 'control') return AUTONOMY_LEVELS[4];
  if (token === 'autopilot' || token === 'auto') return AUTONOMY_LEVELS[5];
  if (token === 'learn') return AUTONOMY_LEVELS[1];
  if (token === 'task') return AUTONOMY_LEVELS[3];
  return null;
}

export function getCurrentAutonomy(projectRoot) {
  const existing = checkExistingInstallation(projectRoot);
  if (existing.installed) {
    try {
      const cfg = loadProjectConfig(projectRoot);
      if (typeof cfg?.config?.autonomy?.level === 'number') {
        return AUTONOMY_LEVELS.find((a) => a.level === cfg.config.autonomy.level) || AUTONOMY_LEVELS[4];
      }
    } catch { /* ignore */ }
    if (existing.state?.mode === 'learn') return AUTONOMY_LEVELS[1];
    if (existing.state?.gate_mode === 'autopilot') return AUTONOMY_LEVELS[5];
    if (existing.state?.gate_mode === 'task') return AUTONOMY_LEVELS[3];
  }
  return AUTONOMY_LEVELS[4];
}

export function setAutonomyLevel(projectRoot, rawLevel) {
  const target = resolveTargetLevel(rawLevel);
  if (!target) {
    return {
      ok: false,
      error: `Nível inválido: "${rawLevel}". Use 0–6 (ou slug: ${AUTONOMY_LEVELS.map((a) => a.slug).join(', ')}).`,
    };
  }
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    return { ok: false, error: 'O spec-man não está instalado neste projeto.' };
  }

  const cfgPath = join(projectRoot, '.specman', 'config.toml');
  if (existsSync(cfgPath)) {
    let rawCfg = readFileSync(cfgPath, 'utf8');
    if (/^\[autonomy\]/m.test(rawCfg)) {
      rawCfg = updateTomlKey(rawCfg, 'autonomy', 'level', target.level);
    } else {
      rawCfg = `${rawCfg.trimEnd()}\n\n[autonomy]\nlevel = ${target.level}\n`;
    }
    const modeVal = target.level <= 2 ? 'learn' : 'control';
    const gateVal = target.level >= 5 ? 'autopilot' : 'task';
    rawCfg = updateTomlKey(rawCfg, 'mode', 'active', modeVal);
    rawCfg = updateTomlKey(rawCfg, 'gates', 'execution_level', gateVal);
    writeFileAtomic(cfgPath, rawCfg);
  }

  const statePath = join(projectRoot, '.specman', 'state.json');
  if (existsSync(statePath)) {
    const nextState = {
      ...existing.state,
      mode: target.level <= 2 ? 'learn' : 'control',
      gate_mode: target.level >= 5 ? 'autopilot' : 'task',
      autonomy_level: target.level,
    };
    writeJsonAtomic(statePath, nextState);
  }

  return { ok: true, level: target.level, slug: target.slug, label: target.label, summary: target.summary };
}

export default async function autonomyCommand(args = []) {
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());
  const arg = args.find((a) => !a.startsWith('-')) ?? 'status';

  let result;
  if (arg === 'list') {
    const current = getCurrentAutonomy(projectRoot);
    result = { ok: true, current: current.level, levels: AUTONOMY_LEVELS };
  } else if (arg === 'status') {
    const current = getCurrentAutonomy(projectRoot);
    result = { ok: true, ...current };
  } else {
    result = setAutonomyLevel(projectRoot, arg);
  }

  if (!result.ok) process.exitCode = 1;
  if (jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  if (!result.ok) {
    console.error(chalk.red(`\n  ✗ ${result.error}\n`));
    return;
  }

  if (arg === 'list') {
    console.log(chalk.bold('\n  Escala autonomy-level (0–6)\n'));
    for (const item of AUTONOMY_LEVELS) {
      const marker = item.level === result.current ? chalk.green('▸') : ' ';
      console.log(`  ${marker} ${chalk.bold(String(item.level))} ${chalk.cyan(item.slug.padEnd(21))} ${chalk.gray(item.summary)}`);
    }
    console.log('');
  } else if (arg === 'status') {
    console.log(`\n  ${chalk.cyan('Autonomy Level:')} ${chalk.bold(`${result.level} — ${result.slug}`)} (${result.label})`);
    console.log(chalk.gray(`  ${result.summary}\n`));
  } else {
    console.log(chalk.green(`\n  ✓ autonomy-level atualizado para ${result.level} — ${result.slug} (${result.label})`));
    console.log(chalk.gray(`    ${result.summary}\n`));
  }
}
