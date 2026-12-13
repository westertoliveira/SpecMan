import { createHash } from 'crypto';
import { existsSync, readFileSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { validateAgainstSchema } from '../utils/schema-validator.js';
import { loadProjectConfig } from '../utils/config-loader.js';
import {
  collectChangedFiles,
  hasGateApproval,
  matchesGlob,
  readGatesLog,
  runAllDiffChecks,
  verifyGatesLogIntegrity,
} from '../validator/diff-checks.js';
import { validateEvidenceFile } from '../validator/evidence-checks.js';

function detectCycle(tasks) {
  const map = new Map(tasks.map((t) => [t.id, t.depends_on ?? []]));
  const state = new Map();
  function dfs(id) {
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

function extractSpecIds(text) {
  const reqs = new Set(text.match(/\bREQ-\d+\b/g) ?? []);
  const acs = new Set(text.match(/\bAC-\d+\.\d+\b/g) ?? []);
  return { reqs, acs };
}

function getFlagValue(args, names) {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    for (const name of names) {
      if (arg === name) return args[i + 1] ?? null;
      if (arg.startsWith(`${name}=`)) return arg.slice(name.length + 1);
    }
  }
  return null;
}

function parseBriefScope(briefText) {
  const scopeSection = briefText.match(/##\s*\d*\.?\s*`?files_scope`?[^\n]*\n([\s\S]*?)(?=\n##\s|$)/i);
  if (!scopeSection) return [];
  const scopes = [];
  for (const line of scopeSection[1].split('\n')) {
    const m = line.match(/`([^`]+)`/);
    if (m && !m[1].includes('<!--')) {
      scopes.push(m[1].trim());
    }
  }
  return scopes;
}

export function runValidation(projectRoot, options = {}) {
  const {
    checkDiff = false,
    phase = null,
    base = null,
    taskId = null,
    strict = false,
    track: explicitTrack = null,
  } = options;

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    return {
      ok: false,
      installed: false,
      version: null,
      demand: null,
      errors: ['O spec-man não está instalado neste projeto.'],
      warnings: [],
      checks: {},
    };
  }

  const errors = [];
  const warnings = [];
  const checks = {};

  // 1. Validação de schema: state.json e config.toml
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

  const outputFolder = existing.state.output_folder || '_sdd';

  // 2. Limites de contexto (soul e steering)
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

  if (existing.state.learn_mode) {
    const progressPath = join(projectRoot, outputFolder, 'learn', 'progress.json');
    if (!existsSync(progressPath)) {
      errors.push('Modo learn ativo, mas _sdd/learn/progress.json está ausente.');
    } else {
      try {
        const progress = readJsonSafe(progressPath);
        const progCheck = validateAgainstSchema(progress, 'learn-progress');
        checks.learnProgress = progCheck;
        if (!progCheck.valid) {
          for (const err of progCheck.errors) errors.push(`learn/progress.json inválido: ${err}`);
        }
        const curId = progress.current_lesson;
        const curLesson = curId ? progress.lessons?.[curId] : null;
        if (curId && curLesson) {
          const lessonMd = join(projectRoot, outputFolder, 'learn', curId, 'lesson.md');
          const solutionMd = join(projectRoot, outputFolder, 'learn', curId, 'solution.md');
          if (!existsSync(lessonMd)) {
            errors.push(`Lição ativa "${curId}" sem lesson.md.`);
          }
          if (curLesson.solution_sha256 && existsSync(solutionMd)) {
            const actualHash = createHash('sha256').update(readFileSync(solutionMd, 'utf8'), 'utf8').digest('hex');
            if (actualHash !== curLesson.solution_sha256) {
              errors.push(`solution.md da lição "${curId}" foi alterada após o lacre SHA-256.`);
            }
          }
        }
      } catch (err) {
        errors.push(`learn/progress.json inválido: ${err.message}`);
      }
    }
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

  const demandId = existing.state.active_demand || null;
  const activeTrack = explicitTrack || existing.state.track || (existing.state.mode === 'factory' ? 'factory' : 'control');
  let allTasks = [];
  let approvedDeps = [];
  let gatesLogEntries = [];

  if (demandId) {
    const demandDir = join(projectRoot, outputFolder, 'specs', demandId);
    const briefPath = join(demandDir, 'brief.md');

    if (activeTrack === 'lite') {
      if (!existsSync(briefPath)) {
        errors.push(`brief.md ausente para a demanda lite "${demandId}"`);
      } else {
        const briefText = readFileSync(briefPath, 'utf8');
        const liteScope = parseBriefScope(briefText);
        if (!/decis[aã]o t[eé]cnica/i.test(briefText)) {
          errors.push('brief.md sem seção obrigatória de Decisão Técnica');
        }
        if (!/teste de regress[aã]o|verifica[cç][aã]o/i.test(briefText)) {
          errors.push('brief.md sem seção obrigatória de Teste de Regressão / Verificação');
        }
        if (liteScope.length === 0) {
          errors.push('brief.md sem files_scope preenchido');
        } else {
          allTasks = [{ id: 'LITE-01', files_scope: liteScope }];
        }
        checks.liteBrief = { valid: errors.length === 0, filesScopeCount: liteScope.length };
      }
    }
    const handoffPath = join(demandDir, 'handoff.md');
    if (existsSync(handoffPath)) {
      const lines = readFileSync(handoffPath, 'utf8').split('\n').length;
      if (lines > 45) warnings.push(`handoff.md tem ${lines} linhas (teto recomendado: 45)`);
    }

    const reqPath = join(demandDir, 'requirements.md');
    const designPath = join(demandDir, 'design.md');
    const tasksMdPath = join(demandDir, 'tasks.md');
    const businessPath = join(demandDir, 'business-case.md');
    const ctoPath = join(demandDir, 'cto-blueprint.md');
    const releasePath = join(demandDir, 'release-report.md');
    const factoryRunPath = join(demandDir, 'factory-run.json');
    const gatesLogPath = join(demandDir, 'gates-log.jsonl');

    if (existsSync(factoryRunPath)) {
      try {
        const runData = readJsonSafe(factoryRunPath);
        const runCheck = validateAgainstSchema(runData, 'factory-run');
        checks.factoryRunSchema = runCheck;
        if (!runCheck.valid) {
          for (const err of runCheck.errors) errors.push(`factory-run.json inválido: ${err}`);
        }
      } catch (err) {
        errors.push(`factory-run.json inválido: ${err.message}`);
      }
    }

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

    const hasFactoryRun = existsSync(factoryRunPath);

    if (phase === 'business') {
      const evPath = join(demandDir, 'evidence.md');
      const evCheck = validateEvidenceFile(evPath);
      checks.evidence = evCheck;
      if (!evCheck.ok) {
        for (const err of evCheck.errors) errors.push(err);
      }
      if (!existsSync(businessPath)) {
        errors.push('business-case.md ausente para a fase business (SpecFactory)');
      } else {
        const text = readFileSync(businessPath, 'utf8');
        if (!/dor|problema/i.test(text)) errors.push('business-case.md sem seção de Dor do Cliente / Problema');
        if (!/p[úu]blico[- ]alvo|icp/i.test(text)) errors.push('business-case.md sem definição de Público-Alvo / ICP');
        if (!/monetiza[çc][ãa]o|pricing|saas|plano/i.test(text)) errors.push('business-case.md sem modelo de Monetização / SaaS / Planos');
        if (!/mvp/i.test(text)) errors.push('business-case.md sem recorte explícito de MVP');
        if (!/-\s+\[[ xX]\]/.test(text)) warnings.push('business-case.md sem checklist (- [ ]) de escopo do MVP');
      }
    }

    if (phase === 'cto') {
      if (!existsSync(ctoPath)) {
        errors.push('cto-blueprint.md ausente para a fase cto (SpecFactory)');
      } else {
        const text = readFileSync(ctoPath, 'utf8');
        if (!/stack/i.test(text)) errors.push('cto-blueprint.md sem definição de Stack');
        if (!/auth|seguran[çc]a|tenant|billing/i.test(text)) errors.push('cto-blueprint.md sem fundação SaaS (auth/tenant/billing/segurança)');
        if (!/infra|custo|deploy/i.test(text)) errors.push('cto-blueprint.md sem arquitetura de Infraestrutura / Custo / Deploy');
        if (!/```mermaid/i.test(text) && !/\bADR\b/i.test(text)) errors.push('cto-blueprint.md sem diagrama Mermaid ou ADRs');
      }
      if (hasFactoryRun && !hasGateApproval(gatesLogEntries, 'business')) {
        const msg = 'Gate "business" (aprovação do business-case.md) ainda não registrado em gates-log.jsonl';
        if (strict) errors.push(msg);
        else warnings.push(msg);
      }
    }

    if (phase === 'release') {
      if (!existsSync(releasePath)) {
        errors.push('release-report.md ausente para a fase release (SpecFactory)');
      } else {
        const text = readFileSync(releasePath, 'utf8');
        if (!/build/i.test(text)) errors.push('release-report.md sem verificação de Build');
        if (!/smoke\s*test|\/health|healthcheck/i.test(text)) errors.push('release-report.md sem evidência de Smoke Test / Healthcheck');
        if (!/READY_FOR_DEPLOY|DEPLOYED_STAGING|DEPLOYED_PRODUCTION/i.test(text)) {
          errors.push('release-report.md sem status explícito de deploy (READY_FOR_DEPLOY | DEPLOYED_STAGING | DEPLOYED_PRODUCTION)');
        }
      }
    }

    if (phase === 'requirements') {
      if (hasFactoryRun) {
        if (!hasGateApproval(gatesLogEntries, 'business')) {
          const msg = 'Idealização pendente: gate "business" ainda não aprovado em gates-log.jsonl (rode "npx spec-man gate approve business")';
          if (strict) errors.push(msg);
          else warnings.push(msg);
        }
        if (!hasGateApproval(gatesLogEntries, 'cto')) {
          const msg = 'Idealização pendente: gate "cto" ainda não aprovado em gates-log.jsonl (rode "npx spec-man gate approve cto")';
          if (strict) errors.push(msg);
          else warnings.push(msg);
        }
      }
      if (!existsSync(reqPath)) {
        errors.push('requirements.md ausente para a Fase 1');
      } else {
        const reqText = readFileSync(reqPath, 'utf8');
        if (!/-\s+\[[ xX]\]/.test(reqText)) errors.push('requirements.md sem caixinhas (- [ ] / - [x]) no padrão Kiro');
        if (!/\b(RF|REQ)-\d+\b/.test(reqText)) errors.push('requirements.md sem identificadores RF-xx ou REQ-xx');
        if (!/\bAC-\d+\.\d+\b/.test(reqText)) errors.push('requirements.md sem critérios de aceite AC-xx.y');
        if (!/\bRN-\d+\b/.test(reqText)) warnings.push('requirements.md sem Regras de Negócio (RN-xx) explícitas');
        if (hasFactoryRun) {
          const reqBlocks = reqText.split(/(?=^###\s+.*?\bREQ-\d+\b)/m).filter((b) => /\bREQ-\d+\b/.test(b));
          for (const block of reqBlocks) {
            const idMatch = block.match(/\b(REQ-\d+)\b/);
            const reqId = idMatch ? idMatch[1] : 'REQ';
            const hasOrigin = /(?:Origem|Origin)\s*:.*?(?:BIZ-\d+|EVD-\d+|DEC-\d+|MET-\d+|PRC-\d+|EVT-\d+|KILL-\d+|business-case\.md|evidence\.md|handoff-factory\.md)/i.test(block);
            if (!hasOrigin) {
              errors.push(`${reqId} sem origem rastreável em business-case.md, evidence.md, handoff-factory.md ou decisão registrada (ex.: Origem: BIZ-01, EVD-01).`);
            }
          }
        }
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
      let data;
      try {
        data = readJsonSafe(backlogPath);
      } catch (err) {
        errors.push(`backlog.json inválido: ${err.message}`);
        data = null;
      }

      if (data) {
        const backlogCheck = validateAgainstSchema(data, 'backlog');
        checks.backlogSchema = backlogCheck;
        if (!backlogCheck.valid) {
          for (const err of backlogCheck.errors) errors.push(`backlog.json inválido: ${err}`);
        }

        approvedDeps = Array.isArray(data.approved_dependencies) ? data.approved_dependencies : [];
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

        if (existsSync(reqPath)) {
          const reqText = readFileSync(reqPath, 'utf8');
          if (!/-\s+\[[ xX]\]/.test(reqText)) {
            errors.push('requirements.md não possui caixinhas de critério (- [ ] / - [x]) no padrão Kiro');
          }
          const { reqs, acs } = extractSpecIds(reqText);
          const covered = new Set();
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
  }

  // 3. Enforcement determinístico sobre git diff (--diff)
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
        strict,
      });
      checks.diff = {
        base: base ?? 'HEAD',
        changedFilesCount: collected.files.length,
        ...diffResult.checks,
      };
      errors.push(...diffResult.errors);
      warnings.push(...diffResult.warnings);

      if (activeTrack === 'lite') {
        const liteCfg = loadedCfg.config.lite ?? {};
        const maxFiles = liteCfg.max_files ?? 5;
        const maxDiffLines = liteCfg.max_diff_lines ?? 250;
        const criticalPatterns = liteCfg.critical_path_patterns ?? [
          '**/auth/**',
          '**/payment*/**',
          '**/billing/**',
          '**/migration*/**',
          '**/prisma/migrations/**',
          '**/design-system/**',
          '**/tokens.*',
        ];

        const appFiles = collected.files.filter(
          (f) => f?.file && !f.file.startsWith(`${outputFolder}/`) && !f.file.startsWith('.specman/')
        );
        const totalLines = appFiles.reduce((sum, f) => sum + (f.added || 0) + (f.removed || 0), 0);
        const escalationReasons = [];

        if (appFiles.length > maxFiles) {
          escalationReasons.push(`${appFiles.length} arquivos alterados (limite lite: ${maxFiles})`);
        }
        if (totalLines > maxDiffLines) {
          escalationReasons.push(`${totalLines} linhas alteradas (limite lite: ${maxDiffLines})`);
        }
        const criticalHits = appFiles
          .filter((f) => criticalPatterns.some((pat) => matchesGlob(f.file, pat)))
          .map((f) => f.file);
        if (criticalHits.length > 0) {
          escalationReasons.push(`caminho crítico/compartilhado tocado: ${criticalHits.join(', ')}`);
        }
        if (diffResult.checks.migrations?.violations?.length > 0) {
          escalationReasons.push('migration detectada no diff');
        }
        if (diffResult.checks.dependencies?.violations?.length > 0) {
          escalationReasons.push('nova dependência detectada no diff');
        }

        checks.liteEscalation = {
          escalated: escalationReasons.length > 0,
          reasons: escalationReasons,
        };
        if (escalationReasons.length > 0) {
          errors.push(
            `Escalonamento obrigatório (lite → control): ${escalationReasons.join('; ')}. Rode "npx spec-man mode control" e abra spec completa.`
          );
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    installed: true,
    version: existing.version,
    demand: demandId,
    track: activeTrack,
    errors,
    warnings,
    checks,
  };
}

export default async function validate(args = []) {
  const jsonOutput = args.includes('--json');
  const checkDiff = args.includes('--diff');
  const strict = args.includes('--strict');
  const rawPhase = getFlagValue(args, ['--phase', '-p']);
  const phase = rawPhase ? String(rawPhase).trim().toLowerCase() : null;
  const track = getFlagValue(args, ['--track', '-t']);
  const base = getFlagValue(args, ['--base']);
  const taskId = getFlagValue(args, ['--task']);
  const projectRoot = resolve(process.cwd());

  const result = runValidation(projectRoot, { checkDiff, phase, base, taskId, strict, track });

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
