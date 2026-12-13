import { createHash } from 'crypto';
import { execSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';
import {
  DEFAULT_LEARN_LEVEL,
  VALID_LEARN_LEVELS,
  checkpointHasEvidence,
  countFixationAnswers,
} from '../validator/learn-checks.js';

function sha256Text(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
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

export function inferCodeLang(stack = '') {
  const s = String(stack || '').toLowerCase();
  if (/java|spring|quarkus|micronaut/.test(s)) return 'java';
  if (/kotlin|ktor/.test(s)) return 'kotlin';
  if (/python|django|fastapi|flask/.test(s)) return 'python';
  if (/go\b|golang/.test(s)) return 'go';
  if (/rust|cargo/.test(s)) return 'rust';
  if (/c#|csharp|dotnet|\.net/.test(s)) return 'csharp';
  if (/ts|typescript|next|nest|angular/.test(s)) return 'ts';
  if (/php|laravel/.test(s)) return 'php';
  if (/ruby|rails/.test(s)) return 'ruby';
  return 'js';
}

export function getLearnPaths(projectRoot, outputFolder = '_sdd') {
  const learnDir = join(projectRoot, outputFolder, 'learn');
  return {
    learnDir,
    progressPath: join(learnDir, 'progress.json'),
    curriculumPath: join(learnDir, 'curriculum.md'),
    errorNotebookPath: join(learnDir, 'error-notebook.md'),
    conceptMapPath: join(learnDir, 'concept-map.md'),
  };
}

export function loadLearnProgress(projectRoot, outputFolder = '_sdd') {
  const { progressPath } = getLearnPaths(projectRoot, outputFolder);
  if (!existsSync(progressPath)) return null;
  return readJsonSafe(progressPath);
}

export function saveLearnProgress(projectRoot, progress, outputFolder = '_sdd') {
  const { learnDir, progressPath } = getLearnPaths(projectRoot, outputFolder);
  mkdirSync(learnDir, { recursive: true });
  writeFileSync(progressPath, `${JSON.stringify(progress, null, 2)}\n`, 'utf8');
  return progressPath;
}

export function getActiveLearnLevel(progress) {
  const candidate = progress?.level || progress?.profile?.level || DEFAULT_LEARN_LEVEL;
  return VALID_LEARN_LEVELS.includes(candidate) ? candidate : DEFAULT_LEARN_LEVEL;
}

export function summarizeLevelEvidence(progress) {
  const lessons = Object.values(progress?.lessons || {});
  const completed = lessons.filter((l) => l.status === 'completed');
  const passedWithEvidence = lessons.filter((l) =>
    Array.isArray(l.checkpoints) && l.checkpoints.some((cp) => checkpointHasEvidence(cp))
  );
  const lowHintCompleted = completed.filter((l) => (l.max_hint_level ?? 0) <= 1 && !l.solution_revealed);
  const currentLevel = getActiveLearnLevel(progress);

  let suggestedNext = null;
  if (currentLevel === 'beginner' && completed.length >= 2) {
    suggestedNext = 'guided';
  } else if (currentLevel === 'guided' && lowHintCompleted.length >= 2) {
    suggestedNext = 'practice';
  }

  return {
    current_level: currentLevel,
    total_lessons: lessons.length,
    completed_lessons: completed.length,
    checkpoints_with_evidence: passedWithEvidence.length,
    low_hint_completed: lowHintCompleted.length,
    suggested_next_level: suggestedNext,
    auto_progression: false,
  };
}

export function setLearnLevel(projectRoot, nextLevelArg = null, { reason = '' } = {}) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) return { ok: false, error: 'O spec-man não está instalado neste projeto.' };

  const outputFolder = existing.state.output_folder || '_sdd';
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) {
    return { ok: false, error: 'Nenhuma trilha learn iniciada. Rode "npx spec-man start <demanda> --learn".' };
  }

  const evidence = summarizeLevelEvidence(progress);
  if (!nextLevelArg) {
    return { ok: true, changed: false, level: evidence.current_level, evidence };
  }

  const normalized = String(nextLevelArg).trim().toLowerCase();
  if (!VALID_LEARN_LEVELS.includes(normalized)) {
    return {
      ok: false,
      error: `Nível learn inválido "${nextLevelArg}". Use: ${VALID_LEARN_LEVELS.join(' | ')}.`,
    };
  }

  const previous = evidence.current_level;
  progress.level = normalized;
  if (progress.profile && typeof progress.profile === 'object') {
    progress.profile.level = normalized;
  }
  progress.level_history = Array.isArray(progress.level_history) ? progress.level_history : [];
  progress.level_history.push({
    from: previous,
    to: normalized,
    decided_by: 'human',
    reason: reason || 'decisão humana explícita via CLI',
    at: new Date().toISOString(),
  });
  saveLearnProgress(projectRoot, progress, outputFolder);
  updateCurriculumFile(projectRoot, progress, { outputFolder });

  const statePath = join(projectRoot, '.specman', 'state.json');
  const st = readJsonSafe(statePath) || existing.state;
  st.learn_level = normalized;
  writeFileSync(statePath, `${JSON.stringify(st, null, 2)}\n`, 'utf8');

  return {
    ok: true,
    changed: previous !== normalized,
    previous_level: previous,
    level: normalized,
    decided_by: 'human',
    evidence: summarizeLevelEvidence(progress),
  };
}

