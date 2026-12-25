import { existsSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';
import {
  getDemandsRoot,
  getLegacyDemandsRoot,
  resolveDemandDir,
  resolveDemandRelativePath,
} from '../utils/demand-paths.js';

interface TaskStats {
  total: number;
  done: number;
  inProgress: number;
}

interface BacklogLike {
  epics?: Array<{
    stories?: Array<{
      tasks?: Array<{ status?: string }>;
    }>;
  }>;
}

interface LearnProgressLike {
  demand_id?: string;
  session_mode?: string;
  current_phase?: number;
  current_lesson?: string;
  phases?: Array<{ phase: number; title?: string; guide_path?: string }>;
  lessons?: Record<string, { status?: string }>;
}

function summarizeTasks(backlogPath: string): TaskStats {
  if (!existsSync(backlogPath)) return { total: 0, done: 0, inProgress: 0 };
  try {
    const data = readJsonSafe<BacklogLike>(backlogPath);
    let total = 0;
    let done = 0;
    let inProgress = 0;
    for (const epic of data.epics ?? []) {
      for (const story of epic.stories ?? []) {
        for (const t of story.tasks ?? []) {
          total++;
          if (t.status === 'done' || t.status === 'completed') done++;
          else if (['in_progress', 'ready_for_test', 'in_qa', 'in_review'].includes(t.status ?? '')) inProgress++;
        }
      }
    }
    return { total, done, inProgress };
  } catch {
    return { total: 0, done: 0, inProgress: 0 };
  }
}

function inspectDemandStage(demandDir: string, fallbackMode = 'control') {
  const hasReq = existsSync(join(demandDir, 'requirements.md'));
  const hasDesign = existsSync(join(demandDir, 'design.md'));
  const hasTasks = existsSync(join(demandDir, 'tasks.md'));
  const hasBacklog = existsSync(join(demandDir, 'backlog.json'));
  const hasRelease = existsSync(join(demandDir, 'release-report.md'));
  const taskStats = summarizeTasks(join(demandDir, 'backlog.json'));

  let stage = 'idea';
  let nextAction = 'Gerar requirements.md (Arquiteto)';

  if (!hasReq) {
    stage = 'requirements';
    nextAction = 'Fase 1 (Requirements & Analysis): acionar specman-architect para gerar requirements.md';
  } else if (!hasDesign) {
    stage = 'design';
    nextAction = 'Fase 2 (Design & Architecture): acionar specman-architect (+ specman-product-designer se UI) para gerar design.md';
  } else if (!hasTasks || !hasBacklog) {
    stage = 'tasks';
    nextAction = 'Fase 3 (Planning & Decomposition): acionar specman-planner para gerar tasks.md + backlog.json';
  } else if (taskStats.total > 0 && taskStats.done < taskStats.total) {
    stage = 'execution';
    nextAction = `Fase 4 (Implementation & Build): continuar execução das tasks (${taskStats.done}/${taskStats.total} concluídas)`;
  } else if (hasRelease) {
    stage = 'done';
    nextAction = 'Fase 7 (Operations & Maintenance): release entregue — monitorar saúde e propor lições na KB';
  } else {
    stage = 'verify';
    nextAction = 'Fase 5/6: executar QA & CI (specman-qa-engineer), validate --diff, trace, Reviewer (specman-security-reviewer) e Ops (specman-release-ops)';
  }

  const normalizedMode = fallbackMode === 'learn'
    ? 'learn'
    : 'control';

  return {
    mode: normalizedMode,
    stage,
    nextAction,
    tasks: taskStats,
    artifacts: {
      requirements: hasReq,
      design: hasDesign,
      tasks: hasTasks,
      backlog: hasBacklog,
      release_report: hasRelease,
    },
  };
}

export function detectResumableDemand(projectRoot: string) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    return { installed: false, found: false, mode: 'control', demand: null, paused: [] as string[] };
  }

  const state = existing.state;
  const outputFolder = String(state.output_folder || '.specman');
  const learnProgressPath = join(projectRoot, outputFolder, 'learn', 'progress.json');
  const rawMode = String(state.mode ?? 'control');
  const activeMode = rawMode === 'learn'
    ? 'learn'
    : 'control';

  if ((activeMode === 'learn' || state.learn_mode) && existsSync(learnProgressPath)) {
    try {
      const lp = readJsonSafe<LearnProgressLike>(learnProgressPath);
      const lessons = Object.values(lp.lessons ?? {});
      const doneLessons = lessons.filter((l) => l.status === 'completed').length;
      const curPhase = lp.current_phase || 1;
      const activePhase = Array.isArray(lp.phases) ? lp.phases.find((p) => p.phase === curPhase) : null;
      const isStandalone = lp.session_mode === 'standalone' || activeMode === 'learn';
      const activeDemand = typeof state.active_demand === 'string' ? state.active_demand : null;
      if (isStandalone && (!activeDemand || !existsSync(join(projectRoot, outputFolder, 'specs', activeDemand)))) {
        const nextAction = activePhase?.guide_path
          ? `Continuar Fase ${curPhase} (${activePhase.title}) em ${activePhase.guide_path} ou abrir /speclearn`
          : `Continuar guia ${lp.current_lesson || 'atual'} em ${outputFolder}/learn/ ou abrir /speclearn`;
        return {
          installed: true,
          found: true,
          discovered_on_disk: false,
          mode: 'learn',
          demand: {
            id: lp.demand_id || activeDemand || 'LEARN',
            dir: `${outputFolder}/learn`,
            mode: 'learn',
            stage: `phase-${String(curPhase).padStart(2, '0')}`,
            nextAction,
            tasks: { total: lessons.length, done: doneLessons, inProgress: Math.max(0, lessons.length - doneLessons) },
            ideation_gates: null,
            artifacts: {
              roadmap: existsSync(join(projectRoot, outputFolder, 'learn', 'roadmap.md')),
              progress: true,
            },
          },
          paused: (state.paused_demands as string[] | undefined) ?? [],
        };
      }
    } catch { /* fallback to specs scan */ }
  }

  const canonicalDir = getDemandsRoot(projectRoot, outputFolder);
  const legacyDir = getLegacyDemandsRoot(projectRoot, outputFolder);
  let demandId = typeof state.active_demand === 'string' ? state.active_demand : null;
  let discoveredOnDisk = false;

  if (!demandId) {
    for (const rootDir of [canonicalDir, legacyDir]) {
      if (!existsSync(rootDir)) continue;
      const dirs = readdirSync(rootDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort()
        .reverse();
      for (const candidate of dirs) {
        const info = inspectDemandStage(join(rootDir, candidate), activeMode);
        if (info.stage !== 'done') {
          demandId = candidate;
          discoveredOnDisk = true;
          break;
        }
      }
      if (demandId) break;
    }
  }

  if (!demandId) {
    return {
      installed: true,
      found: false,
      mode: activeMode,
      demand: null,
      paused: (state.paused_demands as string[] | undefined) ?? [],
    };
  }

  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const details = existsSync(demandDir)
    ? inspectDemandStage(demandDir, activeMode)
    : { mode: activeMode, stage: 'idea', nextAction: 'Criar pasta/artefatos iniciais da demanda', tasks: { total: 0, done: 0, inProgress: 0 }, artifacts: {} };

  return {
    installed: true,
    found: true,
    discovered_on_disk: discoveredOnDisk,
    mode: details.mode,
    demand: {
      id: demandId,
      dir: resolveDemandRelativePath(projectRoot, outputFolder, demandId),
      ...details,
    },
    paused: (state.paused_demands as string[] | undefined) ?? [],
  };
}

