import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { execFileSync } from 'child_process';
import type { ChalkInstance } from 'chalk';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { resolveDemandDir } from '../utils/demand-paths.js';
import { AGENT_GHOSTS, renderGhost } from '../utils/banner.js';
import { scanMappedModules } from './modules.js';
import { getKnowledgeStatus } from './kb.js';
import { readGatesLog } from '../validator/diff-checks.js';
import { loadProjectConfig } from '../utils/config-loader.js';
import { AUTONOMY_LEVELS } from '../agents/registry.js';
import type { AutonomyLevelDef, GateLogEntry } from '../types/specman.js';

interface SubtaskLike {
  id?: string;
  title?: string;
  status?: string;
  done?: boolean;
}

interface TaskLike {
  id: string;
  title: string;
  status?: string;
  specialty?: string;
  assigned_agents?: string[];
  files_scope?: string[];
  subtasks?: SubtaskLike[];
}

interface BacklogData {
  epics?: Array<{
    id: string;
    title: string;
    stories?: Array<{
      id: string;
      title: string;
      tasks?: TaskLike[];
    }>;
  }>;
}

interface DiffStatItem {
  file: string;
  added: number | null;
  removed: number | null;
  untracked: boolean;
}

function computeFlowSignals(projectRoot: string, outputFolder: string, demandId: string | null) {
  let pendingKb = 0;
  try {
    pendingKb = getKnowledgeStatus(projectRoot, outputFolder).pendingCount || 0;
  } catch { /* ignore */ }
  const gates: GateLogEntry[] = [];
  if (demandId) {
    const logPath = join(resolveDemandDir(projectRoot, outputFolder, demandId), 'gates-log.jsonl');
    const parsed = readGatesLog(logPath);
    gates.push(...(parsed.entries || []));
  }
  const byGate = new Map<string, GateLogEntry[]>();
  let rejections = 0;
  for (const g of gates) {
    const list = byGate.get(g.gate) || [];
    list.push(g);
    byGate.set(g.gate, list);
    if (g.decision === 'rejected') rejections++;
  }
  let approvedGates = 0;
  let firstPassGates = 0;
  for (const list of byGate.values()) {
    const hasApproval = list.some((e) => e.decision === 'approved');
    if (hasApproval) {
      approvedGates++;
      if (!list.some((e) => e.decision === 'rejected')) firstPassGates++;
    }
  }
  const firstPassPct = approvedGates > 0 ? Math.round((firstPassGates / approvedGates) * 100) : null;
  return {
    gates_total: gates.length,
    gates_approved: approvedGates,
    gates_rejected: rejections,
    first_pass_acceptance_pct: firstPassPct,
    pending_kb_proposals: pendingKb,
  };
}

function resolveAutonomyLevel(projectRoot: string, state: Record<string, unknown>): AutonomyLevelDef {
  try {
    const cfg = loadProjectConfig(projectRoot);
    const lvl = cfg?.config?.autonomy?.level;
    if (typeof lvl === 'number') {
      return AUTONOMY_LEVELS.find((a) => a.level === lvl) || AUTONOMY_LEVELS[2];
    }
  } catch { /* ignore */ }
  if (state?.mode === 'learn') return AUTONOMY_LEVELS[0];
  if (state?.gate_mode === 'autopilot') return AUTONOMY_LEVELS[3];
  if (state?.gate_mode === 'supervised') return AUTONOMY_LEVELS[1];
  return AUTONOMY_LEVELS[2];
}

const AGENT_ALIASES: Record<string, string> = {
  orchestrator: 'specman',
  orquestrador: 'specman',
  architect: 'specman-architect',
  arquiteto: 'specman-architect',
  designer: 'specman-product-designer',
  planner: 'specman-planner',
  planejador: 'specman-planner',
  backend: 'specman-backend-engineer',
  'backend-dev': 'specman-backend-engineer',
  'backend-developer': 'specman-backend-engineer',
  frontend: 'specman-frontend-engineer',
  'frontend-dev': 'specman-frontend-engineer',
  'frontend-developer': 'specman-frontend-engineer',
  qa: 'specman-qa-engineer',
  reviewer: 'specman-security-reviewer',
  ops: 'specman-release-ops',
  mentor: 'specman-mentor',
  learn: 'specman-mentor',
};