export function renderCurriculumMarkdown(progress, tasksOrder = []) {
  const activeLevel = getActiveLearnLevel(progress);
  const lines = [
    `# Currículo Learn — ${progress.demand_id}`,
    '',
    `> **Stack:** \`${progress.stack || progress.profile?.target_stack || 'agnóstico'}\` | **Nível ativo:** \`${activeLevel}\``,
    '> **Divisão de papéis:** Planner decide o quê e em que ordem (`depends_on`, `files_scope`, critério de pronto); Mentor transforma cada task em lesson didática em Markdown; Humano implementa, roda checkpoint e responde fixação.',
    '',
    '| Lesson / Task | Título | Conceito | Nível | Depende de | Status |',
    '| :--- | :--- | :--- | :--- | :--- | :--- |',
  ];

  const orderedIds = tasksOrder.length > 0
    ? [...new Set([...tasksOrder, ...Object.keys(progress.lessons || {})])]
    : Object.keys(progress.lessons || {});

  for (const id of orderedIds) {
    const lesson = progress.lessons?.[id];
    if (!lesson) continue;
    const deps = Array.isArray(lesson.depends_on) && lesson.depends_on.length > 0
      ? lesson.depends_on.join(', ')
      : '—';
    const lvl = lesson.level_at_start || activeLevel;
    lines.push(
      `| [\`${id}\`](./${id}/lesson.md) | ${lesson.title || id} | ${lesson.concept || '—'} | \`${lvl}\` | ${deps} | \`${lesson.status}\` |`
    );
  }
  lines.push('');
  return lines.join('\n');
}

export function updateCurriculumFile(projectRoot, progress, { tasksOrder = [], outputFolder = '_sdd' } = {}) {
  const { learnDir, curriculumPath } = getLearnPaths(projectRoot, outputFolder);
  mkdirSync(learnDir, { recursive: true });
  writeFileSync(curriculumPath, renderCurriculumMarkdown(progress, tasksOrder), 'utf8');
  return curriculumPath;
}

export function renderErrorNotebookMarkdown(progress) {
  const entries = Array.isArray(progress?.error_notebook) ? progress.error_notebook : [];
  const lines = [
    `# Caderno de Erros — ${progress?.demand_id || 'Learn'}`,
    '',
    '> **Regra do Mentor:** erro vira aula antes de correção pronta. Toda lição nova revisita um erro antigo registrado aqui antes de apresentar um conceito novo.',
    '',
    '| ID | Data | Lição | Sintoma / Erro | Causa Raiz | Regra para Não Repetir | Revisado em |',
    '| :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
  ];

  if (entries.length === 0) {
    lines.push('| — | — | — | *(Nenhum erro registrado ainda — registre com `npx spec-man learn error "<sintoma>" --cause "..." --rule "..."`)* | — | — | — |');
  } else {
    for (const e of entries) {
      const dateStr = String(e.at || '').slice(0, 10) || '—';
      const esc = (v) => String(v || '—').replace(/\|/g, '\\|').replace(/\n/g, ' ');
      lines.push(
        `| \`${esc(e.id || 'ERR')}\` | ${dateStr} | \`${esc(e.lesson_id || '—')}\` | ${esc(e.symptom)} | ${esc(e.cause)} | ${esc(e.rule)} | ${e.revisited_in ? `\`${esc(e.revisited_in)}\`` : 'pendente'} |`
      );
    }
  }
  lines.push('');
  return lines.join('\n');
}

export function updateErrorNotebookFile(projectRoot, progress, { outputFolder = '_sdd' } = {}) {
  const { learnDir, errorNotebookPath } = getLearnPaths(projectRoot, outputFolder);
  mkdirSync(learnDir, { recursive: true });
  writeFileSync(errorNotebookPath, renderErrorNotebookMarkdown(progress), 'utf8');
  return errorNotebookPath;
}

export function renderConceptMapMarkdown(progress) {
  const lessons = Object.values(progress?.lessons || {});
  const stack = progress?.stack || progress?.profile?.target_stack || 'agnóstico';
  const statusLabel = (s) => {
    if (s === 'completed') return 'fixado';
    if (s === 'checkpoint_passed' || s === 'reviewed') return 'praticado (aguardando fixação)';
    return 'em estudo';
  };

  const lines = [
    `# Mapa de Conceitos — ${progress?.demand_id || 'Learn'}`,
    '',
    `> **Stack:** \`${stack}\` | Um conceito novo por lição, construído na ordem das tasks do Planner.`,
    '',
    '| Conceito | Lição | Nível | Depende de | Estado | Fixado em |',
    '| :--- | :--- | :--- | :--- | :--- | :--- |',
  ];

  if (lessons.length === 0) {
    lines.push('| *(Nenhum conceito iniciado ainda)* | — | — | — | — | — |');
  } else {
    for (const l of lessons) {
      const deps = Array.isArray(l.depends_on) && l.depends_on.length > 0 ? l.depends_on.join(', ') : '—';
      const fixedAt = l.completed_at ? String(l.completed_at).slice(0, 10) : '—';
      lines.push(
        `| **${l.concept || l.title || l.id}** | [\`${l.id}\`](./${l.id}/lesson.md) | \`${l.level_at_start || getActiveLearnLevel(progress)}\` | ${deps} | ${statusLabel(l.status)} | ${fixedAt} |`
      );
    }
  }

  const edges = [];
  for (const l of lessons) {
    for (const dep of l.depends_on ?? []) {
      edges.push(`  ${dep}["${dep}"] --> ${l.id}["${l.id}: ${(l.concept || l.title || l.id).replace(/"/g, "'")}"]`);
    }
  }
  if (edges.length > 0) {
    lines.push('', '## Dependências entre Conceitos', '```mermaid', 'flowchart LR', ...edges, '```');
  }
  lines.push('');
  return lines.join('\n');
}

export function updateConceptMapFile(projectRoot, progress, { outputFolder = '_sdd' } = {}) {
  const { learnDir, conceptMapPath } = getLearnPaths(projectRoot, outputFolder);
  mkdirSync(learnDir, { recursive: true });
  writeFileSync(conceptMapPath, renderConceptMapMarkdown(progress), 'utf8');
  return conceptMapPath;
}

export function recordLearnError(projectRoot, { symptom, cause = '', rule = '', lessonId = null } = {}) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) return { ok: false, error: 'O spec-man não está instalado neste projeto.' };

  const outputFolder = existing.state.output_folder || '_sdd';
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false, error: 'Nenhuma trilha learn iniciada. Rode "npx spec-man start <demanda> --learn".' };

  const cleanSymptom = String(symptom || '').trim();
  if (cleanSymptom.length < 2) {
    return { ok: false, error: 'Informe o sintoma ou mensagem do erro (ex.: npx spec-man learn error "NullPointerException ao ler config").' };
  }

  progress.error_notebook = Array.isArray(progress.error_notebook) ? progress.error_notebook : [];
  const nextNum = progress.error_notebook.length + 1;
  const entry = {
    id: `ERR-${String(nextNum).padStart(2, '0')}`,
    lesson_id: lessonId || progress.current_lesson || null,
    symptom: cleanSymptom,
    cause: String(cause || 'investigar causa raiz antes da correção').trim(),
    rule: String(rule || 'confirmar diagnóstico e teste antes de alterar código').trim(),
    revisited_in: null,
    at: new Date().toISOString(),
  };
  progress.error_notebook.push(entry);
  saveLearnProgress(projectRoot, progress, outputFolder);
  const errorNotebookPath = updateErrorNotebookFile(projectRoot, progress, { outputFolder });

  return { ok: true, entry, error_notebook_path: errorNotebookPath };
}

