import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import install from '../../dist/commands/install.js';
import { normalizeMode, switchProjectMode, VALID_MODES } from '../../dist/commands/mode.js';
import {
  advanceLearnPhase,
  bootstrapLearnSession,
  getLearnPhasesStatus,
  inferLearnInputKind,
  recordCheckpoint,
  recordLearnError,
} from '../../dist/commands/learn.js';
import { detectResumableDemand } from '../../dist/commands/resume.js';
import { runValidation } from '../../dist/commands/validate.js';
import {
  AGENT_GHOSTS,
  animateLearnSplash,
  animateModeSwitch,
  animateSquadEntrance,
  renderLearnLogo,
  renderLogo,
} from '../../dist/utils/banner.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');

const stripAnsi = (value) => String(value).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
const normalizeTerminalText = (value) => stripAnsi(value).replace(/\s+/g, ' ').trim();

function initRepo(dir) {
  execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@spec-man.dev'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir, stdio: 'ignore' });
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'src', 'app.js'), 'export const app = () => "ok";\n', 'utf8');
  execFileSync('git', ['add', '-A'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: init'], { cwd: dir, stdio: 'ignore' });
}

test('modos control/learn, lite como trilha e autopilot como ritmo de gate (aliases legados)', async () => {
  assert.deepEqual(VALID_MODES, ['control', 'learn']);
  assert.equal(normalizeMode('control'), 'control');
  assert.equal(normalizeMode('supervisioned'), 'control');
  assert.equal(normalizeMode('control'), 'control');
  assert.equal(normalizeMode('autopilot'), 'control');
  assert.equal(normalizeMode('lite'), 'control');
  assert.equal(normalizeMode('speclearn'), 'learn');
  assert.equal(normalizeMode('--learn'), 'learn');

  const tmp = mkdtempSync(join(tmpdir(), 'specman-3modes-'));
  const prevCwd = process.cwd();
  try {
    initRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);

    const toLearn = switchProjectMode(tmp, 'speclearn');
    assert.equal(toLearn.ok, true);
    assert.equal(toLearn.mode, 'learn');
    assert.equal(toLearn.learn_mode, true);

    // Sem sessão learn iniciada ainda, validate continua passando (schema válido para mode=learn)
    const valFreshLearn = runValidation(tmp);
    assert.equal(valFreshLearn.ok, true, valFreshLearn.errors.join('; '));

    const toAuto = switchProjectMode(tmp, 'autopilot');
    assert.equal(toAuto.ok, true);
    assert.equal(toAuto.mode, 'control');
    assert.equal(toAuto.gate_mode, 'autopilot');
    assert.equal(toAuto.learn_mode, false);

    const toSupervised = switchProjectMode(tmp, 'supervisioned');
    assert.equal(toSupervised.ok, true);
    assert.equal(toSupervised.mode, 'control');
    assert.equal(toSupervised.learn_mode, false);

    // Política allow_learn_mode = false bloqueia entrada no modo learn
    const cfgPath = join(tmp, '.specman', 'config.toml');
    writeFileSync(cfgPath, readFileSync(cfgPath, 'utf8').replace('allow_learn_mode = true', 'allow_learn_mode = false'), 'utf8');
    const blocked = switchProjectMode(tmp, 'learn');
    assert.equal(blocked.ok, false);
    assert.equal(blocked.blocked, true);
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('SpecLearn standalone: cria roadmap progressivo, Fase 1, valida, detecta resume e evolui para Fase 2', async () => {
  assert.equal(inferLearnInputKind('Spring Boot'), 'technology');
  assert.equal(inferLearnInputKind('projeto de 2 microsserviços'), 'project');
  assert.equal(inferLearnInputKind('criar endpoint de pedidos'), 'demand');
  assert.equal(inferLearnInputKind('arquitetura hexagonal na prática'), 'topic');

  const tmp = mkdtempSync(join(tmpdir(), 'speclearn-phases-'));
  const studyDir = join(tmp, 'curso-spring');
  try {
    // Dry-run não cria arquivos
    const dry = await bootstrapLearnSession({
      topic: 'microsserviços com Spring Boot',
      targetDir: studyDir,
      stack: 'java-spring',
      dryRun: true,
    });
    assert.equal(dry.ok, true);
    assert.equal(dry.dry_run, true);
    assert.equal(dry.mode, 'learn');
    assert.equal(existsSync(studyDir), false);

    // Bootstrap real instala automaticamente em pasta limpa em modo learn
    const booted = await bootstrapLearnSession({
      topic: 'microsserviços com Spring Boot',
      targetDir: studyDir,
      stack: 'java-spring',
      engines: ['claude-code'],
    });
    assert.equal(booted.ok, true, booted.error);
    assert.equal(booted.mode, 'learn');
    assert.equal(booted.session_mode, 'standalone');
    assert.equal(booted.current_phase, 1);
    assert.equal(existsSync(booted.roadmap_path), true);
    assert.equal(existsSync(booted.guide_path), true);
    assert.equal(existsSync(booted.lesson_path), true);

    const roadmapText = readFileSync(booted.roadmap_path, 'utf8');
    assert.match(roadmapText, /Fase 1/);
    assert.match(roadmapText, /Anti-Overengineering/i);

    const guideText = readFileSync(booted.guide_path, 'utf8');
    assert.match(guideText, /Pré-requisitos/i);
    assert.match(guideText, /Fluxo Visual/i);

    // Validação determinística aprova a sessão SpecLearn standalone
    const valP1 = runValidation(studyDir);
    assert.equal(valP1.ok, true, `Erros inesperados: ${valP1.errors.join('; ')}`);

    // Resume detecta a sessão SpecLearn e a Fase 1
    const resumed = detectResumableDemand(studyDir);
    assert.equal(resumed.installed, true);
    assert.equal(resumed.found, true);
    assert.equal(resumed.mode, 'learn');
    assert.equal(resumed.demand.stage, 'phase-01');

    // Não permite avançar fase sem checkpoint (a menos que --force)
    const blockedNext = advanceLearnPhase(studyDir, { title: 'PostgreSQL + Docker Compose + Gateway' });
    assert.equal(blockedNext.ok, false);

    // Registra erro na Fase 1 e aprova checkpoint real
    const errRes = recordLearnError(studyDir, {
      symptom: 'Connection refused na porta 8081 ao chamar product-service',
      cause: 'product-service não estava rodando antes do order-service',
      rule: 'Subir e testar product-service antes da chamada integrada',
      lessonId: 'P01',
    });
    assert.equal(errRes.ok, true);

    const cp = recordCheckpoint(studyDir, { cmd: 'node -e "process.exit(0)"', lessonId: 'P01' });
    assert.equal(cp.ok, true);

    // Agora avança para Fase 2 revisitando o erro da Fase 1
    const phase2 = advanceLearnPhase(studyDir, {
      title: 'PostgreSQL + Docker Compose + API Gateway + Eureka',
      evolution: 'Persistir produtos e pedidos em PostgreSQL com Docker Compose e rotear via API Gateway',
    });
    assert.equal(phase2.ok, true, phase2.error);
    assert.equal(phase2.current_phase, 2);
    assert.equal(phase2.lesson_id, 'P02');
    assert.equal(phase2.revisited_error, 'ERR-01');
    assert.equal(existsSync(phase2.guide_path), true);

    const p2Guide = readFileSync(phase2.guide_path, 'utf8');
    assert.match(p2Guide, /ERR-01/);
    assert.match(p2Guide, /Connection refused na porta 8081/);

    const status = getLearnPhasesStatus(studyDir);
    assert.equal(status.ok, true);
    assert.equal(status.current_phase, 2);
    assert.equal(status.phases[0].status, 'completed');
    assert.equal(status.phases[1].status, 'in_progress');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('quadro principal de instalação exibe os 12 agentes, incluindo o Mentor', async () => {
  const { default: chalk } = await import('chalk');
  const personas = Object.values(AGENT_GHOSTS).map((agent) => agent.persona);
  assert.equal(personas.length, 12);
  assert.ok(personas.includes('Mentor'));

  for (const columns of [100, 60]) {
    const logo = renderLogo(chalk, { columns });
    const normalizedLogo = normalizeTerminalText(logo);
    for (const persona of personas) {
      assert.match(normalizedLogo, new RegExp(persona.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `columns=${columns}: faltou ${persona}`);
    }
    assert.match(normalizedLogo, /Ensina rápido/);
    assert.match(normalizedLogo, /no learn, vira o dev da task sem escrever no projeto/);
    assert.match(normalizedLogo, /cada subtask pequena em tutorial \.md passo a passo/);
    assert.match(normalizedLogo, /com exemplos, sem desafios/);
    assert.match(normalizedLogo, /aprendizado rápido/);
    for (const line of logo.split('\n').map(stripAnsi)) {
      if (/Mentor:|qualquer tema|com exemplos|aprendizado rápido/.test(line)) {
        assert.ok(line.length <= columns, `columns=${columns}: descrição do Mentor excedeu a largura (${line.length}): "${line}"`);
      }
    }
  }

  assert.match(normalizeTerminalText(renderLogo(chalk, { columns: 100 })), /12 Agentes/);
});

test('renderLearnLogo e animações SpecLearn exibem Mentor (Professor) + Pac-Man e apenas agentes envolvidos sem wrap', async () => {
  const { default: chalk } = await import('chalk');
  const learnLogo = renderLearnLogo(chalk, { columns: 96 });
  assert.match(learnLogo, /SPEC-LEARN/);
  assert.match(learnLogo, /6 Agentes/);
  assert.match(learnLogo, /Mentor/);
  assert.match(learnLogo, /Orchestrator/);
  assert.match(learnLogo, /Planner/);
  assert.match(learnLogo, /QA & CI/);
  assert.doesNotMatch(learnLogo, /Backend Dev/);
  assert.doesNotMatch(learnLogo, /Frontend Dev/);
  assert.doesNotMatch(learnLogo, /Market/);
  assert.doesNotMatch(learnLogo, /Product Owner/);

  const learnChunks = [];
  const prevCi = process.env.CI;
  const prevNoColor = process.env.NO_COLOR;
  const prevTerm = process.env.TERM;
  delete process.env.CI;
  delete process.env.NO_COLOR;
  process.env.TERM = 'xterm-256color';
  try {
    const fakeStream = { isTTY: true, columns: 96, write: (s) => learnChunks.push(String(s)) };
    await animateLearnSplash(chalk, fakeStream);
    await animateModeSwitch(chalk, 'learn', fakeStream);
    await animateSquadEntrance(chalk, fakeStream, { frameMs: 1, mode: 'learn' });
  } finally {
    if (prevCi !== undefined) process.env.CI = prevCi;
    if (prevNoColor !== undefined) process.env.NO_COLOR = prevNoColor;
    if (prevTerm !== undefined) process.env.TERM = prevTerm;
    else delete process.env.TERM;
  }

  const output = learnChunks.join('');
  assert.match(output, /PROFESSOR & LOUSA/);
  assert.match(output, /MODE SWITCH → SPEC-LEARN/);
  assert.match(output, /Mentor/);
  assert.doesNotMatch(output, /Backend Dev/);
  assert.doesNotMatch(output, /Market/);

  for (const line of output.split(/[\r\n]+/).map((l) => l.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ''))) {
    assert.ok(line.length <= 100, `Linha da animação SpecLearn excedeu 100 cols (${line.length}): "${line}"`);
  }
});

test('Binários CLI: specman --learn e speclearn --help funcionam ponta a ponta', () => {
  const learnHelp = execFileSync(process.execPath, [join(ROOT, 'bin', 'speclearn.js'), '--help'], {
    encoding: 'utf8',
    env: { ...process.env, CI: '1' },
  });
  assert.match(learnHelp, /speclearn/);
  assert.match(learnHelp, /Modo 3/);

  const tmp = mkdtempSync(join(tmpdir(), 'specman-cli-learn-'));
  try {
    const out = execFileSync(
      process.execPath,
      [join(ROOT, 'bin', 'specman.js'), '--learn', 'APIs com FastAPI', '--dir', join(tmp, 'estudo-fastapi'), '--stack', 'python', '--dry-run', '--json'],
      { encoding: 'utf8', env: { ...process.env, CI: '1' } }
    );
    const parsed = JSON.parse(out);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.mode, 'learn');
    assert.equal(parsed.dry_run, true);
    assert.equal(parsed.topic, 'APIs com FastAPI');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