function renderProgressBar(done: number, total: number, width = 20): string {
  if (!total) return '[' + '-'.repeat(width) + '] 0%';
  const ratio = Math.min(1, done / total);
  const filled = Math.round(ratio * width);
  const pct = Math.round(ratio * 100);
  return '[' + '#'.repeat(filled) + '-'.repeat(width - filled) + `] ${pct}% (${done}/${total})`;
}

function isDoneStatus(st: string | undefined): boolean {
  return st === 'done' || st === 'completed';
}

function isSubDone(sub: SubtaskLike | undefined): boolean {
  return sub?.status === 'done' || sub?.status === 'completed' || sub?.done === true;
}

function checkGlyph(chalk: ChalkInstance, status: string | undefined): string {
  if (isDoneStatus(status)) return chalk.green('[x]');
  if (status === 'in_progress' || status === 'ready_for_test' || status === 'in_qa' || status === 'in_review') {
    return chalk.yellow('[~]');
  }
  if (status === 'blocked') return chalk.red('[!]');
  return chalk.gray('[ ]');
}

function summarizeBacklog(backlogPath: string) {
  if (!existsSync(backlogPath)) return null;
  try {
    const data = readJsonSafe<BacklogData>(backlogPath);
    let epics = 0;
    let stories = 0;
    let tasks = 0;
    let tasksDone = 0;
    let subtasks = 0;
    let subtasksDone = 0;
    const byStatus: Record<string, number> = {
      backlog: 0,
      specification: 0,
      in_progress: 0,
      ready_for_test: 0,
      in_qa: 0,
      in_review: 0,
      pr_open: 0,
      done: 0,
      blocked: 0,
    };

    for (const epic of data.epics ?? []) {
      epics++;
      for (const story of epic.stories ?? []) {
        stories++;
        for (const task of story.tasks ?? []) {
          tasks++;
          const st = task.status === 'completed' ? 'done' : (task.status === 'pending' ? 'backlog' : (task.status || 'backlog'));
          if (st in byStatus) byStatus[st]++;
          else byStatus.backlog++;
          if (st === 'done') tasksDone++;
          for (const sub of task.subtasks ?? []) {
            subtasks++;
            if (isSubDone(sub)) subtasksDone++;
          }
        }
      }
    }
    return { epics, stories, tasks, tasksDone, subtasks, subtasksDone, byStatus, data };
  } catch {
    return null;
  }
}

