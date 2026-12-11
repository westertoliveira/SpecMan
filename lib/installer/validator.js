import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { readJsonSafe } from '../utils/json-safe.js';

export const VALID_GATE_MODES = ['task', 'autopilot'];

export function normalizeGateMode(input) {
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
  return VALID_GATE_MODES.includes(clean) ? clean : null;
}

export function checkExistingInstallation(projectRoot) {
  const sddDir = join(projectRoot, '.sdd-flow');
  const statePath = join(sddDir, 'state.json');
  const versionPath = join(sddDir, 'version');

  if (!existsSync(sddDir) || !existsSync(statePath)) {
    return { installed: false, version: null, state: null };
  }

  try {
    const state = readJsonSafe(statePath);
    const version = existsSync(versionPath)
      ? readFileSync(versionPath, 'utf8').trim()
      : (state.version ?? '0.0.0');
    return { installed: true, version, state };
  } catch {
    return { installed: false, version: null, state: null };
  }
}
