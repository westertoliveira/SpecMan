import { AGENT_REGISTRY } from '../agents/registry.js';
import {
  REQUIRED_STAGES_FOR_DONE,
  STAGE_OWNERS,
  TASK_STAGES,
  WORKFLOW_BY_ID,
  nextTaskStage,
  phaseOrder,
  workflowPhaseAfter,
} from './definitions.js';
import { ensureRunState, updateRunState } from './run.js';
import type {
  FlowTaskState,
  PhaseId,
  TaskStage,
  WorkflowRun,
} from './types.js';

const KNOWN_ROLE_IDS = new Set(AGENT_REGISTRY.map((agent) => agent.id));

export function isKnownRole(value: string): boolean {
  return KNOWN_ROLE_IDS.has(value);
}

export interface TransitionTaskOptions {
  evidence: string;
  actor?: string;
  strictRole?: boolean;
}

export interface TransitionTaskResult {
  task_id: string;
  from: TaskStage | null;
  to: TaskStage;
  state: WorkflowRun;
}

export interface RunValidationResult {
  errors: string[];
  warnings: string[];
  present: boolean;
}

function requireRoleForStage(stage: TaskStage): readonly string[] {
  return STAGE_OWNERS[stage];
}

function maybeAdvanceImplementationPhase(run: WorkflowRun): boolean {
  if (run.phase !== 'implementation') return false;
  const tasks = Object.values(run.tasks);
  if (tasks.length === 0) return false;
  const commitIndex = TASK_STAGES.indexOf('commit');
  if (!tasks.every((task) => TASK_STAGES.indexOf(task.stage) >= commitIndex)) return false;
  const workflow = WORKFLOW_BY_ID[run.workflow];
  const target = workflowPhaseAfter(workflow, 'verification');
  if (!target || phaseOrder(target) <= phaseOrder(run.phase)) return false;
  run.phase = target;
  run.phase_history.push({
    phase: target,
    at: new Date().toISOString(),
    reason: 'all tasks committed',
  });
  return true;
}

export function advanceTask(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  taskId: string,
  targetStage: string,
  options: TransitionTaskOptions
): TransitionTaskResult {
  if (!(TASK_STAGES as readonly string[]).includes(targetStage)) {
    throw new Error(`Etapa inválida "${targetStage}". Use: ${TASK_STAGES.join(' | ')}.`);
  }
  const to = targetStage as TaskStage;
  const cleanEvidence = String(options.evidence || '').trim();
  if (!cleanEvidence) {
    throw new Error('Evidência obrigatória para avançar uma etapa do fluxo.');
  }
  const actor = String(options.actor ?? 'agent');
  const strictRole = options.strictRole ?? true;

  return updateRunState(projectRoot, outputFolder, demandId, (run) => {
    const current = run.tasks[taskId];
    const from = current?.stage ?? null;
    if (!current && to !== 'explore') {
      throw new Error(`Task ${taskId} ainda não entrou no fluxo. Comece por "explore" (somente leitura).`);
    }
    if (current) {
      const fromIndex = TASK_STAGES.indexOf(current.stage);
      const toIndex = TASK_STAGES.indexOf(to);
      if (toIndex > fromIndex + 1) {
        throw new Error(
          `Não pule etapas: ${taskId} está em "${current.stage}"; próxima etapa é "${nextTaskStage(current.stage) ?? '—'}", não "${to}".`
        );
      }
      if (toIndex === fromIndex) {
        throw new Error(
          `Task ${taskId} já está em "${to}". Avance para "${nextTaskStage(to) ?? '—'}" ou volte com evidência de retrabalho.`
        );
      }
    }

    if (strictRole) {
      const allowed = requireRoleForStage(to);
      if (!allowed.includes(actor)) {
        throw new Error(
          `Papel "${actor}" não pode avançar ${taskId} para "${to}". Papéis permitidos: ${allowed.join(', ')}.`
        );
      }
    }

    if (to === 'done') {
      const history = current?.history ?? [];
      const present = new Set(history.map((entry) => entry.stage));
      const missing = REQUIRED_STAGES_FOR_DONE.filter((stage) => !present.has(stage));
      if (missing.length > 0) {
        throw new Error(
          `Task ${taskId} não pode ficar done sem evidência de ${missing.join(', ')}.`
        );
      }
    }

    const now = new Date().toISOString();
    const nextTask: FlowTaskState = {
      stage: to,
      updated_at: now,
      role: strictRole && isKnownRole(actor) ? actor : current?.role,
      history: [
        ...(current?.history ?? []),
        { stage: to, at: now, actor, evidence: cleanEvidence },
      ],
    };
    run.tasks[taskId] = nextTask;
    maybeAdvanceImplementationPhase(run);
    return { task_id: taskId, from, to, state: run };
  });
}

export function advanceRunPhase(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  target: PhaseId,
  reason: string
): WorkflowRun {
  return updateRunState(projectRoot, outputFolder, demandId, (run) => {
    const workflow = WORKFLOW_BY_ID[run.workflow];
    const resolved = workflowPhaseAfter(workflow, target);
    if (!resolved) throw new Error(`A fase "${target}" não faz parte do workflow "${run.workflow}".`);
    if (phaseOrder(resolved) <= phaseOrder(run.phase)) {
      throw new Error(`A fase "${run.phase}" já está no mesmo ponto ou depois de "${resolved}".`);
    }
    run.phase = resolved;
    run.phase_history.push({ phase: resolved, at: new Date().toISOString(), reason });
    return run;
  });
}

export function readRunForDemand(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  options: { create?: boolean } = {}
): WorkflowRun | null {
  if (options.create) return ensureRunState(projectRoot, outputFolder, demandId);
  return ensureRunState(projectRoot, outputFolder, demandId);
}

export function validateRunTasks(
  run: WorkflowRun,
  backlogTasks: Array<{ id: string; status?: string }>
): RunValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const [taskId, task] of Object.entries(run.tasks)) {
    if (!(TASK_STAGES as readonly string[]).includes(task.stage)) {
      errors.push(`fluxo: task ${taskId} com etapa inválida "${String(task.stage)}".`);
      continue;
    }
    for (const entry of task.history ?? []) {
      if (!(TASK_STAGES as readonly string[]).includes(entry.stage) || !entry.evidence?.trim()) {
        errors.push(`fluxo: task ${taskId} tem histórico sem etapa válida/evidência.`);
        break;
      }
    }
    if (task.stage === 'done') {
      const stages = new Set(task.history?.map((entry) => entry.stage) ?? []);
      const missing = REQUIRED_STAGES_FOR_DONE.filter((stage) => !stages.has(stage));
      if (missing.length > 0) {
        errors.push(`fluxo: task ${taskId} está done sem evidência de ${missing.join(', ')}.`);
      }
    }
  }

  for (const task of backlogTasks) {
    const status = String(task.status || '').toLowerCase();
    if (status === 'done' || status === 'completed') {
      const flow = run.tasks[task.id];
      if (!flow) {
        warnings.push(
          `Task ${task.id} está done no backlog sem fluxo registrado. Registre as etapas ou trate como legado.`
        );
      } else if (flow.stage !== 'done') {
        errors.push(`Task ${task.id} está done no backlog, mas no fluxo está em "${flow.stage}".`);
      }
    }
  }

  return { errors, warnings, present: true };
}
