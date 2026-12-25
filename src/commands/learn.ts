import { createHash } from 'crypto';
import { execFileSync, execSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { checkExistingInstallation } from '../installer/validator.js';
import { detectEngines, ENGINES } from '../installer/detector.js';
import { buildDefaultAnswers } from '../installer/prompts.js';
import { Writer } from '../installer/writer.js';
import { buildManifest, saveManifest } from '../installer/manifest.js';
import { loadProjectConfig, updateTomlKey } from '../utils/config-loader.js';
import { readJsonSafe, writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';
import { resolveDemandDir, resolveDemandRelativePath } from '../utils/demand-paths.js';
import { deriveSourceName, inspectSourceProject, type InspectSourceResult } from '../utils/source-inspector.js';
import {
  animateLearnSplash,
  animateSquadEntrance,
  clearTerminalForLogo,
  renderLearnHeader,
  renderLearnLogo,
} from '../utils/banner.js';
import {
  DEFAULT_LEARN_LEVEL,
  VALID_LEARN_LEVELS,
  checkpointHasEvidence,
  countFixationAnswers,
  type LearnCheckpoint,
  type LearnLevel,
} from '../validator/learn-checks.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');

const KNOWN_LEARN_SUBCOMMANDS = new Set([
  'status',
  'start',
  'phase',
  'level',
  'generate',
  'hint',
  'seal',
  'solution',
  'checkpoint',
  'complete',
  'error',
  'review',
]);

export interface LearnErrorEntry {
  id: string;
  lesson_id: string | null;
  symptom: string;
  cause: string;
  rule: string;
  revisited_in: string | null;
  at: string;
}

export interface LearnLessonEntry {
  id: string;
  title: string;
  concept: string;
  level_at_start: LearnLevel;
  depends_on?: string[];
  status: string;
  max_hint_level: number;
  solution_sha256: string | null;
  solution_revealed: boolean;
  solution_revealed_at: string | null;
  checkpoints: Array<LearnCheckpoint & { at: string }>;
  hint_history: Array<{ level: number; at: string }>;
  fixation_answered: number;
  fixation_completed: boolean;
  duration_minutes: number | null;
  started_at: string;
  completed_at: string | null;
}

export interface LearnPhaseEntry {
  phase: number;
  title: string;
  status: string;
  lesson_id: string;
  includes: string[];
  excludes: string[];
  learning_outcomes: string[];
  guide_path: string;
  next_evolution: string;
}

export interface LearnProgress {
  demand_id: string;
  stack?: string;
  level?: LearnLevel;
  profile?: { level?: LearnLevel; target_stack?: string };
  session_mode?: string;
  input_kind?: string;
  topic?: string;
  current_phase?: number;
  current_lesson: string | null;
  phases?: LearnPhaseEntry[];
  lessons: Record<string, LearnLessonEntry>;
  error_notebook?: LearnErrorEntry[];
  level_history?: Array<{ from: string; to: string; decided_by: string; reason: string; at: string }>;
}

function getVersion(): string {
  try {
    return readJsonSafe<{ version?: string }>(join(REPO_ROOT, 'package.json')).version ?? '3.0.0';
  } catch {
    return '3.0.0';
  }
}

function slugifyLearn(text: string): string {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || 'estudo';
}

export function inferLearnInputKind(
  rawText = '',
  { from = null, stack = '' }: { from?: string | null; stack?: string } = {}
): 'project' | 'demand' | 'technology' | 'topic' {
  if (from) return 'project';
  const clean = String(rawText || '').trim();
  const lower = clean.toLowerCase();
  if (/\b(projeto|app|sistema|plataforma|clonar|adaptar|microsservi[cç]o|api completa|e-commerce|saas)\b/.test(lower)) {
    return 'project';
  }
  if (/\b(criar|implementar|corrigir|adicionar|endpoint|tela|feature|bug|demanda)\b/.test(lower)) {
    return 'demand';
  }
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= 3 && (stack || /\b(java|spring|quarkus|node|typescript|react|next|python|fastapi|django|go|golang|rust|kotlin|docker|kubernetes|kafka|postgres|graphql|sql|prisma|redis|vue|angular)\b/i.test(lower))) {
    return 'technology';
  }
  return 'topic';
}

