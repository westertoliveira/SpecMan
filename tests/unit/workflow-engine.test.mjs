import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { recordHumanGate } from '../../dist/workflow/gate-service.js';
import { readRunState } from '../../dist/workflow/run.js';
import { ROLE_CONTRACTS } from '../../dist/workflow/roles.js';
import { recordWorkflowReview } from '../../dist/workflow/review.js';

function write(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, 'utf8');
}

function setupNewProduct() {
  const dir = mkdtempSync(join(tmpdir(), 'specman-workflow-'));
  const demandId = 'D001-novo-produto';
  const demandDir = join(dir, '.specman', 'features', demandId);
  mkdirSync(demandDir, { recursive: true });
  write(join(dir, '.specman', 'state.json'), JSON.stringify({
    schema_version: '2.4',
    version: '8.0.0',
    project: 'novo-produto',
    user_name: 'Humano',
    output_folder: '.specman',
    mode: 'control',
    gate_mode: 'task',
    workflow: 'new',
    git_strategy: 'story',
    active_demand: demandId,
    engines: ['claude-code'],
    agents: ['specman'],
  }, null, 2));
  write(join(demandDir, 'run.json'), JSON.stringify({
    schema_version: '1.0.0',
    demand_id: demandId,
    workflow: 'new',
    workflow_version: 1,
    phase: 'discovery',
    status: 'active',
    cycle: 1,
    tasks: {},
    phase_history: [{ phase: 'discovery', at: '2026-12-30T00:00:00.000Z', reason: 'workflow started' }],
    revision: 1,
    updated_at: '2026-12-30T00:00:00.000Z',
  }, null, 2));
  write(join(demandDir, 'discovery', 'brief.md'), '# Brief\n');
  write(join(demandDir, 'discovery', 'validation-plan.md'), '# Plano de validação\n');
  write(join(demandDir, 'discovery', 'product-plan.md'), '# Plano de produto\n');
  write(join(demandDir, 'discovery', 'cycles', '001', 'plan.md'), '# Ciclo 001\n');
  write(join(demandDir, 'discovery', 'cycles', '001', 'research.md'), '# Pesquisa de concorrentes\n');
  write(join(demandDir, 'discovery', 'cycles', '001', 'tradeoffs.md'), '# Tradeoffs\n');
  write(join(demandDir, 'discovery', 'cycles', '001', 'prototype', 'notes.md'), '# Protótipo\n');
  write(join(demandDir, 'discovery', 'cycles', '001', 'results.md'), '# Resultados\n');
  write(join(demandDir, 'requirements.md'), '# Requirements\n');
  write(join(demandDir, 'design.md'), '# Design\n');
  write(join(demandDir, 'tasks.md'), '# Tasks\n- [ ] T01\n');
  write(join(demandDir, 'backlog.json'), JSON.stringify({ demand_id: demandId, epics: [] }));
  return { dir, demandId, demandDir };
}

