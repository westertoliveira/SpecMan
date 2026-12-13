import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENT_SCHEMA_VERSION,
  migrateState,
  validateAgainstSchema,
} from '../../lib/utils/schema-validator.js';

test('state.schema.json aceita state válido v2.3', () => {
  const validState = {
    schema_version: CURRENT_SCHEMA_VERSION,
    version: '2.4.0',
    project: 'orders-service',
    user_name: 'Ana',
    chat_language: 'pt-br',
    doc_language: 'pt-br',
    output_folder: '_sdd',
    mode: 'control',
    gate_mode: 'task',
    git_strategy: 'story',
    tracker: { provider: 'jira', board_id: 'ORD', project_key: 'ORD' },
    mcps: ['jira'],
    active_demand: null,
    paused_demands: [],
    project_excavated: false,
    engines: ['claude-code', 'antigravity'],
    agents: ['specman', 'specman-arquiteto'],
    checkpoints: {},
    created_files: [],
    merged_files: ['AGENTS.md'],
  };
  const res = validateAgainstSchema(validState, 'state');
  assert.equal(res.valid, true, res.errors.join('; '));
});

test('state.schema.json reporta erro claro com caminho exato para campos inválidos', () => {
  const invalid = {
    version: 'invalida',
    output_folder: '',
    gate_mode: 'modo-errado',
    git_strategy: 'story',
    engines: 'claude-code',
    agents: [],
  };
  const res = validateAgainstSchema(invalid, 'state');
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('$.version')));
  assert.ok(res.errors.some((e) => e.includes('$.gate_mode')));
  assert.ok(res.errors.some((e) => e.includes('$.engines')));
});

test('migrateState converte gate_mode legado (history/wave), renomeia sdd-* -> specman-* e adiciona schema_version', () => {
  const legacy = {
    version: '1.5.0',
    project: 'legacy-app',
    output_folder: '_sdd',
    gate_mode: 'history',
    git_strategy: 'story',
    engines: ['codex'],
    agents: ['specman', 'sdd-arquiteto', 'sdd-qa'],
  };
  const { state, migrationsApplied } = migrateState(legacy, '2.4.0');
  assert.equal(state.schema_version, CURRENT_SCHEMA_VERSION);
  assert.equal(state.mode, 'control');
  assert.equal(state.gate_mode, 'autopilot');
  assert.equal(state.version, '2.4.0');
  assert.deepEqual(state.agents, ['specman', 'specman-arquiteto', 'specman-qa']);
  assert.ok(Array.isArray(state.merged_files));
  assert.ok(migrationsApplied.length >= 3);

  const check = validateAgainstSchema(state, 'state');
  assert.equal(check.valid, true, check.errors.join('; '));
});

test('backlog.schema.json valida estrutura completa e rejeita task sem acceptance_criteria', () => {
  const badBacklog = {
    demand_id: 'D001',
    epics: [
      {
        id: 'E01',
        title: 'Pedidos',
        stories: [
          {
            id: 'H01',
            title: 'Criar pedido',
            tasks: [
              {
                id: 'T01',
                title: 'Service',
                description: 'Criar OrderService',
                acceptance_criteria: [],
              },
            ],
          },
        ],
      },
    ],
  };
  const res = validateAgainstSchema(badBacklog, 'backlog');
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('acceptance_criteria')));
});

test('gates-log.schema.json valida entradas válidas e rejeita gate desconhecido', () => {
  const ok = validateAgainstSchema(
    {
      timestamp: '2026-12-12T23:00:00.000Z',
      demand_id: 'D001',
      gate: 'db_migration',
      decision: 'approved',
      approved_by: 'TechLead',
      scope: ['src/main/resources/db/migration/V2__idx.sql'],
      note: 'Revisado com DBA',
    },
    'gates-log'
  );
  assert.equal(ok.valid, true, ok.errors.join('; '));

  const bad = validateAgainstSchema(
    { timestamp: '2026-12-12T23:00:00.000Z', gate: 'inventado', decision: 'approved' },
    'gates-log'
  );
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.some((e) => e.includes('$.gate')));
});