function sha256Text(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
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

export function inferCodeLang(stack = ''): string {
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

export function getLearnPaths(projectRoot: string, outputFolder = '.specman') {
  const learnDir = join(projectRoot, outputFolder, 'learn');
  return {
    learnDir,
    progressPath: join(learnDir, 'progress.json'),
    roadmapPath: join(learnDir, 'roadmap.md'),
    phasesDir: join(learnDir, 'phases'),
    curriculumPath: join(learnDir, 'curriculum.md'),
    errorNotebookPath: join(learnDir, 'error-notebook.md'),
    conceptMapPath: join(learnDir, 'concept-map.md'),
  };
}

export function loadLearnProgress(projectRoot: string, outputFolder = '.specman'): LearnProgress | null {
  const { progressPath } = getLearnPaths(projectRoot, outputFolder);
  if (!existsSync(progressPath)) return null;
  return readJsonSafe<LearnProgress>(progressPath);
}

export function saveLearnProgress(projectRoot: string, progress: LearnProgress, outputFolder = '.specman'): string {
  const { learnDir, progressPath } = getLearnPaths(projectRoot, outputFolder);
  mkdirSync(learnDir, { recursive: true });
  writeFileSync(progressPath, `${JSON.stringify(progress, null, 2)}\n`, 'utf8');
  return progressPath;
}

export function getActiveLearnLevel(progress: LearnProgress | null | undefined): LearnLevel {
  const candidate = progress?.level || progress?.profile?.level || DEFAULT_LEARN_LEVEL;
  return (VALID_LEARN_LEVELS as readonly string[]).includes(candidate) ? (candidate as LearnLevel) : DEFAULT_LEARN_LEVEL;
}

export function summarizeLevelEvidence(progress: LearnProgress | null | undefined) {
  const lessons = Object.values(progress?.lessons || {});
  const completed = lessons.filter((l) => l.status === 'completed');
  const passedWithEvidence = lessons.filter((l) =>
    Array.isArray(l.checkpoints) && l.checkpoints.some((cp) => checkpointHasEvidence(cp))
  );
  const lowHintCompleted = completed.filter((l) => (l.max_hint_level ?? 0) <= 1 && !l.solution_revealed);
  const currentLevel = getActiveLearnLevel(progress);

  let suggestedNext: LearnLevel | null = null;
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

export function setLearnLevel(
  projectRoot: string,
  nextLevelArg: string | null = null,
  { reason = '' }: { reason?: string } = {}
) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) return { ok: false as const, error: 'O spec-man não está instalado neste projeto.' };

  const outputFolder = String(existing.state.output_folder || '.specman');
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) {
    return { ok: false as const, error: 'Nenhuma trilha learn iniciada. Rode "npx @wester.toliveira/spec-man start <demanda> --learn".' };
  }

  const evidence = summarizeLevelEvidence(progress);
  if (!nextLevelArg) {
    return { ok: true as const, changed: false, level: evidence.current_level, evidence };
  }

  const normalized = String(nextLevelArg).trim().toLowerCase();
  if (!(VALID_LEARN_LEVELS as readonly string[]).includes(normalized)) {
    return {
      ok: false as const,
      error: `Nível learn inválido "${nextLevelArg}". Use: ${VALID_LEARN_LEVELS.join(' | ')}.`,
    };
  }

  const previous = evidence.current_level;
  progress.level = normalized as LearnLevel;
  if (progress.profile && typeof progress.profile === 'object') {
    progress.profile.level = normalized as LearnLevel;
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
  const st = readJsonSafe<Record<string, unknown>>(statePath) || existing.state;
  st.learn_level = normalized;
  writeFileSync(statePath, `${JSON.stringify(st, null, 2)}\n`, 'utf8');

  return {
    ok: true as const,
    changed: previous !== normalized,
    previous_level: previous,
    level: normalized as LearnLevel,
    decided_by: 'human',
    evidence: summarizeLevelEvidence(progress),
  };
}

export function renderCurriculumMarkdown(progress: LearnProgress, tasksOrder: string[] = []): string {
  const activeLevel = getActiveLearnLevel(progress);
  const lines = [
    `# Currículo Learn — ${progress.demand_id}`,
    '',
    `> **Stack:** \`${progress.stack || progress.profile?.target_stack || 'agnóstico'}\` | **Modo:** \`learn\` (implementação passo a passo + código-fonte + decisões/motivos em Markdown)`,
    '> **Divisão de papéis:** Planner define as tasks (`depends_on`, `files_scope`, critérios de aceite); Mentor escreve o guia detalhado da task com código-fonte completo, motivos e decisões; Humano aplica, valida e consolida.',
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

export function updateCurriculumFile(
  projectRoot: string,
  progress: LearnProgress,
  { tasksOrder = [], outputFolder = '.specman' }: { tasksOrder?: string[]; outputFolder?: string } = {}
): string {
  const { learnDir, curriculumPath } = getLearnPaths(projectRoot, outputFolder);
  mkdirSync(learnDir, { recursive: true });
  writeFileSync(curriculumPath, renderCurriculumMarkdown(progress, tasksOrder), 'utf8');
  return curriculumPath;
}

export function renderErrorNotebookMarkdown(progress: LearnProgress | null | undefined): string {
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
    lines.push('| — | — | — | *(Nenhum erro registrado ainda — registre com `npx @wester.toliveira/spec-man learn error "<sintoma>" --cause "..." --rule "..."`)* | — | — | — |');
  } else {
    for (const e of entries) {
      const dateStr = String(e.at || '').slice(0, 10) || '—';
      const esc = (v: unknown): string => String(v || '—').replace(/\|/g, '\\|').replace(/\n/g, ' ');
      lines.push(
        `| \`${esc(e.id || 'ERR')}\` | ${dateStr} | \`${esc(e.lesson_id || '—')}\` | ${esc(e.symptom)} | ${esc(e.cause)} | ${esc(e.rule)} | ${e.revisited_in ? `\`${esc(e.revisited_in)}\`` : 'pendente'} |`
      );
    }
  }
  lines.push('');
  return lines.join('\n');
}

export function updateErrorNotebookFile(
  projectRoot: string,
  progress: LearnProgress,
  { outputFolder = '.specman' }: { outputFolder?: string } = {}
): string {
  const { learnDir, errorNotebookPath } = getLearnPaths(projectRoot, outputFolder);
  mkdirSync(learnDir, { recursive: true });
  writeFileSync(errorNotebookPath, renderErrorNotebookMarkdown(progress), 'utf8');
  return errorNotebookPath;
}

export function renderConceptMapMarkdown(progress: LearnProgress | null | undefined): string {
  const lessons = Object.values(progress?.lessons || {});
  const stack = progress?.stack || progress?.profile?.target_stack || 'agnóstico';
  const statusLabel = (s: string): string => {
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

  const edges: string[] = [];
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

export function updateConceptMapFile(
  projectRoot: string,
  progress: LearnProgress,
  { outputFolder = '.specman' }: { outputFolder?: string } = {}
): string {
  const { learnDir, conceptMapPath } = getLearnPaths(projectRoot, outputFolder);
  mkdirSync(learnDir, { recursive: true });
  writeFileSync(conceptMapPath, renderConceptMapMarkdown(progress), 'utf8');
  return conceptMapPath;
}

export function recordLearnError(
  projectRoot: string,
  { symptom, cause = '', rule = '', lessonId = null }: { symptom?: string; cause?: string; rule?: string; lessonId?: string | null } = {}
) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) return { ok: false as const, error: 'O spec-man não está instalado neste projeto.' };

  const outputFolder = String(existing.state.output_folder || '.specman');
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false as const, error: 'Nenhuma trilha learn iniciada. Rode "npx @wester.toliveira/spec-man start <demanda> --learn".' };

  const cleanSymptom = String(symptom || '').trim();
  if (cleanSymptom.length < 2) {
    return { ok: false as const, error: 'Informe o sintoma ou mensagem do erro (ex.: npx @wester.toliveira/spec-man learn error "NullPointerException ao ler config").' };
  }

  progress.error_notebook = Array.isArray(progress.error_notebook) ? progress.error_notebook : [];
  const nextNum = progress.error_notebook.length + 1;
  const entry: LearnErrorEntry = {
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

  return { ok: true as const, entry, error_notebook_path: errorNotebookPath };
}

function pickPriorErrorForReview(progress: LearnProgress | null | undefined, currentLessonId: string): LearnErrorEntry | null {
  const entries = Array.isArray(progress?.error_notebook) ? progress.error_notebook : [];
  const prior = entries.filter((e) => e.lesson_id !== currentLessonId);
  if (prior.length === 0) return null;
  const unrevisited = prior.find((e) => !e.revisited_in);
  return unrevisited || prior[prior.length - 1];
}

export interface InitLearnLessonOptions {
  demandId: string;
  lessonId: string;
  taskId?: string | null;
  title?: string;
  description?: string;
  concept?: string;
  stack?: string;
  level?: string | null;
  sessionMinutes?: number;
  checkpoint?: string;
  acceptanceCriteria?: string | string[];
  filesScope?: string[];
  dependsOn?: string[];
  createSolution?: boolean | null;
  outputFolder?: string;
}

export function initLearnLesson(
  projectRoot: string,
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
    outputFolder = '.specman',
  }: InitLearnLessonOptions
) {
  const { learnDir } = getLearnPaths(projectRoot, outputFolder);
  const lessonDir = join(learnDir, lessonId);
  mkdirSync(lessonDir, { recursive: true });

  const existing: LearnProgress = loadLearnProgress(projectRoot, outputFolder) || {
    demand_id: demandId,
    stack: stack || '',
    current_lesson: lessonId,
    lessons: {},
  };

  const candidateLevel = String(level || '').toLowerCase();
  const resolvedLevel: LearnLevel = (VALID_LEARN_LEVELS as readonly string[]).includes(candidateLevel)
    ? (candidateLevel as LearnLevel)
    : getActiveLearnLevel(existing);

  const tplCandidates = (relPaths: string[]): string[] => [
    ...relPaths.map((p) => join(projectRoot, '.specman', 'templates', p)),
    ...relPaths.map((p) => resolve(__dirname, '..', '..', 'templates', p)),
  ];
  const readTpl = (relPaths: string[], fallback: string): string => {
    const p = tplCandidates(relPaths).find((c) => existsSync(c));
    return p ? readFileSync(p, 'utf8') : fallback;
  };

  const scopeList = Array.isArray(filesScope) && filesScope.length > 0
    ? filesScope.map((f) => `- \`${f}\` — *(responsabilidade e para que serve este arquivo na task ${taskId || lessonId})*`).join('\n')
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
    : '> **Revisão de erro antigo:** nenhum erro anterior registrado ainda em `.specman/learn/error-notebook.md`. Se encontrar um erro nesta task, registre-o com `npx @wester.toliveira/spec-man learn error "<sintoma>"` antes de corrigir.';

  const replaceVars = (txt: string): string =>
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
    const preferredTemplates =
      resolvedLevel === 'beginner'
        ? ['learn/task-implementation-guide.md', 'learn/lesson-beginner.md', 'artifacts/lesson-template.md', 'lesson-template.md']
        : [`learn/lesson-${resolvedLevel}.md`, 'learn/task-implementation-guide.md', 'artifacts/lesson-template.md', 'lesson-template.md'];
    const lessonTpl = readTpl(preferredTemplates, `# Lição ${lessonId} — ${title || demandId}\n`);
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
  let solutionHash: string | null = null;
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

interface BacklogTaskForLearn {
  id: string;
  title: string;
  description?: string;
  concept?: string;
  estimate_minutes?: number;
  checkpoint?: string;
  acceptance_criteria?: string[];
  files_scope?: string[];
  depends_on?: string[];
}

export function generateLessonsFromBacklog(
  projectRoot: string,
  {
    taskId = null,
    level = null,
    stack = null,
    outputFolder = null,
  }: { taskId?: string | null; level?: string | null; stack?: string | null; outputFolder?: string | null } = {}
) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    return { ok: false as const, error: 'O spec-man não está instalado neste projeto.' };
  }

  const outFolder = outputFolder || String(existing.state.output_folder || '.specman');
  const demandId = typeof existing.state.active_demand === 'string' ? existing.state.active_demand : null;
  if (!demandId) {
    return { ok: false as const, error: 'Nenhuma demanda ativa em .specman/state.json.' };
  }

  const demandDir = resolveDemandDir(projectRoot, outFolder, demandId);
  const backlogPath = join(demandDir, 'backlog.json');
  if (!existsSync(backlogPath)) {
    return { ok: false as const, error: `backlog.json não encontrado em ${resolveDemandRelativePath(projectRoot, outFolder, demandId)}/backlog.json.` };
  }

  const backlog = readJsonSafe<{ epics?: Array<{ stories?: Array<{ tasks?: BacklogTaskForLearn[] }> }> }>(backlogPath);
  const allTasks: BacklogTaskForLearn[] = [];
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
      ok: false as const,
      error: taskId ? `Task "${taskId}" não encontrada no backlog.json.` : 'Nenhuma task encontrada no backlog.json.',
    };
  }

  const resolvedStack = stack || String(existing.state.stack || '') || loadLearnProgress(projectRoot, outFolder)?.stack || '';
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
    ok: true as const,
    demand_id: demandId,
    generated_count: generated.length,
    lessons: generated,
    curriculum_path: paths.curriculumPath,
    error_notebook_path: paths.errorNotebookPath,
    concept_map_path: paths.conceptMapPath,
  };
}

