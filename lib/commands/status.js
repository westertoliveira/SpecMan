import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { renderGhost } from '../utils/banner.js';

function renderProgressBar(done, total, width = 20) {
  if (!total) return '[' + '-'.repeat(width) + '] 0%';
  const ratio = Math.min(1, done / total);
  const filled = Math.round(ratio * width);
  const pct = Math.round(ratio * 100);
  return '[' + '#'.repeat(filled) + '-'.repeat(width - filled) + `] ${pct}% (${done}/${total})`;
}

function summarizeBacklog(backlogPath) {
  if (!existsSync(backlogPath)) return null;
  try {
    const data = readJsonSafe(backlogPath);
    let epics = 0;
    let stories = 0;
    let tasks = 0;
    let tasksDone = 0;
    let subtasks = 0;
    let subtasksDone = 0;
    const byStatus = {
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
            if (sub.status === 'done' || sub.status === 'completed' || sub.done === true) {
              subtasksDone++;
            }
          }
        }
      }
    }
    return { epics, stories, tasks, tasksDone, subtasks, subtasksDone, byStatus };
  } catch {
    return null;
  }
}

function readRecentTimeline(timelinePath, limit = 5) {
  if (!existsSync(timelinePath)) return [];
  try {
    const lines = readFileSync(timelinePath, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    return lines.slice(-limit).map((l) => JSON.parse(l));
  } catch {
    return [];
  }
}

export default async function status(args = []) {
  const { default: chalk } = await import('chalk');
  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);

  const agentIdx = args.findIndex((a) => a === '--agent' || a === '-a');
  const rawAgent = agentIdx >= 0 ? args[agentIdx + 1] : args.find((a) => a && !a.startsWith('-'));
  const agentFilter = rawAgent ? rawAgent.toLowerCase().trim() : null;

  console.log(chalk.bold('\n  spec-man: Status do Projeto\n'));

  if (!existing.installed) {
    console.log(chalk.yellow('  O spec-man não está instalado neste projeto.'));
    console.log('  Execute ' + chalk.bold('npx spec-man install') + ' para começar.\n');
    return;
  }

  const s = existing.state;
  const outputFolder = s.output_folder || '_sdd';
  const gateLabels = {
    task: 'task (padrão — pausa após cada tarefa)',
    autopilot: 'autopilot (contínuo até PR final)',
  };

  console.log(`  ${chalk.cyan('Projeto:')}       ${s.project || '(sem nome)'}`);
  console.log(`  ${chalk.cyan('Versão:')}        v${existing.version}`);
  console.log(`  ${chalk.cyan('Harnesses:')}     ${(s.engines ?? []).join(', ') || 'nenhum'}`);
  console.log(`  ${chalk.cyan('Gate ativo:')}    ${chalk.bold(gateLabels[s.gate_mode] ?? s.gate_mode)}`);
  console.log(`  ${chalk.cyan('Git:')}           ${s.git_strategy ?? 'story'}`);
  console.log(`  ${chalk.cyan('Scribber:')}      ${s.tracker?.provider ?? 'auto'} + Board local`);
  console.log(`  ${chalk.cyan('Escavação:')}     ${s.project_excavated ? chalk.green('concluída') : chalk.yellow('pendente (será executada na primeira demanda)')}`);

  if (s.active_demand) {
    const specDir = join(projectRoot, outputFolder, 'specs', s.active_demand);
    const demandDir = existsSync(specDir) ? specDir : join(projectRoot, outputFolder, 'demands', s.active_demand);
    console.log('');
    console.log(chalk.bold(`  Demanda ativa: ${s.active_demand}`));
    const summary = summarizeBacklog(join(demandDir, 'backlog.json'));
    if (summary) {
      const subLabel = summary.subtasks ? ` · ${summary.subtasksDone}/${summary.subtasks} subtask(s)` : '';
      console.log(`  ${chalk.cyan('Estrutura:')}     ${summary.epics} épico(s) · ${summary.stories} história(s) · ${summary.tasks} tarefa(s)${subLabel}`);
      console.log(`  ${chalk.cyan('Progresso:')}     ${renderProgressBar(summary.tasksDone, summary.tasks)}`);
      const b = summary.byStatus;
      console.log(`  ${chalk.cyan('Por status:')}    Backlog(${b.backlog}) · Espec(${b.specification}) · Progresso(${b.in_progress}) · ProntoTeste(${b.ready_for_test}) · QA(${b.in_qa}) · Review(${b.in_review}) · PR(${b.pr_open}) · Concluído(${b.done})${b.blocked ? chalk.red(` · Bloq(${b.blocked})`) : ''}`);

      if (!agentFilter) {
        const backlogData = readJsonSafe(join(demandDir, 'backlog.json'));
        const flatTasks = [];
        for (const epic of backlogData.epics ?? []) {
          for (const story of epic.stories ?? []) {
            for (const task of story.tasks ?? []) flatTasks.push(task);
          }
        }
        const currentTask = flatTasks.find((t) => t.status === 'in_progress') || flatTasks.find((t) => !['done', 'completed'].includes(t.status));
        if (currentTask) {
          console.log(`  ${chalk.cyan('Retomada:')}      ${currentTask.id} — ${currentTask.title} [${currentTask.status}] · Próximo: "/specman" ou "npx spec-man validate --diff"`);
        }
      }

      if (agentFilter) {
        const backlogData = readJsonSafe(join(demandDir, 'backlog.json'));
        const allTasks = [];
        for (const epic of backlogData.epics ?? []) {
          for (const story of epic.stories ?? []) {
            for (const task of story.tasks ?? []) {
              allTasks.push(task);
            }
          }
        }

        const isArchitectReport = ['arquiteto', 'architect', 'martin'].includes(agentFilter);
        if (isArchitectReport) {
          const isSubDone = (st) => st.status === 'done' || st.status === 'completed' || st.done === true;
          const inProgress = allTasks.filter((t) => ['in_progress', 'ready_for_test', 'in_qa', 'in_review'].includes(t.status));
          const remaining = allTasks.filter((t) => !['done', 'completed', 'in_progress', 'ready_for_test', 'in_qa', 'in_review'].includes(t.status));
          const pctTotal = summary.tasks > 0 ? Math.round((summary.tasksDone / summary.tasks) * 100) : 0;

          console.log('');
          console.log(chalk.bold(`  ${renderGhost(chalk, 'sdd-arquiteto')} Report do Arquiteto (Martin) — Desenvolvimento Atual:`));
          console.log(`    ${chalk.cyan('% Concluída:')}    ${renderProgressBar(summary.tasksDone, summary.tasks)} (${pctTotal}%)`);
          console.log(`    ${chalk.cyan('Artefatos:')}      file://${join(demandDir, 'requirements.md')} | file://${join(demandDir, 'design.md')} | file://${join(demandDir, 'tasks.md')}`);

          console.log(`    ${chalk.yellow('Em andamento:')}   ${inProgress.length} tarefa(s)`);
          for (const t of inProgress) {
            const subs = t.subtasks ?? [];
            const doneSubs = subs.filter(isSubDone).length;
            const pct = subs.length > 0 ? Math.round((doneSubs / subs.length) * 100) : 0;
            console.log(`      🟡 ${t.id} — ${t.title} [${t.status}] · ${doneSubs}/${subs.length} subtasks (${pct}%)`);
          }

          console.log(`    ${chalk.gray('O que falta:')}    ${remaining.length} tarefa(s)`);
          for (const t of remaining) {
            const icon = t.status === 'blocked' ? '🔴' : '⏳';
            console.log(`      ${icon} ${t.id} — ${t.title} [${t.status}]`);
          }
        } else {
          const matched = allTasks.filter((task) => {
            const assigned = (task.assigned_agents ?? []).join(' ').toLowerCase();
            const spec = String(task.specialty ?? '').toLowerCase();
            return assigned.includes(agentFilter) || spec.includes(agentFilter);
          });
          console.log('');
          console.log(chalk.bold(`  Visão do agente "${rawAgent}" (${matched.length} tarefa(s)):`));
          if (matched.length === 0) {
            console.log(chalk.gray('    Nenhuma tarefa atribuída a este agente ainda.'));
          } else {
            for (const t of matched) {
              const subs = t.subtasks ?? [];
              const doneSubs = subs.filter((st) => st.status === 'done' || st.status === 'completed' || st.done === true).length;
              const pct = subs.length > 0 ? Math.round((doneSubs / subs.length) * 100) : (t.status === 'done' ? 100 : 0);
              const icon = (t.status === 'done' || t.status === 'ready_for_test' || t.status === 'in_qa' || t.status === 'in_review' || t.status === 'pr_open')
                ? chalk.green('🟢')
                : (t.status === 'in_progress' ? chalk.yellow('🟡') : chalk.gray('⏳'));
              console.log(`    ${icon} ${t.id} — ${t.title} [${t.status}] · ${renderProgressBar(doneSubs, subs.length, 10)} (${pct}%)`);
            }
          }
        }
      }
    } else {
      console.log(chalk.gray('  Backlog ainda não fatiado pelo Planner.'));
    }

    const recent = readRecentTimeline(join(demandDir, 'timeline.jsonl'));
    if (recent.length > 0) {
      console.log('');
      console.log(chalk.bold('  Últimos eventos:'));
      for (const ev of recent) {
        console.log(chalk.gray(`    • [${ev.timestamp ?? '-'}] ${ev.agent ?? 'sdd-flow'}: ${ev.summary ?? ev.event ?? ''}`));
      }
    }
  } else {
    console.log('');
    console.log(chalk.gray('  Nenhuma demanda ativa no momento. Abra seu harness e digite "/specman" para iniciar.'));
  }

  const paused = s.paused_demands ?? [];
  if (paused.length > 0) {
    console.log('');
    console.log(chalk.yellow(`  Demandas pausadas (${paused.length}): ${paused.join(', ')}`));
  }

  console.log('');
}
