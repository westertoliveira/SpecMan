import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { AUTONOMY_LEVELS } from '../agents/registry.js';
import type { AutonomyLevelDef } from '../types/specman.js';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadProjectConfig, updateTomlKey } from '../utils/config-loader.js';
import { writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';

function resolveTargetLevel(raw: unknown): AutonomyLevelDef | null {
  const token = String(raw ?? '').trim().toLowerCase();
  if (/^[0-6]$/.test(token)) {
    return AUTONOMY_LEVELS.find((a) => a.level === Number(token)) || null;
  }
  const bySlug = AUTONOMY_LEVELS.find((a) => a.slug === token);
  if (bySlug) return bySlug;
  if (token === 'control' || token === 'supervisioned' || token === 'lite' || token === 'control') {
    return AUTONOMY_LEVELS[4];
  }
  if (token === 'autopilot' || token === 'auto') return AUTONOMY_LEVELS[5];
  if (token === 'learn') return AUTONOMY_LEVELS[1];
  if (token === 'task') return AUTONOMY_LEVELS[3];
  return null;
}

export function getCurrentAutonomy(projectRoot: string): AutonomyLevelDef {
  const existing = checkExistingInstallation(projectRoot);
  if (existing.installed) {
    try {
      const cfg = loadProjectConfig(projectRoot);
      const level = cfg?.config?.autonomy?.level;
      if (typeof level === 'number') {
        return AUTONOMY_LEVELS.find((a) => a.level === level) || AUTONOMY_LEVELS[4];
      }
    } catch { /* ignore */ }
    if (existing.state?.mode === 'learn') return AUTONOMY_LEVELS[1];
    if (existing.state?.gate_mode === 'autopilot') return AUTONOMY_LEVELS[5];
    if (existing.state?.gate_mode === 'task') return AUTONOMY_LEVELS[3];
  }
  return AUTONOMY_LEVELS[4];
}

export function setAutonomyLevel(projectRoot: string, rawLevel: unknown):
  | { ok: true; level: number; slug: string; label: string; summary: string; mode: string }
  | { ok: false; error: string } {
  const target = resolveTargetLevel(rawLevel);
  if (!target) {
    return {
      ok: false,
      error: `Nível inválido: "${String(rawLevel)}". Use: 0–6 (aliases legados: lite, control, autopilot, learn).`,
    };
  }
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    return { ok: false, error: 'O spec-man não está instalado neste projeto.' };
  }

  const modeVal = target.level <= 2 ? 'learn' : 'control';
  const gateVal = target.level >= 5 ? 'autopilot' : 'task';

  const cfgPath = join(projectRoot, '.specman', 'config.toml');
  if (existsSync(cfgPath)) {
    let rawCfg = readFileSync(cfgPath, 'utf8');
    if (/^\[autonomy\]/m.test(rawCfg)) {
      rawCfg = updateTomlKey(rawCfg, 'autonomy', 'level', target.level);
    } else {
      rawCfg = `${rawCfg.trimEnd()}\n\n[autonomy]\nlevel = ${target.level}\n`;
    }
    rawCfg = updateTomlKey(rawCfg, 'mode', 'active', modeVal);
    rawCfg = updateTomlKey(rawCfg, 'gates', 'execution_level', gateVal);
    writeFileAtomic(cfgPath, rawCfg);
  }

  const statePath = join(projectRoot, '.specman', 'state.json');
  if (existsSync(statePath)) {
    const nextState = {
      ...existing.state,
      mode: modeVal,
      learn_mode: modeVal === 'learn',
      gate_mode: gateVal,
      autonomy_level: target.level,
    };
    writeJsonAtomic(statePath, nextState);
  }

  return { ok: true, level: target.level, slug: target.slug, label: target.label, summary: target.summary, mode: modeVal };
}

export default async function autonomyCommand(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());
  const arg = args.find((a) => !a.startsWith('-')) ?? 'status';

  let result: Record<string, unknown>;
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
    console.error(chalk.red(`\n  ✗ ${String(result.error)}\n`));
    return;
  }

  if (arg === 'list') {
    console.log(chalk.bold('\n  Modos (control | learn) & Escala de Autonomia\n'));
    for (const item of AUTONOMY_LEVELS) {
      const marker = item.level === result.current ? chalk.green('▸') : ' ';
      console.log(`  ${marker} ${chalk.bold(String(item.level))} ${chalk.cyan(item.slug.padEnd(21))} ${chalk.gray(item.summary)}`);
    }
    console.log('');
  } else if (arg === 'status') {
    console.log(`\n  ${chalk.cyan('Autonomy Level:')} ${chalk.bold(`${String(result.level)} — ${String(result.slug)}`)} (${String(result.label)})`);
    console.log(chalk.gray(`  ${String(result.summary)}\n`));
  } else {
    console.log(chalk.green(`\n  ✓ Modo/autonomia atualizado para ${String(result.mode)} (nível ${String(result.level)} — ${String(result.slug)})`));
    console.log(chalk.gray(`    ${String(result.summary)}\n`));
  }
}
