import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { approveAddendum, createAddendum } from '../../dist/addenda/store.js';
import { runValidation } from '../../dist/commands/validate.js';
import { recordGateDecision } from '../../dist/commands/gate.js';

function setupProject(demandId = '001-D001-api-pagamentos') {
  const dir = mkdtempSync(join(tmpdir(), 'specman-addenda-val-'));
  const specDir = join(dir, '.specman', 'specs', demandId);
  mkdirSync(specDir, { recursive: true });
  const state = {
    schema_version: '2.4',
    version: '6.0.0',
    project: 'pagamentos-api',
    user_name: 'Dev',
    output_folder: '.specman',
    mode: 'control',
    gate_mode: 'task',
    git_strategy: 'story',
    active_demand: demandId,
    engines: ['claude-code'],
    agents: ['specman'],
  };
  writeFileSync(join(dir, '.specman', 'state.json'), JSON.stringify(state, null, 2), 'utf8');
  writeFileSync(join(dir, '.specman', 'config.toml'), '[mode]\nactive = "control"\n', 'utf8');
  writeFileSync(join(specDir, 'tasks.md'), '# Tasks\n- [ ] T01\n**Objetivo:** x\n**Implementação:** x\n**Testes:** x\n**Demo:** x\n', 'utf8');
  writeFileSync(
    join(specDir, 'backlog.json'),
    JSON.stringify({
      schema_version: '2.4',
      demand_id: demandId,
      epics: [{
        id: 'E01',
        title: 'API',
        stories: [{
          id: 'H01',
          title: 'Pagamentos',
          tasks: [{
            id: 'T01',
            title: 'Endpoint POST /payments',
            description: 'Criar pagamento idempotente',
            acceptance_criteria: ['AC-01'],
            addenda_refs: ['001#Decisões aprovadas'],
            status: 'backlog',
          }],
        }],
      }],
    }, null, 2),
    'utf8'
  );
  return { dir, state, demandId, specDir };
}

test('validate bloqueia aditivo bloqueante pendente em phase=tasks e bloqueia gate plan', () => {
  const { dir, state, demandId } = setupProject();
  try {
    createAddendum(dir, '.specman', demandId, {
      title: 'Contratos e idempotência',
      aspect: 'erros-idempotencia',
      blocking: true,
    });

    const val = runValidation(dir, { phase: 'tasks' });
    assert.equal(val.ok, false);
    assert.ok(val.errors.some((e) => e.includes('Aditivo bloqueante 001')));

    assert.throws(
      () => recordGateDecision(dir, state, { gateName: 'plan', decision: 'approved', interactiveConfirmed: true }),
      /Gate plan bloqueado pelos aditivos/
    );

    // Após aprovação, passa no validate e no gate plan
    approveAddendum(dir, '.specman', demandId, '001', {
      approvedBy: 'TechLead',
      note: 'Idempotency-Key obrigatório por 24h.',
    });

    const valOk = runValidation(dir, { phase: 'tasks' });
    assert.equal(valOk.ok, true, valOk.errors.join('; '));

    const gate = recordGateDecision(dir, state, { gateName: 'plan', decision: 'approved', interactiveConfirmed: true });
    assert.equal(gate.entry.gate, 'plan');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('validate detecta task órfã, mistura de proposta em decisão aprovada e drift pós-aprovação', () => {
  const { dir, demandId, specDir } = setupProject();
  try {
    const created = createAddendum(dir, '.specman', demandId, {
      title: 'Contratos REST',
      aspect: 'apis-contratos',
      blocking: false,
    });
    // Referência inexistente 999
    const backlogPath = join(specDir, 'backlog.json');
    const backlog = JSON.parse(readFileSync(backlogPath, 'utf8'));
    backlog.epics[0].stories[0].tasks[0].addenda_refs = ['999'];
    writeFileSync(backlogPath, JSON.stringify(backlog, null, 2), 'utf8');

    const resOrphan = runValidation(dir, { phase: 'tasks' });
    assert.equal(resOrphan.ok, false);
    assert.ok(resOrphan.errors.some((e) => e.includes('999')));

    // Mistura de proposta na seção aprovada
    approveAddendum(dir, '.specman', demandId, '001', {
      approvedBy: 'TechLead',
      note: 'Talvez usar GraphQL como proposta futura.',
    });
    const resMixed = runValidation(dir, { phase: 'tasks' });
    assert.equal(resMixed.ok, false);
    assert.ok(resMixed.errors.some((e) => e.includes('mistura texto de proposta')));

    // Drift pós-aprovação
    writeFileSync(created.filePath, `${readFileSync(created.filePath, 'utf8')}\nMudança sorrateira.\n`, 'utf8');
    const resDrift = runValidation(dir, { phase: 'tasks' });
    assert.equal(resDrift.ok, false);
    assert.ok(resDrift.errors.some((e) => e.includes('SHA-256 divergente')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
