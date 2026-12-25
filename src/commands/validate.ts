import { existsSync, readFileSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { validateAgainstSchema } from '../utils/schema-validator.js';
import { loadProjectConfig } from '../utils/config-loader.js';
import {
  collectChangedFiles,
  readGatesLog,
  runAllDiffChecks,
  verifyGatesLogIntegrity,
  type ChangedFileItem,
  type TaskWithConfigs,
} from '../validator/diff-checks.js';
import { validateLearnMode } from '../validator/learn-checks.js';
import { validateAddenda } from '../validator/addenda-checks.js';
import { checkParallelScopeConflicts } from '../validator/parallel-checks.js';
import { resolveDemandDir } from '../utils/demand-paths.js';
import type { GateLogEntry } from '../types/specman.js';
import { normalizeMode } from './mode.js';
import { validateFlowState } from './flow.js';

interface BacklogTask extends TaskWithConfigs {
  description?: string;
  acceptance_criteria?: string[];
  addenda_refs?: string[];
  needs_review?: boolean;
  subtasks?: Array<{ id?: string; title?: string }>;
}

interface BacklogFile {
  approved_dependencies?: string[];
  config_files?: string[];
  epics?: Array<{
    id: string;
    description?: string;
    acceptance_criteria?: string[];
    stories?: Array<{
      id: string;
      description?: string;
      acceptance_criteria?: string[];
      tasks?: BacklogTask[];
    }>;
  }>;
}

export interface ValidationOptions {
  checkDiff?: boolean;
  phase?: string | null;
  base?: string | null;
  taskId?: string | null;
  strict?: boolean;
  actor?: string | null;
  requireFlow?: boolean;
}

function detectCycle(tasks: BacklogTask[]): string | null {
  const map = new Map(tasks.map((t) => [t.id, t.depends_on ?? []]));
  const state = new Map<string, number>();
  function dfs(id: string): boolean {
    if (state.get(id) === 1) return true;
    if (state.get(id) === 2) return false;
    state.set(id, 1);
    for (const dep of map.get(id) ?? []) {
      if (map.has(dep) && dfs(dep)) return true;
    }
    state.set(id, 2);
    return false;
  }
  for (const id of map.keys()) {
    if (dfs(id)) return id;
  }
  return null;
}

function extractSpecIds(text: string): { reqs: Set<string>; acs: Set<string> } {
  const reqs = new Set(text.match(/\bREQ-\d+\b/g) ?? []);
  const acs = new Set(text.match(/\bAC-\d+\.\d+\b/g) ?? []);
  return { reqs, acs };
}

function getFlagValue(args: string[], names: string[]): string | null {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    for (const name of names) {
      if (arg === name) return args[i + 1] ?? null;
      if (arg.startsWith(`${name}=`)) return arg.slice(name.length + 1);
    }
  }
  return null;
}