export function revealHint(projectRoot: string, level: number | string = 1, lessonIdArg: string | null = null) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) return { ok: false as const, error: 'O spec-man não está instalado neste projeto.' };

  const outputFolder = String(existing.state.output_folder || '.specman');
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false as const, error: 'Nenhuma trilha learn iniciada. Rode "npx @wester.toliveira/spec-man start <demanda> --learn".' };

  const lessonId = lessonIdArg || progress.current_lesson;
  const lesson = lessonId ? progress.lessons?.[lessonId] : null;
  if (!lesson || !lessonId) return { ok: false as const, error: `Lição "${lessonId ?? ''}" não encontrada em progress.json.` };

  const lvl = Math.min(3, Math.max(1, Number(level) || 1));
  lesson.max_hint_level = Math.max(lesson.max_hint_level || 0, lvl);
  lesson.hint_history = lesson.hint_history || [];
  lesson.hint_history.push({ level: lvl, at: new Date().toISOString() });
  saveLearnProgress(projectRoot, progress, outputFolder);

  const statePath = join(projectRoot, '.specman', 'state.json');
  const st = readJsonSafe<Record<string, unknown>>(statePath) || existing.state;
  st.hint_level = lesson.max_hint_level;
  writeFileSync(statePath, `${JSON.stringify(st, null, 2)}\n`, 'utf8');

  const hintsPath = join(projectRoot, outputFolder, 'learn', lessonId, 'hints.md');
  const hintsText = existsSync(hintsPath) ? readFileSync(hintsPath, 'utf8') : '';
  return { ok: true as const, lesson_id: lessonId, level: lvl, max_hint_level: lesson.max_hint_level, hints_path: hintsPath, hints_text: hintsText };
}

export function sealSolution(projectRoot: string, lessonIdArg: string | null = null) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) return { ok: false as const, error: 'O spec-man não está instalado neste projeto.' };
  const outputFolder = String(existing.state.output_folder || '.specman');
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false as const, error: 'Nenhuma trilha learn iniciada.' };

  const lessonId = lessonIdArg || progress.current_lesson;
  const lesson = lessonId ? progress.lessons?.[lessonId] : null;
  if (!lesson || !lessonId) return { ok: false as const, error: `Lição "${lessonId ?? ''}" não encontrada.` };

  const solutionPath = join(projectRoot, outputFolder, 'learn', lessonId, 'solution.md');
  if (!existsSync(solutionPath)) return { ok: false as const, error: 'solution.md não encontrada.' };

  const hash = sha256Text(readFileSync(solutionPath, 'utf8'));
  lesson.solution_sha256 = hash;
  saveLearnProgress(projectRoot, progress, outputFolder);
  return { ok: true as const, lesson_id: lessonId, solution_sha256: hash };
}

export function revealSolution(projectRoot: string, lessonIdArg: string | null = null) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) return { ok: false as const, error: 'O spec-man não está instalado neste projeto.' };
  const outputFolder = String(existing.state.output_folder || '.specman');
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false as const, error: 'Nenhuma trilha learn iniciada.' };

  const lessonId = lessonIdArg || progress.current_lesson;
  const lesson = lessonId ? progress.lessons?.[lessonId] : null;
  if (!lesson || !lessonId) return { ok: false as const, error: `Lição "${lessonId ?? ''}" não encontrada.` };

  const solutionPath = join(projectRoot, outputFolder, 'learn', lessonId, 'solution.md');
  if (!existsSync(solutionPath)) return { ok: false as const, error: 'solution.md não encontrada.' };

  const content = readFileSync(solutionPath, 'utf8');
  const currentHash = sha256Text(content);
  const intact = !lesson.solution_sha256 || lesson.solution_sha256 === currentHash;

  lesson.solution_revealed = true;
  lesson.solution_revealed_at = new Date().toISOString();
  saveLearnProgress(projectRoot, progress, outputFolder);

  return { ok: true as const, lesson_id: lessonId, intact, solution_sha256: currentHash, solution_path: solutionPath, content };
}

