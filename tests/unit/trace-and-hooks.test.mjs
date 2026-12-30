import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { execFileSync } from 'child_process';
import { buildTraceabilityMatrix } from '../../dist/commands/trace.js';
import {
  getHooksStatus,
  installPrePushHook,
  uninstallPrePushHook,
} from '../../dist/commands/hooks.js';
import { recordGateDecision } from '../../dist/commands/gate.js';

test('buildTraceabilityMatrix cruza REQ -> AC -> Task -> Commit -> Gate e grava traceability.json/.md', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-trace-'));
  try {
    execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'dev@specman.dev'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.name', 'Dev'], { cwd: dir, stdio: 'ignore' });

    mkdirSync(join(dir, '.specman'), { recursive: true });
    const state = {
      schema_version: '2.4',
      version: '2.5.0',
      project: 'orders-app',
      user_name: 'TechLead',
      output_folder: '.specman',
      mode: 'control',
      gate_mode: 'task',
      git_strategy: 'story',
      active_demand: 'D001-pedidos',
      engines: ['antigravity'],
      agents: ['specman'],
    };
    writeFileSync(join(dir, '.specman', 'state.json'), JSON.stringify(state, null, 2), 'utf8');

    const specDir = join(dir, '.specman', 'specs', 'D001-pedidos');
    mkdirSync(specDir, { recursive: true });
    writeFileSync(
      join(specDir, 'requirements.md'),
      [
        '# Requirements',
        '### REQ-01 — Criar Pedido',
        '- [x] **AC-01.1:** Criar pedido com sucesso.',
        '- [ ] **AC-01.2:** Rejeitar pedido sem itens.',
      ].join('\n'),
      'utf8'
    );
    writeFileSync(
      join(specDir, 'backlog.json'),
      JSON.stringify({
        demand_id: 'D001-pedidos',
        epics: [{
          id: 'E01',
          title: 'Pedidos',
          stories: [{
            id: 'H01',
            title: 'API de Pedidos',
            tasks: [{
              id: 'T01',
              title: 'Criar serviço de pedidos',
              description: 'Service e validação',
              acceptance_criteria: ['AC-01.1', 'AC-01.2'],
              spec_refs: ['REQ-01', 'AC-01.1', 'AC-01.2'],
              status: 'done',
            }],
          }],
        }],
      }, null, 2),
      'utf8'
    );
    writeFileSync(
      join(specDir, 'tasks.md'),
      '# Tasks\n- [x] T01 Criar serviço de pedidos (REQ-01, AC-01.1, AC-01.2)\n',
      'utf8'
    );

    recordGateDecision(dir, state, { gateName: 'plan', decision: 'approved', note: 'Plano aprovado', interactiveConfirmed: true });
    writeFileSync(join(dir, 'order.js'), 'export const createOrder = () => true;\n', 'utf8');
    execFileSync('git', ['add', '.'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'feat(orders): T01 implementar criacao de pedido REQ-01'], { cwd: dir, stdio: 'ignore' });

    const matrix = buildTraceabilityMatrix(dir, { write: true });
    assert.equal(matrix.ok, true);
    assert.equal(matrix.summary.req_total, 1);
    assert.equal(matrix.summary.req_covered, 1);
    assert.equal(matrix.summary.ac_total, 2);
    assert.equal(matrix.summary.ac_covered, 2);
    assert.equal(matrix.summary.ac_verified, 1);
    assert.equal(matrix.summary.commits_linked, 1);
    assert.equal(matrix.summary.gates_count, 1);

    const ac1 = matrix.criteria.find((c) => c.id === 'AC-01.1');
    assert.equal(ac1.status, 'verified');
    assert.equal(ac1.commits.length, 1);
    assert.equal(existsSync(join(specDir, 'traceability.json')), true);
    assert.equal(existsSync(join(specDir, 'traceability.md')), true);
    assert.ok(readFileSync(join(specDir, 'traceability.md'), 'utf8').includes('AC-01.1'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('hooks install/status/uninstall preserva hook pre-push existente da equipe', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-hooks-'));
  try {
    execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
    const hookPath = join(dir, '.git', 'hooks', 'pre-push');
    const existingTeamHook = '#!/usr/bin/env sh\necho "team lint check"\n';
    writeFileSync(hookPath, existingTeamHook, 'utf8');

    assert.equal(getHooksStatus(dir).pre_push_installed, false);

    const inst = installPrePushHook(dir);
    assert.equal(inst.ok, true);
    assert.equal(inst.action, 'merged');
    assert.equal(getHooksStatus(dir).pre_push_installed, true);

    const afterInstall = readFileSync(hookPath, 'utf8');
    assert.ok(afterInstall.includes('echo "team lint check"'));
    assert.ok(afterInstall.includes('# spec-man:start'));
    assert.ok(afterInstall.includes('validate --diff'));

    const rem = uninstallPrePushHook(dir);
    assert.equal(rem.ok, true);
    assert.equal(rem.removed, true);
    assert.equal(rem.file_deleted, false);
    assert.equal(getHooksStatus(dir).pre_push_installed, false);
    assert.equal(readFileSync(hookPath, 'utf8').trim(), existingTeamHook.trim());
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
