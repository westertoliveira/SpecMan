import { existsSync } from 'fs';
import { join, resolve } from 'path';
import chalk from 'chalk';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe, writeJsonAtomic } from '../utils/json-safe.js';
import { resolveDemandDir } from '../utils/demand-paths.js';

/**
 * Estado/evidência do fluxo por task.
 *
 * Quem coordena é o Orchestrator (skill + registry + HANDOFF_PACKET); esta CLI
 * não é um runtime de agentes. Ela só registra, de forma determinística, em que
 * etapa cada task está e qual evidência sustentou cada avanço:
 * explore → plan → build → verify → review → test → done.
 * Sem pular etapa; voltar (retrabalho) é permitido com evidência/motivo.
 * Em lite o uso é opcional (1 task no brief.md); o validate só cobra coerência
 * quando flow-state.json existe ou quando uma task do backlog está "done".
 */
export const FLOW_STAGES = ['explore', 'plan', 'build', 'verify', 'review', 'test', 'done'] as const;
export type FlowStage = (typeof FLOW_STAGES)[number];

export interface FlowHistoryEntry {
  stage: FlowStage;
  at: string;
  actor: string;
  evidence: string;
}
export interface FlowTaskState {
  stage: FlowStage;
  updated_at: string;
  history: FlowHistoryEntry[];
}
export interface FlowState {
  demand_id: string;
  tasks: Record<string, FlowTaskState>;
}

export function flowStatePath(projectRoot: string, outputFolder: string, demandId: string): string {
  return join(resolveDemandDir(projectRoot, outputFolder, demandId), 'flow-state.json');
}

export function readFlowState(projectRoot: string, outputFolder: string, demandId: string): FlowState {
  const path = flowStatePath(projectRoot, outputFolder, demandId);
  if (!existsSync(path)) return { demand_id: demandId, tasks: {} };
  const raw = readJsonSafe<FlowState>(path);
  if (!raw || typeof raw !== 'object' || typeof raw.tasks !== 'object' || raw.tasks === null) {
    throw new Error(`flow-state.json inválido em ${path}. Corrija ou remova o arquivo.`);
  }
  return { demand_id: demandId, tasks: raw.tasks };
}

export function nextFlowStage(stage: FlowStage): FlowStage | null {
  const idx = FLOW_STAGES.indexOf(stage);
  return idx >= 0 && idx < FLOW_STAGES.length - 1 ? FLOW_STAGES[idx + 1] : null;
}

export function advanceFlowTask(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  taskId: string,
  targetStage: string,
  { evidence, actor = 'agent' }: { evidence: string; actor?: string }
): { task_id: string; from: FlowStage | null; to: FlowStage; state: FlowState } {
  if (!(FLOW_STAGES as readonly string[]).includes(targetStage)) {
    throw new Error(`Etapa inválida "${targetStage}". Use: ${FLOW_STAGES.join(' | ')}.`);
  }
  const to = targetStage as FlowStage;
  const cleanEvidence = String(evidence || '').trim();
  if (!cleanEvidence) {
    throw new Error('Evidência obrigatória: passe --evidence "<comando/artefato/resultado>" (ex.: "npm test: 64 pass").');
  }
  const state = readFlowState(projectRoot, outputFolder, demandId);
  const current = state.tasks[taskId];
  const from = current?.stage ?? null;
  if (!current && to !== 'explore') {
    throw new Error(`Task ${taskId} ainda não entrou no fluxo. Comece por "explore" (somente leitura).`);
  }
  if (current) {
    const fromIdx = FLOW_STAGES.indexOf(current.stage);
    const toIdx = FLOW_STAGES.indexOf(to);
    if (toIdx > fromIdx + 1) {
      throw new Error(
        `Não pule etapas: ${taskId} está em "${current.stage}"; próxima etapa é "${nextFlowStage(current.stage)}", não "${to}".`
      );
    }
    if (toIdx === fromIdx) {
      throw new Error(`Task ${taskId} já está em "${to}". Avance para "${nextFlowStage(to) ?? '—'}" ou volte com evidência de retrabalho.`);
    }
  }
  const now = new Date().toISOString();
  const entry: FlowHistoryEntry = { stage: to, at: now, actor, evidence: cleanEvidence };
  state.tasks[taskId] = {
    stage: to,
    updated_at: now,
    history: [...(current?.history ?? []), entry],
  };
  writeJsonAtomic(flowStatePath(projectRoot, outputFolder, demandId), state);
  return { task_id: taskId, from, to, state };
}

