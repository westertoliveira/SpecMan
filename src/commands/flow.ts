import { resolve } from 'node:path';
import chalk from 'chalk';
import { checkExistingInstallation } from '../installer/validator.js';
import { TASK_STAGES, nextTaskStage } from '../workflow/definitions.js';
import { advanceTask, validateRunTasks } from '../workflow/engine.js';
import { ensureRunState, readRunOrLegacy } from '../workflow/run.js';
import type {
  FlowHistoryEntry,
  FlowTaskState,
  PhaseId,
  TaskStage,
  WorkflowId,
  WorkflowRun,
} from '../workflow/types.js';

/**
 * Fluxo canônico por task. O estado é persistido no run.json da demanda.
 * A ordem é: explore → plan → build → verify → commit → test → review → done.
 * Review e test pertencem a papéis diferentes do implementador; o motor
 * valida o papel declarado em cada transição.
 */
export const FLOW_STAGES = TASK_STAGES;
export type FlowStage = TaskStage;
export type { FlowHistoryEntry, FlowTaskState };

export interface FlowState {
  demand_id: string;
  workflow?: WorkflowId;
  phase?: PhaseId;
  status?: WorkflowRun['status'];
  tasks: Record<string, FlowTaskState>;
}

export function nextFlowStage(stage: TaskStage): TaskStage | null {
  return nextTaskStage(stage);
}

function toFlowState(run: WorkflowRun): FlowState {
  return {
    demand_id: run.demand_id,
    workflow: run.workflow,
    phase: run.phase,
    status: run.status,
    tasks: run.tasks,
  };
}

export function readFlowState(projectRoot: string, outputFolder: string, demandId: string): FlowState {
  const run = readRunOrLegacy(projectRoot, outputFolder, demandId);
  if (!run) return { demand_id: demandId, tasks: {} };
  return toFlowState(run);
}

export function advanceFlowTask(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  taskId: string,
  targetStage: string,
  { evidence, actor = 'agent' }: { evidence: string; actor?: string }
): { task_id: string; from: TaskStage | null; to: TaskStage; state: FlowState } {
  const result = advanceTask(projectRoot, outputFolder, demandId, taskId, targetStage, {
    evidence,
    actor,
    strictRole: true,
  });
  return {
    task_id: result.task_id,
    from: result.from,
    to: result.to,
    state: toFlowState(result.state),
  };
}

/** Erros de coerência entre o run da demanda e o backlog. */
export function validateFlowState(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  backlogTasks: Array<{ id: string; status?: string }>
): { errors: string[]; warnings: string[]; present: boolean } {
  const run = readRunOrLegacy(projectRoot, outputFolder, demandId);
  if (!run) {
    const warnings = backlogTasks
      .filter((task) => ['done', 'completed'].includes(String(task.status || '').toLowerCase()))
      .map((task) => `Task ${task.id} está done no backlog sem fluxo registrado. Registre as etapas ou trate como legado.`);
    return { errors: [], warnings, present: false };
  }
  const result = validateRunTasks(run, backlogTasks);
  return { errors: result.errors, warnings: result.warnings, present: true };
}

function getFlagValue(args: string[], name: string): string | null {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name) return args[i + 1] ?? null;
    if (args[i].startsWith(`${name}=`)) return args[i].slice(name.length + 1);
  }
  return null;
}

export default async function flow(args: string[] = []): Promise<void> {
  const cwd = resolve(process.cwd());
  const jsonMode = args.includes('--json');
  const positional = args.filter((a, idx) => !a.startsWith('--') && args[idx - 1] !== '--evidence' && args[idx - 1] !== '--actor' && args[idx - 1] !== '--demand');
  const sub = positional[0] || 'status';
  try {
    const existing = checkExistingInstallation(cwd);
    if (!existing?.state) throw new Error('Spec-Man não encontrado neste diretório. Execute "npx @wester.toliveira/spec-man install".');
    const state = existing.state as Record<string, unknown>;
    const outputFolder = String(state.output_folder || '.specman');
    const demandId = getFlagValue(args, '--demand') || (typeof state.active_demand === 'string' ? state.active_demand : '');
    if (!demandId) throw new Error('Nenhuma demanda ativa. Passe --demand <id> ou inicie com "specman start".');

    if (sub === 'status') {
      const run = ensureRunState(cwd, outputFolder, demandId);
      if (jsonMode) {
        console.log(JSON.stringify({
          ok: true,
          demand_id: demandId,
          workflow: run.workflow,
          phase: run.phase,
          stages: FLOW_STAGES,
          tasks: run.tasks,
        }, null, 2));
        return;
      }
      console.log(chalk.cyan.bold(`\n  Fluxo por task — ${demandId}`));
      console.log(chalk.gray(`  Workflow: ${run.workflow} · Fase: ${run.phase}`));
      console.log(chalk.gray(`  Etapas: ${FLOW_STAGES.join(' → ')}`));
      const entries = Object.entries(run.tasks);
      if (entries.length === 0) console.log(chalk.gray('  Nenhuma task registrada ainda (em lite, o brief.md basta).\n'));
      for (const [taskId, task] of entries) {
        const last = task.history[task.history.length - 1];
        console.log(`  ${taskId}  [${task.stage}]  próxima: ${nextFlowStage(task.stage) ?? '—'}  · ${last ? last.evidence : ''}`);
      }
      console.log('');
      return;
    }

    if (sub === 'next') {
      const taskId = positional[1];
      if (!taskId) throw new Error('Uso: specman flow next <taskId>');
      const run = ensureRunState(cwd, outputFolder, demandId);
      const current = run.tasks[taskId]?.stage ?? null;
      const next = current ? nextFlowStage(current) : 'explore';
      if (jsonMode) console.log(JSON.stringify({ ok: true, task_id: taskId, current, next }, null, 2));
      else console.log(`\n  ${taskId}: ${current ?? '(fora do fluxo)'} → próxima etapa: ${next ?? 'concluída'}\n`);
      return;
    }

    if (sub === 'advance') {
      const taskId = positional[1];
      const stage = positional[2];
      const actor = getFlagValue(args, '--actor');
      if (!taskId || !stage) {
        throw new Error(`Uso: specman flow advance <taskId> <${FLOW_STAGES.join('|')}> --actor <papel> --evidence "<evidência>"`);
      }
      if (!actor) {
        throw new Error('Informe --actor com o ID do papel autorizado da etapa (ex.: specman-backend-engineer, specman-qa-engineer, specman-security-reviewer ou specman-product-manager).');
      }
      const result = advanceFlowTask(cwd, outputFolder, demandId, taskId, stage, {
        evidence: getFlagValue(args, '--evidence') || '',
        actor,
      });
      if (jsonMode) {
        console.log(JSON.stringify({
          ok: true,
          demand_id: demandId,
          task_id: result.task_id,
          from: result.from,
          to: result.to,
          phase: result.state.phase,
        }, null, 2));
        return;
      }
      console.log(chalk.green(`\n  ✓ ${result.task_id}: ${result.from ?? '(início)'} → ${result.to} · fase ${result.state.phase ?? '?'}\n`));
      return;
    }

    throw new Error(`Subcomando desconhecido: "${sub}". Use: status | advance | next.`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (jsonMode) console.log(JSON.stringify({ ok: false, error: message }, null, 2));
    else console.error(chalk.red(`\n  ✖ ${message}\n`));
    process.exit(1);
  }
}
