import { existsSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { resolveDemandDir, resolveDemandRelativePath } from '../utils/demand-paths.js';
import { readJsonSafe, writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';
import { readGatesLog } from '../validator/diff-checks.js';
import { loadReviewCycles } from '../utils/review-cycles.js';
import { FLOW_STAGES, readFlowState } from './flow.js';

export interface AgentPerformanceMetric {
  actor: string;
  transitions: number;
  tasks_touched: number;
  tasks_done: number;
  rework_transitions: number;
  first_pass_pct: number | null;
}

export interface StageBottleneckMetric {
  stage: string;
  avg_duration_ms: number | null;
  total_duration_ms: number;
  samples: number;
  rework_entries: number;
}

export interface DemandMetricsReport {
  ok: true;
  demand_id: string;
  generated_at: string;
  productivity: {
    tasks_total: number;
    tasks_done: number;
    tasks_in_progress: number;
    tasks_blocked: number;
    completion_pct: number;
    avg_cycle_time_ms: number | null;
    median_cycle_time_ms: number | null;
  };
  rework: {
    regressions_count: number;
    review_attempts_total: number;
    review_avg_cycles: number | null;
    review_escalations: number;
    gates_total: number;
    gates_approved: number;
    gates_rejected: number;
    first_pass_gate_pct: number | null;
  };
  bottlenecks: {
    slowest_stage: string | null;
    stages: StageBottleneckMetric[];
  };
  agents: AgentPerformanceMetric[];
  written_files: string[];
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

function formatDuration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return 'n/a';
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`;
  if (ms < 3_600_000) return `${(ms / 60_000).toFixed(1)}m`;
  return `${(ms / 3_600_000).toFixed(1)}h`;
}

export function computeDemandMetrics(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  { write = false }: { write?: boolean } = {}
): DemandMetricsReport {
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const relDir = resolveDemandRelativePath(projectRoot, outputFolder, demandId);

  const backlogPath = join(demandDir, 'backlog.json');
  let tasksTotal = 0;
  let tasksDone = 0;
  let tasksInProgress = 0;
  let tasksBlocked = 0;
  if (existsSync(backlogPath)) {
    try {
      const backlog = readJsonSafe<{
        epics?: Array<{ stories?: Array<{ tasks?: Array<{ status?: string }> }> }>;
      }>(backlogPath);
      for (const epic of backlog.epics ?? []) {
        for (const story of epic.stories ?? []) {
          for (const t of story.tasks ?? []) {
            tasksTotal++;
            const st = String(t.status || 'backlog').toLowerCase();
            if (st === 'done' || st === 'completed') tasksDone++;
            else if (st === 'blocked') tasksBlocked++;
            else if (['in_progress', 'ready_for_test', 'in_qa', 'in_review', 'pr_open'].includes(st)) {
              tasksInProgress++;
            }
          }
        }
      }
    } catch { /* ignore invalid backlog */ }
  }

  let flowTasks: Record<string, { stage: string; history: Array<{ stage: string; at: string; actor: string }> }> = {};
  try {
    flowTasks = readFlowState(projectRoot, outputFolder, demandId).tasks;
  } catch { /* ignore invalid flow state */ }

  const cycleTimes: number[] = [];
  let regressionsCount = 0;
  const stageStats = new Map<string, { total: number; samples: number; rework: number }>();
  for (const s of FLOW_STAGES) stageStats.set(s, { total: 0, samples: 0, rework: 0 });

  const actorMap = new Map<string, {
    transitions: number;
    tasks: Set<string>;
    doneTasks: Set<string>;
    rework: number;
  }>();

  for (const [taskId, task] of Object.entries(flowTasks)) {
    const history = task.history ?? [];
    if (history.length === 0) continue;

    const firstAt = Date.parse(history[0].at);
    const doneEntry = [...history].reverse().find((h) => h.stage === 'done');
    if (doneEntry && Number.isFinite(firstAt)) {
      const doneAt = Date.parse(doneEntry.at);
      if (Number.isFinite(doneAt) && doneAt >= firstAt) {
        cycleTimes.push(doneAt - firstAt);
      }
    }

    let prevIdx = -1;
    let prevAt: number | null = null;
    for (const h of history) {
      const idx = FLOW_STAGES.indexOf(h.stage as (typeof FLOW_STAGES)[number]);
      const at = Date.parse(h.at);
      const isRegression = prevIdx !== -1 && idx !== -1 && idx < prevIdx;
      if (isRegression) {
        regressionsCount++;
        const st = stageStats.get(h.stage);
        if (st) st.rework++;
      }

      if (prevIdx !== -1 && prevAt !== null && Number.isFinite(at) && at >= prevAt) {
        const prevStage = FLOW_STAGES[prevIdx];
        const st = stageStats.get(prevStage);
        if (st) {
          st.total += at - prevAt;
          st.samples++;
        }
      }

      const actorName = String(h.actor || 'agent');
      const actor = actorMap.get(actorName) ?? {
        transitions: 0,
        tasks: new Set<string>(),
        doneTasks: new Set<string>(),
        rework: 0,
      };
      actor.transitions++;
      actor.tasks.add(taskId);
      if (h.stage === 'done') actor.doneTasks.add(taskId);
      if (isRegression) actor.rework++;
      actorMap.set(actorName, actor);

      prevIdx = idx;
      prevAt = Number.isFinite(at) ? at : null;
    }
  }

  const reviewState = loadReviewCycles(projectRoot, demandId, outputFolder);
  const reviewArtifacts = Object.values(reviewState.artifacts ?? {});
  const reviewAttemptsTotal = reviewArtifacts.reduce((acc, a) => acc + (a.attempts || 0), 0);
  const reviewEscalations = reviewArtifacts.filter((a) => a.status === 'ESCALATED_TO_HUMAN').length;
  const reviewAvgCycles = reviewArtifacts.length > 0
    ? Number((reviewAttemptsTotal / reviewArtifacts.length).toFixed(2))
    : null;

  const gates = readGatesLog(join(demandDir, 'gates-log.jsonl')).entries;
  const byGate = new Map<string, typeof gates>();
  let gatesRejected = 0;
  for (const g of gates) {
    const list = byGate.get(g.gate) ?? [];
    list.push(g);
    byGate.set(g.gate, list);
    if (g.decision === 'rejected') gatesRejected++;
  }
  let gatesApproved = 0;
  let firstPassGates = 0;
  for (const list of byGate.values()) {
    if (list.some((e) => e.decision === 'approved')) {
      gatesApproved++;
      if (!list.some((e) => e.decision === 'rejected')) firstPassGates++;
    }
  }

  const stages: StageBottleneckMetric[] = FLOW_STAGES.map((stage) => {
    const st = stageStats.get(stage)!;
    return {
      stage,
      avg_duration_ms: st.samples > 0 ? Math.round(st.total / st.samples) : null,
      total_duration_ms: st.total,
      samples: st.samples,
      rework_entries: st.rework,
    };
  });

  const timedStages = stages.filter((s) => s.avg_duration_ms !== null);
  const slowestStage = timedStages.length > 0
    ? timedStages.reduce((a, b) => ((b.avg_duration_ms ?? 0) > (a.avg_duration_ms ?? 0) ? b : a)).stage
    : null;

  const agents: AgentPerformanceMetric[] = [...actorMap.entries()]
    .map(([actor, stat]) => {
      const firstPassPct = stat.transitions > 0
        ? Math.round(((stat.transitions - stat.rework) / stat.transitions) * 100)
        : null;
      return {
        actor,
        transitions: stat.transitions,
        tasks_touched: stat.tasks.size,
        tasks_done: stat.doneTasks.size,
        rework_transitions: stat.rework,
        first_pass_pct: firstPassPct,
      };
    })
    .sort((a, b) => b.transitions - a.transitions);

  const avgCycle = cycleTimes.length > 0
    ? Math.round(cycleTimes.reduce((a, b) => a + b, 0) / cycleTimes.length)
    : null;

  const report: DemandMetricsReport = {
    ok: true,
    demand_id: demandId,
    generated_at: new Date().toISOString(),
    productivity: {
      tasks_total: tasksTotal,
      tasks_done: tasksDone,
      tasks_in_progress: tasksInProgress,
      tasks_blocked: tasksBlocked,
      completion_pct: tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0,
      avg_cycle_time_ms: avgCycle,
      median_cycle_time_ms: median(cycleTimes),
    },
    rework: {
      regressions_count: regressionsCount,
      review_attempts_total: reviewAttemptsTotal,
      review_avg_cycles: reviewAvgCycles,
      review_escalations: reviewEscalations,
      gates_total: gates.length,
      gates_approved: gatesApproved,
      gates_rejected: gatesRejected,
      first_pass_gate_pct: gatesApproved > 0 ? Math.round((firstPassGates / gatesApproved) * 100) : null,
    },
    bottlenecks: {
      slowest_stage: slowestStage,
      stages,
    },
    agents,
    written_files: [],
  };

  if (write && existsSync(demandDir)) {
    const jsonPath = join(demandDir, 'metrics.json');
    const mdPath = join(demandDir, 'metrics.md');
    writeJsonAtomic(jsonPath, report);
    writeFileAtomic(mdPath, renderMetricsMarkdown(report));
    report.written_files = [`${relDir}/metrics.json`, `${relDir}/metrics.md`];
  }

  return report;
}

function renderMetricsMarkdown(report: DemandMetricsReport): string {
  const p = report.productivity;
  const r = report.rework;
  const lines = [
    `# Métricas de Entrega e Agentes — ${report.demand_id}`,
    '',
    `> Gerado por \`specman metrics\` em ${report.generated_at}`,
    '',
    '## Produtividade',
    `- **Tasks:** ${p.tasks_done}/${p.tasks_total} concluída(s) (${p.completion_pct}%) · Em andamento: ${p.tasks_in_progress} · Bloqueadas: ${p.tasks_blocked}`,
    `- **Cycle time:** média ${formatDuration(p.avg_cycle_time_ms)} · mediana ${formatDuration(p.median_cycle_time_ms)}`,
    '',
    '## Retrabalho & Qualidade',
    `- **Transições regressivas (` + '`flow-state`' + `):** ${r.regressions_count}`,
    `- **Ciclos de review:** ${r.review_attempts_total} (média: ${r.review_avg_cycles ?? 'n/a'} · escalações humanas: ${r.review_escalations})`,
    `- **Gates:** ${r.gates_approved} aprovado(s) · ${r.gates_rejected} rejeitado(s) · first-pass: ${r.first_pass_gate_pct !== null ? `${r.first_pass_gate_pct}%` : 'n/a'}`,
    '',
    '## Gargalos por Etapa',
    `- **Etapa mais lenta:** ${report.bottlenecks.slowest_stage ?? 'n/a'}`,
    '| Etapa | Tempo médio | Amostras | Retrabalhos |',
    '| :--- | :---: | :---: | :---: |',
    ...report.bottlenecks.stages.map(
      (s) => `| \`${s.stage}\` | ${formatDuration(s.avg_duration_ms)} | ${s.samples} | ${s.rework_entries} |`
    ),
    '',
    '## Desempenho dos Agentes (`actor`)',
    '| Agente | Transições | Tasks | Concluídas | Retrabalho | First-pass |',
    '| :--- | :---: | :---: | :---: | :---: | :---: |',
    ...(report.agents.length > 0
      ? report.agents.map(
          (a) => `| \`${a.actor}\` | ${a.transitions} | ${a.tasks_touched} | ${a.tasks_done} | ${a.rework_transitions} | ${a.first_pass_pct !== null ? `${a.first_pass_pct}%` : 'n/a'} |`
        )
      : ['| *(Sem registros em flow-state.json ainda)* | — | — | — | — | — |']),
    '',
  ];
  return lines.join('\n');
}

function getFlagValue(args: string[], name: string): string | null {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name) return args[i + 1] ?? null;
    if (args[i].startsWith(`${name}=`)) return args[i].slice(name.length + 1);
  }
  return null;
}

