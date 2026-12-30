import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readJsonSafe, writeJsonAtomic } from '../utils/json-safe.js';
import { resolveDemandDir } from '../utils/demand-paths.js';
import { readGatesLogEntries } from '../validator/diff/gates-log.js';
import {
  GATE_BY_NAME,
  PHASE_BY_ID,
  TASK_STAGES,
  WORKFLOW_BY_ID,
  getWorkflow,
  phaseOrder,
  workflowPhaseAfter,
} from './definitions.js';
import type { GateDecision } from '../types/specman.js';
import type {
  FlowHistoryEntry,
  FlowTaskState,
  GateOutcome,
  GateName,
  PhaseId,
  TaskStage,
  WorkflowId,
  WorkflowRun,
  WorkflowDefinition,
} from './types.js';

export const RUN_SCHEMA_VERSION = '1.0.0';
export const RUN_FILE = 'run.json';
export const LEGACY_FLOW_FILE = 'flow-state.json';

export interface EnsureRunOptions {
  workflow?: WorkflowId;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function runStatePath(projectRoot: string, outputFolder: string, demandId: string): string {
  return join(resolveDemandDir(projectRoot, outputFolder, demandId), RUN_FILE);
}

export function legacyFlowStatePath(projectRoot: string, outputFolder: string, demandId: string): string {
  return join(resolveDemandDir(projectRoot, outputFolder, demandId), LEGACY_FLOW_FILE);
}

function isWorkflowId(value: unknown): value is WorkflowId {
  return typeof value === 'string' && value in WORKFLOW_BY_ID;
}

function isTaskStage(value: unknown): value is TaskStage {
  return typeof value === 'string' && (TASK_STAGES as readonly string[]).includes(value);
}

export function phaseForGate(workflow: WorkflowDefinition, gate: GateName): PhaseId | null {
  const target = GATE_BY_NAME[gate]?.advancesTo;
  if (!target) return null;
  return workflowPhaseAfter(workflow, target);
}

function applyGateToPhase(run: WorkflowRun, gateName: GateName): void {
  const workflow = getWorkflow(run.workflow);
  const target = phaseForGate(workflow, gateName);
  if (!target) return;
  if (phaseOrder(target) <= phaseOrder(run.phase)) return;
  run.phase = target;
  run.phase_history.push({
    phase: target,
    at: nowIso(),
    reason: `gate ${gateName}`,
  });
}

function inferWorkflowId(
  projectRoot: string,
  outputFolder: string,
  demandId: string
): WorkflowId {
  const statePath = join(projectRoot, outputFolder, 'state.json');
  if (existsSync(statePath)) {
    try {
      const state = readJsonSafe<Record<string, unknown>>(statePath);
      if (isWorkflowId(state.workflow)) return state.workflow;
      const demandType = String(state.demand_type ?? '');
      if (state.active_demand === demandId) {
        if (demandType === 'bugfix' || demandType === 'hotfix') return 'bugfix';
        if (demandType === 'refactor') return 'refactor';
        if (demandType === 'upgrade') return 'migrate';
        if (demandType === 'ui_tweak') return 'feature';
        if (demandType === 'feature') return 'feature';
      }
    } catch {
      // A damaged project state must not prevent reading a valid run; fall back to artifacts.
    }
  }

  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  if (existsSync(join(demandDir, 'discovery'))) return 'new';
  return 'feature';
}

function newRun(demandId: string, workflowId: WorkflowId): WorkflowRun {
  const workflow = getWorkflow(workflowId);
  const at = nowIso();
  const phase = workflow.phases[0]!;
  return {
    schema_version: RUN_SCHEMA_VERSION,
    demand_id: demandId,
    workflow: workflow.id,
    workflow_version: 1,
    phase,
    status: 'active',
    cycle: workflow.id === 'new' ? 1 : null,
    tasks: {},
    phase_history: [{ phase, at, reason: 'workflow started' }],
    pending_gate: null,
    revision: 1,
    updated_at: at,
  };
}

function migrateTask(taskId: string, raw: unknown): FlowTaskState {
  const source = raw as { stage?: unknown; updated_at?: unknown; role?: unknown; history?: unknown } | null;
  if (!source || !isTaskStage(source.stage)) {
    throw new Error(`flow-state.json inválido para a task ${taskId}: etapa desconhecida.`);
  }
  const history = Array.isArray(source.history) ? source.history : [];
  const migratedHistory: FlowHistoryEntry[] = history
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry) => ({
      stage: entry.stage as TaskStage,
      at: String(entry.at ?? source.updated_at ?? nowIso()),
      actor: String(entry.actor ?? 'legacy'),
      evidence: String(entry.evidence ?? 'migrado do fluxo legado'),
    }));

  const needsCommit =
    ['test', 'review', 'done'].includes(source.stage) &&
    !migratedHistory.some((entry) => entry.stage === 'commit');
  if (needsCommit) {
    const verifyIndex = migratedHistory.findIndex((entry) => entry.stage === 'verify');
    const insertAt = verifyIndex === -1 ? migratedHistory.length : verifyIndex + 1;
    migratedHistory.splice(insertAt, 0, {
      stage: 'commit',
      at: String(source.updated_at ?? nowIso()),
      actor: 'legacy',
      evidence: 'migrado do fluxo legado; commit presumido anterior à etapa atual',
    });
  }
  // O fluxo legado registrava review antes de test. O fluxo canônico usa
  // test antes de review; normaliza os pares adjacentes apenas na migração.
  for (let i = 0; i < migratedHistory.length - 1; i++) {
    if (migratedHistory[i]!.stage === 'review' && migratedHistory[i + 1]!.stage === 'test') {
      const review = migratedHistory[i]!;
      migratedHistory[i] = migratedHistory[i + 1]!;
      migratedHistory[i + 1] = review;
      i++;
    }
  }

  return {
    stage: source.stage,
    updated_at: String(source.updated_at ?? nowIso()),
    ...(typeof source.role === 'string' ? { role: source.role } : {}),
    history: migratedHistory,
  };
}

