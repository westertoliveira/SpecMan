import { existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { readJsonSafe, writeJsonAtomic } from './json-safe.js';

export function getReviewCyclesPath(projectRoot, demandId, outputFolder = '.specman') {
  return join(projectRoot, outputFolder, 'specs', demandId, 'review-cycles.json');
}

export function loadReviewCycles(projectRoot, demandId, outputFolder = '.specman') {
  const filePath = getReviewCyclesPath(projectRoot, demandId, outputFolder);
  if (!existsSync(filePath)) return { demand_id: demandId, artifacts: {} };
  try {
    const parsed = readJsonSafe(filePath);
    return { demand_id: parsed.demand_id || demandId, artifacts: parsed.artifacts || {} };
  } catch {
    return { demand_id: demandId, artifacts: {} };
  }
}

export function recordReviewCycle(
  projectRoot,
  demandId,
  { artifact, verdict, findings = [], maxCycles = 2, outputFolder = '.specman' } = {}
) {
  const state = loadReviewCycles(projectRoot, demandId, outputFolder);
  const current = state.artifacts[artifact] || { attempts: 0, status: 'pending', history: [] };
  const nextAttempts = current.attempts + 1;
  const normalizedVerdict = String(verdict || '').toUpperCase();
  const escalateToHuman = normalizedVerdict === 'REJECTED' && nextAttempts >= maxCycles;

  const entry = {
    cycle: nextAttempts,
    verdict: normalizedVerdict,
    findings,
    escalated_to_human: escalateToHuman,
    timestamp: new Date().toISOString(),
  };

  state.artifacts[artifact] = {
    attempts: nextAttempts,
    max_cycles: maxCycles,
    status: escalateToHuman ? 'ESCALATED_TO_HUMAN' : normalizedVerdict,
    history: [...current.history, entry],
  };

  const filePath = getReviewCyclesPath(projectRoot, demandId, outputFolder);
  mkdirSync(dirname(filePath), { recursive: true });
  writeJsonAtomic(filePath, state);

  return {
    artifact,
    cycle: nextAttempts,
    maxCycles,
    status: state.artifacts[artifact].status,
    escalateToHuman,
  };
}
