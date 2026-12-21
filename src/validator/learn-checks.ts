import { createHash } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { readJsonSafe } from '../utils/json-safe.js';
import { validateAgainstSchema } from '../utils/schema-validator.js';
import { normalizePath } from './diff-checks.js';

export const VALID_LEARN_LEVELS = ['beginner', 'guided', 'practice'] as const;
export type LearnLevel = (typeof VALID_LEARN_LEVELS)[number];
export const DEFAULT_LEARN_LEVEL: LearnLevel = 'beginner';

export interface LearnCheckpoint {
  passed?: boolean;
  command?: string;
  evidence?: string;
  note?: string;
}

export interface LearnLessonMeta {
  level?: string;
  level_at_start?: string;
  status?: string;
  solution_sha256?: string;
  checkpoints?: LearnCheckpoint[];
  fixation_completed?: boolean;
}

export interface LearnPhaseMeta {
  phase: number;
  title?: string;
  guide_path?: string;
}

export interface LearnProgressData {
  level?: string;
  profile?: { level?: string };
  current_lesson?: string | null;
  current_phase?: number;
  session_mode?: string;
  phases?: LearnPhaseMeta[];
  lessons?: Record<string, LearnLessonMeta>;
}

function extractFrontmatterValue(text: string, key: string): string | null {
  const fm = String(text ?? '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) return null;
  const m = fm[1].match(new RegExp(`^\\s*${key}\\s*:\\s*"?([^"\\n]+)"?\\s*$`, 'm'));
  return m ? m[1].trim() : null;
}

function extractSection(text: string, headingRe: RegExp): { found: boolean; body: string } {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
  let capturing = false;
  let level = 0;
  const body: string[] = [];
  for (const line of lines) {
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      if (capturing && h[1].length <= level) break;
      if (!capturing && headingRe.test(h[2])) {
        capturing = true;
        level = h[1].length;
        continue;
      }
    }
    if (capturing) body.push(line);
  }
  return { found: capturing, body: body.join('\n').trim() };
}

function hasSubstantiveText(sectionBody: string): boolean {
  if (!sectionBody) return false;
  const lines = sectionBody
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('>') && !l.startsWith('<!--'));
  for (const line of lines) {
    const clean = line.replace(/^[-*]\s+/, '').replace(/^\d+\.\s+/, '').trim();
    if (clean.length >= 4 && !/^(?:\.\.\.|todo|tbd|n\/a)$/i.test(clean)) {
      return true;
    }
  }
  return false;
}

function extractCodeBlocks(markdown: string): Array<{ lang: string; code: string }> {
  const blocks: Array<{ lang: string; code: string }> = [];
  const re = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(String(markdown ?? ''))) !== null) {
    blocks.push({ lang: (m[1] || '').toLowerCase(), code: m[2].trim() });
  }
  return blocks;
}

function hasCommentedSourceBlock(markdown: string): boolean {
  const SHELL_LANGS = new Set(['bash', 'sh', 'shell', 'zsh', 'powershell', 'cmd', 'console', 'text', 'txt']);
  const blocks = extractCodeBlocks(markdown);
  for (const b of blocks) {
    if (!b.code || SHELL_LANGS.has(b.lang)) continue;
    const hasComment = /(?:\/\/|\/\*|#\s|--\s|<!--|""")/.test(b.code);
    const nonCommentCodeLines = b.code
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('//') && !l.startsWith('#') && !l.startsWith('/*') && !l.startsWith('*') && !l.startsWith('--'));
    if (hasComment && nonCommentCodeLines.length > 0) {
      return true;
    }
  }
  return false;
}

export function countFixationAnswers(notesText: string): number {
  const lines = String(notesText ?? '').replace(/\r\n/g, '\n').split('\n');
  let answered = 0;
  let inQuestion = false;
  let questionAnswered = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (/^\d+\.\s+/.test(line)) {
      if (inQuestion && questionAnswered) answered++;
      inQuestion = true;
      questionAnswered = false;
      continue;
    }
    if (!inQuestion || !line || line.startsWith('#') || line.startsWith('>')) continue;
    const cleaned = line.replace(/^[-*]\s*/, '').trim();
    if (cleaned.length >= 4 && !/^(?:\.\.\.|todo|tbd|n\/a|\*?\(.*\)\*?)$/i.test(cleaned)) {
      questionAnswered = true;
    }
  }
  if (inQuestion && questionAnswered) answered++;
  return answered;
}

export function checkpointHasEvidence(cp: LearnCheckpoint | null | undefined): boolean {
  if (!cp || cp.passed !== true) return false;
  const cmd = String(cp.command ?? '').trim();
  const evidence = String(cp.evidence ?? '').trim();
  const note = String(cp.note ?? '').trim();
  const hasRealCommand = cmd.length >= 3 && cmd.toLowerCase() !== 'manual';
  const hasEvidenceText = evidence.length >= 3 || note.length >= 3;
  return hasRealCommand || hasEvidenceText;
}

