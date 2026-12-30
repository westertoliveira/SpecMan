import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { advanceFlowTask, readFlowState, validateFlowState } from '../../dist/commands/flow.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BIN = join(ROOT, 'bin', 'specman.js');

function initProject() {
  const dir = mkdtempSync(join(tmpdir(), 'specman-flow-'));
  execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@spec-man.dev'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir, stdio: 'ignore' });
  writeFileSync(join(dir, 'package.json'), '{"name":"demo","version":"1.0.0"}\n', 'utf8');
  const install = spawnSync(process.execPath, [BIN, 'install', '--yes', '--offline', '--engines=claude-code'], { cwd: dir, encoding: 'utf8' });
  assert.equal(install.status, 0, install.stdout + install.stderr);
  return dir;
}

test('flow: sem pular etapa, papel autorizado, evidência obrigatória, done exige commit+test+review', () => {
  const dir = initProject();
  try {
    const start = spawnSync(process.execPath, [BIN, 'start', 'adicionar endpoint de pedidos com pagamento', '--json'], { cwd: dir, encoding: 'utf8' });
    assert.equal(start.status, 0, start.stdout + start.stderr);
    const started = JSON.parse(start.stdout.slice(start.stdout.indexOf('{')));
    assert.ok(started.created_files.some((f) => f.endsWith('intent.md')));
    assert.ok(started.created_files.some((f) => f.endsWith('brief.md')));
    const demandId = started.demand_id;
    const dev = 'specman-backend-engineer';
    assert.throws(() => advanceFlowTask(dir, '.specman', demandId, 'T01', 'build', { evidence: 'x', actor: dev }), /explore/);
    advanceFlowTask(dir, '.specman', demandId, 'T01', 'explore', { evidence: 'leitura de src/', actor: dev });
    assert.throws(() => advanceFlowTask(dir, '.specman', demandId, 'T01', 'build', { evidence: 'x', actor: dev }), /Não pule/);
    assert.throws(() => advanceFlowTask(dir, '.specman', demandId, 'T01', 'plan', { evidence: '', actor: dev }), /Evidência obrigatória/);
    assert.throws(
      () => advanceFlowTask(dir, '.specman', demandId, 'T01', 'plan', { evidence: 'quer pular papel', actor: 'specman-qa-engineer' }),
      /não pode avançar/
    );
    for (const [stage, actor] of [
      ['plan', dev],
      ['build', dev],
      ['verify', dev],
      ['commit', dev],
      ['test', 'specman-qa-engineer'],
      ['review', 'specman-security-reviewer'],
      ['done', 'specman-product-manager'],
    ]) {
      advanceFlowTask(dir, '.specman', demandId, 'T01', stage, { evidence: `${stage}: evidência real`, actor });
    }
    assert.equal(readFlowState(dir, '.specman', demandId).tasks.T01.stage, 'done');
    assert.deepEqual(validateFlowState(dir, '.specman', demandId, [{ id: 'T01', status: 'done' }]).errors, []);
    const status = spawnSync(process.execPath, [BIN, 'flow', 'status', '--json'], { cwd: dir, encoding: 'utf8' });
    assert.equal(JSON.parse(status.stdout).tasks.T01.stage, 'done');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('refine: alias addendum funciona e waive/reject/defer bloqueante sem TTY falham', () => {
  const dir = initProject();
  try {
    const start = spawnSync(process.execPath, [BIN, 'start', 'checkout com pagamento pix e cartão', '--json'], { cwd: dir, encoding: 'utf8' });
    assert.equal(start.status, 0, start.stdout + start.stderr);
    const create = spawnSync(process.execPath, [BIN, 'refine', 'create', 'seguranca-privacidade', '--blocking', '--json'], { cwd: dir, encoding: 'utf8' });
    assert.equal(create.status, 0, create.stdout + create.stderr);
    const created = JSON.parse(create.stdout);
    const id = created.item?.id || created.id;
    assert.ok(id, create.stdout);
    for (const sub of ['waive', 'reject', 'defer']) {
      const res = spawnSync(process.execPath, [BIN, 'refine', sub, id, '--reason', 'teste', '--json'], { cwd: dir, encoding: 'utf8' });
      assert.notEqual(res.status, 0, `${sub} deveria falhar sem TTY: ${res.stdout}`);
      assert.match(res.stdout, /TTY|interativa/);
    }
    const alias = spawnSync(process.execPath, [BIN, 'addendum', 'list', '--json'], { cwd: dir, encoding: 'utf8' });
    assert.equal(alias.status, 0, alias.stdout + alias.stderr);
    assert.match(alias.stdout, new RegExp(id));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('new: cria demanda de produto com Discovery, run.json e fase discovery', () => {
  const dir = initProject();
  try {
    const result = spawnSync(process.execPath, [BIN, 'new', 'produto de assinaturas para lojas', '--json'], {
      cwd: dir,
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const started = JSON.parse(result.stdout.slice(result.stdout.indexOf('{')));
    assert.equal(started.ok, true);
    assert.equal(started.workflow, 'new');
    assert.equal(started.workflow_phase, 'discovery');
    const demandDir = join(dir, '.specman', 'features', started.demand_id);
    assert.equal(existsSync(join(demandDir, 'discovery', 'brief.md')), true);
    assert.equal(existsSync(join(demandDir, 'discovery', 'validation-plan.md')), true);
    assert.equal(existsSync(join(demandDir, 'discovery', 'cycles', '001', 'plan.md')), true);
    assert.equal(existsSync(join(demandDir, 'intent.md')), false);
    assert.equal(existsSync(join(demandDir, 'brief.md')), false);
    const run = JSON.parse(readFileSync(join(demandDir, 'run.json'), 'utf8'));
    assert.equal(run.workflow, 'new');
    assert.equal(run.phase, 'discovery');
    assert.equal(run.cycle, 1);
    const state = JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8'));
    assert.equal(state.workflow, 'new');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
