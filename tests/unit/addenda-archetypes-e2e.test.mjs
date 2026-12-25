import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { suggestAddenda } from '../../dist/addenda/catalog.js';
import { approveAddendum, createAddendum } from '../../dist/addenda/store.js';
import { generateWorkspace } from '../../dist/workspace/builder.js';
import { runValidation } from '../../dist/commands/validate.js';
import { recordGateDecision } from '../../dist/commands/gate.js';

function createDemandEnv(demandId, project, intentText) {
  const dir = mkdtempSync(join(tmpdir(), `specman-e2e-${project}-`));
  const specDir = join(dir, '.specman', 'specs', demandId);
  mkdirSync(specDir, { recursive: true });
  const state = {
    schema_version: '2.4',
    version: '6.0.0',
    project,
    user_name: 'TechLead',
    output_folder: '.specman',
    mode: 'control',
    autonomy_level: 2,
    gate_mode: 'task',
    git_strategy: 'story',
    active_demand: demandId,
    engines: ['claude-code'],
    agents: ['specman'],
  };
  writeFileSync(join(dir, '.specman', 'state.json'), JSON.stringify(state, null, 2), 'utf8');
  writeFileSync(join(dir, '.specman', 'config.toml'), '[mode]\nactive = "control"\n', 'utf8');
  writeFileSync(join(specDir, 'intent.md'), `# Intent\n${intentText}\n`, 'utf8');
  writeFileSync(join(specDir, 'tasks.md'), '# Tasks\n- [ ] T01\n**Objetivo:** x\n**Implementação:** x\n**Testes:** x\n**Demo:** x\n', 'utf8');
  writeFileSync(
    join(specDir, 'backlog.json'),
    JSON.stringify({
      schema_version: '2.4',
      demand_id: demandId,
      epics: [{
        id: 'E01',
        title: 'Main',
        stories: [{
          id: 'H01',
          title: 'Core',
          tasks: [{
            id: 'T01',
            title: 'Implementar núcleo',
            description: 'Entrega vertical principal',
            acceptance_criteria: ['AC-01'],
            addenda_refs: ['001#Decisões aprovadas'],
            status: 'backlog',
          }],
        }],
      }],
    }, null, 2),
    'utf8'
  );
  return { dir, state, specDir };
}

test('E2E multi-arquétipo: SaaS/web, API/backend, E-commerce/Mobile e Jogo (sem privilégio no núcleo)', () => {
  const scenarios = [
    {
      name: 'saas',
      archetype: 'saas-web',
      intent: 'Painel SaaS multi-tenant com onboarding, UX de dashboard, permissões RBAC e billing de assinatura',
      expectAspect: 'seguranca-privacidade',
    },
    {
      name: 'api',
      archetype: 'api-backend',
      intent: 'API REST de pedidos com contrato OpenAPI, webhook, idempotência, retry e logs de observabilidade',
      expectAspect: 'erros-idempotencia',
    },
    {
      name: 'ecommerce-mobile',
      archetype: 'ecommerce-erp',
      intent: 'App mobile de e-commerce com estoque, pagamento PIX, modo offline e sincronização',
      expectAspect: 'dominio-regras',
    },
    {
      name: 'jogo',
      archetype: 'jogo',
      intent: 'Jogo 2D com menus, HUD, controles, animação de sprites e sistema de save',
      expectAspect: 'ux-ui-fluxos',
    },
  ];

  for (const s of scenarios) {
    const demandId = `001-D001-${s.name}`;
    const { dir, state } = createDemandEnv(demandId, s.name, s.intent);
    try {
      const sug = suggestAddenda(s.intent);
      assert.ok(sug.archetypes.includes(s.archetype), `${s.name} deveria detectar arquétipo ${s.archetype}`);
      assert.ok(sug.suggestions.some((x) => x.aspect === s.expectAspect), `${s.name} deveria sugerir ${s.expectAspect}`);

      const created = createAddendum(dir, '.specman', demandId, {
        title: `Aditivo principal ${s.name}`,
        aspect: s.expectAspect,
        blocking: true,
        archetypes: sug.archetypes,
      });
      assert.equal(created.item.id, '001');

      // Bloqueia antes de aprovar
      assert.equal(runValidation(dir, { phase: 'tasks' }).ok, false);

      approveAddendum(dir, '.specman', demandId, '001', {
        approvedBy: 'TechLead',
        note: `Decisão principal de ${s.name} aprovada.`,
      });

      assert.equal(runValidation(dir, { phase: 'tasks' }).ok, true);
      const gate = recordGateDecision(dir, state, { gateName: 'plan', decision: 'approved', interactiveConfirmed: true });
      assert.equal(gate.entry.decision, 'approved');

      const ws = generateWorkspace(dir, '.specman', demandId, state);
      assert.equal(existsSync(ws.indexPath), true);
      assert.equal(ws.payload.summary.ready_for_plan, true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});