function readRecentTimeline(timelinePath: string, limit = 5): Array<Record<string, unknown>> {
  if (!existsSync(timelinePath)) return [];
  try {
    const lines = readFileSync(timelinePath, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    return lines.slice(-limit).map((l) => JSON.parse(l) as Record<string, unknown>);
  } catch {
    return [];
  }
}

function readGitDiffStat(projectRoot: string, scopeFilters: string[] | null = null): DiffStatItem[] | null {
  try {
    const numstat = execFileSync('git', ['diff', '--numstat', 'HEAD'], {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();

    const untracked = execFileSync('git', ['ls-files', '--others', '--exclude-standard'], {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();

    const files: DiffStatItem[] = [];
    const seen = new Set<string>();

    for (const line of numstat.split('\n').filter(Boolean)) {
      const [added, removed, ...pathParts] = line.split('\t');
      const file = pathParts.join('\t');
      if (!file) continue;
      seen.add(file);
      files.push({ file, added: added === '-' ? 0 : Number(added), removed: removed === '-' ? 0 : Number(removed), untracked: false });
    }

    const isMetaFile = (f: string): boolean =>
      f.startsWith('.specman/') ||
      f.startsWith('.agents/skills/') ||
      f.startsWith('.claude/skills/') ||
      f.startsWith('.gemini/skills/') ||
      f.startsWith('.opencode/skills/');

    for (const file of untracked.split('\n').filter(Boolean)) {
      if (seen.has(file) || isMetaFile(file)) continue;
      files.push({ file, added: null, removed: null, untracked: true });
    }

    if (scopeFilters && scopeFilters.length > 0) {
      const normalized = scopeFilters.map((s) => s.replace(/^\.?\//, '').replace(/\*+$/, ''));
      const filtered = files.filter((entry) =>
        normalized.some((prefix) => prefix && entry.file.startsWith(prefix))
      );
      return filtered.length > 0 ? filtered : files;
    }

    return files;
  } catch {
    return null;
  }
}

function printChangedFiles(chalk: ChalkInstance, projectRoot: string, scopeFilters: string[] | null = null): void {
  const diffFiles = readGitDiffStat(projectRoot, scopeFilters);
  console.log('');
  console.log(chalk.bold('  Arquivos alterados (diff):'));
  if (!diffFiles) {
    console.log(chalk.gray('    (repositório Git não detectado ou sem commit inicial para diff)'));
    return;
  }
  if (diffFiles.length === 0) {
    console.log(chalk.gray('    Nenhuma alteração pendente no working tree.'));
    return;
  }
  let totalAdd = 0;
  let totalDel = 0;
  for (const item of diffFiles.slice(0, 20)) {
    if (item.untracked) {
      console.log(`    ${chalk.cyan('+')} ${item.file} ${chalk.gray('(novo arquivo)')}`);
    } else {
      totalAdd += item.added ?? 0;
      totalDel += item.removed ?? 0;
      console.log(`    ${chalk.green(`+${item.added}`)} ${chalk.red(`-${item.removed}`)}  ${item.file}`);
    }
  }
  if (diffFiles.length > 20) {
    console.log(chalk.gray(`    ... e mais ${diffFiles.length - 20} arquivo(s).`));
  }
  console.log(chalk.gray(`    Total: ${diffFiles.length} arquivo(s) (+${totalAdd} / -${totalDel})`));
}

function printFullHierarchy(chalk: ChalkInstance, backlogData: BacklogData): void {
  console.log('');
  console.log(chalk.bold('  Checklist completo (Épicos → Histórias → Tasks → Subtasks):'));
  for (const epic of backlogData.epics ?? []) {
    const epicTasks = (epic.stories ?? []).flatMap((st) => st.tasks ?? []);
    const epicDone = epicTasks.length > 0 && epicTasks.every((t) => isDoneStatus(t.status));
    const epicCheck = epicDone ? chalk.green('[x]') : (epicTasks.some((t) => t.status === 'in_progress') ? chalk.yellow('[~]') : chalk.gray('[ ]'));
    console.log(`  ${epicCheck} ${chalk.bold(`Épico ${epic.id}`)} — ${epic.title}`);

    for (const story of epic.stories ?? []) {
      const stTasks = story.tasks ?? [];
      const storyDone = stTasks.length > 0 && stTasks.every((t) => isDoneStatus(t.status));
      const storyCheck = storyDone ? chalk.green('[x]') : (stTasks.some((t) => t.status === 'in_progress') ? chalk.yellow('[~]') : chalk.gray('[ ]'));
      console.log(`    ${storyCheck} ${chalk.cyan(`História ${story.id}`)} — ${story.title}`);

      for (const task of stTasks) {
        const subs = task.subtasks ?? [];
        const doneSubs = subs.filter(isSubDone).length;
        const subBadge = subs.length ? chalk.gray(` (${doneSubs}/${subs.length} subtasks)`) : '';
        const specBadge = task.specialty ? chalk.gray(` · ${task.specialty}`) : '';
        console.log(`      ${checkGlyph(chalk, task.status)} ${chalk.bold(task.id)} — ${task.title} ${chalk.gray(`[${task.status || 'backlog'}]`)}${specBadge}${subBadge}`);

        for (const sub of subs) {
          const subCheck = isSubDone(sub) ? chalk.green('[x]') : chalk.gray('[ ]');
          console.log(`        ${subCheck} ${chalk.gray(sub.id || '')} ${sub.title ?? ''}`);
        }
      }
    }
  }
}

function printDelivered(chalk: ChalkInstance, tasks: TaskLike[]): void {
  const delivered = tasks.filter((t) => isDoneStatus(t.status) || t.status === 'pr_open');
  console.log('');
  console.log(chalk.bold(`  O que foi entregue (${delivered.length}/${tasks.length} task(s)):`));
  if (delivered.length === 0) {
    console.log(chalk.gray('    Nenhuma task concluída ainda.'));
    return;
  }
  for (const t of delivered) {
    const scope = (t.files_scope ?? []).length ? chalk.gray(` · escopo: ${(t.files_scope ?? []).join(', ')}`) : '';
    console.log(`    ${chalk.green('✅')} ${chalk.bold(t.id)} — ${t.title}${scope}`);
  }
}

export default async function status(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);

  const agentIdx = args.findIndex((a) => a === '--agent' || a === '-a');
  const rawAgent = agentIdx >= 0 ? args[agentIdx + 1] : args.find((a) => a && !a.startsWith('-'));
  const agentFilter = rawAgent ? rawAgent.toLowerCase().trim() : null;

  if (jsonOutput) {
    if (!existing.installed || !existing.state) {
      console.log(JSON.stringify({ ok: false, installed: false, error: 'O spec-man não está instalado neste projeto.' }, null, 2));
      process.exitCode = 1;
      return;
    }
    const s = existing.state;
    const outputFolder = String(s.output_folder || '.specman');
    const activeDemand = typeof s.active_demand === 'string' ? s.active_demand : null;
    const mappedMods = scanMappedModules(projectRoot, outputFolder);
    let demandPayload = null;
    if (activeDemand) {
      const demandDir = resolveDemandDir(projectRoot, outputFolder, activeDemand);
      const summary = summarizeBacklog(join(demandDir, 'backlog.json'));
      const recent = readRecentTimeline(join(demandDir, 'timeline.jsonl'));
      demandPayload = {
        id: activeDemand,
        summary: summary
          ? {
              epics: summary.epics,
              stories: summary.stories,
              tasks: summary.tasks,
              tasks_done: summary.tasksDone,
              subtasks: summary.subtasks,
              subtasks_done: summary.subtasksDone,
              by_status: summary.byStatus,
            }
          : null,
        recent_timeline: recent,
      };
    }
    const autonomy = resolveAutonomyLevel(projectRoot, s);
    const flowSignals = computeFlowSignals(projectRoot, outputFolder, activeDemand);
    console.log(JSON.stringify({
      ok: true,
      installed: true,
      version: existing.version,
      schema_version: s.schema_version ?? null,
      mode: s.mode ?? 'control',
      autonomy_level: autonomy.level,
      autonomy_slug: autonomy.slug,
      project: s.project || null,
      engines: s.engines ?? [],
      gate_mode: s.gate_mode ?? 'task',
      git_strategy: s.git_strategy ?? 'story',
      tracker: s.tracker ?? null,
      project_excavated: Boolean(s.project_excavated),
      mapped_modules: mappedMods.modules.length,
      stale_modules: mappedMods.staleCount,
      active_demand: demandPayload,
      paused_demands: s.paused_demands ?? [],
      flow_signals: flowSignals,
      changed_files: readGitDiffStat(projectRoot) ?? [],
    }, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');

  console.log(chalk.bold('\n  spec-man: Status do Projeto\n'));

  if (!existing.installed || !existing.state) {
    console.log(chalk.yellow('  O spec-man não está instalado neste projeto.'));
    console.log('  Execute ' + chalk.bold('npx @wester.toliveira/spec-man install') + ' para começar.\n');
    return;
  }

  const s = existing.state;
  const outputFolder = String(s.output_folder || '.specman');
  const activeDemand = typeof s.active_demand === 'string' ? s.active_demand : null;
  const gateLabels: Record<string, string> = {
    task: 'task (pausa após cada tarefa)',
    autopilot: 'autopilot (contínuo até PR final)',
  };

  const autonomy = resolveAutonomyLevel(projectRoot, s);
  const flowSignals = computeFlowSignals(projectRoot, outputFolder, activeDemand);
  const modeStr = String(s.mode ?? 'control');
  const modeDisplay = modeStr === 'learn'
    ? chalk.hex('#10b981').bold('learn (SpecLearn)')
    : chalk.cyan.bold(`${modeStr === 'learn' ? 'learn' : 'control'} (SpecMan)` );
  const tracker = (s.tracker && typeof s.tracker === 'object' ? s.tracker : {}) as Record<string, unknown>;
  const gateModeStr = String(s.gate_mode ?? 'task');

  console.log(`  ${chalk.cyan('Projeto:')}       ${String(s.project || '(sem nome)')}`);
  console.log(`  ${chalk.cyan('Versão:')}        v${existing.version}`);
  console.log(`  ${chalk.cyan('Modo ativo:')}    ${modeDisplay}`);
  console.log(`  ${chalk.cyan('Autonomia:')}     ${chalk.bold(`Level ${autonomy.level} — ${autonomy.slug}`)} ${chalk.gray(`(${autonomy.label})`)}`);
  console.log(`  ${chalk.cyan('Harnesses:')}     ${((s.engines as string[] | undefined) ?? []).join(', ') || 'nenhum'}`);
  console.log(`  ${chalk.cyan('Gate ativo:')}    ${chalk.bold(gateLabels[gateModeStr] ?? gateModeStr)}`);
  console.log(`  ${chalk.cyan('Git:')}           ${String(s.git_strategy ?? 'story')}`);
  console.log(`  ${chalk.cyan('Tracker:')}       ${String(tracker.provider ?? 'auto')} + Board local`);
  console.log(`  ${chalk.cyan('Flow Signals:')}  gates=${flowSignals.gates_approved}/${flowSignals.gates_total} · first-pass=${flowSignals.first_pass_acceptance_pct !== null ? `${flowSignals.first_pass_acceptance_pct}%` : 'n/a'} · rejeições=${flowSignals.gates_rejected} · kb pendentes=${flowSignals.pending_kb_proposals}`);
  console.log(`  ${chalk.cyan('Escavação:')}     ${s.project_excavated ? chalk.green('concluída') : chalk.yellow('pendente (será executada na primeira demanda)')}`);

  if (activeDemand) {
    const demandDir = resolveDemandDir(projectRoot, outputFolder, activeDemand);
    console.log('');
    console.log(chalk.bold(`  Demanda ativa: ${activeDemand}`));
    const summary = summarizeBacklog(join(demandDir, 'backlog.json'));
    if (summary) {
      const subLabel = summary.subtasks ? ` · ${summary.subtasksDone}/${summary.subtasks} subtask(s)` : '';
      console.log(`  ${chalk.cyan('Estrutura:')}     ${summary.epics} épico(s) · ${summary.stories} história(s) · ${summary.tasks} tarefa(s)${subLabel}`);
      console.log(`  ${chalk.cyan('Progresso:')}     ${renderProgressBar(summary.tasksDone, summary.tasks)}`);
      const b = summary.byStatus;
      console.log(`  ${chalk.cyan('Por status:')}    Backlog(${b.backlog}) · Espec(${b.specification}) · Progresso(${b.in_progress}) · ProntoTeste(${b.ready_for_test}) · QA(${b.in_qa}) · Review(${b.in_review}) · PR(${b.pr_open}) · Concluído(${b.done})${b.blocked ? chalk.red(` · Bloq(${b.blocked})`) : ''}`);

      const backlogData = summary.data;
      const allTasks: TaskLike[] = [];
      for (const epic of backlogData.epics ?? []) {
        for (const story of epic.stories ?? []) {
          for (const task of story.tasks ?? []) {
            allTasks.push(task);
          }
        }
      }

      const resolvedAgentId = agentFilter ? (AGENT_ALIASES[agentFilter] ?? agentFilter) : 'specman-architect';
      const isArchitectReport = !agentFilter || resolvedAgentId === 'specman-architect';

      if (isArchitectReport) {
        const inProgress = allTasks.filter((t) => ['in_progress', 'ready_for_test', 'in_qa', 'in_review'].includes(t.status ?? ''));
        const remaining = allTasks.filter((t) => !['done', 'completed', 'in_progress', 'ready_for_test', 'in_qa', 'in_review'].includes(t.status ?? ''));
        const pctTotal = summary.tasks > 0 ? Math.round((summary.tasksDone / summary.tasks) * 100) : 0;

        console.log('');
        console.log(chalk.bold(`  ${renderGhost(chalk, 'specman-architect')} Report do Architect — Situação Atual:`));
        console.log(`    ${chalk.cyan('% Concluída:')}    ${renderProgressBar(summary.tasksDone, summary.tasks)} (${pctTotal}%)`);
        console.log(`    ${chalk.cyan('Artefatos:')}      file://${join(demandDir, 'requirements.md')} | file://${join(demandDir, 'design.md')} | file://${join(demandDir, 'tasks.md')}`);

        if (inProgress.length > 0) {
          console.log(`    ${chalk.yellow('Em andamento:')}   ${inProgress.length} tarefa(s)`);
          for (const t of inProgress) {
            const subs = t.subtasks ?? [];
            const doneSubs = subs.filter(isSubDone).length;
            const pct = subs.length > 0 ? Math.round((doneSubs / subs.length) * 100) : 0;
            console.log(`      🟡 ${t.id} — ${t.title} [${t.status}] · ${doneSubs}/${subs.length} subtasks (${pct}%)`);
          }
        }

        if (remaining.length > 0) {
          console.log(`    ${chalk.gray('Próximas:')}       ${remaining.length} tarefa(s)`);
          for (const t of remaining.slice(0, 5)) {
            const icon = t.status === 'blocked' ? '🔴' : '⏳';
            console.log(`      ${icon} ${t.id} — ${t.title} [${t.status || 'backlog'}]`);
          }
        }

        printFullHierarchy(chalk, backlogData);
        printDelivered(chalk, allTasks);
        printChangedFiles(chalk, projectRoot);
      } else {
        const agentMeta = AGENT_GHOSTS[resolvedAgentId];
        const searchTerms = new Set([agentFilter, resolvedAgentId]);
        if (agentMeta?.persona) searchTerms.add(agentMeta.persona.toLowerCase());
        if (agentMeta?.role) searchTerms.add(agentMeta.role.toLowerCase());
        for (const [alias, target] of Object.entries(AGENT_ALIASES)) {
          if (target === resolvedAgentId) searchTerms.add(alias);
        }

        const matched = allTasks.filter((task) => {
          const haystack = [
            ...(task.assigned_agents ?? []),
            String(task.specialty ?? ''),
            String(task.title ?? ''),
          ].join(' ').toLowerCase();
          return [...searchTerms].some((term) => term && haystack.includes(term));
        });

        const heading = agentMeta
          ? `${renderGhost(chalk, resolvedAgentId)} Report de ${agentMeta.persona} (${agentMeta.role}) — ${matched.length} tarefa(s):`
          : `Visão do agente "${rawAgent}" (${matched.length} tarefa(s)):`;

        console.log('');
        console.log(chalk.bold(`  ${heading}`));
        if (matched.length === 0) {
          console.log(chalk.gray('    Nenhuma tarefa atribuída a este agente ainda.'));
        } else {
          for (const t of matched) {
            const subs = t.subtasks ?? [];
            const doneSubs = subs.filter(isSubDone).length;
            const pct = subs.length > 0 ? Math.round((doneSubs / subs.length) * 100) : (isDoneStatus(t.status) ? 100 : 0);
            console.log(`    ${checkGlyph(chalk, t.status)} ${chalk.bold(t.id)} — ${t.title} [${t.status || 'backlog'}] · ${renderProgressBar(doneSubs, subs.length, 10)} (${pct}%)`);
            for (const sub of subs) {
              const subCheck = isSubDone(sub) ? chalk.green('[x]') : chalk.gray('[ ]');
              console.log(`      ${subCheck} ${chalk.gray(sub.id || '')} ${sub.title ?? ''}`);
            }
          }
          printDelivered(chalk, matched);
          const agentScope = matched.flatMap((t) => t.files_scope ?? []);
          printChangedFiles(chalk, projectRoot, agentScope);
        }
      }
    } else {
      console.log(chalk.gray('  Backlog ainda não fatiado pelo Planner.'));
      printChangedFiles(chalk, projectRoot);
    }

    const recent = readRecentTimeline(join(demandDir, 'timeline.jsonl'));
    if (recent.length > 0) {
      console.log('');
      console.log(chalk.bold('  Últimos eventos:'));
      for (const ev of recent) {
        console.log(chalk.gray(`    • [${String(ev.timestamp ?? '-')}] ${String(ev.agent ?? 'spec-man')}: ${String(ev.summary ?? ev.event ?? '')}`));
      }
    }
  } else {
    console.log('');
    console.log(chalk.gray('  Nenhuma demanda ativa no momento. Abra seu harness e digite "/specman" para iniciar.'));
  }

  const paused = (s.paused_demands as string[] | undefined) ?? [];
  if (paused.length > 0) {
    console.log('');
    console.log(chalk.yellow(`  Demandas pausadas (${paused.length}): ${paused.join(', ')}`));
  }

  console.log('');
}