export function checkMentorWriteBoundary(
  changedFiles: Array<string | { file?: string }> = [],
  outputFolder = '.specman'
): { ok: boolean; errors: string[]; violations: string[] } {
  const learnPrefix = `${normalizePath(outputFolder).replace(/\/$/, '')}/learn/`;
  const violations: string[] = [];
  const errors: string[] = [];

  for (const item of changedFiles) {
    const file = normalizePath(typeof item === 'string' ? item : item?.file);
    if (!file) continue;
    if (!file.startsWith(learnPrefix)) {
      violations.push(file);
      errors.push(`Mentor violou limite de escrita: arquivo alterado fora de ${learnPrefix}**: ${file}`);
    }
  }

  return { ok: errors.length === 0, errors, violations };
}

export function resolveLessonLevel(
  lessonMeta: LearnLessonMeta | undefined,
  lessonText: string,
  progress: LearnProgressData | undefined
): LearnLevel {
  const fromMeta = lessonMeta?.level_at_start || lessonMeta?.level;
  const fromFm = extractFrontmatterValue(lessonText, 'level');
  const fromProgress = progress?.level || progress?.profile?.level;
  const candidate = String(fromMeta || fromFm || fromProgress || DEFAULT_LEARN_LEVEL).toLowerCase();
  return (VALID_LEARN_LEVELS as readonly string[]).includes(candidate)
    ? (candidate as LearnLevel)
    : DEFAULT_LEARN_LEVEL;
}

export function validateLessonFiles(
  lessonId: string,
  lessonMeta: LearnLessonMeta | undefined,
  lessonDir: string,
  progress: LearnProgressData | undefined
): { ok: boolean; errors: string[]; warnings: string[]; level: LearnLevel } {
  const errors: string[] = [];
  const warnings: string[] = [];

  const lessonMdPath = join(lessonDir, 'lesson.md');
  const hintsMdPath = join(lessonDir, 'hints.md');
  const solutionMdPath = join(lessonDir, 'solution.md');
  const notesMdPath = join(lessonDir, 'notes.md');

  if (!existsSync(lessonMdPath)) {
    errors.push(`Lição "${lessonId}" sem lesson.md.`);
    return { ok: false, errors, warnings, level: 'guided' };
  }

  const lessonText = readFileSync(lessonMdPath, 'utf8');
  const hintsText = existsSync(hintsMdPath) ? readFileSync(hintsMdPath, 'utf8') : '';
  const level = resolveLessonLevel(lessonMeta, lessonText, progress);

  if (lessonMeta?.solution_sha256 && existsSync(solutionMdPath)) {
    const actualHash = createHash('sha256').update(readFileSync(solutionMdPath, 'utf8'), 'utf8').digest('hex');
    if (actualHash !== lessonMeta.solution_sha256) {
      errors.push(`solution.md da lição "${lessonId}" foi alterada após o lacre SHA-256.`);
    }
  }

  if (level === 'beginner') {
    const conceptSec = extractSection(lessonText, /^(?:\d+\.?\s*)?(?:objetivo\s+e\s+)?conceito(?:\s+novo|\s+do\s+dia)?\b/i);
    if (!conceptSec.found || !hasSubstantiveText(conceptSec.body)) {
      errors.push(`Lição beginner "${lessonId}" sem seção obrigatória de Conceito novo.`);
    }
    const configSec = extractSection(lessonText, /configura[çc][ãa]o/i);
    if (!configSec.found || !hasSubstantiveText(configSec.body)) {
      errors.push(`Lição beginner "${lessonId}" sem seção obrigatória de Configuração explicada.`);
    }
    const checkpointSec = extractSection(lessonText, /checkpoint/i);
    if (!checkpointSec.found || !hasSubstantiveText(checkpointSec.body)) {
      errors.push(`Lição beginner "${lessonId}" sem seção obrigatória de Checkpoint com evidência.`);
    }
    if (!hasCommentedSourceBlock(lessonText)) {
      errors.push(`Lição beginner "${lessonId}" sem código completo comentado pronto para copiar em lesson.md.`);
    }
  } else if (level === 'guided') {
    const hasTodoSkeleton = /TODO\(learn\)/i.test(lessonText) || /TODO\(learn\)/i.test(hintsText);
    const isExplicitGuided =
      extractFrontmatterValue(lessonText, 'level') === 'guided' ||
      lessonMeta?.level_at_start === 'guided' ||
      lessonMeta?.level === 'guided';
    if (isExplicitGuided && !hasTodoSkeleton) {
      errors.push(`Lição guided "${lessonId}" sem esqueleto com lacunas TODO(learn) em lesson.md ou hints.md.`);
    }
  } else if (level === 'practice') {
    if (!existsSync(solutionMdPath) || !lessonMeta?.solution_sha256) {
      errors.push(`Lição practice "${lessonId}" exige solution.md lacrada com SHA-256.`);
    }
  }

  const checkpoints = Array.isArray(lessonMeta?.checkpoints) ? lessonMeta.checkpoints : [];
  for (let i = 0; i < checkpoints.length; i++) {
    const cp = checkpoints[i];
    if (cp.passed === true && !checkpointHasEvidence(cp)) {
      errors.push(`Lição "${lessonId}": checkpoint #${i + 1} aprovado sem evidência (informe comando executado ou evidência verificável).`);
    }
  }

  const requiresPassingCheckpoint = ['checkpoint_passed', 'reviewed', 'completed'].includes(lessonMeta?.status ?? '');
  if (requiresPassingCheckpoint && !checkpoints.some((cp) => checkpointHasEvidence(cp))) {
    errors.push(`Lição "${lessonId}" marcada como "${lessonMeta?.status}" sem nenhum checkpoint aprovado com evidência.`);
  }

  if (lessonMeta?.status === 'completed') {
    const notesText = existsSync(notesMdPath) ? readFileSync(notesMdPath, 'utf8') : '';
    const answeredCount = countFixationAnswers(notesText);
    const hasFixation = answeredCount >= 3 || (lessonMeta?.fixation_completed === true && answeredCount >= 1);
    if (!hasFixation) {
      errors.push(`Lição "${lessonId}" fechada sem respostas de fixação em notes.md (responda as 3 perguntas de fixação).`);
    }
  }

  return { ok: errors.length === 0, errors, warnings, level };
}