export function recordCheckpoint(
  projectRoot: string,
  {
    cmd = null,
    passed = true,
    note = '',
    evidence = '',
    lessonId = null,
  }: { cmd?: string | null; passed?: boolean; note?: string; evidence?: string; lessonId?: string | null } = {}
) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) return { ok: false as const, error: 'O spec-man não está instalado neste projeto.' };
  const outputFolder = String(existing.state.output_folder || '.specman');
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false as const, error: 'Nenhuma trilha learn iniciada.' };

  const id = lessonId || progress.current_lesson;
  const lesson = id ? progress.lessons?.[id] : null;
  if (!lesson || !id) return { ok: false as const, error: `Lição "${id ?? ''}" não encontrada.` };

  let checkPassed = Boolean(passed);
  let capturedEvidence = String(evidence || '').trim();

  if (cmd) {
    try {
      const out = execSync(cmd, { cwd: projectRoot, stdio: 'pipe', encoding: 'utf8' });
      checkPassed = true;
      const snippet = String(out || '').trim().split('\n').slice(-2).join(' | ').slice(0, 180);
      capturedEvidence = capturedEvidence || (snippet ? `exit=0: ${snippet}` : 'exit=0');
    } catch (err) {
      const e = err as { status?: number };
      checkPassed = false;
      capturedEvidence = capturedEvidence || `exit=${e.status ?? 1}`;
    }
  } else if (checkPassed && !capturedEvidence && String(note || '').trim().length < 3) {
    return {
      ok: false as const,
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

export function completeLesson(projectRoot: string, { lessonId = null }: { lessonId?: string | null } = {}) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) return { ok: false as const, error: 'O spec-man não está instalado neste projeto.' };
  const outputFolder = String(existing.state.output_folder || '.specman');
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false as const, error: 'Nenhuma trilha learn iniciada.' };

  const id = lessonId || progress.current_lesson;
  const lesson = id ? progress.lessons?.[id] : null;
  if (!lesson || !id) return { ok: false as const, error: `Lição "${id ?? ''}" não encontrada.` };

  const checkpoints = Array.isArray(lesson.checkpoints) ? lesson.checkpoints : [];
  if (!checkpoints.some((cp) => checkpointHasEvidence(cp))) {
    return { ok: false as const, error: `Lição "${id}" não pode fechar sem checkpoint aprovado com evidência.` };
  }

  const notesPath = join(projectRoot, outputFolder, 'learn', id, 'notes.md');
  const notesText = existsSync(notesPath) ? readFileSync(notesPath, 'utf8') : '';
  const answeredCount = countFixationAnswers(notesText);
  if (answeredCount < 3) {
    return {
      ok: false as const,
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
    ok: true as const,
    lesson_id: id,
    status: 'completed',
    fixation_answered: answeredCount,
    duration_minutes: lesson.duration_minutes ?? null,
    evidence: summarizeLevelEvidence(progress),
  };
}

function readLearnTemplate(projectRoot: string, relPaths: string[], fallback: string): string {
  const candidates = [
    ...relPaths.map((p) => join(projectRoot, '.specman', 'templates', p)),
    ...relPaths.map((p) => resolve(__dirname, '..', '..', 'templates', p)),
  ];
  const found = candidates.find((c) => existsSync(c));
  return found ? readFileSync(found, 'utf8') : fallback;
}

function writePhaseGuideFile(
  projectRoot: string,
  {
    outputFolder = '.specman',
    demandId,
    topic,
    stack,
    level,
    phaseNum,
    phaseTitle,
    phaseGoal,
    nextEvolution,
    lessonId,
    checkpoint = 'npm test',
    errorReviewBlock = '',
  }: {
    outputFolder?: string;
    demandId: string;
    topic: string;
    stack: string;
    level: string;
    phaseNum: number;
    phaseTitle: string;
    phaseGoal: string;
    nextEvolution?: string;
    lessonId: string;
    checkpoint?: string;
    errorReviewBlock?: string;
  }
) {
  const { phasesDir } = getLearnPaths(projectRoot, outputFolder);
  const phaseId = `phase-${String(phaseNum).padStart(2, '0')}`;
  const phaseDir = join(phasesDir, phaseId);
  mkdirSync(phaseDir, { recursive: true });
  const guidePath = join(phaseDir, 'guide.md');

  if (!existsSync(guidePath)) {
    const tpl = readLearnTemplate(
      projectRoot,
      [`learn/phase-guide-${level}.md`, 'learn/phase-guide-beginner.md'],
      `# Fase ${phaseNum} — ${phaseTitle}\n\n## 1. Recorte da Fase\n${phaseGoal}\n`
    );
    const rendered = tpl
      .replaceAll('{{PHASE_NUM}}', String(phaseNum))
      .replaceAll('{{NEXT_PHASE_NUM}}', String(phaseNum + 1))
      .replaceAll('{{PHASE_ID}}', phaseId)
      .replaceAll('{{DEMAND_ID}}', demandId)
      .replaceAll('{{TOPIC}}', topic)
      .replaceAll('{{STACK}}', stack || 'agnóstico')
      .replaceAll('{{LEVEL}}', level)
      .replaceAll('{{PHASE_TITLE}}', phaseTitle)
      .replaceAll('{{PHASE_GOAL}}', phaseGoal)
      .replaceAll('{{NEXT_EVOLUTION}}', nextEvolution || 'Evoluir persistência, containers e arquitetura sobre o código desta fase.')
      .replaceAll('{{LESSON_ID}}', lessonId)
      .replaceAll('{{CODE_LANG}}', inferCodeLang(stack))
      .replaceAll('{{RUN_CMD}}', checkpoint)
      .replaceAll('{{CHECKPOINT}}', checkpoint)
      .replaceAll('{{ERROR_REVIEW_BLOCK}}', errorReviewBlock);
    writeFileSync(guidePath, rendered, 'utf8');
  }

  return {
    phaseId,
    guidePath,
    relGuidePath: `${outputFolder}/learn/phases/${phaseId}/guide.md`,
  };
}