function pickPriorErrorForReview(progress, currentLessonId) {
  const entries = Array.isArray(progress?.error_notebook) ? progress.error_notebook : [];
  const prior = entries.filter((e) => e.lesson_id !== currentLessonId);
  if (prior.length === 0) return null;
  const unrevisited = prior.find((e) => !e.revisited_in);
  return unrevisited || prior[prior.length - 1];
}

export function initLearnLesson(
  projectRoot,
  {
    demandId,
    lessonId,
    taskId = null,
    title,
    description = '',
    concept,
    stack,
    level = null,
    sessionMinutes = 45,
    checkpoint,
    acceptanceCriteria,
    filesScope = [],
    dependsOn = [],
    createSolution = null,
    outputFolder = '_sdd',
  }
) {
  const { learnDir } = getLearnPaths(projectRoot, outputFolder);
  const lessonDir = join(learnDir, lessonId);
  mkdirSync(lessonDir, { recursive: true });

  const existing = loadLearnProgress(projectRoot, outputFolder) || {
    demand_id: demandId,
    stack: stack || '',
    current_lesson: lessonId,
    lessons: {},
  };

  const resolvedLevel = VALID_LEARN_LEVELS.includes(String(level || '').toLowerCase())
    ? String(level).toLowerCase()
    : getActiveLearnLevel(existing);

  const tplCandidates = (relPaths) => [
    ...relPaths.map((p) => join(projectRoot, '.specman', 'templates', p)),
    ...relPaths.map((p) => resolve(import.meta.dirname, '..', '..', 'templates', p)),
  ];
  const readTpl = (relPaths, fallback) => {
    const p = tplCandidates(relPaths).find((c) => existsSync(c));
    return p ? readFileSync(p, 'utf8') : fallback;
  };

  const scopeList = Array.isArray(filesScope) && filesScope.length > 0
    ? filesScope.map((f) => `- \`${f}\` — *(responsabilidade deste arquivo na task ${taskId || lessonId})*`).join('\n')
    : '- `<!-- caminho/do/arquivo -->` — *(função deste arquivo na task)*';

  const acText = Array.isArray(acceptanceCriteria)
    ? acceptanceCriteria.join('; ')
    : (acceptanceCriteria || 'Critério principal da demanda verificado');

  const cpCmd = checkpoint || 'npm test';
  const codeLang = inferCodeLang(stack || existing.stack);

  const priorError = pickPriorErrorForReview(existing, lessonId);
  const errorReviewBlock = priorError
    ? [
        '## Revisão de Erro Antigo',
        `> Antes do conceito novo, revisite \`${priorError.id}\` (da lição \`${priorError.lesson_id || 'anterior'}\`):`,
        `> - **Erro encontrado:** ${priorError.symptom}`,
        `> - **Causa raiz:** ${priorError.cause}`,
        `> - **Regra para não repetir:** ${priorError.rule}`,
      ].join('\n')
    : '> **Revisão de erro antigo:** nenhum erro anterior registrado ainda em `_sdd/learn/error-notebook.md`. Se encontrar um erro nesta task, registre-o com `npx spec-man learn error "<sintoma>"` antes de corrigir.';

  const replaceVars = (txt) =>
    txt
      .replaceAll('{{LESSON_ID}}', lessonId)
      .replaceAll('{{TASK_ID}}', taskId || lessonId)
      .replaceAll('{{DEMAND_ID}}', demandId)
      .replaceAll('{{TITLE}}', title || demandId)
      .replaceAll('{{GOAL}}', description || title || demandId)
      .replaceAll('{{CONCEPT}}', concept || 'Arquitetura & Implementação Guiada')
      .replaceAll('{{STACK}}', stack || existing.stack || 'agnóstico')
      .replaceAll('{{SESSION_MINUTES}}', String(sessionMinutes || 45))
      .replaceAll('{{CHECKPOINT}}', cpCmd)
      .replaceAll('{{SETUP_CMD}}', 'npm install')
      .replaceAll('{{RUN_CMD}}', cpCmd)
      .replaceAll('{{CODE_LANG}}', codeLang)
      .replaceAll('{{FILES_SCOPE_LIST}}', scopeList)
      .replaceAll('{{ACCEPTANCE_CRITERIA}}', acText)
      .replaceAll('{{ERROR_REVIEW_BLOCK}}', errorReviewBlock);

  const lessonPath = join(lessonDir, 'lesson.md');
  const createdNewLesson = !existsSync(lessonPath);
  if (createdNewLesson) {
    const lessonTpl = readTpl(
      [`learn/lesson-${resolvedLevel}.md`, `artifacts/lesson-template.md`, 'lesson-template.md'],
      `# Lição ${lessonId} — ${title}\n`
    );
    writeFileSync(lessonPath, replaceVars(lessonTpl), 'utf8');
    if (priorError && !priorError.revisited_in) {
      priorError.revisited_in = lessonId;
    }
  }

  const hintsPath = join(lessonDir, 'hints.md');
  if (!existsSync(hintsPath)) {
    const hintsTpl = readTpl(
      ['hints-template.md', 'artifacts/hints-template.md'],
      `# Dicas — ${lessonId}\n\n## Nível 1\n- Revise o mapa de arquivos.\n`
    );
    writeFileSync(hintsPath, replaceVars(hintsTpl), 'utf8');
  }

  const needsSolution = createSolution !== null ? Boolean(createSolution) : resolvedLevel !== 'beginner';
  const solutionPath = join(lessonDir, 'solution.md');
  let solutionHash = null;
  if (needsSolution) {
    if (!existsSync(solutionPath)) {
      writeFileSync(
        solutionPath,
        `# Solução Lacrada — ${lessonId}\n\n> Preenchida pelo Mentor na abertura da lição e lacrada por SHA-256.\n`,
        'utf8'
      );
    }
    solutionHash = sha256Text(readFileSync(solutionPath, 'utf8'));
  }

  const notesPath = join(lessonDir, 'notes.md');
  if (!existsSync(notesPath)) {
    writeFileSync(
      notesPath,
      [
        `# Notas & Fixação — ${lessonId}`,
        '',
        '## Mini-Desafio de Variação (sem roteiro — após o checkpoint)',
        '- Variação escolhida e teste criado:',
        '',
        '## Fixação',
        '1. Em uma frase, qual problema o conceito desta lição resolve?',
        '-',
        '',
        '2. Qual invariante ou decisão não pode quebrar nesta implementação?',
        '-',
        '',
        '3. O que mudaria nesta solução em outro cenário ou caso de borda?',
        '-',
        '',
      ].join('\n'),
      'utf8'
    );
  }

  existing.demand_id = demandId;
  if (stack) existing.stack = stack;
  if (!existing.level) existing.level = resolvedLevel;
  if (!existing.current_lesson) existing.current_lesson = lessonId;
  existing.lessons[lessonId] = existing.lessons[lessonId] || {
    id: lessonId,
    title: title || demandId,
    concept: concept || 'Arquitetura & Implementação Guiada',
    level_at_start: resolvedLevel,
    ...(Array.isArray(dependsOn) && dependsOn.length > 0 ? { depends_on: dependsOn } : {}),
    status: 'in_progress',
    max_hint_level: 0,
    solution_sha256: solutionHash,
    solution_revealed: false,
    solution_revealed_at: null,
    checkpoints: [],
    hint_history: [],
    fixation_answered: 0,
    fixation_completed: false,
    duration_minutes: null,
    started_at: new Date().toISOString(),
    completed_at: null,
  };

  saveLearnProgress(projectRoot, existing, outputFolder);
  const curriculumPath = updateCurriculumFile(projectRoot, existing, { outputFolder });
  const errorNotebookPath = updateErrorNotebookFile(projectRoot, existing, { outputFolder });
  const conceptMapPath = updateConceptMapFile(projectRoot, existing, { outputFolder });
  return {
    lessonDir,
    lessonPath,
    hintsPath,
    solutionPath: needsSolution ? solutionPath : null,
    notesPath,
    curriculumPath,
    errorNotebookPath,
    conceptMapPath,
    revisitedError: createdNewLesson && priorError ? priorError.id : null,
    level: resolvedLevel,
    solutionHash,
  };
}

