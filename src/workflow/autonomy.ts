import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AUTONOMY_LEVELS } from '../agents/registry.js';
import type { AutonomyLevelDef } from '../types/specman.js';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadProjectConfig, updateTomlKey } from '../utils/config-loader.js';
import { writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';

export function resolveAutonomyTarget(raw: unknown): AutonomyLevelDef | null {
  const token = String(raw ?? '').trim().toLowerCase();
  if (/^[0-3]$/.test(token)) {
    return AUTONOMY_LEVELS.find((level) => level.level === Number(token)) || null;
  }
  const bySlug = AUTONOMY_LEVELS.find((level) => level.slug === token);
  if (bySlug) return bySlug;
  if (token === 'didatico' || token === 'didático') return AUTONOMY_LEVELS[0];
  if (token === 'supervisionado') return AUTONOMY_LEVELS[1];
  if (token === 'checkpoint' || token === 'check-point') return AUTONOMY_LEVELS[2];
  if (token === 'auto') return AUTONOMY_LEVELS[3];
  return null;
}

function levelFromNumber(value: unknown): AutonomyLevelDef | null {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 3) return null;
  return AUTONOMY_LEVELS.find((level) => level.level === number) || null;
}

export function getCurrentAutonomy(projectRoot: string): AutonomyLevelDef {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) return AUTONOMY_LEVELS[2]!;
  try {
    const config = loadProjectConfig(projectRoot);
    const fromConfig = levelFromNumber(config?.config?.autonomy?.level);
    if (fromConfig) return fromConfig;
  } catch {
    // Uma config quebrada não pode inventar autonomia; tenta o estado abaixo.
  }
  const fromState = levelFromNumber(existing.state?.autonomy_level);
  if (fromState) return fromState;
  if (existing.state?.mode === 'learn') return AUTONOMY_LEVELS[0]!;
  if (existing.state?.gate_mode === 'autopilot') return AUTONOMY_LEVELS[3]!;
  if (existing.state?.gate_mode === 'supervised') return AUTONOMY_LEVELS[1]!;
  return AUTONOMY_LEVELS[2]!;
}

export interface SetAutonomyResult {
  ok: true;
  level: number;
  slug: string;
  label: string;
  summary: string;
  mode: string;
  gate_mode: string;
  previous_level: number;
}

export interface SetAutonomyError {
  ok: false;
  error: string;
}

export function setAutonomyLevel(
  projectRoot: string,
  rawLevel: unknown
): SetAutonomyResult | SetAutonomyError {
  const target = resolveAutonomyTarget(rawLevel);
  if (!target) {
    return {
      ok: false,
      error: `Nível inválido: "${String(rawLevel)}". Use: 0 (learn), 1 (supervised), 2 (checkpoint) ou 3 (autopilot).`,
    };
  }
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    return { ok: false, error: 'O spec-man não está instalado neste projeto.' };
  }

  const current = getCurrentAutonomy(projectRoot).level;
  const storedPrevious = levelFromNumber(existing.state.previous_autonomy_level)?.level;
  const previousLevel =
    target.level === 0
      ? current > 0
        ? current
        : storedPrevious && storedPrevious > 0
          ? storedPrevious
          : 2
      : target.level;

  const modeVal = target.level === 0 ? 'learn' : 'control';
  const gateVal = target.level === 3 ? 'autopilot' : 'task';

  const configPath = join(projectRoot, '.specman', 'config.toml');
  if (existsSync(configPath)) {
    let raw = readFileSync(configPath, 'utf8');
    if (/^\[autonomy\]/m.test(raw)) {
      raw = updateTomlKey(raw, 'autonomy', 'level', target.level);
    } else {
      raw = `${raw.trimEnd()}\n\n[autonomy]\nlevel = ${target.level}\n`;
    }
    raw = updateTomlKey(raw, 'mode', 'active', modeVal);
    raw = updateTomlKey(raw, 'gates', 'execution_level', gateVal);
    writeFileAtomic(configPath, raw);
  }

  const statePath = join(projectRoot, '.specman', 'state.json');
  if (existsSync(statePath)) {
    const nextState: Record<string, unknown> = {
      ...existing.state,
      mode: modeVal,
      learn_mode: modeVal === 'learn',
      gate_mode: gateVal,
      autonomy_level: target.level,
      previous_autonomy_level: previousLevel,
    };
    if (target.level === 0 && !nextState.learn_level) {
      try {
        const config = loadProjectConfig(projectRoot);
        nextState.learn_level = String((config.config.learn?.default_level as string) || 'beginner');
      } catch {
        nextState.learn_level = 'beginner';
      }
    }
    writeJsonAtomic(statePath, nextState);
  }

  return {
    ok: true,
    level: target.level,
    slug: target.slug,
    label: target.label,
    summary: target.summary,
    mode: modeVal,
    gate_mode: gateVal,
    previous_level: previousLevel,
  };
}

export function autonomyLevelForModeSwitch(projectRoot: string, rawTargetMode: unknown): number {
  const token = String(rawTargetMode ?? '').trim().toLowerCase().replace(/^--+/, '');
  if (token === 'learn' || token === 'speclearn' || token === 'spec-learn' || token === 'specman-learn') {
    return 0;
  }
  if (['autopilot', 'auto', 'piloto', 'piloto-automatico', 'piloto-automático', 'piloto_automatico'].includes(token)) {
    return 3;
  }
  if (['supervised', 'supervisioned', 'supervisionado', 'supervisionados'].includes(token)) {
    return 1;
  }
  const current = getCurrentAutonomy(projectRoot);
  if (current.level > 0) return current.level;
  const existing = checkExistingInstallation(projectRoot);
  const previous = levelFromNumber(existing.state?.previous_autonomy_level);
  return previous && previous.level > 0 ? previous.level : 2;
}