export async function bootstrapLearnSession(
  options: {
    topic?: string;
    targetDir?: string;
    stack?: string;
    level?: string | null;
    from?: string | null;
    engines?: string[] | null;
    dryRun?: boolean;
  } = {}
) {
  const {
    topic: rawTopic = '',
    targetDir = process.cwd(),
    stack = '',
    level = null,
    from = null,
    engines = null,
    dryRun = false,
  } = options;

  const derivedTopic =
    !String(rawTopic || '').trim() && from
      ? `Aprender adaptando ${deriveSourceName(from)}${stack ? ` em ${stack}` : ''}`
      : String(rawTopic || '').trim();

  if (!derivedTopic || derivedTopic.length < 2) {
    return {
      ok: false as const,
      error: 'Informe o projeto, tema, tecnologia ou demanda que deseja aprender (ex.: speclearn "microsserviços com Spring Boot").',
    };
  }

  const normalizedLevel = level ? String(level).trim().toLowerCase() : null;
  if (normalizedLevel && !(VALID_LEARN_LEVELS as readonly string[]).includes(normalizedLevel)) {
    return {
      ok: false as const,
      error: `Nível learn inválido: "${level}". Use: ${VALID_LEARN_LEVELS.join(' | ')}.`,
    };
  }

  const resolvedDir = resolve(targetDir);
  const existing = existsSync(resolvedDir) ? checkExistingInstallation(resolvedDir) : { installed: false, version: null, state: null };
  const loadedCfg = existing.installed ? loadProjectConfig(resolvedDir) : null;

  if (loadedCfg && loadedCfg.config.mode?.allow_learn_mode === false) {
    return {
      ok: false as const,
      blocked: true,
      error: 'Modo SpecLearn bloqueado neste repositório (mode.allow_learn_mode = false em .specman/config.toml).',
    };
  }

  const outputFolder = existing.installed ? String(existing.state?.output_folder || '.specman') : '.specman';
  const defaultLvl = String(loadedCfg?.config.learn?.default_level || DEFAULT_LEARN_LEVEL);
  const resolvedLevel = (normalizedLevel || defaultLvl) as LearnLevel;
  const inputKind = inferLearnInputKind(derivedTopic, { from, stack });
  const slug = slugifyLearn(derivedTopic);
  const demandId = `LEARN-${slug}`;
  const version = getVersion();

  let sourceAnalysis: Extract<InspectSourceResult, { ok: true }> | null = null;
  if (from) {
    const inspected = inspectSourceProject(from, {
      targetDir: dryRun ? null : resolvedDir,
      outputFolder,
      targetStack: stack,
      dryRun,
    });
    if (!inspected.ok) {
      return { ok: false as const, error: inspected.error };
    }
    sourceAnalysis = inspected;
  }

  const initialPhases: LearnPhaseEntry[] = [
    {
      phase: 1,
      title: `Fundação Funcional — ${derivedTopic}`,
      status: 'in_progress',
      lesson_id: 'P01',
      includes: ['Base mínima real funcionando ponta a ponta', 'Estrutura de pastas limpa', 'Teste prático verificável'],
      excludes: ['Overengineering prematuro (mensageria pesada, cluster/orquestração ou infraestrutura complexa antes de dominar a base)'],
      learning_outcomes: [
        `Fundamentos práticos de ${derivedTopic}`,
        `Organização idiomática em ${stack || 'sua stack escolhida'}`,
        'Fluxo ponta a ponta verificado no terminal',
      ],
      guide_path: `${outputFolder}/learn/phases/phase-01/guide.md`,
      next_evolution: 'Evoluir sobre o mesmo projeto adicionando persistência real, containers/ambiente isolado e integrações.',
    },
    {
      phase: 2,
      title: `Evolução Real — ${derivedTopic}`,
      status: 'planned',
      lesson_id: 'P02',
      includes: ['Persistência real', 'Docker/ambiente reproduzível', 'Comunicação e roteamento evoluídos'],
      excludes: ['Otimizações prematuras sem medição'],
      learning_outcomes: ['Arquitetura próxima de produção mantendo o domínio da Fase 1'],
      guide_path: `${outputFolder}/learn/phases/phase-02/guide.md`,
      next_evolution: 'Resiliência, observabilidade, mensageria e deploy automatizado.',
    },
    {
      phase: 3,
      title: `Nível Produção — ${derivedTopic}`,
      status: 'planned',
      lesson_id: 'P03',
      includes: ['Mensageria/eventos quando aplicável', 'Observabilidade e segurança', 'CI e deploy'],
      excludes: [],
      learning_outcomes: ['Operação confiável em produção'],
      guide_path: `${outputFolder}/learn/phases/phase-03/guide.md`,
      next_evolution: 'Projeto concluído — pronto para evoluir em modo control.',
    },
  ];

  if (dryRun) {
    return {
      ok: true as const,
      dry_run: true,
      target_dir: resolvedDir,
      installed_before: existing.installed,
      mode: 'learn' as const,
      session_mode: 'standalone',
      demand_id: demandId,
      topic: derivedTopic,
      input_kind: inputKind,
      stack: stack || 'auto',
      level: resolvedLevel,
      current_phase: 1,
      phases: initialPhases,
      source_analysis: sourceAnalysis,
    };
  }

  mkdirSync(resolvedDir, { recursive: true });
  if (!existsSync(join(resolvedDir, '.git'))) {
    try {
      execFileSync('git', ['init'], { cwd: resolvedDir, stdio: 'ignore' });
    } catch { /* ignore if git absent */ }
  }

  if (!existing.installed) {
    const detected = detectEngines(resolvedDir);
    const answers = buildDefaultAnswers(resolvedDir, detected);
    answers.mode = 'learn';
    if (engines && engines.length > 0) {
      const validIds = new Set(ENGINES.map((e) => e.id));
      const filtered = engines.filter((id) => validIds.has(id));
      if (filtered.length > 0) answers.engines = filtered;
    }

    const selectedEngines = ENGINES.filter((e) => answers.engines.includes(e.id));
    const writer = new Writer(resolvedDir);
    for (const agent of answers.agents) {
      for (const eng of selectedEngines) {
        await writer.installSkill(agent, eng.skillsDir);
        if (eng.universalSkillsDir && eng.universalSkillsDir !== eng.skillsDir) {
          await writer.installSkill(agent, eng.universalSkillsDir);
        }
      }
    }
    const seenEntry = new Set<string>();
    for (const eng of selectedEngines) {
      if (!eng.entryFile || seenEntry.has(eng.entryFile)) continue;
      seenEntry.add(eng.entryFile);
      await writer.installEntryFile(eng, {
        nonInteractive: true,
        outputFolder: answers.output_folder,
        gateMode: answers.gate_mode,
        gitStrategy: answers.git_strategy,
      });
    }
    writer.createStateAndConfig(answers, version);
    writer.updateGitignore(answers.output_folder, false);
    writer.saveCreatedFiles();
    saveManifest(resolvedDir, buildManifest(resolvedDir, writer.manifestPaths));
  }

  const statePath = join(resolvedDir, '.specman', 'state.json');
  const configPath = join(resolvedDir, '.specman', 'config.toml');
  const state = readJsonSafe<Record<string, unknown>>(statePath);
  state.mode = 'learn';
  state.learn_mode = true;
  state.learn_level = resolvedLevel;
  state.learn_input_kind = inputKind;
  state.current_phase = 1;
  state.current_lesson = 'P01';
  state.hint_level = 0;
  if (stack) state.stack = stack;
  if (sourceAnalysis) state.source_ref = sourceAnalysis.source_ref;
  writeJsonAtomic(statePath, state);

  if (existsSync(configPath)) {
    const nextCfg = updateTomlKey(readFileSync(configPath, 'utf8'), 'mode', 'active', 'learn');
    writeFileAtomic(configPath, nextCfg);
  }

  const lessonRes = initLearnLesson(resolvedDir, {
    demandId,
    lessonId: 'P01',
    taskId: 'P01',
    title: `Fase 1 — ${derivedTopic}`,
    description: `Construir a base funcional da Fase 1 de ${derivedTopic} sem overengineering.`,
    concept: `Fundação de ${derivedTopic}`,
    stack,
    level: resolvedLevel,
    outputFolder,
  });

  const progress = loadLearnProgress(resolvedDir, outputFolder)!;
  progress.session_mode = 'standalone';
  progress.input_kind = inputKind;
  progress.topic = derivedTopic;
  progress.current_phase = 1;
  progress.phases = initialPhases;
  saveLearnProgress(resolvedDir, progress, outputFolder);

  const { roadmapPath } = getLearnPaths(resolvedDir, outputFolder);
  if (!existsSync(roadmapPath)) {
    const roadmapTpl = readLearnTemplate(
      resolvedDir,
      ['learn/roadmap-template.md'],
      `# Roadmap Progressivo SpecLearn — ${derivedTopic}\n`
    );
    const renderedRoadmap = roadmapTpl
      .replaceAll('{{DEMAND_ID}}', demandId)
      .replaceAll('{{INPUT_KIND}}', inputKind)
      .replaceAll('{{TOPIC}}', derivedTopic)
      .replaceAll('{{STACK}}', stack || 'agnóstico')
      .replaceAll('{{LEVEL}}', resolvedLevel);
    writeFileSync(roadmapPath, renderedRoadmap, 'utf8');
  }

  const guide = writePhaseGuideFile(resolvedDir, {
    outputFolder,
    demandId,
    topic: derivedTopic,
    stack,
    level: resolvedLevel,
    phaseNum: 1,
    phaseTitle: `Fundação Funcional — ${derivedTopic}`,
    phaseGoal: `Construir a base mínima funcional de ${derivedTopic}, testada ponta a ponta, sem complexidade prematura.`,
    nextEvolution: initialPhases[0].next_evolution,
    lessonId: 'P01',
    errorReviewBlock: '> **Revisão de erro antigo:** nenhum erro anterior registrado ainda em `.specman/learn/error-notebook.md`.',
  });

  return {
    ok: true as const,
    dry_run: false,
    target_dir: resolvedDir,
    mode: 'learn' as const,
    session_mode: 'standalone',
    demand_id: demandId,
    topic: derivedTopic,
    input_kind: inputKind,
    stack: stack || 'auto',
    level: resolvedLevel,
    current_phase: 1,
    current_lesson: 'P01',
    roadmap_path: roadmapPath,
    guide_path: guide.guidePath,
    lesson_path: lessonRes.lessonPath,
    curriculum_path: lessonRes.curriculumPath,
    error_notebook_path: lessonRes.errorNotebookPath,
    concept_map_path: lessonRes.conceptMapPath,
    phases: initialPhases,
    source_analysis: sourceAnalysis,
  };
}