export function generateLessonsFromBacklog(
  projectRoot,
  { taskId = null, level = null, stack = null, outputFolder = null } = {}
) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    return { ok: false, error: 'O spec-man não está instalado neste projeto.' };
  }

  const outFolder = outputFolder || existing.state.output_folder || '_sdd';
  const demandId = existing.state.active_demand;
  if (!demandId) {
    return { ok: false, error: 'Nenhuma demanda ativa em .specman/state.json.' };
  }

  const backlogPath = join(projectRoot, outFolder, 'specs', demandId, 'backlog.json');
  if (!existsSync(backlogPath)) {
    return { ok: false, error: `backlog.json não encontrado em ${outFolder}/specs/${demandId}/backlog.json.` };
  }

  const backlog = readJsonSafe(backlogPath);
  const allTasks = [];
  for (const epic of backlog.epics ?? []) {
    for (const story of epic.stories ?? []) {
      for (const task of story.tasks ?? []) {
        allTasks.push(task);
      }
    }
  }

  const targetTasks = taskId
    ? allTasks.filter((t) => String(t.id).toLowerCase() === String(taskId).toLowerCase())
    : allTasks;

  if (targetTasks.length === 0) {
    return {
      ok: false,
      error: taskId ? `Task "${taskId}" não encontrada no backlog.json.` : 'Nenhuma task encontrada no backlog.json.',
    };
  }

  const resolvedStack = stack || existing.state.stack || loadLearnProgress(projectRoot, outFolder)?.stack || '';
  const generated = [];

  for (const task of targetTasks) {
    const res = initLearnLesson(projectRoot, {
      demandId,
      lessonId: task.id,
      taskId: task.id,
      title: task.title,
      description: task.description || task.title,
      concept: task.concept || task.title,
      stack: resolvedStack,
      level,
      sessionMinutes: task.estimate_minutes || 45,
      checkpoint: task.checkpoint || 'npm test',
      acceptanceCriteria: task.acceptance_criteria || [],
      filesScope: task.files_scope || [],
      dependsOn: task.depends_on || [],
      outputFolder: outFolder,
    });
    generated.push({
      task_id: task.id,
      lesson_id: task.id,
      level: res.level,
      lesson_path: res.lessonPath,
      depends_on: task.depends_on || [],
      files_scope: task.files_scope || [],
    });
  }

  const progress = loadLearnProgress(projectRoot, outFolder);
  if (progress) {
    if (!progress.current_lesson || !progress.lessons[progress.current_lesson]) {
      progress.current_lesson = generated[0].lesson_id;
    }
    saveLearnProgress(projectRoot, progress, outFolder);
    updateCurriculumFile(projectRoot, progress, {
      tasksOrder: allTasks.map((t) => t.id),
      outputFolder: outFolder,
    });
    updateConceptMapFile(projectRoot, progress, { outputFolder: outFolder });
    updateErrorNotebookFile(projectRoot, progress, { outputFolder: outFolder });
  }

  const paths = getLearnPaths(projectRoot, outFolder);
  return {
    ok: true,
    demand_id: demandId,
    generated_count: generated.length,
    lessons: generated,
    curriculum_path: paths.curriculumPath,
    error_notebook_path: paths.errorNotebookPath,
    concept_map_path: paths.conceptMapPath,
  };
}

