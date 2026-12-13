import { createHash } from 'crypto';
import { execSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';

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

export function getLearnPaths(projectRoot, outputFolder = '_sdd') {
  const learnDir = join(projectRoot, outputFolder, 'learn');
  return {
    learnDir,
    progressPath: join(learnDir, 'progress.json'),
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

export function initLearnLesson(projectRoot, { demandId, lessonId, title, concept, stack, checkpoint, acceptanceCriteria, outputFolder = '_sdd' }) {
  const { learnDir } = getLearnPaths(projectRoot, outputFolder);
  const lessonDir = join(learnDir, lessonId);
  mkdirSync(lessonDir, { recursive: true });

  const tplCandidates = (name) => [
    join(projectRoot, '.specman', 'templates', name),
    resolve(import.meta.dirname, '..', '..', 'templates', 'artifacts', name),
  ];
  const readTpl = (name, fallback) => {
    const p = tplCandidates(name).find((c) => existsSync(c));
    return p ? readFileSync(p, 'utf8') : fallback;
  };

  const replaceVars = (txt) =>
    txt
      .replaceAll('{{LESSON_ID}}', lessonId)
      .replaceAll('{{DEMAND_ID}}', demandId)
      .replaceAll('{{TITLE}}', title || demandId)
      .replaceAll('{{CONCEPT}}', concept || 'Arquitetura & Implementação Guiada')
      .replaceAll('{{STACK}}', stack || 'agnóstico')
      .replaceAll('{{CHECKPOINT}}', checkpoint || 'npm test')
      .replaceAll('{{ACCEPTANCE_CRITERIA}}', acceptanceCriteria || 'Critério principal da demanda verificado');

  const lessonPath = join(lessonDir, 'lesson.md');
  if (!existsSync(lessonPath)) {
    const lessonContent = replaceVars(readTpl('lesson-template.md', `# Lição ${lessonId} — ${title}\n`));
    writeFileSync(lessonPath, lessonContent, 'utf8');
  }

  const hintsPath = join(lessonDir, 'hints.md');
  if (!existsSync(hintsPath)) {
    const hintsContent = replaceVars(readTpl('hints-template.md', `# Dicas — ${lessonId}\n\n## Nível 1\n- Revise o mapa de arquivos.\n`));
    writeFileSync(hintsPath, hintsContent, 'utf8');
  }

  const solutionPath = join(lessonDir, 'solution.md');
  if (!existsSync(solutionPath)) {
    writeFileSync(
      solutionPath,
      `# Solução Lacrada — ${lessonId}\n\n> Preenchida pelo Mentor na abertura da lição e lacrada por SHA-256.\n`,
      'utf8'
    );
  }

  const notesPath = join(lessonDir, 'notes.md');
  if (!existsSync(notesPath)) {
    writeFileSync(
      notesPath,
      `# Notas & Fixação — ${lessonId}\n\n1. Por que esta abordagem?\n-\n\n2. O que não pode quebrar?\n-\n\n3. O que mudaria em 10x escala?\n-\n`,
      'utf8'
    );
  }

  const solutionHash = sha256Text(readFileSync(solutionPath, 'utf8'));
  const existing = loadLearnProgress(projectRoot, outputFolder) || {
    demand_id: demandId,
    stack: stack || '',
    current_lesson: lessonId,
    lessons: {},
  };

  existing.demand_id = demandId;
  if (stack) existing.stack = stack;
  existing.current_lesson = lessonId;
  existing.lessons[lessonId] = existing.lessons[lessonId] || {
    id: lessonId,
    title: title || demandId,
    concept: concept || 'Arquitetura & Implementação Guiada',
    status: 'in_progress',
    max_hint_level: 0,
    solution_sha256: solutionHash,
    solution_revealed: false,
    solution_revealed_at: null,
    checkpoints: [],
    hint_history: [],
    started_at: new Date().toISOString(),
    completed_at: null,
  };

  saveLearnProgress(projectRoot, existing, outputFolder);
  return { lessonDir, lessonPath, hintsPath, solutionPath, notesPath, solutionHash };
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

export function recordCheckpoint(projectRoot, { cmd = null, passed = true, note = '', lessonId = null } = {}) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) return { ok: false, error: 'O spec-man não está instalado neste projeto.' };
  const outputFolder = existing.state.output_folder || '_sdd';
  const progress = loadLearnProgress(projectRoot, outputFolder);
  if (!progress) return { ok: false, error: 'Nenhuma trilha learn iniciada.' };

  const id = lessonId || progress.current_lesson;
  const lesson = progress.lessons?.[id];
  if (!lesson) return { ok: false, error: `Lição "${id}" não encontrada.` };

  let checkPassed = Boolean(passed);
  if (cmd) {
    try {
      execSync(cmd, { cwd: projectRoot, stdio: 'pipe' });
      checkPassed = true;
    } catch {
      checkPassed = false;
    }
  }

  lesson.checkpoints = lesson.checkpoints || [];
  lesson.checkpoints.push({ command: cmd || 'manual', passed: checkPassed, note, at: new Date().toISOString() });
  if (checkPassed && lesson.status === 'in_progress') {
    lesson.status = 'checkpoint_passed';
  }
  saveLearnProgress(projectRoot, progress, outputFolder);
  return { ok: checkPassed, lesson_id: id, status: lesson.status, command: cmd || 'manual', passed: checkPassed };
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
    result = recordCheckpoint(projectRoot, { cmd, passed: !fail, note, lessonId: getFlagValue(args, ['--lesson']) });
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
    result = { ok: false, error: `Subcomando learn desconhecido: "${sub}". Use: status, hint, checkpoint, review, seal, solution.` };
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
    console.log(`     Stack:         ${result.stack || 'agnóstico'}`);
    console.log(`     Dica máxima:   Nível ${cur.max_hint_level ?? 0}/3`);
    console.log(`     Solução:       ${cur.solution_revealed ? chalk.yellow('revelada') : chalk.green('lacrada (SHA-256)')}`);
    console.log('');
  } else if (sub === 'hint') {
    console.log(chalk.hex('#34d399').bold(`\n  💡 Dica Nível ${result.level} registrada (${result.lesson_id})\n`));
    console.log(chalk.gray(`  Arquivo: ${result.hints_path}\n`));
  } else if (sub === 'solution') {
    console.log(chalk.yellow.bold(`\n  🔓 Solução revelada e registrada (${result.lesson_id})`));
    console.log(`     Integridade SHA-256: ${result.intact ? chalk.green('íntegra') : chalk.red('alterada após abertura')}`);
    console.log(chalk.gray(`     Arquivo: ${result.solution_path}\n`));
  } else {
    console.log(chalk.green(`\n  ✓ learn ${sub} concluído (${result.lesson_id || ''})\n`));
  }
}
