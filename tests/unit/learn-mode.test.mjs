import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import install from '../../lib/commands/install.js';
import { startDemand } from '../../lib/commands/start.js';
import {
  completeLesson,
  generateLessonsFromBacklog,
  recordCheckpoint,
  recordLearnError,
  revealHint,
  revealSolution,
  sealSolution,
  setLearnLevel,
} from '../../lib/commands/learn.js';
import { animateSplash, animateSquadEntrance, renderFactoryLogo, renderLogo } from '../../lib/utils/banner.js';
import { runValidation } from '../../lib/commands/validate.js';

function initRepo(dir) {
  execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@spec-man.dev'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir, stdio: 'ignore' });
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'src', 'app.js'), 'export const app = () => "ok";\n', 'utf8');
  execFileSync('git', ['add', '-A'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: init'], { cwd: dir, stdio: 'ignore' });
}

function writeSampleBacklog(dir, demandId) {
  const specDir = join(dir, '_sdd', 'specs', demandId);
  mkdirSync(specDir, { recursive: true });
  writeFileSync(
    join(specDir, 'backlog.json'),
    JSON.stringify({
      demand_id: demandId,
      title: 'Endpoint de catálogo',
      approved: true,
      epics: [{
        id: 'E01',
        title: 'Catálogo',
        description: 'Expor catálogo de produtos',
        acceptance_criteria: ['AC-01.1'],
        stories: [{
          id: 'H01',
          title: 'Listar catálogo',
          description: 'Endpoint GET /catalogo',
          acceptance_criteria: ['AC-01.1'],
          tasks: [
            {
              id: 'T01',
              title: 'Criar modelo de produto',
              description: 'Definir entidade Product com id e name',
              acceptance_criteria: ['AC-01.1: Modelo Product exportado e testado'],
              specialty: 'backend',
              depends_on: [],
              files_scope: ['src/product.js', 'tests/product.test.js'],
              spec_refs: ['REQ-01', 'AC-01.1'],
              status: 'pending',
            },
            {
              id: 'T02',
              title: 'Expor rota GET /catalogo',
              description: 'Retornar lista de produtos em JSON',
              acceptance_criteria: ['AC-01.2: GET /catalogo retorna HTTP 200 com array'],
              specialty: 'backend',
              depends_on: ['T01'],
              files_scope: ['src/catalog-route.js'],
              spec_refs: ['REQ-01', 'AC-01.2'],
              status: 'pending',
            },
          ],
        }],
      }],
    }, null, 2),
    'utf8'
  );
}

test('modo learn cria licao, registra dicas progressivas, checkpoint e valida solucao lacrada SHA-256', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-learn-'));
  const prevCwd = process.cwd();
  try {
    initRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);

    const started = startDemand(tmp, 'criar endpoint de catalogo', { track: 'lite', learn: true, stack: 'quarkus', level: 'guided' });
    assert.equal(started.ok, true);
    assert.equal(started.learn_mode, true);
    assert.equal(started.learn_level, 'guided');
    assert.equal(started.stack, 'quarkus');
    assert.ok(started.active_agents.includes('specman-mentor'));
    assert.ok(!started.active_agents.includes('specman-dev-senior-backend'));

    const lessonId = started.current_lesson;
    const lessonDir = join(tmp, '_sdd', 'learn', lessonId);
    assert.equal(existsSync(join(lessonDir, 'lesson.md')), true);
    assert.equal(existsSync(join(lessonDir, 'hints.md')), true);
    assert.equal(existsSync(join(lessonDir, 'solution.md')), true);
    assert.equal(existsSync(join(lessonDir, 'notes.md')), true);

    const briefPath = join(tmp, '_sdd', 'specs', started.demand_id, 'brief.md');
    writeFileSync(briefPath, readFileSync(briefPath, 'utf8').replace('`<!-- caminho/do/arquivo.ext -->`', '`src/app.js`'), 'utf8');

    // Dicas progressivas
    const hint2 = revealHint(tmp, 2);
    assert.equal(hint2.ok, true);
    assert.equal(hint2.max_hint_level, 2);

    // Checkpoint
    const cp = recordCheckpoint(tmp, { cmd: 'node -e "process.exit(0)"' });
    assert.equal(cp.ok, true);
    assert.equal(cp.status, 'checkpoint_passed');

    // Validação determinística do modo learn
    const valOk = runValidation(tmp);
    assert.equal(valOk.ok, true, `Erros inesperados: ${valOk.errors.join('; ')}`);

    // Lacra e revela solução íntegra
    const sealed = sealSolution(tmp);
    assert.equal(sealed.ok, true);
    const revOk = revealSolution(tmp);
    assert.equal(revOk.ok, true);
    assert.equal(revOk.intact, true);

    // Se adulterar solution.md após lacre, validate bloqueia
    writeFileSync(join(lessonDir, 'solution.md'), '# adulterada\n', 'utf8');
    const valTampered = runValidation(tmp);
    assert.equal(valTampered.ok, false);
    assert.ok(valTampered.errors.some((e) => e.includes('lacre SHA-256')));
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('Mentor transforma tasks do Planner (backlog.json) em lessons beginner em .md sem mudar o corte', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-learn-planner-'));
  const prevCwd = process.cwd();
  try {
    initRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);

    // Verifica que templates/learn/ foram instalados em .specman/templates/learn/
    assert.equal(existsSync(join(tmp, '.specman', 'templates', 'learn', 'lesson-beginner.md')), true);
    assert.equal(existsSync(join(tmp, '.specman', 'templates', 'learn', 'lesson-guided.md')), true);
    assert.equal(existsSync(join(tmp, '.specman', 'templates', 'learn', 'lesson-practice.md')), true);

    const started = startDemand(tmp, 'criar catalogo de produtos', { track: 'control', learn: true, stack: 'node-ts' });
    assert.equal(started.ok, true);
    writeSampleBacklog(tmp, started.demand_id);

    const gen = generateLessonsFromBacklog(tmp, { level: 'beginner', stack: 'node-ts' });
    assert.equal(gen.ok, true, gen.error);
    assert.equal(gen.generated_count, 2);
    assert.deepEqual(gen.lessons.map((l) => l.task_id), ['T01', 'T02']);
    assert.deepEqual(gen.lessons[1].depends_on, ['T01']);
    assert.deepEqual(gen.lessons[0].files_scope, ['src/product.js', 'tests/product.test.js']);

    // Curriculum gerado preserva ordem e dependências do Planner
    const curriculumText = readFileSync(gen.curriculum_path, 'utf8');
    assert.match(curriculumText, /T01/);
    assert.match(curriculumText, /T02/);
    assert.match(curriculumText, /beginner/);

    // Lesson beginner contém as 12 seções obrigatórias e código comentado em português
    const t01Lesson = readFileSync(join(tmp, '_sdd', 'learn', 'T01', 'lesson.md'), 'utf8');
    for (const heading of [
      'Objetivo',
      'Conceito Novo',
      'Arquivos Desta Task',
      'Configuração Explicada',
      'Passo a Passo Numerado',
      'Código Completo Comentado em Português',
      'Como Rodar',
      'Preveja Antes de Rodar',
      'Armadilhas Comuns',
      'Checkpoint com Evidência',
      'Fixação',
      'Fontes Oficiais',
    ]) {
      assert.ok(t01Lesson.includes(heading), `lesson-beginner.md deveria conter seção "${heading}"`);
    }
    assert.ok(t01Lesson.includes('src/product.js'));
    // Beginner não precisa criar solution.md separada por padrão
    assert.equal(existsSync(join(tmp, '_sdd', 'learn', 'T01', 'solution.md')), false);

    // Validação determinística aprova a lesson beginner recém-gerada
    const valOk = runValidation(tmp);
    assert.equal(valOk.ok, true, `Erros inesperados: ${valOk.errors.join('; ')}`);
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('validate no modo learn bloqueia lesson beginner sem conceito, configuração, checkpoint ou código comentado', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-learn-val-beg-'));
  const prevCwd = process.cwd();
  try {
    initRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);

    const started = startDemand(tmp, 'criar rota health', { track: 'control', learn: true, stack: 'node-ts' });
    writeSampleBacklog(tmp, started.demand_id);
    generateLessonsFromBacklog(tmp, { taskId: 'T01', level: 'beginner', stack: 'node-ts' });

    const lessonPath = join(tmp, '_sdd', 'learn', 'T01', 'lesson.md');
    writeFileSync(
      lessonPath,
      [
        '---',
        'lesson_id: "T01"',
        'level: "beginner"',
        '---',
        '# Lição T01',
        '## 1. Objetivo',
        'Criar algo simples.',
      ].join('\n'),
      'utf8'
    );

    const res = runValidation(tmp);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('Conceito novo')));
    assert.ok(res.errors.some((e) => e.includes('Configuração explicada')));
    assert.ok(res.errors.some((e) => e.includes('Checkpoint com evidência')));
    assert.ok(res.errors.some((e) => e.includes('código completo comentado')));
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('validate no modo learn bloqueia código/esqueleto ausente nos níveis guided e practice', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-learn-val-lvl-'));
  const prevCwd = process.cwd();
  try {
    initRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);

    const started = startDemand(tmp, 'criar servico pedidos', { track: 'control', learn: true, stack: 'node-ts' });
    writeSampleBacklog(tmp, started.demand_id);

    // T01 em guided sem TODO(learn) -> deve falhar
    generateLessonsFromBacklog(tmp, { taskId: 'T01', level: 'guided', stack: 'node-ts' });
    const t01Lesson = join(tmp, '_sdd', 'learn', 'T01', 'lesson.md');
    writeFileSync(t01Lesson, readFileSync(t01Lesson, 'utf8').replaceAll('TODO(learn)', 'implementar'), 'utf8');

    const resGuided = runValidation(tmp);
    assert.equal(resGuided.ok, false);
    assert.ok(resGuided.errors.some((e) => e.includes('TODO(learn)')));

    // Restaura TODO(learn) em T01 e cria T02 em practice sem solution.md -> deve falhar
    writeFileSync(t01Lesson, readFileSync(t01Lesson, 'utf8') + '\n// TODO(learn): completar\n', 'utf8');
    generateLessonsFromBacklog(tmp, { taskId: 'T02', level: 'practice', stack: 'node-ts' });
    rmSync(join(tmp, '_sdd', 'learn', 'T02', 'solution.md'), { force: true });

    const resPractice = runValidation(tmp);
    assert.equal(resPractice.ok, false);
    assert.ok(resPractice.errors.some((e) => e.includes('solution.md lacrada com SHA-256')));
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('validate no modo learn bloqueia checkpoint aprovado sem evidência e fechamento sem fixação', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-learn-val-cp-'));
  const prevCwd = process.cwd();
  try {
    initRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);

    const started = startDemand(tmp, 'praticar validacao', { track: 'control', learn: true, stack: 'node-ts' });
    writeSampleBacklog(tmp, started.demand_id);
    generateLessonsFromBacklog(tmp, { taskId: 'T01', level: 'beginner', stack: 'node-ts' });

    // CLI bloqueia checkpoint manual sem comando nem evidência
    const badCp = recordCheckpoint(tmp, { passed: true, lessonId: 'T01' });
    assert.equal(badCp.ok, false);

    // Adulterando progress.json com checkpoint aprovado sem evidência -> validate bloqueia
    const progPath = join(tmp, '_sdd', 'learn', 'progress.json');
    const prog = JSON.parse(readFileSync(progPath, 'utf8'));
    prog.lessons.T01.status = 'checkpoint_passed';
    prog.lessons.T01.checkpoints = [{ command: 'manual', passed: true, note: '', at: new Date().toISOString() }];
    writeFileSync(progPath, JSON.stringify(prog, null, 2), 'utf8');

    const resNoEv = runValidation(tmp);
    assert.equal(resNoEv.ok, false);
    assert.ok(resNoEv.errors.some((e) => e.includes('aprovado sem evidência')));

    // Registra checkpoint real com evidência
    prog.lessons.T01.checkpoints = [];
    prog.lessons.T01.status = 'in_progress';
    writeFileSync(progPath, JSON.stringify(prog, null, 2), 'utf8');
    const okCp = recordCheckpoint(tmp, { cmd: 'node -e "console.log(123)"', lessonId: 'T01' });
    assert.equal(okCp.ok, true);
    assert.match(okCp.evidence, /exit=0/);

    // Tentar fechar sem fixação respondida -> falha
    const badComplete = completeLesson(tmp, { lessonId: 'T01' });
    assert.equal(badComplete.ok, false);

    // Forçando status completed sem respostas em notes.md -> validate bloqueia
    const prog2 = JSON.parse(readFileSync(progPath, 'utf8'));
    prog2.lessons.T01.status = 'completed';
    writeFileSync(progPath, JSON.stringify(prog2, null, 2), 'utf8');
    const resNoFix = runValidation(tmp);
    assert.equal(resNoFix.ok, false);
    assert.ok(resNoFix.errors.some((e) => e.includes('respostas de fixação')));

    // Respondendo as 3 perguntas em notes.md -> completeLesson e validate passam
    prog2.lessons.T01.status = 'checkpoint_passed';
    writeFileSync(progPath, JSON.stringify(prog2, null, 2), 'utf8');
    writeFileSync(
      join(tmp, '_sdd', 'learn', 'T01', 'notes.md'),
      [
        '# Notas & Fixação — T01',
        '1. Qual problema resolve?',
        '- Isola o modelo de produto com contrato claro e testável.',
        '2. Qual invariante não pode quebrar?',
        '- Todo produto precisa de id único e nome não vazio.',
        '3. O que mudaria em outro cenário?',
        '- Adicionaria validação de moeda e estoque com schema dedicado.',
      ].join('\n'),
      'utf8'
    );
    const okComplete = completeLesson(tmp, { lessonId: 'T01' });
    assert.equal(okComplete.ok, true);
    assert.equal(okComplete.status, 'completed');
    assert.equal(okComplete.fixation_answered, 3);
    assert.equal(typeof okComplete.duration_minutes, 'number');

    const resFinal = runValidation(tmp);
    assert.equal(resFinal.ok, true, resFinal.errors.join('; '));
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('validate --actor mentor bloqueia quando Mentor altera arquivo fora de _sdd/learn/**', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-learn-mentor-scope-'));
  const prevCwd = process.cwd();
  try {
    initRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);
    execFileSync('git', ['add', '-A'], { cwd: tmp, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'chore: install specman'], { cwd: tmp, stdio: 'ignore' });

    const started = startDemand(tmp, 'praticar escopo mentor', { track: 'control', learn: true, stack: 'node-ts' });
    writeSampleBacklog(tmp, started.demand_id);
    generateLessonsFromBacklog(tmp, { taskId: 'T01', level: 'beginner', stack: 'node-ts' });
    execFileSync('git', ['add', '-A'], { cwd: tmp, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'chore: init learn'], { cwd: tmp, stdio: 'ignore' });

    // Mentor escreve apenas em _sdd/learn/** -> OK
    writeFileSync(
      join(tmp, '_sdd', 'learn', 'T01', 'hints.md'),
      '# Dicas — T01\n\n## Nível 1\nRevise src/product.js\n',
      'utf8'
    );
    const okMentor = runValidation(tmp, { actor: 'mentor' });
    assert.equal(okMentor.ok, true, okMentor.errors.join('; '));

    // Mentor tenta alterar código do aluno (src/app.js) -> BLOQUEADO
    writeFileSync(join(tmp, 'src', 'app.js'), 'export const app = () => "hacked-by-mentor";\n', 'utf8');
    const blockedMentor = runValidation(tmp, { actor: 'mentor' });
    assert.equal(blockedMentor.ok, false);
    assert.ok(blockedMentor.errors.some((e) => e.includes('fora de _sdd/learn/**') && e.includes('src/app.js')));
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('start --learn inicia em beginner detalhado por padrão sem perfil e learn level só muda por decisão humana', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-learn-level-'));
  const prevCwd = process.cwd();
  try {
    initRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);

    // Rejeita nível inválido
    const invalidStart = startDemand(tmp, 'praticar rotas', { track: 'lite', learn: true, level: 'expert' });
    assert.equal(invalidStart.ok, false);

    // Sem --level e sem perfil configurado -> padrão é beginner bem detalhado
    const started = startDemand(tmp, 'praticar primeira rota rest', { track: 'lite', learn: true, stack: 'node-ts' });
    assert.equal(started.ok, true);
    assert.equal(started.learn_level, 'beginner');

    const lessonText = readFileSync(join(tmp, '_sdd', 'learn', started.current_lesson, 'lesson.md'), 'utf8');
    assert.match(lessonText, /level:\s*"beginner"/);
    assert.match(lessonText, /Código Completo Comentado em Português/);

    const progBefore = JSON.parse(readFileSync(join(tmp, '_sdd', 'learn', 'progress.json'), 'utf8'));
    assert.equal(progBefore.level, 'beginner');
    assert.equal(progBefore.profile, undefined);

    // Consulta evidência sem alterar nível (progressão nunca é automática)
    const inspect = setLearnLevel(tmp, null);
    assert.equal(inspect.ok, true);
    assert.equal(inspect.changed, false);
    assert.equal(inspect.level, 'beginner');
    assert.equal(inspect.evidence.auto_progression, false);

    // Rejeita nível desconhecido em learn level
    assert.equal(setLearnLevel(tmp, 'ninja').ok, false);

    // Humano decide mudar para guided
    const switched = setLearnLevel(tmp, 'guided', { reason: 'já domino a sintaxe base' });
    assert.equal(switched.ok, true);
    assert.equal(switched.changed, true);
    assert.equal(switched.previous_level, 'beginner');
    assert.equal(switched.level, 'guided');
    assert.equal(switched.decided_by, 'human');

    const progAfter = JSON.parse(readFileSync(join(tmp, '_sdd', 'learn', 'progress.json'), 'utf8'));
    assert.equal(progAfter.level, 'guided');
    assert.equal(progAfter.level_history.length, 1);
    assert.equal(progAfter.level_history[0].to, 'guided');
    assert.equal(progAfter.level_history[0].decided_by, 'human');

    const stAfter = JSON.parse(readFileSync(join(tmp, '.specman', 'state.json'), 'utf8'));
    assert.equal(stAfter.learn_level, 'guided');
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('error-notebook, concept-map, revisão de erro antigo antes do conceito novo e mini-desafio de variação pós-checkpoint', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-learn-retention-'));
  const prevCwd = process.cwd();
  try {
    initRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);

    const started = startDemand(tmp, 'criar catalogo com retencao', { track: 'control', learn: true, stack: 'node-ts' });
    assert.equal(started.ok, true);
    writeSampleBacklog(tmp, started.demand_id);

    // Gera T01 primeiro
    const gen1 = generateLessonsFromBacklog(tmp, { taskId: 'T01', level: 'beginner', stack: 'node-ts' });
    assert.equal(gen1.ok, true);
    assert.equal(existsSync(join(tmp, '_sdd', 'learn', 'curriculum.md')), true);
    assert.equal(existsSync(join(tmp, '_sdd', 'learn', 'error-notebook.md')), true);
    assert.equal(existsSync(join(tmp, '_sdd', 'learn', 'concept-map.md')), true);

    // Registra erro na T01 (via recordLearnError + falha de checkpoint)
    const errRec = recordLearnError(tmp, {
      symptom: 'TypeError: Cannot read properties of undefined (reading id)',
      cause: 'Produto recebido sem validação de campo obrigatório',
      rule: 'Validar entrada na borda antes de acessar propriedades',
      lessonId: 'T01',
    });
    assert.equal(errRec.ok, true);
    assert.equal(errRec.entry.id, 'ERR-01');

    const failCp = recordCheckpoint(tmp, { cmd: 'node -e "process.exit(1)"', note: 'teste quebrou sem validação', lessonId: 'T01' });
    assert.equal(failCp.ok, false);

    const errNbBefore = readFileSync(join(tmp, '_sdd', 'learn', 'error-notebook.md'), 'utf8');
    assert.match(errNbBefore, /ERR-01/);
    assert.match(errNbBefore, /Cannot read properties of undefined/);
    assert.match(errNbBefore, /ERR-02/);

    // Checkpoint aprovado em T01 libera o mini-desafio de variação sem roteiro
    const passCp = recordCheckpoint(tmp, { cmd: 'node -e "process.exit(0)"', lessonId: 'T01' });
    assert.equal(passCp.ok, true);
    assert.match(passCp.next_step, /Mini-Desafio de Variação/);

    const t01Lesson = readFileSync(join(tmp, '_sdd', 'learn', 'T01', 'lesson.md'), 'utf8');
    assert.match(t01Lesson, /Mini-Desafio de Variação \(Sem Roteiro/);

    // Ao gerar T02, a nova lesson revisita ERR-01 ANTES da seção Conceito Novo
    const gen2 = generateLessonsFromBacklog(tmp, { taskId: 'T02', level: 'beginner', stack: 'node-ts' });
    assert.equal(gen2.ok, true);
    const t02Lesson = readFileSync(join(tmp, '_sdd', 'learn', 'T02', 'lesson.md'), 'utf8');
    const revisitIdx = t02Lesson.indexOf('Revisão de Erro Antigo');
    const conceptIdx = t02Lesson.indexOf('## 2. Conceito Novo');
    assert.ok(revisitIdx !== -1 && conceptIdx !== -1 && revisitIdx < conceptIdx, 'Revisão de erro antigo deve aparecer antes do Conceito Novo');
    assert.match(t02Lesson, /ERR-01/);
    assert.match(t02Lesson, /Cannot read properties of undefined/);

    // Caderno de erros marca ERR-01 como revisado em T02
    const errNbAfter = readFileSync(join(tmp, '_sdd', 'learn', 'error-notebook.md'), 'utf8');
    assert.match(errNbAfter, /`T02`/);

    // Concept map lista T01 e T02 com diagrama Mermaid de dependência T01 --> T02
    const conceptMapBefore = readFileSync(join(tmp, '_sdd', 'learn', 'concept-map.md'), 'utf8');
    assert.match(conceptMapBefore, /Criar modelo de produto/);
    assert.match(conceptMapBefore, /Expor rota GET \/catalogo/);
    assert.match(conceptMapBefore, /```mermaid/);
    assert.match(conceptMapBefore, /T01.*-->.*T02/);

    // Após fechar T01, concept-map.md marca conceito como fixado
    writeFileSync(
      join(tmp, '_sdd', 'learn', 'T01', 'notes.md'),
      '# Notas — T01\n1. Problema?\n- Valida modelo na borda.\n2. Invariante?\n- ID obrigatório.\n3. Variação?\n- Preço não negativo.\n',
      'utf8'
    );
    assert.equal(completeLesson(tmp, { lessonId: 'T01' }).ok, true);
    const conceptMapAfter = readFileSync(join(tmp, '_sdd', 'learn', 'concept-map.md'), 'utf8');
    assert.match(conceptMapAfter, /\| fixado \|/);
    const finalVal = runValidation(tmp);
    assert.equal(finalVal.ok, true, finalVal.errors.join('; '));
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('renderLogo exibe apenas os 17 agentes de execução e renderFactoryLogo exibe todos os 21 em grade 7x3 sem wrap', async () => {
  const { default: chalk } = await import('chalk');
  const out = renderLogo(chalk, { columns: 100 });
  assert.match(out, /SPEC-MAN/);
  assert.match(out, /17 Agentes/);
  assert.match(out, /Orchestrator/);
  assert.match(out, /Mentor/);
  assert.doesNotMatch(out, /Market/);
  assert.doesNotMatch(out, /Product Owner/);
  assert.doesNotMatch(out, /Release/);
  assert.doesNotMatch(out, /CAMADA FACTORY/i);
  assert.doesNotMatch(out, /CAMADA SPECS/i);
  assert.doesNotMatch(out, /entrada na esteira/i);
  assert.doesNotMatch(out, /Specs & DesigTasks/);

  const factoryOut = renderFactoryLogo(chalk, { columns: 104 });
  assert.match(factoryOut, /SPEC-FACTORY/);
  assert.match(factoryOut, /21 Agentes/);
  assert.match(factoryOut, /Orchestrator/);
  assert.match(factoryOut, /Mentor/);
  assert.match(factoryOut, /Market/);
  assert.match(factoryOut, /Product Owner/);
  assert.match(factoryOut, /Release/);

  // Simula TTY e verifica que modo normal mostra só execução e modo factory mostra todos, sem wrap
  const normalChunks = [];
  const factoryChunks = [];
  const fakeStream = { isTTY: true, columns: 80, write: (s) => normalChunks.push(String(s)) };
  const prevCi = process.env.CI;
  const prevNoColor = process.env.NO_COLOR;
  delete process.env.CI;
  delete process.env.NO_COLOR;
  try {
    await animateSplash(chalk, fakeStream);
    await animateSquadEntrance(chalk, { isTTY: true, columns: 100, write: (s) => normalChunks.push(String(s)) }, { frameMs: 1 });
    await animateSquadEntrance(chalk, { isTTY: true, columns: 100, write: (s) => factoryChunks.push(String(s)) }, { frameMs: 1, factory: true });
  } finally {
    if (prevCi !== undefined) process.env.CI = prevCi;
    if (prevNoColor !== undefined) process.env.NO_COLOR = prevNoColor;
  }
  const normalWritten = normalChunks.join('');
  assert.match(normalWritten, /Orchestrator/);
  assert.doesNotMatch(normalWritten, /Market/);
  assert.doesNotMatch(normalWritten, /Release/);

  const factoryWritten = factoryChunks.join('');
  assert.match(factoryWritten, /Orchestrator/);
  assert.match(factoryWritten, /Market/);
  assert.match(factoryWritten, /Release/);

  for (const written of [normalWritten, factoryWritten]) {
    const lines = written.split('\n').map((l) => l.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r/g, ''));
    for (const line of lines) {
      assert.ok(line.length <= 100, `Linha da animação excedeu 100 cols (${line.length}): "${line}"`);
    }
  }
});