export function getLearnPhasesStatus(projectRoot: string) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) return { ok: false as const, error: 'O spec-man não está instalado neste projeto.' };
  const outputFolder = String(existing.state.output_folder || '.specman');
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) {
    return { ok: false as const, error: 'Nenhuma sessão SpecLearn encontrada. Rode speclearn "<tema|tecnologia|projeto|demanda>".' };
  }
  return {
    ok: true as const,
    demand_id: progress.demand_id,
    topic: progress.topic || progress.demand_id,
    session_mode: progress.session_mode || 'control',
    input_kind: progress.input_kind || 'demand',
    current_phase: progress.current_phase || 1,
    phases: Array.isArray(progress.phases) ? progress.phases : [],
  };
}

export function advanceLearnPhase(
  projectRoot: string,
  { title = '', evolution = '', force = false }: { title?: string; evolution?: string; force?: boolean } = {}
) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) return { ok: false as const, error: 'O spec-man não está instalado neste projeto.' };
  const outputFolder = String(existing.state.output_folder || '.specman');
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) {
    return { ok: false as const, error: 'Nenhuma sessão SpecLearn encontrada. Rode speclearn "<tema|tecnologia|projeto|demanda>".' };
  }

  const phases = Array.isArray(progress.phases) ? progress.phases : [];
  const currentNum = progress.current_phase || 1;
  const currentPhase = phases.find((p) => p.phase === currentNum);
  const currentLessonId = currentPhase?.lesson_id || progress.current_lesson;
  const currentLesson = currentLessonId ? progress.lessons?.[currentLessonId] : null;
  const hasEvidence = Boolean(currentLesson?.checkpoints?.some((cp) => checkpointHasEvidence(cp)));

  if (!hasEvidence && !force) {
    return {
      ok: false as const,
      error: `Fase ${currentNum} ainda não tem checkpoint aprovado com evidência (${currentLessonId || 'atual'}). Rode "speclearn checkpoint --cmd ..." ou passe --force para avançar mesmo assim.`,
    };
  }

  if (currentPhase) currentPhase.status = 'completed';

  const nextNum = currentNum + 1;
  const nextLessonId = `P${String(nextNum).padStart(2, '0')}`;
  let nextPhase = phases.find((p) => p.phase === nextNum);
  const topic = progress.topic || progress.demand_id;

  if (!nextPhase) {
    nextPhase = {
      phase: nextNum,
      title: title || `Fase ${nextNum} — Evolução de ${topic}`,
      status: 'in_progress',
      lesson_id: nextLessonId,
      includes: [evolution || 'Evolução incremental sobre o código da fase anterior'],
      excludes: [],
      learning_outcomes: [title || `Evolução arquitetural da Fase ${nextNum}`],
      guide_path: `${outputFolder}/learn/phases/phase-${String(nextNum).padStart(2, '0')}/guide.md`,
      next_evolution: 'Próximo passo evolutivo sobre a mesma base.',
    };
    phases.push(nextPhase);
  } else {
    if (title) nextPhase.title = title;
    if (evolution) nextPhase.includes = [evolution, ...(nextPhase.includes ?? [])];
    nextPhase.status = 'in_progress';
    nextPhase.lesson_id = nextPhase.lesson_id || nextLessonId;
  }

  const activeLevel = getActiveLearnLevel(progress);
  const priorError = pickPriorErrorForReview(progress, nextLessonId);
  const errorReviewBlock = priorError
    ? [
        '## Revisão de Erro Antigo',
        `> Antes da Fase ${nextNum}, revisite \`${priorError.id}\` (de \`${priorError.lesson_id || 'fase anterior'}\`):`,
        `> - **Erro:** ${priorError.symptom}`,
        `> - **Causa raiz:** ${priorError.cause}`,
        `> - **Regra:** ${priorError.rule}`,
      ].join('\n')
    : '> **Revisão de erro antigo:** nenhum erro pendente em `.specman/learn/error-notebook.md`.';

  const lessonRes = initLearnLesson(projectRoot, {
    demandId: progress.demand_id,
    lessonId: nextLessonId,
    taskId: nextLessonId,
    title: nextPhase.title,
    description: evolution || nextPhase.title,
    concept: nextPhase.title,
    stack: progress.stack || '',
    level: activeLevel,
    dependsOn: currentLessonId ? [currentLessonId] : [],
    outputFolder,
  });

  const updatedProgress = loadLearnProgress(projectRoot, outputFolder)!;
  updatedProgress.session_mode = updatedProgress.session_mode || 'standalone';
  updatedProgress.current_phase = nextNum;
  updatedProgress.current_lesson = nextLessonId;
  updatedProgress.phases = phases;
  saveLearnProgress(projectRoot, updatedProgress, outputFolder);
  updateCurriculumFile(projectRoot, updatedProgress, { outputFolder });
  updateConceptMapFile(projectRoot, updatedProgress, { outputFolder });
  updateErrorNotebookFile(projectRoot, updatedProgress, { outputFolder });

  const guide = writePhaseGuideFile(projectRoot, {
    outputFolder,
    demandId: updatedProgress.demand_id,
    topic,
    stack: updatedProgress.stack || '',
    level: activeLevel,
    phaseNum: nextNum,
    phaseTitle: nextPhase.title,
    phaseGoal: evolution || `Evoluir o projeto da Fase ${currentNum} para ${nextPhase.title}.`,
    nextEvolution: nextPhase.next_evolution,
    lessonId: nextLessonId,
    errorReviewBlock,
  });

  const statePath = join(projectRoot, '.specman', 'state.json');
  const st = readJsonSafe<Record<string, unknown>>(statePath) || existing.state;
  st.current_phase = nextNum;
  st.current_lesson = nextLessonId;
  writeJsonAtomic(statePath, st);

  return {
    ok: true as const,
    previous_phase: currentNum,
    current_phase: nextNum,
    lesson_id: nextLessonId,
    phase: nextPhase,
    guide_path: guide.guidePath,
    lesson_path: lessonRes.lessonPath,
    revisited_error: lessonRes.revisitedError,
  };
}