/** Erros de coerência entre backlog e flow-state (usado pelo validate). */
export function validateFlowState(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  backlogTasks: Array<{ id: string; status?: string }>
): { errors: string[]; warnings: string[]; present: boolean } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const path = flowStatePath(projectRoot, outputFolder, demandId);
  const present = existsSync(path);
  let state: FlowState | null = null;
  if (present) {
    try {
      state = readFlowState(projectRoot, outputFolder, demandId);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
      return { errors, warnings, present };
    }
    for (const [taskId, task] of Object.entries(state.tasks)) {
      if (!(FLOW_STAGES as readonly string[]).includes(task.stage)) {
        errors.push(`flow-state: task ${taskId} com etapa inválida "${String(task.stage)}".`);
        continue;
      }
      let lastIdx = -1;
      for (const h of task.history ?? []) {
        const idx = FLOW_STAGES.indexOf(h.stage);
        if (idx === -1 || !h.evidence?.trim()) {
          errors.push(`flow-state: task ${taskId} tem histórico sem etapa válida/evidência.`);
          break;
        }
        if (idx > lastIdx + 1 && lastIdx !== -1) {
          errors.push(`flow-state: task ${taskId} pulou etapa no histórico (${FLOW_STAGES[lastIdx]} → ${h.stage}).`);
          break;
        }
        lastIdx = idx;
      }
      if (task.stage === 'done') {
        const stages = new Set((task.history ?? []).map((h) => h.stage));
        if (!stages.has('test') || !stages.has('review')) {
          errors.push(`flow-state: task ${taskId} está done sem evidência de test e review.`);
        }
      }
    }
  }
  for (const task of backlogTasks) {
    const status = String(task.status || '').toLowerCase();
    if (status === 'done' || status === 'completed') {
      const flow = state?.tasks[task.id];
      if (!flow) {
        warnings.push(
          `Task ${task.id} está done no backlog sem flow-state (explore→…→review). Registre com "specman flow advance ${task.id} explore --evidence ..." ou trate como legado.`
        );
      } else if (flow.stage !== 'done') {
        errors.push(`Task ${task.id} está done no backlog, mas no fluxo está em "${flow.stage}".`);
      }
    }
  }
  return { errors, warnings, present };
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
      const flowState = readFlowState(cwd, outputFolder, demandId);
      if (jsonMode) {
        console.log(JSON.stringify({ ok: true, demand_id: demandId, stages: FLOW_STAGES, tasks: flowState.tasks }, null, 2));
        return;
      }
      console.log(chalk.cyan.bold(`\n  Fluxo por task — ${demandId}`));
      console.log(chalk.gray(`  Etapas: ${FLOW_STAGES.join(' → ')}`));
      const entries = Object.entries(flowState.tasks);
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
      const flowState = readFlowState(cwd, outputFolder, demandId);
      const current = flowState.tasks[taskId]?.stage ?? null;
      const next = current ? nextFlowStage(current) : 'explore';
      if (jsonMode) console.log(JSON.stringify({ ok: true, task_id: taskId, current, next }, null, 2));
      else console.log(`\n  ${taskId}: ${current ?? '(fora do fluxo)'} → próxima etapa: ${next ?? 'concluída'}\n`);
      return;
    }

    if (sub === 'advance') {
      const taskId = positional[1];
      const stage = positional[2];
      if (!taskId || !stage) throw new Error('Uso: specman flow advance <taskId> <explore|plan|build|verify|review|test|done> --evidence "<evidência>"');
      const result = advanceFlowTask(cwd, outputFolder, demandId, taskId, stage, {
        evidence: getFlagValue(args, '--evidence') || '',
        actor: getFlagValue(args, '--actor') || 'agent',
      });
      if (jsonMode) {
        console.log(JSON.stringify({ ok: true, demand_id: demandId, task_id: result.task_id, from: result.from, to: result.to }, null, 2));
        return;
      }
      console.log(chalk.green(`\n  ✓ ${result.task_id}: ${result.from ?? '(início)'} → ${result.to}\n`));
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
