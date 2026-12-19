import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENT_SCHEMA_VERSION,
  migrateState,
  validateAgainstSchema,
} from '../../dist/utils/schema-validator.js';

test('state.schema.json aceita state válido v2.3', () => {
  const validState = {
    schema_version: CURRENT_SCHEMA_VERSION,
    version: '2.4.0',
    project: 'orders-service',
    user_name: 'Ana',
    chat_language: 'pt-br',
    doc_language: 'pt-br',
    output_folder: '.specman',
    mode: 'control',
    gate_mode: 'task',
    git_strategy: 'story',
    tracker: { provider: 'jira', board_id: 'ORD', project_key: 'ORD' },
    mcps: ['jira'],
    active_demand: null,
    paused_demands: [],
    project_excavated: false,
    engines: ['claude-code', 'antigravity'],
    agents: ['specman', 'specman-architect'],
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

test('migrateState converte gate_mode legado (history/wave), descarta agentes legados/desconhecidos e adiciona schema_version', () => {
  const legacy = {
    version: '1.5.0',
    project: 'legacy-app',
    output_folder: '.specman',
    gate_mode: 'history',
    git_strategy: 'story',
    engines: ['codex'],
    agents: ['specman', 'specman-qa-engineer', 'specman-market', 'specman-factory', 'agente-custom', 'specman'],
  };
  const { state, migrationsApplied } = migrateState(legacy, '2.4.0');
  assert.equal(state.schema_version, CURRENT_SCHEMA_VERSION);
  assert.equal(state.mode, 'control');
  assert.equal(state.gate_mode, 'autopilot');
  assert.equal(state.version, '2.4.0');
  assert.deepEqual(state.agents, ['specman', 'specman-qa-engineer']);
  assert.ok(Array.isArray(state.merged_files));
  assert.ok(migrationsApplied.length >= 3);
  assert.ok(migrationsApplied.some((m) => m.includes('agentes legados/desconhecidos removidos: 4')));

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

test('learn-progress.schema.json aceita arquivo antigo sem profile e novo formato com profile opcional', () => {
  // Formato legado v2.8.0 (sem profile, sem level_at_start)
  const legacyProgress = {
    demand_id: '001-L001-catalogo',
    stack: 'quarkus',
    current_lesson: '001-L001',
    lessons: {
      '001-L001': {
        id: '001-L001',
        title: 'Endpoint catalogo',
        concept: 'REST',
        status: 'in_progress',
        max_hint_level: 1,
        checkpoints: [{ command: 'mvn test', passed: true, at: '2026-12-13T10:00:00.000Z' }],
      },
    },
  };
  const legacyCheck = validateAgainstSchema(legacyProgress, 'learn-progress');
  assert.equal(legacyCheck.valid, true, legacyCheck.errors.join('; '));

  // Novo formato com profile opcional e metadados por lesson
  const richProgress = {
    demand_id: '002-D001-pedidos',
    stack: 'node-ts',
    level: 'beginner',
    profile: {
      level: 'beginner',
      target_stack: 'node-ts',
      session_minutes: 45,
      language: 'pt-br',
    },
    current_lesson: 'T01',
    lessons: {
      T01: {
        id: 'T01',
        title: 'Modelo de pedido',
        concept: 'Validação de domínio',
        level_at_start: 'beginner',
        status: 'completed',
        max_hint_level: 0,
        fixation_answered: 3,
        fixation_completed: true,
        duration_minutes: 25,
        checkpoints: [{ command: 'npm test', passed: true, evidence: 'exit=0', at: '2026-12-13T11:00:00.000Z' }],
      },
    },
  };
  const richCheck = validateAgainstSchema(richProgress, 'learn-progress');
  assert.equal(richCheck.valid, true, richCheck.errors.join('; '));

  // Nível inválido em profile ou lesson é rejeitado
  const badProgress = {
    ...richProgress,
    profile: { ...richProgress.profile, level: 'invalido' },
  };
  const badCheck = validateAgainstSchema(badProgress, 'learn-progress');
  assert.equal(badCheck.valid, false);
  assert.ok(badCheck.errors.some((e) => e.includes('$.profile.level')));
});