export function revealHint(projectRoot, level = 1, lessonIdArg = null) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) return { ok: false, error: 'O spec-man não está instalado neste projeto.' };

  const outputFolder = existing.state.output_folder || '_sdd';
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false, error: 'Nenhuma trilha learn iniciada. Rode "npx spec-man start <demanda> --learn".' };

  const lessonId = lessonIdArg || progress.current_lesson;
  const lesson = progress.lessons?.[lessonId];
  if (!lesson) return { ok: false, error: `Lição "${lessonId}" não encontrada em progress.json.` };

  const lvl = Math.min(3, Math.max(1, Number(level) || 1));
  lesson.max_hint_level = Math.max(lesson.max_hint_level || 0, lvl);
  lesson.hint_history = lesson.hint_history || [];
  lesson.hint_history.push({ level: lvl, at: new Date().toISOString() });
  saveLearnProgress(projectRoot, progress, outputFolder);

  const statePath = join(projectRoot, '.specman', 'state.json');
  const st = readJsonSafe(statePath) || existing.state;
  st.hint_level = lesson.max_hint_level;
  writeFileSync(statePath, `${JSON.stringify(st, null, 2)}\n`, 'utf8');

  const hintsPath = join(projectRoot, outputFolder, 'learn', lessonId, 'hints.md');
  const hintsText = existsSync(hintsPath) ? readFileSync(hintsPath, 'utf8') : '';
  return { ok: true, lesson_id: lessonId, level: lvl, max_hint_level: lesson.max_hint_level, hints_path: hintsPath, hints_text: hintsText };
}