function extractLearnFreeText(args: string[] = []): string {
  const valueFlags = new Set(['--dir', '--stack', '-s', '--level', '-l', '--from', '--engines', '--title', '--evolution']);
  const parts: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (valueFlags.has(a)) {
      i++;
      continue;
    }
    if (a.startsWith('-')) continue;
    parts.push(a);
  }
  return parts.join(' ').trim();
}

export default async function learn(args: string[] = []): Promise<void> {
  const firstPositional = args.find((a) => !a.startsWith('-'))?.toLowerCase() ?? null;
  const hasBootstrapFlags = args.includes('--from') || args.includes('--dir') || args.some((a) => a.startsWith('--from=') || a.startsWith('--dir='));
  const isKnownSub = firstPositional ? KNOWN_LEARN_SUBCOMMANDS.has(firstPositional) : false;
  const sub = isKnownSub ? firstPositional! : (firstPositional || hasBootstrapFlags ? 'start' : 'status');
  const firstPosRaw = args.find((a) => !a.startsWith('-'));
  const subArgs = isKnownSub && firstPosRaw ? args.slice(args.indexOf(firstPosRaw) + 1) : args;
  const jsonMode = args.includes('--json');
  const noAnim = args.includes('--no-anim');
  const projectRoot = process.cwd();
  const existing = checkExistingInstallation(projectRoot);
  const outputFolder = String(existing.state?.output_folder || '.specman');

  let result: Record<string, unknown>;
  if (sub === 'start') {
    const topic = extractLearnFreeText(subArgs);
    const rawDir = getFlagValue(subArgs, ['--dir']);
    const targetDir = rawDir ? resolve(process.cwd(), rawDir) : resolve(process.cwd());
    const rawEngines = getFlagValue(subArgs, ['--engines']);
    const engines = rawEngines ? rawEngines.split(',').map((s) => s.trim()).filter(Boolean) : null;
    result = await bootstrapLearnSession({
      topic,
      targetDir,
      stack: getFlagValue(subArgs, ['--stack', '-s']) || '',
      level: getFlagValue(subArgs, ['--level', '-l']),
      from: getFlagValue(subArgs, ['--from']),
      engines,
      dryRun: subArgs.includes('--dry-run'),
    });
  } else if (sub === 'phase') {
    const firstAct = subArgs.find((a) => !a.startsWith('-'));
    const action = (firstAct || 'status').toLowerCase();
    if (action === 'next' || action === 'advance' || action === 'avancar') {
      const rest = firstAct ? subArgs.slice(subArgs.indexOf(firstAct) + 1) : [];
      const inlineTitle = extractLearnFreeText(rest);
      result = advanceLearnPhase(projectRoot, {
        title: getFlagValue(rest, ['--title']) || inlineTitle,
        evolution: getFlagValue(rest, ['--evolution']) || '',
        force: subArgs.includes('--force'),
      });
    } else {
      result = getLearnPhasesStatus(projectRoot);
    }
  } else if (sub === 'status') {
    const progress = existing.installed ? loadLearnProgress(projectRoot, outputFolder) : null;
    result = progress
      ? { ok: true, ...progress }
      : { ok: false, error: 'Nenhuma trilha SpecLearn ativa. Rode speclearn "<tema|tecnologia|projeto|demanda>" ou "npx @wester.toliveira/spec-man start <demanda> --learn".' };
  } else if (sub === 'level') {
    const positionalTarget = subArgs.find((a, idx, arr) => !a.startsWith('-') && arr[idx - 1] !== '--reason');
    const reason = getFlagValue(subArgs, ['--reason']) || '';
    result = setLearnLevel(projectRoot, positionalTarget || null, { reason });
  } else if (sub === 'generate') {
    result = generateLessonsFromBacklog(projectRoot, {
      taskId: getFlagValue(subArgs, ['--task', '-t']),
      level: getFlagValue(subArgs, ['--level', '-l']),
      stack: getFlagValue(subArgs, ['--stack', '-s']),
    });
  } else if (sub === 'hint') {
    const level = getFlagValue(subArgs, ['--level', '-l']) || 1;
    result = revealHint(projectRoot, level, getFlagValue(subArgs, ['--lesson']));
  } else if (sub === 'seal') {
    result = sealSolution(projectRoot, getFlagValue(subArgs, ['--lesson']));
  } else if (sub === 'solution') {
    result = revealSolution(projectRoot, getFlagValue(subArgs, ['--lesson']));
  } else if (sub === 'checkpoint') {
    const cmd = getFlagValue(subArgs, ['--cmd', '-c']);
    const fail = subArgs.includes('--fail');
    const note = getFlagValue(subArgs, ['--note']) || '';
    const evidence = getFlagValue(subArgs, ['--evidence']) || '';
    result = recordCheckpoint(projectRoot, {
      cmd,
      passed: !fail,
      note,
      evidence,
      lessonId: getFlagValue(subArgs, ['--lesson']),
    });
  } else if (sub === 'complete') {
    result = completeLesson(projectRoot, { lessonId: getFlagValue(subArgs, ['--lesson']) });
  } else if (sub === 'error') {
    const symptomParts = subArgs.filter(
      (a, idx, arr) =>
        !a.startsWith('-') &&
        arr[idx - 1] !== '--cause' &&
        arr[idx - 1] !== '--rule' &&
        arr[idx - 1] !== '--lesson'
    );
    result = recordLearnError(projectRoot, {
      symptom: symptomParts.join(' ').trim(),
      cause: getFlagValue(subArgs, ['--cause']) || '',
      rule: getFlagValue(subArgs, ['--rule']) || '',
      lessonId: getFlagValue(subArgs, ['--lesson']),
    });
  } else if (sub === 'review') {
    const progress = existing.installed ? loadLearnProgress(projectRoot, outputFolder) : null;
    const lessonId = getFlagValue(subArgs, ['--lesson']) || progress?.current_lesson;
    const reviewPath = lessonId ? join(projectRoot, outputFolder, 'learn', lessonId, 'review.md') : null;
    if (reviewPath && lessonId && !existsSync(reviewPath)) {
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
      error: `Subcomando learn desconhecido: "${sub}". Use: start, phase, status, level, generate, hint, checkpoint, complete, error, review, seal, solution.`,
    };
  }

  if (jsonMode) {
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
    return;
  }

  const { default: chalk } = await import('chalk');
  if (!result.ok) {
    console.error(chalk.red(`\n  ✖ ${String(result.error)}\n`));
    process.exitCode = 1;
    return;
  }

  if (sub === 'start') {
    const canAnimate = !noAnim && !result.dry_run && process.stdout.isTTY && !process.env.CI && !process.env.NO_COLOR;
    clearTerminalForLogo();
    if (canAnimate) {
      console.log(renderLearnHeader(chalk));
      console.log('');
      await animateLearnSplash(chalk);
      await animateSquadEntrance(chalk, process.stdout, { mode: 'learn' });
      console.log('');
    } else {
      console.log(renderLearnLogo(chalk));
      console.log('');
    }
    const title = result.dry_run ? 'Simulação SpecLearn (--dry-run)' : 'SpecLearn Inicializado!';
    const phases = (result.phases as LearnPhaseEntry[] | undefined) ?? [];
    console.log(chalk.hex('#10b981').bold(`  🎓 ${title}`));
    console.log(chalk.gray('  ────────────────────────────────────────────────────────────────────'));
    console.log(`  ${chalk.cyan('Assunto:')}     ${String(result.topic)} (${String(result.input_kind)})`);
    console.log(`  ${chalk.cyan('Diretório:')}   ${String(result.target_dir)}`);
    console.log(`  ${chalk.cyan('Stack:')}       ${String(result.stack)}`);
    console.log(`  ${chalk.cyan('Nível:')}       ${String(result.level)} (implementação detalhada passo a passo + código-fonte em Markdown)`);
    console.log(`  ${chalk.cyan('Fase atual:')}  Fase ${String(result.current_phase)} (${phases[0]?.title || 'Fundação'})`);
    if (!result.dry_run) {
      console.log(`  ${chalk.cyan('Roadmap:')}     ${String(result.roadmap_path)}`);
      console.log(`  ${chalk.cyan('Guia Fase 1:')} ${String(result.guide_path)}`);
    }
    console.log(chalk.gray('  ────────────────────────────────────────────────────────────────────'));
    if (!result.dry_run) {
      console.log(chalk.hex('#34d399')(`  → Abra seu harness em "${String(result.target_dir)}" e digite "/speclearn" para receber o guia passo a passo!\n`));
    }
  } else if (sub === 'phase') {
    if (result.previous_phase) {
      const phase = result.phase as LearnPhaseEntry;
      console.log(chalk.hex('#10b981').bold(`\n  🎓 Evolução desbloqueada: Fase ${String(result.previous_phase)} → Fase ${String(result.current_phase)} (${phase.title})`));
      console.log(chalk.gray(`     Guia: ${String(result.guide_path)}`));
      console.log(chalk.gray(`     Lição: ${String(result.lesson_path)}\n`));
    } else {
      const phases = (result.phases as LearnPhaseEntry[] | undefined) ?? [];
      console.log(chalk.hex('#10b981').bold(`\n  🎓 Fases SpecLearn — ${String(result.topic)}\n`));
      for (const p of phases) {
        const marker = p.status === 'completed' ? chalk.green('[x]') : (p.status === 'in_progress' ? chalk.yellow('[~]') : chalk.gray('[ ]'));
        console.log(`     ${marker} Fase ${p.phase}: ${p.title} ${chalk.gray(`(${p.status})`)}`);
      }
      console.log(chalk.gray('\n     Avance para a próxima fase com "speclearn phase next".\n'));
    }
  } else if (sub === 'status') {
    const progress = result as unknown as LearnProgress;
    const cur = (progress.current_lesson ? progress.lessons?.[progress.current_lesson] : undefined) as Partial<LearnLessonEntry> | undefined;
    console.log('');
    console.log(chalk.hex('#34d399').bold(`  🎓 Modo SpecLearn — ${progress.topic || progress.demand_id}`));
    if (progress.current_phase) {
      console.log(`     Fase atual:    ${chalk.hex('#10b981').bold(`Fase ${progress.current_phase}`)} (${progress.session_mode || 'standalone'})`);
    }
    console.log(`     Lição atual:   ${chalk.cyan(progress.current_lesson ?? '-')} (${cur?.status || 'in_progress'})`);
    console.log(`     Nível ativo:   ${chalk.bold(getActiveLearnLevel(progress))} (lição: ${cur?.level_at_start || getActiveLearnLevel(progress)})`);
    console.log(`     Stack:         ${progress.stack || progress.profile?.target_stack || 'agnóstico'}`);
    console.log(`     Dica máxima:   Nível ${cur?.max_hint_level ?? 0}/3`);
    console.log(`     Solução:       ${cur?.solution_revealed ? chalk.yellow('revelada') : (cur?.solution_sha256 ? chalk.green('lacrada (SHA-256)') : chalk.gray('inline na lesson'))}`);
    console.log('');
  } else if (sub === 'level') {
    const ev = (result.evidence ?? {}) as Record<string, unknown>;
    if (result.changed) {
      console.log(chalk.hex('#34d399').bold(`\n  🎯 Nível Learn alterado por decisão humana: ${String(result.previous_level)} → ${String(result.level)}\n`));
    } else {
      console.log(chalk.hex('#34d399').bold(`\n  🎯 Nível Learn atual: ${String(result.level)}\n`));
    }
    console.log(chalk.gray(`  Evidência acumulada: ${String(ev.completed_lessons ?? 0)}/${String(ev.total_lessons ?? 0)} lições concluídas · ${String(ev.checkpoints_with_evidence ?? 0)} checkpoint(s) com evidência`));
    if (ev.suggested_next_level) {
      console.log(chalk.cyan(`  Sugestão (decisão humana obrigatória): rode "npx @wester.toliveira/spec-man learn level ${String(ev.suggested_next_level)}" se quiser avançar.\n`));
    } else {
      console.log(chalk.gray('  Progressão nunca é automática — você decide quando mudar com "npx @wester.toliveira/spec-man learn level <beginner|guided|practice>".\n'));
    }
  } else if (sub === 'generate') {
    console.log(chalk.hex('#34d399').bold(`\n  📚 ${String(result.generated_count)} guia(s) detalhado(s) gerado(s) a partir do backlog do Planner\n`));
    console.log(chalk.gray(`  Currículo: ${String(result.curriculum_path)}\n`));
  } else if (sub === 'hint') {
    console.log(chalk.hex('#34d399').bold(`\n  💡 Dica Nível ${String(result.level)} registrada (${String(result.lesson_id)})\n`));
    console.log(chalk.gray(`  Arquivo: ${String(result.hints_path)}\n`));
  } else if (sub === 'solution') {
    console.log(chalk.yellow.bold(`\n  🔓 Solução revelada e registrada (${String(result.lesson_id)})`));
    console.log(`     Integridade SHA-256: ${result.intact ? chalk.green('íntegra') : chalk.red('alterada após abertura')}`);
    console.log(chalk.gray(`     Arquivo: ${String(result.solution_path)}\n`));
  } else if (sub === 'error') {
    const entry = result.entry as LearnErrorEntry;
    console.log(chalk.yellow.bold(`\n  📓 Erro ${entry.id} registrado no Caderno de Erros (${entry.lesson_id || 'geral'})\n`));
    console.log(chalk.gray(`  Arquivo: ${String(result.error_notebook_path)}\n`));
  } else if (sub === 'checkpoint') {
    console.log(chalk.green(`\n  ✓ Checkpoint aprovado com evidência (${String(result.lesson_id)})`));
    if (result.next_step) console.log(chalk.cyan(`  → Próximo passo: ${String(result.next_step)}\n`));
  } else {
    console.log(chalk.green(`\n  ✓ learn ${sub} concluído (${String(result.lesson_id || '')})\n`));
  }
}
