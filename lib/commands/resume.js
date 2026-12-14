import { existsSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { hasGateApproval, readGatesLog } from '../validator/diff-checks.js';

function summarizeTasks(backlogPath) {
  if (!existsSync(backlogPath)) return { total: 0, done: 0, inProgress: 0 };
  try {
    const data = readJsonSafe(backlogPath);
    let total = 0;
    let done = 0;
    let inProgress = 0;
    for (const epic of data.epics ?? []) {
      for (const story of epic.stories ?? []) {
        for (const t of story.tasks ?? []) {
          total++;
          if (t.status === 'done' || t.status === 'completed') done++;
          else if (['in_progress', 'ready_for_test', 'in_qa', 'in_review'].includes(t.status)) inProgress++;
        }
      }
    }
    return { total, done, inProgress };
  } catch {
    return { total: 0, done: 0, inProgress: 0 };
  }
}

function inspectDemandStage(demandDir, fallbackMode = 'control') {
  const hasIdea = existsSync(join(demandDir, 'idea.md'));
  const factoryRunPath = join(demandDir, 'factory-run.json');
  const isFactory = existsSync(factoryRunPath) || fallbackMode === 'factory';
  const hasBusiness = existsSync(join(demandDir, 'business-case.md'));
  const hasCto = existsSync(join(demandDir, 'cto-blueprint.md'));
  const hasReq = existsSync(join(demandDir, 'requirements.md'));
  const hasDesign = existsSync(join(demandDir, 'design.md'));
  const hasTasks = existsSync(join(demandDir, 'tasks.md'));
  const hasBacklog = existsSync(join(demandDir, 'backlog.json'));
  const hasRelease = existsSync(join(demandDir, 'release-report.md'));
  const taskStats = summarizeTasks(join(demandDir, 'backlog.json'));
  const gatesLog = readGatesLog(join(demandDir, 'gates-log.jsonl')).entries;
  const businessApproved = hasGateApproval(gatesLog, 'business');
  const ctoApproved = hasGateApproval(gatesLog, 'cto');

  let stage = 'idea';
  let nextAction = 'Gerar requirements.md (Arquiteto)';

  if (isFactory && !hasBusiness) {
    stage = 'business';
    nextAction = 'Entrevista interativa com PO (specman-po-product) para gerar business-case.md';
  } else if (isFactory && !businessApproved && !hasCto && !hasReq) {
    stage = 'business_approval';
    nextAction = 'Revisar business-case.md e aprovar com "npx spec-man gate approve business"';
  } else if (isFactory && !hasCto) {
    stage = 'cto';
    nextAction = 'Discussão técnica com CTO (specman-cto) para gerar cto-blueprint.md';
  } else if (isFactory && !ctoApproved && !hasReq) {
    stage = 'cto_approval';
    nextAction = 'Revisar cto-blueprint.md e aprovar com "npx spec-man gate approve cto" para iniciar a engenharia';
  } else if (!hasReq) {
    stage = 'requirements';
    nextAction = isFactory
      ? 'Idealização aprovada — handoff para o fluxo SpecMan: specman-arquiteto gera requirements.md'
      : 'Acionar specman-arquiteto para gerar requirements.md';
  } else if (!hasDesign) {
    stage = 'design';
    nextAction = 'Escavar módulo alvo (se novo) e gerar design.md';
  } else if (!hasTasks || !hasBacklog) {
    stage = 'tasks';
    nextAction = 'Acionar specman-planner para gerar tasks.md + backlog.json';
  } else if (taskStats.total > 0 && taskStats.done < taskStats.total) {
    stage = 'execution';
    nextAction = `Continuar execução das tasks (${taskStats.done}/${taskStats.total} concluídas)`;
  } else if (hasRelease) {
    stage = 'done';
    nextAction = 'Entrega concluída — use "npx spec-man mode control" para manutenção contínua';
  } else {
    stage = 'verify';
    nextAction = 'Executar CI, QA, validate --diff e Reviewer (e specman-release opcional para empacotar MVP)';
  }

  return {
    mode: isFactory ? 'factory' : 'control',
    stage,
    nextAction,
    tasks: taskStats,
    ideation_gates: isFactory ? { business_approved: businessApproved, cto_approved: ctoApproved } : null,
    artifacts: {
      idea: hasIdea,
      business_case: hasBusiness,
      cto_blueprint: hasCto,
      requirements: hasReq,
      design: hasDesign,
      tasks: hasTasks,
      backlog: hasBacklog,
      release_report: hasRelease,
    },
  };
}

export function detectResumableDemand(projectRoot) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    return { installed: false, found: false, demand: null, paused: [] };
  }

  const state = existing.state;
  const outputFolder = state.output_folder || '_sdd';
  const learnProgressPath = join(projectRoot, outputFolder, 'learn', 'progress.json');

  if ((state.mode === 'learn' || state.learn_mode) && existsSync(learnProgressPath)) {
    try {
      const lp = readJsonSafe(learnProgressPath);
      const lessons = Object.values(lp.lessons ?? {});
      const doneLessons = lessons.filter((l) => l.status === 'completed').length;
      const curPhase = lp.current_phase || 1;
      const activePhase = Array.isArray(lp.phases) ? lp.phases.find((p) => p.phase === curPhase) : null;
      const isStandalone = lp.session_mode === 'standalone' || state.mode === 'learn';
      if (isStandalone && (!state.active_demand || !existsSync(join(projectRoot, outputFolder, 'specs', state.active_demand)))) {
        const nextAction = activePhase?.guide_path
          ? `Continuar Fase ${curPhase} (${activePhase.title}) em ${activePhase.guide_path} ou abrir /speclearn`
          : `Continuar lição ${lp.current_lesson || 'atual'} em ${outputFolder}/learn/ ou abrir /speclearn`;
        return {
          installed: true,
          found: true,
          discovered_on_disk: false,
          mode: 'learn',
          demand: {
            id: lp.demand_id || state.active_demand || 'LEARN',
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
          paused: state.paused_demands ?? [],
        };
      }
    } catch { /* fallback to specs scan */ }
  }

  const specsDir = join(projectRoot, outputFolder, 'specs');
  let demandId = state.active_demand || null;
  let discoveredOnDisk = false;

  if (!demandId && existsSync(specsDir)) {
    const dirs = readdirSync(specsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort()
      .reverse();
    for (const candidate of dirs) {
      const info = inspectDemandStage(join(specsDir, candidate), state.mode ?? 'control');
      if (info.stage !== 'done') {
        demandId = candidate;
        discoveredOnDisk = true;
        break;
      }
    }
  }

  if (!demandId) {
    return {
      installed: true,
      found: false,
      mode: state.mode ?? 'control',
      demand: null,
      paused: state.paused_demands ?? [],
    };
  }

  const demandDir = join(specsDir, demandId);
  const details = existsSync(demandDir)
    ? inspectDemandStage(demandDir, state.mode ?? 'control')
    : { mode: state.mode ?? 'control', stage: 'idea', nextAction: 'Criar pasta/artefatos iniciais da demanda', tasks: { total: 0, done: 0, inProgress: 0 }, artifacts: {} };

  return {
    installed: true,
    found: true,
    discovered_on_disk: discoveredOnDisk,
    mode: details.mode,
    demand: {
      id: demandId,
      dir: `${outputFolder}/specs/${demandId}`,
      ...details,
    },
    paused: state.paused_demands ?? [],
  };
}

export default async function resumeCommand(args = []) {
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

  if (!detected.found) {
    console.log(chalk.gray('  Nenhuma demanda em andamento encontrada.'));
    if (detected.paused.length > 0) {
      console.log(chalk.yellow(`  Demandas pausadas: ${detected.paused.join(', ')}`));
    }
    console.log(chalk.cyan('  → Abra seu harness e digite "/specman" ou "npx spec-man factory \"<ideia>\"".\n'));
    return;
  }

  const d = detected.demand;
  const modeDisplay = d.mode === 'factory'
    ? chalk.hex('#e879f9')('factory (SpecMan Factory)')
    : (d.mode === 'learn' ? chalk.hex('#10b981')('learn (SpecLearn)') : chalk.cyan('control (SpecMan)'));
  console.log(`  ${chalk.cyan('Demanda ativa:')}  ${chalk.bold(d.id)} ${detected.discovered_on_disk ? chalk.yellow('(detectada no disco)') : ''}`);
  console.log(`  ${chalk.cyan('Modo:')}           ${modeDisplay}`);
  console.log(`  ${chalk.cyan('Estágio atual:')}  ${chalk.bold(d.stage)}`);
  if (d.tasks.total > 0) {
    console.log(`  ${chalk.cyan(d.mode === 'learn' ? 'Lições:' : 'Tasks:')}          ${d.tasks.done}/${d.tasks.total} concluída(s)`);
  }
  console.log(`  ${chalk.green('Próxima ação:')}   ${d.nextAction}`);
  const chatCmd = d.mode === 'learn' ? '/speclearn' : (d.mode === 'factory' ? '/specman-factory' : '/specman');
  console.log(chalk.gray(`\n  → Ao abrir "${chatCmd}" no chat da IA, esta sessão será retomada automaticamente.\n`));
}