export function sealSolution(projectRoot, lessonIdArg = null) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) return { ok: false, error: 'O spec-man não está instalado neste projeto.' };
  const outputFolder = existing.state.output_folder || '_sdd';
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false, error: 'Nenhuma trilha learn iniciada.' };

  const lessonId = lessonIdArg || progress.current_lesson;
  const lesson = progress.lessons?.[lessonId];
  if (!lesson) return { ok: false, error: `Lição "${lessonId}" não encontrada.` };

  const solutionPath = join(projectRoot, outputFolder, 'learn', lessonId, 'solution.md');
  if (!existsSync(solutionPath)) return { ok: false, error: 'solution.md não encontrada.' };

  const hash = sha256Text(readFileSync(solutionPath, 'utf8'));
  lesson.solution_sha256 = hash;
  saveLearnProgress(projectRoot, progress, outputFolder);
  return { ok: true, lesson_id: lessonId, solution_sha256: hash };
}

export function revealSolution(projectRoot, lessonIdArg = null) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) return { ok: false, error: 'O spec-man não está instalado neste projeto.' };
  const outputFolder = existing.state.output_folder || '_sdd';
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false, error: 'Nenhuma trilha learn iniciada.' };

  const lessonId = lessonIdArg || progress.current_lesson;
  const lesson = progress.lessons?.[lessonId];
  if (!lesson) return { ok: false, error: `Lição "${lessonId}" não encontrada.` };

  const solutionPath = join(projectRoot, outputFolder, 'learn', lessonId, 'solution.md');
  if (!existsSync(solutionPath)) return { ok: false, error: 'solution.md não encontrada.' };

  const content = readFileSync(solutionPath, 'utf8');
  const currentHash = sha256Text(content);
  const intact = !lesson.solution_sha256 || lesson.solution_sha256 === currentHash;

  lesson.solution_revealed = true;
  lesson.solution_revealed_at = new Date().toISOString();
  saveLearnProgress(projectRoot, progress, outputFolder);

  return { ok: true, lesson_id: lessonId, intact, solution_sha256: currentHash, solution_path: solutionPath, content };
}

export function recordCheckpoint(projectRoot, { cmd = null, passed = true, note = '', evidence = '', lessonId = null } = {}) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) return { ok: false, error: 'O spec-man não está instalado neste projeto.' };
  const outputFolder = existing.state.output_folder || '_sdd';
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false, error: 'Nenhuma trilha learn iniciada.' };

  const id = lessonId || progress.current_lesson;
  const lesson = progress.lessons?.[id];
  if (!lesson) return { ok: false, error: `Lição "${id}" não encontrada.` };

  let checkPassed = Boolean(passed);
  let capturedEvidence = String(evidence || '').trim();

  if (cmd) {
    try {
      const out = execSync(cmd, { cwd: projectRoot, stdio: 'pipe', encoding: 'utf8' });
      checkPassed = true;
      const snippet = String(out || '').trim().split('\n').slice(-2).join(' | ').slice(0, 180);
      capturedEvidence = capturedEvidence || (snippet ? `exit=0: ${snippet}` : 'exit=0');
    } catch (err) {
      checkPassed = false;
      capturedEvidence = capturedEvidence || `exit=${err.status ?? 1}`;
    }
  } else if (checkPassed && !capturedEvidence && String(note || '').trim().length < 3) {
    return {
      ok: false,
      error: 'Checkpoint aprovado exige evidência real: informe --cmd "<comando>" ou --evidence "<saída/prova>".',
    };
  }

  lesson.checkpoints = lesson.checkpoints || [];
  lesson.checkpoints.push({
    command: cmd || 'manual',
    passed: checkPassed,
    note,
    ...(capturedEvidence ? { evidence: capturedEvidence } : {}),
    at: new Date().toISOString(),
  });
  if (checkPassed && lesson.status === 'in_progress') {
    lesson.status = 'checkpoint_passed';
  }
  if (!checkPassed) {
    progress.error_notebook = Array.isArray(progress.error_notebook) ? progress.error_notebook : [];
    const nextNum = progress.error_notebook.length + 1;
    progress.error_notebook.push({
      id: `ERR-${String(nextNum).padStart(2, '0')}`,
      lesson_id: id,
      symptom: `Falha no checkpoint (${cmd || 'manual'}): ${capturedEvidence || note || 'falha'}`,
      cause: note || 'analisar saída do checkpoint antes de ajustar',
      rule: 'reproduzir erro e diagnosticar causa raiz antes da correção',
      revisited_in: null,
      at: new Date().toISOString(),
    });
  }
  saveLearnProgress(projectRoot, progress, outputFolder);
  updateCurriculumFile(projectRoot, progress, { outputFolder });
  updateErrorNotebookFile(projectRoot, progress, { outputFolder });
  updateConceptMapFile(projectRoot, progress, { outputFolder });
  return {
    ok: checkPassed,
    lesson_id: id,
    status: lesson.status,
    command: cmd || 'manual',
    evidence: capturedEvidence,
    passed: checkPassed,
    ...(checkPassed ? { next_step: 'Faça agora o Mini-Desafio de Variação (sem roteiro) descrito em lesson.md e responda a fixação em notes.md.' } : {}),
  };
}

