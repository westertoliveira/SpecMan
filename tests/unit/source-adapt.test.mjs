import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import install from '../../lib/commands/install.js';
import { bootstrapFactoryRun } from '../../lib/commands/factory.js';
import { startDemand } from '../../lib/commands/start.js';
import { runValidation } from '../../lib/commands/validate.js';
import { detectResumableDemand } from '../../lib/commands/resume.js';
import { inspectSourceProject, isGitSourceRef } from '../../lib/utils/source-inspector.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');
const NODE_FIXTURE = join(ROOT, 'tests', 'fixtures', 'node-ts');
const JAVA_FIXTURE = join(ROOT, 'tests', 'fixtures', 'java-spring-maven');

function initRepo(dir) {
  execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@spec-man.dev'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir, stdio: 'ignore' });
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'src', 'app.js'), 'export const ok = true;\n', 'utf8');
  execFileSync('git', ['add', '-A'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: init'], { cwd: dir, stdio: 'ignore' });
}

test('inspectSourceProject detecta stack de pasta local e gera _sdd/references/source-analysis.md sem alterar origem', () => {
  const dest = mkdtempSync(join(tmpdir(), 'specman-src-local-'));
  try {
    assert.equal(isGitSourceRef('https://github.com/org/repo'), true);
    assert.equal(isGitSourceRef('git@github.com:org/repo.git'), true);
    assert.equal(isGitSourceRef(NODE_FIXTURE), false);

    const res = inspectSourceProject(JAVA_FIXTURE, { targetDir: dest, targetStack: 'node-ts' });
    assert.equal(res.ok, true, res.error);
    assert.equal(res.kind, 'local');
    assert.ok(res.detected_stack.some((s) => /Java/i.test(s)));
    assert.equal(res.analysis_path, '_sdd/references/source-analysis.md');

    const analysisText = readFileSync(join(dest, res.analysis_path), 'utf8');
    assert.match(analysisText, /Java/i);
    assert.match(analysisText, /node-ts/);
    assert.match(analysisText, /pom\.xml/);

    // Pasta inexistente falha com erro claro
    const missing = inspectSourceProject(join(dest, 'nao-existe'), { targetDir: dest });
    assert.equal(missing.ok, false);
    assert.match(missing.error, /não encontrada/);
  } finally {
    rmSync(dest, { recursive: true, force: true });
  }
});

test('inspectSourceProject clona repositório Git via file:// temporariamente, extrai análise e limpa clone', () => {
  const root = mkdtempSync(join(tmpdir(), 'specman-src-git-'));
  try {
    const repoDir = join(root, 'todo-py');
    mkdirSync(join(repoDir, 'app'), { recursive: true });
    writeFileSync(join(repoDir, 'requirements.txt'), 'fastapi==0.115.0\nuvicorn==0.30.0\n', 'utf8');
    writeFileSync(join(repoDir, 'README.md'), '# Todo FastAPI\nAPI simples de tarefas.\n', 'utf8');
    writeFileSync(join(repoDir, 'app', 'main.py'), 'from fastapi import FastAPI\napp = FastAPI()\n', 'utf8');
    execFileSync('git', ['init', '-b', 'main'], { cwd: repoDir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'test@spec-man.dev'], { cwd: repoDir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: repoDir, stdio: 'ignore' });
    execFileSync('git', ['add', '-A'], { cwd: repoDir, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: repoDir, stdio: 'ignore' });

    const dest = join(root, 'todo-rust');
    mkdirSync(dest, { recursive: true });
    const gitUrl = `file://${repoDir}`;
    const res = inspectSourceProject(gitUrl, { targetDir: dest, targetStack: 'rust' });
    assert.equal(res.ok, true, res.error);
    assert.equal(res.kind, 'git');
    assert.ok(res.detected_stack.includes('Python'));
    assert.ok(res.detected_stack.includes('FastAPI'));
    assert.equal(existsSync(join(dest, '_sdd', 'references', 'source-analysis.md')), true);
    const md = readFileSync(join(dest, '_sdd', 'references', 'source-analysis.md'), 'utf8');
    assert.match(md, /FastAPI/);
    assert.match(md, /rust/);
    assert.match(md, /app\/main\.py/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('bootstrapFactoryRun com --from e --learn inicializa fluxo completo Factory + Learn (beginner) adaptado para stack-alvo', async () => {
  const root = mkdtempSync(join(tmpdir(), 'specman-fac-adapt-'));
  try {
    const targetDir = join(root, 'orders-quarkus');
    const res = await bootstrapFactoryRun({
      targetDir,
      from: NODE_FIXTURE,
      stack: 'quarkus',
      learn: true,
      deployTarget: 'docker',
      engines: ['claude-code'],
    });
    assert.equal(res.ok, true, res.error);
    assert.equal(res.mode, 'factory');
    assert.equal(res.learn_mode, true);
    assert.equal(res.learn_level, 'beginner');
    assert.ok(res.source_analysis && res.source_analysis.ok);
    assert.equal(existsSync(join(targetDir, '_sdd', 'references', 'source-analysis.md')), true);
    assert.equal(existsSync(join(targetDir, '_sdd', 'learn', 'curriculum.md')), true);
    assert.equal(existsSync(join(targetDir, '_sdd', 'learn', 'error-notebook.md')), true);
    assert.equal(existsSync(join(targetDir, '_sdd', 'learn', 'concept-map.md')), true);

    const ideaText = readFileSync(join(targetDir, '_sdd', 'specs', res.demand_id, 'idea.md'), 'utf8');
    assert.match(ideaText, /Projeto de Referência/);
    assert.match(ideaText, /quarkus/);
    assert.match(ideaText, /source-analysis\.md/);

    const state = JSON.parse(readFileSync(join(targetDir, '.specman', 'state.json'), 'utf8'));
    assert.equal(state.mode, 'factory');
    assert.equal(state.learn_mode, true);
    assert.equal(state.learn_level, 'beginner');
    assert.equal(state.stack, 'quarkus');
    assert.ok(state.source_ref);

    // Validação determinística e resume funcionam de ponta a ponta
    const valRes = runValidation(targetDir);
    assert.equal(valRes.ok, true, valRes.errors.join('; '));
    const resumed = detectResumableDemand(targetDir);
    assert.equal(resumed.found, true);
    assert.equal(resumed.demand.stage, 'business');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('startDemand com --from e --learn extrai source-analysis.md e inicia modo Learn na stack-alvo', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-start-adapt-'));
  const prevCwd = process.cwd();
  try {
    initRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);

    const started = startDemand(tmp, '', {
      from: JAVA_FIXTURE,
      learn: true,
      stack: 'go',
      track: 'control',
    });
    assert.equal(started.ok, true, started.error);
    assert.equal(started.track, 'control');
    assert.equal(started.learn_mode, true);
    assert.equal(started.learn_level, 'beginner');
    assert.equal(started.stack, 'go');
    assert.ok(started.source_analysis && started.source_analysis.ok);
    assert.equal(existsSync(join(tmp, '_sdd', 'references', 'source-analysis.md')), true);

    const valRes = runValidation(tmp);
    assert.equal(valRes.ok, true, valRes.errors.join('; '));
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});
