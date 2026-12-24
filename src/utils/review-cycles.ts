import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { readJsonSafe, writeJsonAtomic } from './json-safe.js';
import { resolveDemandDir } from './demand-paths.js';

export interface ReviewCycleHistoryEntry {
  cycle: number;
  verdict: string;
  findings: string[];
  escalated_to_human: boolean;
  timestamp: string;
}

export interface ReviewCycleArtifactState {
  attempts: number;
  max_cycles?: number;
  status: string;
  history: ReviewCycleHistoryEntry[];
}

export interface ReviewCyclesState {
  demand_id: string;
  artifacts: Record<string, ReviewCycleArtifactState>;
}

export interface RecordReviewCycleOptions {
  artifact: string;
  verdict: string;
  findings?: string[];
  maxCycles?: number;
  outputFolder?: string;
}

export interface RecordReviewCycleResult {
  artifact: string;
  cycle: number;
  maxCycles: number;
  status: string;
  escalateToHuman: boolean;
}

export function getReviewCyclesPath(
  projectRoot: string,
  demandId: string,
  outputFolder = '.specman'
): string {
  return join(resolveDemandDir(projectRoot, outputFolder, demandId), 'review-cycles.json');
}

export function loadReviewCycles(
  projectRoot: string,
  demandId: string,
  outputFolder = '.specman'
): ReviewCyclesState {
  const filePath = getReviewCyclesPath(projectRoot, demandId, outputFolder);
  if (!existsSync(filePath)) return { demand_id: demandId, artifacts: {} };
  try {
    const parsed = readJsonSafe<Partial<ReviewCyclesState>>(filePath);
    return { demand_id: parsed.demand_id || demandId, artifacts: parsed.artifacts || {} };
  } catch {
    return { demand_id: demandId, artifacts: {} };
  }
}

export function recordReviewCycle(
  projectRoot: string,
  demandId: string,
  { artifact, verdict, findings = [], maxCycles = 2, outputFolder = '.specman' }: RecordReviewCycleOptions
): RecordReviewCycleResult {
  const state = loadReviewCycles(projectRoot, demandId, outputFolder);
  const current: ReviewCycleArtifactState = state.artifacts[artifact] || {
    attempts: 0,
    status: 'pending',
    history: [],
  };
  const nextAttempts = current.attempts + 1;
  const normalizedVerdict = String(verdict || '').toUpperCase();
  const escalateToHuman = normalizedVerdict === 'REJECTED' && nextAttempts >= maxCycles;

  const entry: ReviewCycleHistoryEntry = {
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