export function completeLesson(projectRoot, { lessonId = null } = {}) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) return { ok: false, error: 'O spec-man não está instalado neste projeto.' };
  const outputFolder = existing.state.output_folder || '_sdd';
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false, error: 'Nenhuma trilha learn iniciada.' };

  const id = lessonId || progress.current_lesson;
  const lesson = progress.lessons?.[id];
  if (!lesson) return { ok: false, error: `Lição "${id}" não encontrada.` };

  const checkpoints = Array.isArray(lesson.checkpoints) ? lesson.checkpoints : [];
  if (!checkpoints.some((cp) => checkpointHasEvidence(cp))) {
    return { ok: false, error: `Lição "${id}" não pode fechar sem checkpoint aprovado com evidência.` };
  }

  const notesPath = join(projectRoot, outputFolder, 'learn', id, 'notes.md');
  const notesText = existsSync(notesPath) ? readFileSync(notesPath, 'utf8') : '';
  const answeredCount = countFixationAnswers(notesText);
  if (answeredCount < 3) {
    return {
      ok: false,
      error: `Lição "${id}" exige 3 perguntas de fixação respondidas em notes.md (encontradas: ${answeredCount}/3).`,
    };
  }

  const completedAt = new Date();
  lesson.status = 'completed';
  lesson.fixation_answered = answeredCount;
  lesson.fixation_completed = true;
  lesson.completed_at = completedAt.toISOString();
  if (lesson.started_at) {
    const startMs = Date.parse(lesson.started_at);
    if (!Number.isNaN(startMs)) {
      lesson.duration_minutes = Math.max(0, Math.round(((completedAt.getTime() - startMs) / 60000) * 10) / 10);
    }
  }
  saveLearnProgress(projectRoot, progress, outputFolder);
  updateCurriculumFile(projectRoot, progress, { outputFolder });
  updateConceptMapFile(projectRoot, progress, { outputFolder });
  return {
    ok: true,
    lesson_id: id,
    status: 'completed',
    fixation_answered: answeredCount,
    duration_minutes: lesson.duration_minutes ?? null,
    evidence: summarizeLevelEvidence(progress),
  };
}

