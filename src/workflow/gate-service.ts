import { join } from 'node:path';
import { readJsonSafe } from '../utils/json-safe.js';
import { readGatesLogEntries } from '../validator/diff/gates-log.js';
import { resolveDemandDir } from '../utils/demand-paths.js';
import { recordGateDecision } from './gate-record.js';
import { readRunState, updateRunState, applyGateOutcomeToRun } from './run.js';
import { assertDiscoveryEvidence, ensureDiscoveryCycleScaffold } from './discovery.js';
import { assertGateAllowedForRun, assertGatePrerequisites } from './gates.js';
import type { GateDecision, GateLogEntry } from '../types/specman.js';
import type { GateName, GateOutcome, WorkflowRun } from './types.js';

export interface HumanGateRequest {
  gateName: GateName;
  decision: GateDecision;
  interactiveConfirmed?: boolean;
  scope?: string[];
  note?: string;
  approvedBy?: string | null;
  cycle?: number | null;
  outcome?: GateOutcome | null;
}

export interface HumanGateResult {
  entry: GateLogEntry & Record<string, unknown>;
  path: string;
  run: WorkflowRun | null;
  cycle?: number;
}

export interface HumanGatePreflightResult {
  outputFolder: string;
  cycle: number | null;
  run: WorkflowRun | null;
}

function readActiveState(projectRoot: string, demandId: string): Record<string, unknown> {
  const statePath = join(projectRoot, '.specman', 'state.json');
  const state = readJsonSafe<Record<string, unknown>>(statePath);
  if (state.active_demand !== demandId) {
    throw new Error(
      `A demanda "${demandId}" não é a demanda ativa desse workspace.`
    );
  }
  return state;
}

interface PreparedHumanGate {
  run: WorkflowRun | null;
  cycle: number | null;
}

function prepareHumanGate(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  request: HumanGateRequest
): PreparedHumanGate {
  const run = readRunState(projectRoot, outputFolder, demandId);
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const existingLog = readGatesLogEntries(join(demandDir, 'gates-log.jsonl')).entries;

  let cycle = request.cycle ?? null;
  if (run && request.gateName === 'discovery_review') {
    if (cycle == null) cycle = run.cycle;
    if (cycle != null && run.cycle != null && cycle !== run.cycle) {
      throw new Error(`O ciclo ${cycle} não é o ciclo atual da descoberta (${run.cycle}).`);
    }
  }

  if (run) {
    assertGateAllowedForRun(run, request.gateName);
    if (request.decision === 'approved' || request.decision === 'waived') {
      assertGatePrerequisites(run, request.gateName, existingLog);
      if (request.gateName === 'product_plan') {
        assertDiscoveryEvidence(projectRoot, outputFolder, demandId, existingLog);
      }
    }
  }

  return { run, cycle };
}

/**
 * Valida um gate humano sem gravar nada. A CLI usa antes de pedir a
 * confirmação digitada, para não coletar uma aprovação que seria bloqueada.
 */
export function preflightHumanGate(
  projectRoot: string,
  demandId: string,
  request: HumanGateRequest
): HumanGatePreflightResult {
  const state = readActiveState(projectRoot, demandId);
  const outputFolder = String(state.output_folder || '.specman');
  const prepared = prepareHumanGate(projectRoot, outputFolder, demandId, request);
  return { outputFolder, cycle: prepared.cycle, run: prepared.run };
}

/**
 * Registra uma decisão humana de gate já confirmada pelo adaptador.
 * O adaptador (CLI com TTY ou comando/UI do DSH) é responsável por obter a
 * confirmação; esta função não pergunta ao usuário. Ela valida o workflow, o
 * ciclo e os pré-requisitos antes de anexar a decisão ao gates-log e atualizar
 * o run.json.
 */
export function recordHumanGate(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  request: HumanGateRequest
): HumanGateResult {
  const state = readActiveState(projectRoot, demandId);
  const prepared = prepareHumanGate(projectRoot, outputFolder, demandId, request);
  const { run, cycle } = prepared;

  const result = recordGateDecision(projectRoot, state, {
    gateName: request.gateName,
    decision: request.decision,
    scope: request.scope ?? [],
    note: request.note ?? '',
    approvedBy: request.approvedBy ?? null,
    interactiveConfirmed: request.interactiveConfirmed ?? false,
    cycle,
    outcome: request.outcome ?? null,
  });

  let nextRun: WorkflowRun | null = run;
  let cycleAfterDecision: number | null = null;
  if (run && request.decision !== 'rejected') {
    updateRunState(projectRoot, outputFolder, demandId, (current) => {
      applyGateOutcomeToRun(
        current,
        request.gateName,
        request.decision,
        (result.entry.outcome as GateOutcome | undefined) ?? null
      );
      cycleAfterDecision = current.cycle;
    });
    nextRun = readRunState(projectRoot, outputFolder, demandId);
  }

  if (
    request.gateName === 'discovery_review' &&
    result.entry.outcome !== 'stop' &&
    request.decision !== 'rejected' &&
    cycleAfterDecision != null
  ) {
    ensureDiscoveryCycleScaffold(projectRoot, outputFolder, demandId, cycleAfterDecision);
  }

  return {
    entry: result.entry,
    path: result.path,
    run: nextRun,
    ...(cycle != null ? { cycle } : {}),
  };
}