export function runValidation(projectRoot: string, options: ValidationOptions = {}) {
  const {
    checkDiff = false,
    phase = null,
    base = null,
    taskId = null,
    strict = false,
    actor = null,
    requireFlow = false,
  } = options;

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    return {
      ok: false,
      installed: false,
      version: null,
      demand: null,
      mode: null,
      errors: ['O spec-man não está instalado neste projeto.'],
      warnings: [] as string[],
      checks: {} as Record<string, unknown>,
    };
  }

  const errors: string[] = [];
  const warnings: string[] = [];
  const checks: Record<string, unknown> = {};

  const stateCheck = validateAgainstSchema(existing.state, 'state');
  checks.stateSchema = stateCheck;
  if (!stateCheck.valid) {
    for (const err of stateCheck.errors) errors.push(`state.json inválido: ${err}`);
  }

  const loadedCfg = loadProjectConfig(projectRoot);
  checks.configSchema = { valid: loadedCfg.valid, errors: loadedCfg.errors };
  if (!loadedCfg.valid) {
    for (const err of loadedCfg.errors) errors.push(`config inválida: ${err}`);
  }

  const outputFolder = String(existing.state.output_folder || '.specman');
  const activeMode = normalizeMode(existing.state.mode ?? loadedCfg.config.mode?.active) ?? 'control';

  const soulPath = join(projectRoot, outputFolder, 'context', 'project-soul.md');
  if (existsSync(soulPath)) {
    const lines = readFileSync(soulPath, 'utf8').split('\n').length;
    if (lines > 60) warnings.push(`project-soul.md tem ${lines} linhas (teto recomendado: 60)`);
  }

  const constitutionPath = join(projectRoot, outputFolder, 'constitution.md');
  if (existsSync(constitutionPath)) {
    const cText = readFileSync(constitutionPath, 'utf8').trim();
    if (!/^-\s+.+/m.test(cText)) {
      errors.push('constitution.md presente, mas sem regras verificáveis (- <regra>)');
    }
    checks.constitution = { present: true, lines: cText.split('\n').length };
  }

  const learnProgressFile = join(projectRoot, outputFolder, 'learn', 'progress.json');
  const hasLearnSession = Boolean(existing.state.current_lesson || existing.state.active_demand || existsSync(learnProgressFile));
  if ((existing.state.learn_mode || activeMode === 'learn') && hasLearnSession) {
    let mentorChangedFiles: ChangedFileItem[] | null = null;
    if (actor && String(actor).toLowerCase() === 'mentor') {
      const collected = collectChangedFiles(projectRoot, { base });
      if (!collected.error) mentorChangedFiles = collected.files;
    }
    const learnRes = validateLearnMode(projectRoot, outputFolder, {
      changedFiles: mentorChangedFiles,
      actor,
    });
    checks.learn = learnRes.details;
    if (learnRes.details.learnProgress) checks.learnProgress = learnRes.details.learnProgress;
    errors.push(...learnRes.errors);
    warnings.push(...learnRes.warnings);
  }

  for (const stFile of ['product.md', 'tech.md', 'structure.md']) {
    const p = join(projectRoot, outputFolder, 'steering', stFile);
    if (existsSync(p)) {
      const lines = readFileSync(p, 'utf8').split('\n').length;
      if (lines > 45) warnings.push(`steering/${stFile} tem ${lines} linhas (teto recomendado: 45)`);
    }
  }
  const modulesDir = join(projectRoot, outputFolder, 'steering', 'modules');
  if (existsSync(modulesDir)) {
    for (const f of readdirSync(modulesDir)) {
      if (!f.endsWith('.md')) continue;
      const lines = readFileSync(join(modulesDir, f), 'utf8').split('\n').length;
      if (lines > 50) warnings.push(`steering/modules/${f} tem ${lines} linhas (teto recomendado: 50)`);
    }
  }

  const demandId = typeof existing.state.active_demand === 'string' ? existing.state.active_demand : null;
  let allTasks: BacklogTask[] = [];
  let approvedDeps: string[] = [];
  let declaredConfigs: string[] = [];
  let gatesLogEntries: GateLogEntry[] = [];

  if (demandId) {
    const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
    const handoffPath = join(demandDir, 'handoff.md');
    if (existsSync(handoffPath)) {
      const lines = readFileSync(handoffPath, 'utf8').split('\n').length;
      if (lines > 45) warnings.push(`handoff.md tem ${lines} linhas (teto recomendado: 45)`);
    }

    const reqPath = join(demandDir, 'requirements.md');
    const designPath = join(demandDir, 'design.md');
    const tasksMdPath = join(demandDir, 'tasks.md');
    const releasePath = join(demandDir, 'release-report.md');
    const gatesLogPath = join(demandDir, 'gates-log.jsonl');

    const gatesResult = readGatesLog(gatesLogPath);
    gatesLogEntries = gatesResult.entries;
    const integrityResult = verifyGatesLogIntegrity(gatesLogEntries, projectRoot, outputFolder, demandId);
    checks.gatesLog = {
      count: gatesResult.entries.length,
      errors: [...gatesResult.errors, ...integrityResult.errors],
      invalidatedGates: integrityResult.invalidatedGates,
    };
    for (const err of gatesResult.errors) errors.push(err);
    for (const err of integrityResult.errors) errors.push(err);

    if (phase === 'release') {
      if (!existsSync(releasePath)) {
        errors.push('release-report.md ausente para a fase release (Fase 6)');
      } else {
        const text = readFileSync(releasePath, 'utf8');
        if (!/build/i.test(text)) errors.push('release-report.md sem verificação de Build');
        if (!/smoke\s*test|\/health|healthcheck/i.test(text)) errors.push('release-report.md sem evidência de Smoke Test / Healthcheck');
        if (!/READY_FOR_DEPLOY|DEPLOYED_STAGING|DEPLOYED_PRODUCTION/i.test(text)) {
          errors.push('release-report.md sem status explícito de deploy (READY_FOR_DEPLOY | DEPLOYED_STAGING | DEPLOYED_PRODUCTION)');
        }
      }
      const deliverySummaryPath = join(demandDir, 'delivery-summary.md');
      if (!existsSync(deliverySummaryPath)) {
        const msg = 'delivery-summary.md do Product Manager ausente na fase release (consolide antes do deploy).';
        if (strict) errors.push(msg);
        else warnings.push(msg);
      }
    }

    if (phase === 'requirements') {
      if (!existsSync(reqPath)) {
        errors.push('requirements.md ausente para a Fase 1');
      } else {
        const reqText = readFileSync(reqPath, 'utf8');
        if (!/-\s+\[[ xX]\]/.test(reqText)) errors.push('requirements.md sem caixinhas (- [ ] / - [x]) no padrão Kiro');
        if (!/\b(RF|REQ)-\d+\b/.test(reqText)) errors.push('requirements.md sem identificadores RF-xx ou REQ-xx');
        if (!/\bAC-\d+\.\d+\b/.test(reqText)) errors.push('requirements.md sem critérios de aceite AC-xx.y');
        if (!/\bRN-\d+\b/.test(reqText)) warnings.push('requirements.md sem Regras de Negócio (RN-xx) explícitas');
      }
    }

    if (phase === 'design') {
      if (!existsSync(designPath)) {
        errors.push('design.md ausente para a Fase 2');
      } else {
        const designText = readFileSync(designPath, 'utf8');
        if (!/```mermaid/i.test(designText)) errors.push('design.md sem diagrama Mermaid obrigatório');
        if (!/estrutura de pastas|folder structure/i.test(designText)) errors.push('design.md sem seção de Estrutura de Pastas');
        if (!/\b(RF|REQ)-\d+\b/.test(designText)) warnings.push('design.md sem vínculo explícito com REQ-xx/RF-xx');
      }
    }

    if (phase === 'tasks') {
      if (!existsSync(tasksMdPath)) {
        errors.push('tasks.md ausente para a Fase 3');
      } else {
        const tasksText = readFileSync(tasksMdPath, 'utf8');
        if (!/-\s+\[[ xX\-!]\]/.test(tasksText)) errors.push('tasks.md sem caixinhas (- [ ] / - [x]) no padrão Kiro');
        for (const label of ['Objetivo', 'Implementação', 'Testes', 'Demo']) {
          if (!new RegExp(`\\*\\*${label}`, 'i').test(tasksText)) {
            errors.push(`tasks.md sem bloco obrigatório **${label}** nas tasks`);
          }
        }
      }
    }

    const backlogPath = join(demandDir, 'backlog.json');
    if (existsSync(backlogPath)) {
      let data: BacklogFile | null;
      try {
        data = readJsonSafe<BacklogFile>(backlogPath);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`backlog.json inválido: ${msg}`);
        data = null;
      }

      if (data) {
        const backlogCheck = validateAgainstSchema(data, 'backlog');
        checks.backlogSchema = backlogCheck;
        if (!backlogCheck.valid) {
          for (const err of backlogCheck.errors) errors.push(`backlog.json inválido: ${err}`);
        }

        approvedDeps = Array.isArray(data.approved_dependencies) ? data.approved_dependencies : [];
        declaredConfigs = Array.isArray(data.config_files) ? data.config_files : [];
        allTasks = [];
        for (const epic of data.epics ?? []) {
          if (!epic.description) warnings.push(`Épico ${epic.id} sem description`);
          if (!Array.isArray(epic.acceptance_criteria) || epic.acceptance_criteria.length === 0) {
            warnings.push(`Épico ${epic.id} sem acceptance_criteria`);
          }
          for (const story of epic.stories ?? []) {
            if (!story.description) warnings.push(`História ${story.id} sem description`);
            if (!Array.isArray(story.acceptance_criteria) || story.acceptance_criteria.length === 0) {
              warnings.push(`História ${story.id} sem acceptance_criteria`);
            }
            for (const task of story.tasks ?? []) {
              allTasks.push(task);
              if (!task.description) errors.push(`Tarefa ${task.id} sem description`);
              if (!Array.isArray(task.acceptance_criteria) || task.acceptance_criteria.length === 0) {
                errors.push(`Tarefa ${task.id} sem acceptance_criteria`);
              }
              if (Array.isArray(task.files_scope) && task.files_scope.length > 8) {
                warnings.push(`Tarefa ${task.id} tem ${task.files_scope.length} itens em files_scope (considere dividir para manter o diff enxuto)`);
              }
              if (!Array.isArray(task.subtasks) || task.subtasks.length === 0) {
                warnings.push(`Tarefa ${task.id} sem subtasks (recomenda-se quebrar em subtasks verticais)`);
              } else {
                for (const sub of task.subtasks) {
                  if (!sub.id || !sub.title) {
                    warnings.push(`Subtask inválida na tarefa ${task.id} (esperado id e title)`);
                  }
                }
              }
            }
          }
        }

        const cycleAt = detectCycle(allTasks);
        if (cycleAt) errors.push(`Ciclo detectado em depends_on envolvendo a tarefa ${cycleAt}`);

        const parallelCheck = checkParallelScopeConflicts(allTasks, { strict: false });
        checks.parallelConflicts = parallelCheck;
        for (const w of parallelCheck.warnings) warnings.push(w);
        for (const e of parallelCheck.errors) errors.push(e);

        if (existsSync(reqPath)) {
          const reqText = readFileSync(reqPath, 'utf8');
          if (!/-\s+\[[ xX]\]/.test(reqText)) {
            errors.push('requirements.md não possui caixinhas de critério (- [ ] / - [x]) no padrão Kiro');
          }
          const { reqs, acs } = extractSpecIds(reqText);
          const covered = new Set<string>();
          for (const t of allTasks) {
            for (const ref of t.spec_refs ?? []) covered.add(String(ref).trim());
          }
          if (existsSync(tasksMdPath)) {
            const tasksText = readFileSync(tasksMdPath, 'utf8');
            if (!/-\s+\[[ xX\-!]\]/.test(tasksText)) {
              errors.push('tasks.md não possui caixinhas de tarefas/subtasks (- [ ] / - [x]) no padrão Kiro');
            }
            const inTasks = extractSpecIds(tasksText);
            inTasks.reqs.forEach((id) => covered.add(id));
            inTasks.acs.forEach((id) => covered.add(id));
          }
          for (const req of reqs) {
            if (!covered.has(req)) warnings.push(`Requisito ${req} de requirements.md sem tarefa vinculada em tasks.md/backlog.json`);
          }
          for (const ac of acs) {
            if (!covered.has(ac)) errors.push(`Critério ${ac} de requirements.md sem cobertura em tasks.md/backlog.json`);
          }
        }
      }
    }

    const addendaCheck = validateAddenda(projectRoot, outputFolder, demandId, {
      phase,
      tasks: allTasks,
      strictWorkspace: strict,
    });
    checks.addenda = addendaCheck;
    errors.push(...addendaCheck.errors);
    warnings.push(...addendaCheck.warnings);
    const flowCheck = validateFlowState(projectRoot, outputFolder, demandId, allTasks);
    checks.flow = flowCheck;
    errors.push(...flowCheck.errors);
    warnings.push(...flowCheck.warnings);
    if (requireFlow && allTasks.length > 0) {
      const flowPath = join(demandDir, 'flow-state.json');
      if (!existsSync(flowPath)) {
        errors.push(`--require-flow ativo: flow-state.json ausente para a demanda "${demandId}". Registre cada etapa com "specman flow".`);
      } else {
        const flowJson = readJsonSafe<{ tasks?: Record<string, { stage?: string }> }>(flowPath);
        const flowTasks = flowJson?.tasks ?? {};
        for (const t of allTasks) {
          if (t.status === 'done' && flowTasks[t.id]?.stage !== 'done') {
            errors.push(`--require-flow ativo: task ${t.id} está "done" no backlog.json, mas em "${flowTasks[t.id]?.stage ?? 'ausente'}" no flow-state.json.`);
          }
        }
      }
    }
  }

  if (checkDiff) {
    const collected = collectChangedFiles(projectRoot, { base });
    if (collected.error) {
      if (strict) errors.push(collected.error);
      else warnings.push(collected.error);
    } else {
      const diffResult = runAllDiffChecks(collected.files, {
        tasks: allTasks,
        taskId,
        outputFolder,
        enforcement: loadedCfg.config.enforcement ?? {},
        gatesLog: gatesLogEntries,
        approvedDeps,
        declaredConfigs,
        strict,
      });
      checks.diff = {
        base: base ?? 'HEAD',
        changedFilesCount: collected.files.length,
        ...diffResult.checks,
      };
      errors.push(...diffResult.errors);
      warnings.push(...diffResult.warnings);
    }
  }

  return {
    ok: errors.length === 0,
    installed: true,
    version: existing.version,
    demand: demandId,
    mode: activeMode,
    errors,
    warnings,
    checks,
  };
}

export default async function validate(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const checkDiff = args.includes('--diff');
  const strict = args.includes('--strict');
  const requireFlow = args.includes('--require-flow');
  const rawPhase = getFlagValue(args, ['--phase', '-p']);
  const phase = rawPhase ? String(rawPhase).trim().toLowerCase() : null;
  const base = getFlagValue(args, ['--base']);
  const taskId = getFlagValue(args, ['--task']);
  const actor = getFlagValue(args, ['--actor']);
  const projectRoot = resolve(process.cwd());

  const result = runValidation(projectRoot, { checkDiff, phase, base, taskId, strict, actor, requireFlow });

  if (jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
    return;
  }

  const { default: chalk } = await import('chalk');
  console.log(chalk.bold('\n  spec-man: Validação Determinística\n'));

  if (!result.installed) {
    console.log(chalk.yellow('  O spec-man não está instalado neste projeto.\n'));
    process.exitCode = 1;
    return;
  }

  if (!result.demand && !checkDiff) {
    console.log(chalk.gray('  Nenhuma demanda ativa; validando apenas contexto global e schemas.'));
  }

  for (const w of result.warnings) console.log(chalk.yellow(`  ! ${w}`));
  for (const e of result.errors) console.log(chalk.red(`  ✗ ${e}`));

  if (result.ok) {
    console.log(chalk.green(`\n  ✓ Validação concluída (${result.warnings.length} aviso(s), 0 erro(s))\n`));
  } else {
    console.log(chalk.red(`\n  ✗ Validação falhou com ${result.errors.length} erro(s)\n`));
    process.exitCode = 1;
  }
}