export function validateLearnMode(
  projectRoot: string,
  outputFolder = '.specman',
  {
    changedFiles = null,
    actor = null,
  }: { changedFiles?: Array<string | { file?: string }> | null; actor?: string | null } = {}
): { ok: boolean; errors: string[]; warnings: string[]; details: Record<string, unknown> } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const details: Record<string, unknown> = {};

  const progressPath = join(projectRoot, outputFolder, 'learn', 'progress.json');
  if (!existsSync(progressPath)) {
    errors.push(`Modo learn ativo, mas ${outputFolder}/learn/progress.json está ausente.`);
  } else {
    try {
      const progress = readJsonSafe<LearnProgressData>(progressPath);
      const progCheck = validateAgainstSchema(progress, 'learn-progress');
      details.learnProgress = progCheck;
      if (!progCheck.valid) {
        for (const err of progCheck.errors) errors.push(`learn/progress.json inválido: ${err}`);
      }

      const lessonEntries = Object.entries(progress.lessons ?? {});
      const curId = progress.current_lesson;
      if (curId && !progress.lessons?.[curId]) {
        errors.push(`Lição ativa "${curId}" não encontrada em progress.json.`);
      }

      const lessonsDetails: Record<string, unknown> = {};
      for (const [id, meta] of lessonEntries) {
        const lessonDir = join(projectRoot, outputFolder, 'learn', id);
        const lRes = validateLessonFiles(id, meta, lessonDir, progress);
        lessonsDetails[id] = lRes;
        errors.push(...lRes.errors);
        warnings.push(...lRes.warnings);
      }
      details.lessons = lessonsDetails;

      if (progress.session_mode === 'standalone') {
        const roadmapPath = join(projectRoot, outputFolder, 'learn', 'roadmap.md');
        if (!existsSync(roadmapPath)) {
          errors.push(`Sessão SpecLearn standalone sem ${outputFolder}/learn/roadmap.md.`);
        } else {
          const roadmapText = readFileSync(roadmapPath, 'utf8');
          if (!/fase\s*1/i.test(roadmapText)) {
            errors.push(`${outputFolder}/learn/roadmap.md deve definir a Fase 1 progressiva.`);
          }
        }

        const currentPhaseNum = progress.current_phase || 1;
        const activePhase = Array.isArray(progress.phases)
          ? progress.phases.find((p) => p.phase === currentPhaseNum)
          : null;
        if (activePhase?.guide_path) {
          const absGuide = join(projectRoot, activePhase.guide_path);
          if (!existsSync(absGuide)) {
            errors.push(`Guia da Fase ${currentPhaseNum} ausente: ${activePhase.guide_path}.`);
          } else {
            const guideText = readFileSync(absGuide, 'utf8');
            const level = String(progress.level || DEFAULT_LEARN_LEVEL).toLowerCase();
            if (level === 'beginner') {
              if (!extractSection(guideText, /pr[ée]-requisitos/i).found) {
                errors.push(`Guia da Fase ${currentPhaseNum} (beginner) sem seção de Pré-requisitos.`);
              }
              if (!extractSection(guideText, /fluxo\s+visual|fluxo/i).found) {
                errors.push(`Guia da Fase ${currentPhaseNum} (beginner) sem seção de Fluxo Visual.`);
              }
              if (!hasCommentedSourceBlock(guideText)) {
                errors.push(`Guia da Fase ${currentPhaseNum} (beginner) sem bloco de código completo comentado.`);
              }
            }
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`learn/progress.json inválido: ${msg}`);
    }
  }

  if (actor && String(actor).toLowerCase() === 'mentor' && Array.isArray(changedFiles)) {
    const boundary = checkMentorWriteBoundary(changedFiles, outputFolder);
    details.mentorBoundary = boundary;
    errors.push(...boundary.errors);
  }

  return {
    ok: errors.length === 0,
    errors: [...new Set(errors)],
    warnings: [...new Set(warnings)],
    details,
  };
}