test('workflow novo: gates humanos bloqueiam pré-requisitos, ciclos avançam e fases mudam pelo motor', () => {
  const { dir, demandId, demandDir } = setupNewProduct();
  try {
    assert.throws(
      () => recordHumanGate(dir, '.specman', demandId, {
        gateName: 'discovery_brief',
        decision: 'approved',
        interactiveConfirmed: false,
      }),
      /confirmação humana/
    );
    assert.throws(
      () => recordHumanGate(dir, '.specman', demandId, {
        gateName: 'product_plan',
        decision: 'approved',
        interactiveConfirmed: true,
      }),
      /bloqueado/
    );

    recordHumanGate(dir, '.specman', demandId, {
      gateName: 'discovery_brief',
      decision: 'approved',
      interactiveConfirmed: true,
    });

    assert.throws(
      () => recordHumanGate(dir, '.specman', demandId, {
        gateName: 'discovery_review',
        decision: 'approved',
        interactiveConfirmed: true,
        cycle: 1,
      }),
      /outcome/
    );

    recordHumanGate(dir, '.specman', demandId, {
      gateName: 'discovery_review',
      decision: 'approved',
      interactiveConfirmed: true,
      cycle: 1,
      outcome: 'continue',
    });
    assert.equal(readRunState(dir, '.specman', demandId).cycle, 2);
    assert.equal(existsSync(join(demandDir, 'discovery', 'cycles', '002', 'plan.md')), true);

    recordHumanGate(dir, '.specman', demandId, {
      gateName: 'product_plan',
      decision: 'approved',
      interactiveConfirmed: true,
    });
    assert.equal(readRunState(dir, '.specman', demandId).phase, 'requirements');

    recordHumanGate(dir, '.specman', demandId, {
      gateName: 'spec',
      decision: 'approved',
      interactiveConfirmed: true,
    });
    assert.equal(readRunState(dir, '.specman', demandId).phase, 'planning');

    recordHumanGate(dir, '.specman', demandId, {
      gateName: 'plan',
      decision: 'approved',
      interactiveConfirmed: true,
    });
    assert.equal(readRunState(dir, '.specman', demandId).phase, 'implementation');

    const entries = readFileSync(join(demandDir, 'gates-log.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
    assert.ok(entries.some((entry) => entry.gate === 'product_plan'));
    assert.ok(entries.every((entry) => entry.interactive_confirmed === true));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('contratos de papel e ciclo de review usam o mesmo núcleo', () => {
  assert.equal(ROLE_CONTRACTS['specman-product-manager'].canDelegate, true);
  assert.equal(ROLE_CONTRACTS['specman-product-manager'].canAskUser, true);
  for (const [role, contract] of Object.entries(ROLE_CONTRACTS)) {
    if (role === 'specman-product-manager') continue;
    assert.equal(contract.canDelegate, false, `${role} não pode delegar`);
    assert.equal(contract.canAskUser, false, `${role} não pode perguntar diretamente ao usuário`);
  }

  const dir = mkdtempSync(join(tmpdir(), 'specman-review-cycles-'));
  try {
    const demandId = 'D002-review';
    const first = recordWorkflowReview(dir, '.specman', demandId, {
      artifact: 'review.md',
      verdict: 'REJECTED',
      findings: ['ajuste 1'],
    });
    const second = recordWorkflowReview(dir, '.specman', demandId, {
      artifact: 'review.md',
      verdict: 'REJECTED',
      findings: ['ajuste 2'],
    });
    assert.equal(first.cycle, 1);
    assert.equal(first.escalateToHuman, false);
    assert.equal(second.cycle, 2);
    assert.equal(second.escalateToHuman, true);
    assert.equal(second.status, 'ESCALATED_TO_HUMAN');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('product_plan exige evidência mínima de descoberta em cada ciclo aprovado', () => {
  const { dir, demandId, demandDir } = setupNewProduct();
  try {
    recordHumanGate(dir, '.specman', demandId, {
      gateName: 'discovery_brief',
      decision: 'approved',
      interactiveConfirmed: true,
    });
    recordHumanGate(dir, '.specman', demandId, {
      gateName: 'discovery_review',
      decision: 'approved',
      interactiveConfirmed: true,
      cycle: 1,
      outcome: 'continue',
    });
    rmSync(join(demandDir, 'discovery', 'cycles', '001', 'tradeoffs.md'), { force: true });

    assert.throws(
      () => recordHumanGate(dir, '.specman', demandId, {
        gateName: 'product_plan',
        decision: 'approved',
        interactiveConfirmed: true,
      }),
      /evidência de descoberta.*tradeoffs/
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('product_plan é bloqueado quando o último ciclo de descoberta decide stop', () => {
  const { dir, demandId } = setupNewProduct();
  try {
    recordHumanGate(dir, '.specman', demandId, {
      gateName: 'discovery_brief',
      decision: 'approved',
      interactiveConfirmed: true,
    });
    recordHumanGate(dir, '.specman', demandId, {
      gateName: 'discovery_review',
      decision: 'approved',
      interactiveConfirmed: true,
      cycle: 1,
      outcome: 'stop',
    });

    assert.throws(
      () => recordHumanGate(dir, '.specman', demandId, {
        gateName: 'product_plan',
        decision: 'approved',
        interactiveConfirmed: true,
      }),
      /stop/
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