export default async function learn(args = []) {
  const sub = (args[0] || 'status').toLowerCase();
  const jsonMode = args.includes('--json');
  const projectRoot = process.cwd();
  const existing = checkExistingInstallation(projectRoot);
  const outputFolder = existing.state?.output_folder || '_sdd';

  let result;
  if (sub === 'status') {
    const progress = existing.installed ? loadLearnProgress(projectRoot, outputFolder) : null;
    result = progress
      ? { ok: true, ...progress }
      : { ok: false, error: 'Nenhuma trilha learn ativa. Rode "npx spec-man start <demanda> --learn".' };
  } else if (sub === 'level') {
    const positionalTarget = args.slice(1).find((a, idx, arr) => !a.startsWith('-') && arr[idx - 1] !== '--reason');
    const reason = getFlagValue(args, ['--reason']) || '';
    result = setLearnLevel(projectRoot, positionalTarget || null, { reason });
  } else if (sub === 'generate') {
    result = generateLessonsFromBacklog(projectRoot, {
      taskId: getFlagValue(args, ['--task', '-t']),
      level: getFlagValue(args, ['--level', '-l']),
      stack: getFlagValue(args, ['--stack', '-s']),
    });
  } else if (sub === 'hint') {
    const level = getFlagValue(args, ['--level', '-l']) || 1;
    result = revealHint(projectRoot, level, getFlagValue(args, ['--lesson']));
  } else if (sub === 'seal') {
    result = sealSolution(projectRoot, getFlagValue(args, ['--lesson']));
  } else if (sub === 'solution') {
    result = revealSolution(projectRoot, getFlagValue(args, ['--lesson']));
  } else if (sub === 'checkpoint') {
    const cmd = getFlagValue(args, ['--cmd', '-c']);
    const fail = args.includes('--fail');
    const note = getFlagValue(args, ['--note']) || '';
    const evidence = getFlagValue(args, ['--evidence']) || '';
    result = recordCheckpoint(projectRoot, {
      cmd,
      passed: !fail,
      note,
      evidence,
      lessonId: getFlagValue(args, ['--lesson']),
    });
  } else if (sub === 'complete') {
    result = completeLesson(projectRoot, { lessonId: getFlagValue(args, ['--lesson']) });
  } else if (sub === 'error') {
    const symptomParts = args.slice(1).filter(
      (a, idx, arr) =>
        !a.startsWith('-') &&
        arr[idx - 1] !== '--cause' &&
        arr[idx - 1] !== '--rule' &&
        arr[idx - 1] !== '--lesson'
    );
    result = recordLearnError(projectRoot, {
      symptom: symptomParts.join(' ').trim(),
      cause: getFlagValue(args, ['--cause']) || '',
      rule: getFlagValue(args, ['--rule']) || '',
      lessonId: getFlagValue(args, ['--lesson']),
    });
  } else if (sub === 'review') {
    const progress = existing.installed ? loadLearnProgress(projectRoot, outputFolder) : null;
    const lessonId = getFlagValue(args, ['--lesson']) || progress?.current_lesson;
    const reviewPath = lessonId ? join(projectRoot, outputFolder, 'learn', lessonId, 'review.md') : null;
    if (reviewPath && !existsSync(reviewPath)) {
      mkdirSync(join(projectRoot, outputFolder, 'learn', lessonId), { recursive: true });
      writeFileSync(
        reviewPath,
        `# Review Pedagógico — ${lessonId}\n\n> Preenchido pelo Reviewer explicando pontos de melhoria, riscos e simplificações no diff do humano.\n`,
        'utf8'
      );
    }
    result = reviewPath
      ? { ok: true, lesson_id: lessonId, review_path: reviewPath }
      : { ok: false, error: 'Nenhuma lição ativa para review.' };
  } else {
    result = {
      ok: false,
      error: `Subcomando learn desconhecido: "${sub}". Use: status, level, generate, hint, checkpoint, complete, error, review, seal, solution.`,
    };
  }

  if (jsonMode) {
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
    return;
  }

  const { default: chalk } = await import('chalk');
  if (!result.ok) {
    console.error(chalk.red(`\n  ✖ ${result.error}\n`));
    process.exitCode = 1;
    return;
  }

  if (sub === 'status') {
    const cur = result.lessons?.[result.current_lesson] || {};
    console.log('');
    console.log(chalk.hex('#34d399').bold(`  🎓 Modo Learn — ${result.demand_id}`));
    console.log(`     Lição atual:   ${chalk.cyan(result.current_lesson)} (${cur.status || 'in_progress'})`);
    console.log(`     Nível ativo:   ${chalk.bold(getActiveLearnLevel(result))} (lição: ${cur.level_at_start || getActiveLearnLevel(result)})`);
    console.log(`     Stack:         ${result.stack || result.profile?.target_stack || 'agnóstico'}`);
    console.log(`     Dica máxima:   Nível ${cur.max_hint_level ?? 0}/3`);
    console.log(`     Solução:       ${cur.solution_revealed ? chalk.yellow('revelada') : (cur.solution_sha256 ? chalk.green('lacrada (SHA-256)') : chalk.gray('inline na lesson'))}`);
    console.log('');
  } else if (sub === 'level') {
    const ev = result.evidence || {};
    if (result.changed) {
      console.log(chalk.hex('#34d399').bold(`\n  🎯 Nível Learn alterado por decisão humana: ${result.previous_level} → ${result.level}\n`));
    } else {
      console.log(chalk.hex('#34d399').bold(`\n  🎯 Nível Learn atual: ${result.level}\n`));
    }
    console.log(chalk.gray(`  Evidência acumulada: ${ev.completed_lessons ?? 0}/${ev.total_lessons ?? 0} lições concluídas · ${ev.checkpoints_with_evidence ?? 0} checkpoint(s) com evidência`));
    if (ev.suggested_next_level) {
      console.log(chalk.cyan(`  Sugestão (decisão humana obrigatória): rode "npx spec-man learn level ${ev.suggested_next_level}" se quiser avançar.\n`));
    } else {
      console.log(chalk.gray('  Progressão nunca é automática — você decide quando mudar com "npx spec-man learn level <beginner|guided|practice>".\n'));
    }
  } else if (sub === 'generate') {
    console.log(chalk.hex('#34d399').bold(`\n  📚 ${result.generated_count} lição(ões) gerada(s) a partir do backlog do Planner\n`));
    console.log(chalk.gray(`  Currículo: ${result.curriculum_path}\n`));
  } else if (sub === 'hint') {
    console.log(chalk.hex('#34d399').bold(`\n  💡 Dica Nível ${result.level} registrada (${result.lesson_id})\n`));
    console.log(chalk.gray(`  Arquivo: ${result.hints_path}\n`));
  } else if (sub === 'solution') {
    console.log(chalk.yellow.bold(`\n  🔓 Solução revelada e registrada (${result.lesson_id})`));
    console.log(`     Integridade SHA-256: ${result.intact ? chalk.green('íntegra') : chalk.red('alterada após abertura')}`);
    console.log(chalk.gray(`     Arquivo: ${result.solution_path}\n`));
  } else if (sub === 'error') {
    console.log(chalk.yellow.bold(`\n  📓 Erro ${result.entry.id} registrado no Caderno de Erros (${result.entry.lesson_id || 'geral'})\n`));
    console.log(chalk.gray(`  Arquivo: ${result.error_notebook_path}\n`));
  } else if (sub === 'checkpoint') {
    console.log(chalk.green(`\n  ✓ Checkpoint aprovado com evidência (${result.lesson_id})`));
    if (result.next_step) console.log(chalk.cyan(`  → Próximo passo: ${result.next_step}\n`));
  } else {
    console.log(chalk.green(`\n  ✓ learn ${sub} concluído (${result.lesson_id || ''})\n`));
  }
}