export default async function metricsCommand(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const write = args.includes('--write');
  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    const err = 'O spec-man não está instalado neste projeto.';
    if (jsonOutput) console.log(JSON.stringify({ ok: false, error: err }, null, 2));
    else console.error(`\n  ✗ ${err}\n`);
    process.exitCode = 1;
    return;
  }

  const outputFolder = String(existing.state.output_folder || '.specman');
  const demandId = getFlagValue(args, '--demand') || (typeof existing.state.active_demand === 'string' ? existing.state.active_demand : null);
  if (!demandId) {
    const err = 'Nenhuma demanda ativa. Passe --demand <id> ou inicie com "specman start".';
    if (jsonOutput) console.log(JSON.stringify({ ok: false, error: err }, null, 2));
    else console.error(`\n  ✗ ${err}\n`);
    process.exitCode = 1;
    return;
  }

  const report = computeDemandMetrics(projectRoot, outputFolder, demandId, { write });
  if (jsonOutput) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  console.log(chalk.bold(`\n  spec-man: Métricas (${report.demand_id})\n`));
  console.log(`  ${chalk.cyan('Produtividade:')} ${report.productivity.tasks_done}/${report.productivity.tasks_total} tasks (${report.productivity.completion_pct}%) · cycle médio: ${formatDuration(report.productivity.avg_cycle_time_ms)}`);
  console.log(`  ${chalk.cyan('Retrabalho:')}    regressões=${report.rework.regressions_count} · review_ciclos=${report.rework.review_attempts_total} · rejeições_gate=${report.rework.gates_rejected}`);
  console.log(`  ${chalk.cyan('Gargalo:')}       ${report.bottlenecks.slowest_stage ?? 'sem amostras suficientes'}`);
  if (report.written_files.length > 0) {
    console.log(chalk.gray(`\n  ✓ Gerado em: ${report.written_files.join(' e ')}`));
  }
  console.log('');
}
