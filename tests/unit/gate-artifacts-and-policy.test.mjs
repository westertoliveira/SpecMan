import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  isAllowedConfigRuntimeChange,
  checkProtectedPolicyFiles,
  readGatesLog,
  verifyGatesLogIntegrity,
} from '../../dist/validator/diff-checks.js';
import { recordGateDecision, HUMAN_INTERACTIVE_GATES } from '../../dist/commands/gate.js';

function setupDemand(dir, demandId = 'D001-design') {
  mkdirSync(join(dir, '.specman'), { recursive: true });
  mkdirSync(join(dir, '.specman', 'specs', demandId), { recursive: true });
  writeFileSync(
    join(dir, '.specman', 'state.json'),
    JSON.stringify({
      schema_version: '2.4',
      version: '2.8.0',
      project: 'gate-app',
      user_name: 'Lead',
      output_folder: '.specman',
      gate_mode: 'task',
      git_strategy: 'story',
      active_demand: demandId,
      engines: ['claude-code'],
      agents: ['specman'],
    }, null, 2),
    'utf8'
  );
  return join(dir, '.specman', 'specs', demandId);
}

test('Gate design vincula protótipo/UI/design-system por SHA-256 e invalida se mudar', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-design-gate-'));
  try {
    const demandId = 'D001-design';
    const specDir = setupDemand(dir, demandId);
    mkdirSync(join(dir, '.specman', 'design-system'), { recursive: true });
    mkdirSync(join(specDir, 'prototypes'), { recursive: true });
    writeFileSync(join(dir, '.specman', 'design-system', 'tokens.json'), '{"color":"#111"}\n', 'utf8');
    writeFileSync(join(specDir, 'prototypes', 'H01-preview.html'), '<html>v1</html>\n', 'utf8');

    const state = JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8'));
    const res = recordGateDecision(dir, state, { gateName: 'design', decision: 'approved', interactiveConfirmed: true });
    assert.ok(res.entry.artifact_sha256, 'gate design deve registrar artifact_sha256');

    const log1 = readGatesLog(join(specDir, 'gates-log.jsonl')).entries;
    const ok = verifyGatesLogIntegrity(log1, dir, '.specman', demandId);
    assert.equal(ok.ok, true, ok.errors.join('; '));

    writeFileSync(join(specDir, 'prototypes', 'H01-preview.html'), '<html>v2</html>\n', 'utf8');
    const invalid = verifyGatesLogIntegrity(log1, dir, '.specman', demandId);
    assert.equal(invalid.ok, false);
    assert.ok(invalid.invalidatedGates.includes('design'));
    assert.ok(invalid.errors.some((e) => e.includes('design') && e.includes('SHA-256')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Gate plan vincula tasks.md + backlog.json e invalida se o plano mudar', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-plan-gate-'));
  try {
    const demandId = 'D002-plan';
    const specDir = setupDemand(dir, demandId);
    writeFileSync(join(specDir, 'tasks.md'), '# Tasks\n- [ ] T01\n', 'utf8');
    writeFileSync(join(specDir, 'backlog.json'), '{"demand_id":"D002-plan","epics":[]}\n', 'utf8');

    const state = JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8'));
    const res = recordGateDecision(dir, state, { gateName: 'plan', decision: 'approved', interactiveConfirmed: true });
    assert.ok(res.entry.artifact_sha256, 'gate plan deve registrar artifact_sha256');

    const log = readGatesLog(join(specDir, 'gates-log.jsonl')).entries;
    assert.equal(verifyGatesLogIntegrity(log, dir, '.specman', demandId).ok, true);

    writeFileSync(join(specDir, 'backlog.json'), '{"demand_id":"D002-plan","epics":[{"id":"E01"}]}\n', 'utf8');
    const invalid = verifyGatesLogIntegrity(log, dir, '.specman', demandId);
    assert.equal(invalid.ok, false);
    assert.ok(invalid.invalidatedGates.includes('plan'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Alterações de runtime da CLI em config.toml são permitidas, mas mudanças de política continuam bloqueadas', () => {
  const runtimeChange = {
    file: '.specman/config.toml',
    status: 'M',
    addedLines: ['active = "learn"', 'execution_level = "autopilot"', 'default_stack = "spring-react"'],
    removedLines: ['active = "control"', 'execution_level = "task"', 'default_stack = "auto"'],
  };
  assert.equal(isAllowedConfigRuntimeChange(runtimeChange), true);
  assert.deepEqual(checkProtectedPolicyFiles([runtimeChange]).errors, []);

  const policyChange = {
    file: '.specman/config.toml',
    status: 'M',
    addedLines: ['allow_learn_mode = true'],
    removedLines: ['allow_learn_mode = false'],
  };
  assert.equal(isAllowedConfigRuntimeChange(policyChange), false);
  const blocked = checkProtectedPolicyFiles([policyChange]);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.errors.some((e) => e.includes('policy')));

  const deletionOnly = {
    file: '.specman/config.toml',
    status: 'M',
    addedLines: [],
    removedLines: ['allow_learn_mode = false'],
  };
  assert.equal(isAllowedConfigRuntimeChange(deletionOnly), false);
  assert.equal(checkProtectedPolicyFiles([deletionOnly]).ok, false);
});

test('Gates humanos interativos incluem plan, requirements, design, db_migration, policy, risk_approval, kb_update, pr_merge e deploy', () => {
  for (const gate of ['requirements', 'design', 'plan', 'policy', 'db_migration', 'risk_approval', 'kb_update', 'pr_merge', 'deploy']) {
    assert.equal(HUMAN_INTERACTIVE_GATES.has(gate), true, `${gate} deve exigir confirmação interativa`);
  }
});

test('Gate humano sem artefato obrigatório e sem confirmação é bloqueado', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-gate-policy-'));
  try {
    setupDemand(dir, 'D003-policy');
    const state = JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8'));
    assert.throws(
      () => recordGateDecision(dir, state, { gateName: 'intent', decision: 'approved', interactiveConfirmed: true }),
      /artefato obrigatório/
    );
    assert.throws(
      () => recordGateDecision(dir, state, { gateName: 'pr_merge', decision: 'waived', interactiveConfirmed: false }),
      /confirmação humana/
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
