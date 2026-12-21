import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAgainstSchema } from '../../dist/utils/schema-validator.js';
import { ASPECT_CATALOG, ARCHETYPE_CATALOG, suggestAddenda } from '../../dist/addenda/catalog.js';

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..', '..');

function loadJson(relPath) {
  return JSON.parse(readFileSync(join(ROOT, relPath), 'utf8'));
}

test('addendum-template.md contém frontmatter e todas as seções obrigatórias', () => {
  const tpl = readFileSync(join(ROOT, 'templates/artifacts/addendum-template.md'), 'utf8');
  assert.match(tpl, /^---\n[\s\S]*approved_sha256:/);
  for (const section of [
    '## Status',
    '## Por que este aditivo existe',
    '## Contexto e fatos confirmados',
    '## Proposta detalhada',
    '## Experiência / visualização',
    '## Decisões aprovadas',
    '## Decisões pendentes',
    '## Alternativas consideradas e rejeitadas',
    '## Fora de escopo / pós-gate',
    '## Impacto',
    '## Critérios de aceite do aditivo',
    '## Histórico de polimento',
  ]) {
    assert.ok(tpl.includes(section), `Template deveria conter "${section}"`);
  }
});

test('addenda-index.schema.json valida índice válido e rejeita status inválido', () => {
  const schema = loadJson('schemas/addenda-index.schema.json');
  const valid = {
    schema_version: '1.0',
    demand_id: '001-D001-billing',
    archetypes: ['saas-web'],
    updated_at: '2026-12-20T22:00:00Z',
    items: [
      {
        id: '001',
        slug: 'billing-e-permissoes',
        title: 'Regras de billing e permissões',
        aspect: 'dominio-regras',
        status: 'rascunho',
        owner_agent: 'specman-business-analyst',
        risk: 'high',
        review_cost: 'medium',
        blocking: true,
        version: 1,
        file: 'addenda/001-billing-e-permissoes.md',
        source: 'user_request',
        created_at: '2026-12-20T22:00:00Z',
        updated_at: '2026-12-20T22:00:00Z',
        depends_on: [],
        requirements_refs: ['REQ-01'],
        design_refs: [],
        task_refs: [],
        test_refs: [],
        gate_refs: ['plan'],
        history: [{ version: 1, date: '2026-12-20T22:00:00Z', action: 'created', summary: 'Proposta inicial' }],
      },
    ],
  };

  const okRes = validateAgainstSchema(valid, schema);
  assert.equal(okRes.valid, true);
  assert.deepEqual(okRes.errors, []);

  const invalid = structuredClone(valid);
  invalid.items[0].status = 'inventado';
  const badRes = validateAgainstSchema(invalid, schema);
  assert.equal(badRes.valid, false);
  assert.ok(badRes.errors.length > 0, 'Status inválido deveria falhar no schema');
});

test('backlog.schema.json e gates-log.schema.json aceitam campos retrocompatíveis de aditivos', () => {
  const backlogSchema = loadJson('schemas/backlog.schema.json');
  const gatesSchema = loadJson('schemas/gates-log.schema.json');

  const backlogRes = validateAgainstSchema(
    {
      schema_version: '2.4',
      demand_id: '001-D001',
      epics: [
        {
          id: 'E01',
          title: 'Core',
          stories: [
            {
              id: 'H01',
              title: 'Billing',
              tasks: [
                {
                  id: 'T01',
                  title: 'Webhook Stripe',
                  description: 'Processar eventos com idempotência',
                  acceptance_criteria: ['AC-01'],
                  addenda_refs: ['001#Decisões aprovadas'],
                  needs_review: true,
                },
              ],
            },
          ],
        },
      ],
    },
    backlogSchema
  );
  assert.equal(backlogRes.valid, true);
  assert.deepEqual(backlogRes.errors, []);

  for (const gate of ['intent', 'design_brief', 'addendum']) {
    const res = validateAgainstSchema(
      { timestamp: '2026-12-20T22:00:00Z', gate, decision: 'approved' },
      gatesSchema
    );
    assert.equal(res.valid, true, `Gate "${gate}" deveria ser aceito`);
    assert.deepEqual(res.errors, [], `Gate "${gate}" deveria ser aceito`);
  }
});

test('catálogo tem 15 aspectos genéricos e 9 arquétipos sem privilegiar jogo', () => {
  assert.equal(ASPECT_CATALOG.length, 15);
  assert.equal(ARCHETYPE_CATALOG.length, 9);
  assert.ok(ARCHETYPE_CATALOG.some((a) => a.id === 'jogo'));
  assert.ok(!ASPECT_CATALOG.some((a) => /sprite|tilemap|gameplay/i.test(a.label)));
});

test('suggestAddenda dispara por gatilho real em SaaS, API, Mobile e não gera ruído sem gatilho', () => {
  const saas = suggestAddenda('Criar painel SaaS multi-tenant com billing, assinatura e permissões RBAC');
  assert.ok(saas.archetypes.includes('saas-web'));
  assert.ok(saas.suggestions.some((s) => s.aspect === 'seguranca-privacidade' && s.blocking));
  assert.ok(saas.suggestions.some((s) => s.aspect === 'dominio-regras' && s.blocking));

  const api = suggestAddenda('Expor API REST com webhook de pagamento e idempotência para evitar retry duplicado');
  assert.ok(api.archetypes.includes('api-backend'));
  assert.ok(api.suggestions.some((s) => s.aspect === 'apis-contratos'));
  assert.ok(api.suggestions.some((s) => s.aspect === 'erros-idempotencia'));

  const mobile = suggestAddenda('App Android/iOS com suporte offline e sincronização de conflito');
  assert.ok(mobile.archetypes.includes('mobile'));
  assert.ok(mobile.suggestions.some((s) => s.aspect === 'erros-idempotencia'));

  const minimal = suggestAddenda('Ajustar typo no texto do rodapé');
  assert.equal(minimal.suggestions.length, 0, 'Demanda trivial sem gatilho não deve sugerir aditivos');
});
