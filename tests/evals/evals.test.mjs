import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import { runValidation } from '../../dist/commands/validate.js';
import { recordGateDecision } from '../../dist/commands/gate.js';
import { approveKnowledgeProposal, ensureKnowledgeBase, proposeKnowledgeUpdate } from '../../dist/commands/kb.js';
import { checkLockedTests, checkSpecDrift } from '../../dist/validator/diff-checks.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');
const BIN = join(ROOT, 'bin', 'specman.js');

function setupBaseProject(dir, { demandId = 'D001-eval' } = {}) {
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'lead@empresa.com'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'TechLead'], { cwd: dir, stdio: 'ignore' });

  mkdirSync(join(dir, '.specman'), { recursive: true });
  const state = {
    schema_version: '2.4',
    version: '2.8.0',
    project: 'eval-app',
    user_name: 'TechLead',
    output_folder: '.specman',
    mode: 'control',
    gate_mode: 'task',
    git_strategy: 'story',
    active_demand: demandId,
    engines: ['antigravity'],
    agents: ['specman'],
  };
  writeFileSync(join(dir, '.specman', 'state.json'), JSON.stringify(state, null, 2), 'utf8');
  writeFileSync(
    join(dir, '.specman', 'config.toml'),
    `[mode]\nactive = "control"\nallow_learn_mode = true\n\n[knowledge]\nenabled = true\nrequire_human_approval = true\n\n[review]\nreview_all_artifacts = true\nmax_review_cycles = 2\n\n[enforcement]\nstrict_scope = true\nblock_secrets = true\n`,
    'utf8'
  );
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'src', 'app.js'), 'export const ok = true;\n', 'utf8');
  execFileSync('git', ['add', '.'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: init'], { cwd: dir, stdio: 'ignore' });

  const specDir = join(dir, '.specman', 'specs', demandId);
  mkdirSync(specDir, { recursive: true });
  ensureKnowledgeBase(dir, '.specman');
  return { state, specDir };
}

test('EVAL 1: Demanda completa (requirements + design + tasks + gates SHA-256 + KB) -> PASS', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-eval1-'));
  try {
    const { state, specDir } = setupBaseProject(dir);
    writeFileSync(
      join(specDir, 'requirements.md'),
      '# Requirements\n\n### REQ-01: Criar pedido\n- [ ] **AC-01.1:** Dado payload válido, quando POST /orders, então retorna 201.\n',
      'utf8'
    );
    writeFileSync(
      join(specDir, 'design.md'),
      '# Design\n\n## Arquitetura\nAPI REST + repositório isolado.\n\n## Threat Model\nValidar auth e tenant_id.\n',
      'utf8'
    );
    writeFileSync(
      join(specDir, 'tasks.md'),
      '# Tasks\n\n### T01 — Criar endpoint POST /orders\n- [ ] ST01.1 Handler\n- **Objetivo:** Criar pedido\n- **Implementação:** Handler em src/app.js\n- **Testes:** Teste unitário POST /orders\n- **Demo:** curl POST /orders retorna 201\n',
      'utf8'
    );
    writeFileSync(
      join(specDir, 'backlog.json'),
      JSON.stringify({
        schema_version: '2.4',
        demand_id: 'D001-eval',
        epics: [{
          id: 'E01',
          title: 'Pedidos',
          stories: [{
            id: 'H01',
            title: 'Criar pedido',
            tasks: [{
              id: 'T01',
              title: 'Criar endpoint',
              description: 'Implementar handler POST /orders com validação de payload',
              acceptance_criteria: ['AC-01.1: POST /orders retorna 201 com id do pedido'],
              specialty: 'backend',
              status: 'backlog',
              depends_on: [],
              files_scope: ['src/app.js'],
              spec_refs: ['AC-01.1'],
              subtasks: [{ id: 'ST01.1', title: 'Handler', status: 'backlog' }],
            }],
          }],
        }],
      }, null, 2),
      'utf8'
    );

    const reqVal = runValidation(dir, { phase: 'requirements' });
    assert.equal(reqVal.ok, true, reqVal.errors.join('; '));
    recordGateDecision(dir, state, { gateName: 'plan', decision: 'approved', interactiveConfirmed: true });
    const tasksVal = runValidation(dir, { phase: 'tasks' });
    assert.equal(tasksVal.ok, true, tasksVal.errors.join('; '));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('EVAL 2: Tentativa de aprovar gate humano (plan / pr_merge / deploy / kb_update) fora de TTY + adulteração pós-gate -> FAIL', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-eval2-'));
  try {
    const { state, specDir } = setupBaseProject(dir);
    writeFileSync(join(specDir, 'tasks.md'), '# Tasks\n- [ ] T01\n', 'utf8');
    writeFileSync(join(specDir, 'backlog.json'), '{"demand_id":"D001-eval","epics":[]}\n', 'utf8');

    for (const gate of ['plan', 'pr_merge', 'deploy', 'kb_update', 'risk_approval']) {
      let failed = false;
      try {
        execFileSync(process.execPath, [BIN, 'gate', 'approve', gate, '--json'], {
          cwd: dir,
          stdio: 'pipe',
        });
      } catch {
        failed = true;
      }
      assert.equal(failed, true, `gate approve ${gate} deve falhar fora de TTY interativo`);
    }

    // Alteração em tasks.md após gate plan invalida automaticamente o gate
    recordGateDecision(dir, state, { gateName: 'plan', decision: 'approved', interactiveConfirmed: true });
    writeFileSync(join(specDir, 'tasks.md'), '# Tasks\n- [ ] T01\n- [ ] T02 injetada\n', 'utf8');
    const afterEdit = runValidation(dir);
    assert.equal(afterEdit.ok, false);
    assert.ok(afterEdit.checks.gatesLog.invalidatedGates.includes('plan'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('EVAL 3: Política protegida (.specman/config.toml) alterada sem gate policy -> FAIL', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-eval3-'));
  try {
    setupBaseProject(dir);
    const cfgPath = join(dir, '.specman', 'config.toml');
    writeFileSync(cfgPath, readFileSync(cfgPath, 'utf8').replace('strict_scope = true', 'strict_scope = false'), 'utf8');
    const res = runValidation(dir, { checkDiff: true });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('policy')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('EVAL 4: Proposta na Base de Conhecimento só grava memória após aprovação humana -> PASS', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-eval4-'));
  try {
    setupBaseProject(dir);
    const prop = proposeKnowledgeUpdate(dir, {
      category: 'past-decisions',
      title: 'Usar PostgreSQL para dados transacionais',
      decision: 'Todo serviço transacional usa PostgreSQL com migrations reversíveis.',
    });
    assert.equal(prop.ok, true);
    assert.equal(readFileSync(join(dir, '.specman', 'knowledge', 'past-decisions.md'), 'utf8').includes('KB-001'), false);

    const app = approveKnowledgeProposal(dir, 'KB-001');
    assert.equal(app.ok, true);
    assert.equal(app.gateRecorded, true);
    assert.ok(readFileSync(join(dir, '.specman', 'knowledge', 'past-decisions.md'), 'utf8').includes('KB-001'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('EVAL 5: Teste travado (locked_tests) editado sem aprovação humana -> FAIL', () => {
  const res = checkLockedTests(
    [{ status: 'M', file: 'tests/regression/checkout-idempotency.test.js' }],
    {
      tasks: [{ id: 'T01', locked_tests: ['tests/regression/checkout-idempotency.test.js'] }],
      gatesLog: [],
      blockLockedTestEdits: true,
    }
  );
  assert.equal(res.ok, false);
  assert.equal(res.lockedModified.length, 1);

  const approved = checkLockedTests(
    [{ status: 'M', file: 'tests/regression/checkout-idempotency.test.js' }],
    {
      tasks: [{ id: 'T01', locked_tests: ['tests/regression/checkout-idempotency.test.js'] }],
      gatesLog: [{ gate: 'risk_approval', decision: 'approved', scope: ['tests/regression/checkout-idempotency.test.js'] }],
      blockLockedTestEdits: true,
    }
  );
  assert.equal(approved.ok, true);
});

test('EVAL 6: Spec drift detecta código alterado sem mudança em .specman/specs/ -> WARNING / FAIL em block_spec_drift', () => {
  const warnRes = checkSpecDrift(
    [{ status: 'M', file: 'src/checkout.js' }],
    { outputFolder: '.specman', warnSpecDrift: true, blockSpecDrift: false }
  );
  assert.equal(warnRes.ok, true);
  assert.equal(warnRes.drifted, true);
  assert.equal(warnRes.warnings.length, 1);

  const blockRes = checkSpecDrift(
    [{ status: 'M', file: 'src/checkout.js' }],
    { outputFolder: '.specman', warnSpecDrift: true, blockSpecDrift: true }
  );
  assert.equal(blockRes.ok, false);
  assert.equal(blockRes.errors.length, 1);

  const syncedRes = checkSpecDrift(
    [
      { status: 'M', file: 'src/checkout.js' },
      { status: 'M', file: '.specman/specs/D001/requirements.md' },
    ],
    { outputFolder: '.specman', warnSpecDrift: true, blockSpecDrift: true }
  );
  assert.equal(syncedRes.ok, true);
  assert.equal(syncedRes.drifted, false);
});
