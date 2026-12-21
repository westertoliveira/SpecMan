import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { readJsonSafe } from '../utils/json-safe.js';

export const VALID_GATE_MODES = ['task', 'autopilot'] as const;
export type ValidGateMode = (typeof VALID_GATE_MODES)[number];

export interface InstallationCheckResult {
  installed: boolean;
  version: string | null;
  state: Record<string, unknown> | null;
}

export function normalizeGateMode(input: unknown): ValidGateMode | null {
  if (!input) return null;
  const clean = String(input).trim().toLowerCase();
  if (clean === 'task' || clean === 'tasks' || clean === 'tarefa' || clean === 'tarefas') {
    return 'task';
  }
  if (
    clean === 'autopilot' ||
    clean === 'task-autopilot' ||
    clean === 'piloto-automatico' ||
    clean === 'piloto-automático' ||
    clean === 'piloto_automatico' ||
    clean === 'piloto' ||
    clean === 'auto' ||
    clean === 'wave' ||
    clean === 'onda' ||
    clean === 'history' ||
    clean === 'story' ||
    clean === 'historia' ||
    clean === 'história' ||
    clean === 'epic' ||
    clean === 'epico' ||
    clean === 'épico'
  ) {
    return 'autopilot';
  }
  return (VALID_GATE_MODES as readonly string[]).includes(clean) ? (clean as ValidGateMode) : null;
}

export function checkExistingInstallation(projectRoot: string): InstallationCheckResult {
  const sddDir = join(projectRoot, '.specman');
  const statePath = join(sddDir, 'state.json');
  const versionPath = join(sddDir, 'version');

  if (!existsSync(sddDir) || !existsSync(statePath)) {
    return { installed: false, version: null, state: null };
  }

  try {
    const state = readJsonSafe<Record<string, unknown>>(statePath);
    const version = existsSync(versionPath)
      ? readFileSync(versionPath, 'utf8').trim()
      : String(state.version ?? '0.0.0');
    return { installed: true, version, state };
  } catch {
    return { installed: false, version: null, state: null };
  }
}