export default async function resumeCommand(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());
  const detected = detectResumableDemand(projectRoot);

  if (!detected.installed) {
    if (jsonOutput) {
      console.log(JSON.stringify({ ok: false, installed: false, error: 'O spec-man não está instalado neste projeto.' }, null, 2));
      process.exitCode = 1;
      return;
    }
    const { default: chalk } = await import('chalk');
    console.log(chalk.yellow('\n  O spec-man não está instalado neste projeto.\n'));
    process.exitCode = 1;
    return;
  }

  if (jsonOutput) {
    console.log(JSON.stringify({ ok: true, ...detected }, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  console.log(chalk.bold('\n  spec-man: Retomada Automática\n'));

  if (!detected.found || !detected.demand) {
    console.log(chalk.gray('  Nenhuma demanda em andamento encontrada.'));
    if (detected.paused.length > 0) {
      console.log(chalk.yellow(`  Demandas pausadas: ${detected.paused.join(', ')}`));
    }
    console.log(chalk.cyan('  → Abra seu harness e digite "/specman" ou rode "npx @wester.toliveira/spec-man start \"<demanda>\"".\n'));
    return;
  }

  const d = detected.demand;
  const modeDisplay = d.mode === 'learn'
    ? chalk.hex('#10b981')('learn (SpecLearn)')
    : chalk.cyan(`${d.mode === 'learn' ? 'learn' : 'control'} (SpecMan)`);
  console.log(`  ${chalk.cyan('Demanda ativa:')}  ${chalk.bold(d.id)} ${detected.discovered_on_disk ? chalk.yellow('(detectada no disco)') : ''}`);
  console.log(`  ${chalk.cyan('Modo:')}           ${modeDisplay}`);
  console.log(`  ${chalk.cyan('Estágio atual:')}  ${chalk.bold(d.stage)}`);
  if (d.tasks.total > 0) {
    console.log(`  ${chalk.cyan(d.mode === 'learn' ? 'Guias/Lições:' : 'Tasks:')}          ${d.tasks.done}/${d.tasks.total} concluída(s)`);
  }
  console.log(`  ${chalk.green('Próxima ação:')}   ${d.nextAction}`);
  const chatCmd = d.mode === 'learn' ? '/speclearn' : '/specman';
  console.log(chalk.gray(`\n  → Ao abrir "${chatCmd}" no chat da IA, esta sessão será retomada automaticamente.\n`));
}