function readLegacyRun(projectRoot: string, outputFolder: string, demandId: string): WorkflowRun | null {
  const flowPath = legacyFlowStatePath(projectRoot, outputFolder, demandId);
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const hasFlow = existsSync(flowPath);
  const hasGates = existsSync(join(demandDir, 'gates-log.jsonl'));
  if (!hasFlow && !hasGates) return null;

  const workflowId = inferWorkflowId(projectRoot, outputFolder, demandId);
  const workflow = getWorkflow(workflowId);
  const run = newRun(demandId, workflowId);

  if (hasFlow) {
    try {
      const raw = readJsonSafe<{ tasks?: Record<string, unknown> }>(flowPath);
      if (raw?.tasks && typeof raw.tasks === 'object') {
        for (const [taskId, task] of Object.entries(raw.tasks)) {
          run.tasks[taskId] = migrateTask(taskId, task);
        }
      }
    } catch (err) {
      throw new Error(`flow-state.json inválido em ${flowPath}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (hasGates) {
    const gates = readGatesLogEntries(join(demandDir, 'gates-log.jsonl')).entries;
    for (const entry of gates) {
      if (entry.decision !== 'approved' && entry.decision !== 'waived') continue;
      if (entry.gate in GATE_BY_NAME) applyGateToPhase(run, entry.gate as GateName);
    }
  }

  if (run.phase === 'implementation' && Object.keys(run.tasks).length > 0) {
    const allCommitted = Object.values(run.tasks).every(
      (task) => TASK_STAGES.indexOf(task.stage) >= TASK_STAGES.indexOf('commit')
    );
    if (allCommitted) {
      const next = workflowPhaseAfter(workflow, 'verification');
      if (next) {
        run.phase = next;
        run.phase_history.push({ phase: next, at: nowIso(), reason: 'legacy tasks already committed' });
      }
    }
  }

  return run;
}

function validateRun(run: WorkflowRun): WorkflowRun {
  if (!run || typeof run !== 'object') throw new Error('run.json inválido.');
  if (!isWorkflowId(run.workflow)) throw new Error(`run.json: workflow inválido "${String(run.workflow)}".`);
  const workflow = getWorkflow(run.workflow);
  if (!workflow.phases.includes(run.phase)) {
    throw new Error(`run.json: fase "${String(run.phase)}" não pertence ao workflow "${run.workflow}".`);
  }
  if (!run.tasks || typeof run.tasks !== 'object') throw new Error('run.json: tasks ausente.');
  for (const [taskId, task] of Object.entries(run.tasks)) {
    if (!isTaskStage(task?.stage)) {
      throw new Error(`run.json: task ${taskId} com etapa inválida "${String(task?.stage)}".`);
    }
  }
  if (!Array.isArray(run.phase_history)) throw new Error('run.json: phase_history deve ser um array.');
  if (!Number.isInteger(run.revision) || run.revision < 0) throw new Error('run.json: revision inválida.');
  return run;
}

export function readRunState(
  projectRoot: string,
  outputFolder: string,
  demandId: string
): WorkflowRun | null {
  const path = runStatePath(projectRoot, outputFolder, demandId);
  if (!existsSync(path)) return null;
  try {
    return validateRun(readJsonSafe<WorkflowRun>(path));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.startsWith('run.json')) throw err;
    throw new Error(`run.json inválido em ${path}: ${message}`);
  }
}

export function readRunOrLegacy(
  projectRoot: string,
  outputFolder: string,
  demandId: string
): WorkflowRun | null {
  return readRunState(projectRoot, outputFolder, demandId) ?? readLegacyRun(projectRoot, outputFolder, demandId);
}

export function ensureRunState(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  options: EnsureRunOptions = {}
): WorkflowRun {
  const current = readRunState(projectRoot, outputFolder, demandId);
  if (current) return current;

  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  if (!existsSync(demandDir)) {
    throw new Error(`Diretório da demanda não encontrado: ${demandDir}`);
  }

  const legacy = options.workflow ? null : readLegacyRun(projectRoot, outputFolder, demandId);
  const workflowId = options.workflow ?? legacy?.workflow ?? inferWorkflowId(projectRoot, outputFolder, demandId);
  const run = options.workflow
    ? newRun(demandId, workflowId)
    : legacy ?? newRun(demandId, workflowId);
  writeJsonAtomic(runStatePath(projectRoot, outputFolder, demandId), run);
  return run;
}

export function createRunForWorkflow(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  workflow: WorkflowId
): WorkflowRun {
  const run = newRun(demandId, workflow);
  writeJsonAtomic(runStatePath(projectRoot, outputFolder, demandId), run);
  return run;
}

export function writeRunState(
  projectRoot: string,
  outputFolder: string,
  run: WorkflowRun
): WorkflowRun {
  run.updated_at = nowIso();
  run.revision += 1;
  writeJsonAtomic(runStatePath(projectRoot, outputFolder, run.demand_id), run);
  return run;
}

export function updateRunState<T>(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  mutate: (run: WorkflowRun) => T
): T {
  const current = ensureRunState(projectRoot, outputFolder, demandId);
  const next = structuredClone(current);
  const result = mutate(next);
  writeRunState(projectRoot, outputFolder, next);
  return result;
}

export function advanceRunPhase(
  run: WorkflowRun,
  target: PhaseId,
  reason: string
): boolean {
  const workflow = getWorkflow(run.workflow);
  const resolved = workflowPhaseAfter(workflow, target);
  if (!resolved) return false;
  if (phaseOrder(resolved) <= phaseOrder(run.phase)) return false;
  run.phase = resolved;
  run.phase_history.push({ phase: resolved, at: nowIso(), reason });
  return true;
}

export function applyGateOutcomeToRun(
  run: WorkflowRun,
  gateName: GateName,
  decision: GateDecision,
  outcome?: GateOutcome | null
): void {
  if (decision !== 'approved' && decision !== 'waived') return;
  if (gateName === 'discovery_review') {
    if (outcome === 'stop') {
      run.status = 'stopped';
      return;
    }
    if (outcome === 'continue' || outcome === 'pivot') {
      run.cycle = (run.cycle ?? 1) + 1;
    }
    return;
  }
  applyGateToPhase(run, gateName);
}

export function taskAtOrAfterCommit(task: FlowTaskState): boolean {
  return TASK_STAGES.indexOf(task.stage) >= TASK_STAGES.indexOf('commit');
}

export const RUN_PHASE_ORDER = PHASE_BY_ID;
