import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  approveAddendum,
  createAddendum,
  getAddendum,
  listAddenda,
  suggestAddendaForDemand,
  transitionAddendumStatus,
} from '../../dist/addenda/store.js';

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..', '..');
const BIN = join(ROOT, 'bin', 'specman.js');

function setupProject(demandId = '001-D001-saas-billing') {
  const dir = mkdtempSync(join(tmpdir(), 'specman-addenda-cli-'));
  const specDir = join(dir, '.specman', 'specs', demandId);
  mkdirSync(specDir, { recursive: true });
  writeFileSync(
    join(dir, '.specman', 'state.json'),
    JSON.stringify({
      schema_version: '2.4',
      project: 'demo-saas',
      user_name: 'Dev',
      output_folder: '.specman',
      mode: 'control',
      gate_mode: 'task',
      git_strategy: 'story',
      active_demand: demandId,
      engines: ['claude-code'],
      agents: ['specman'],
    }, null, 2),
    'utf8'
  );
  writeFileSync(
    join(specDir, 'intent.md'),
    '# Intent\nCriar painel SaaS multi-tenant com billing, assinatura e permissões RBAC.\n',
    'utf8'
  );
  writeFileSync(
    join(specDir, 'backlog.json'),
    JSON.stringify({
      schema_version: '2.4',
      demand_id: demandId,
      epics: [{
        id: 'E01',
        title: 'Billing',
        stories: [{
          id: 'H01',
          title: 'Assinaturas',
          tasks: [{
            id: 'T01',
            title: 'Implementar cobrança',
            description: 'Criar cobrança recorrente',
            acceptance_criteria: ['AC-01'],
            addenda_refs: ['001#Decisões aprovadas'],
            status: 'backlog',
          }],
        }],
      }],
    }, null, 2),
    'utf8'
  );
  return { dir, demandId, specDir };
}

test('addenda store: create, list, filter, approve, drift detection e request-changes marcam task para revisão', () => {
  const { dir, demandId, specDir } = setupProject();
  try {
    const suggestions = suggestAddendaForDemand(dir, '.specman', demandId);
    assert.ok(suggestions.archetypes.includes('saas-web'));
    assert.ok(suggestions.suggestions.length >= 2);

    const created = createAddendum(dir, '.specman', demandId, {
      title: 'Regras de billing e planos',
      aspect: 'dominio-regras',
      blocking: true,
      source: 'user_request',
      reason: 'Definir inadimplência e upgrade antes de implementar.',
    });
    assert.equal(created.item.id, '001');
    assert.equal(created.item.status, 'rascunho');

    const listed = listAddenda(dir, '.specman', demandId, { status: 'rascunho' });
    assert.equal(listed.length, 1);

    const approved = approveAddendum(dir, '.specman', demandId, '001', {
      approvedBy: 'TechLead',
      note: 'Plano pro com carência de 7 dias aprovado.',
    });
    assert.equal(approved.item.status, 'aprovado');
    assert.ok(approved.approvedSha256.length === 64);

    // Sem edição, sem drift
    const clean = getAddendum(dir, '.specman', demandId, '001');
    assert.equal(clean?.drifted, false);

    // Edição manual pós-aprovação detecta drift
    writeFileSync(approved.filePath, `${readFileSync(approved.filePath, 'utf8')}\nAlteração não aprovada.\n`, 'utf8');
    const drifted = getAddendum(dir, '.specman', demandId, '001');
    assert.equal(drifted?.drifted, true);

    // Pedir ajuste incrementa versão, volta para em_revisao e marca T01 com needs_review
    const revised = transitionAddendumStatus(dir, '.specman', demandId, '001', 'em_revisao', {
      reason: 'Mudar carência de 7 para 14 dias',
      actor: 'TechLead',
    });
    assert.equal(revised.item.version, 2);
    assert.equal(revised.item.status, 'em_revisao');
    assert.equal(revised.item.approved_sha256, null);
    assert.deepEqual(revised.affectedTasks, ['T01']);

    const backlog = JSON.parse(readFileSync(join(specDir, 'backlog.json'), 'utf8'));
    assert.equal(backlog.epics[0].stories[0].tasks[0].needs_review, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI specman addendum approve bloqueia aprovação fora de TTY e create/list funcionam com --json', () => {
  const { dir } = setupProject();
  try {
    const createOut = execFileSync(
      process.execPath,
      [BIN, 'addendum', 'create', 'Contratos REST', '--aspect', 'apis-contratos', '--json'],
      { cwd: dir, encoding: 'utf8' }
    );
    const created = JSON.parse(createOut);
    assert.equal(created.ok, true);
    assert.equal(created.item.id, '001');

    const listOut = execFileSync(
      process.execPath,
      [BIN, 'addendum', 'list', '--json'],
      { cwd: dir, encoding: 'utf8' }
    );
    const listed = JSON.parse(listOut);
    assert.equal(listed.ok, true);
    assert.equal(listed.count, 1);

    let failed = false;
    try {
      execFileSync(process.execPath, [BIN, 'addendum', 'approve', '001', '--json'], {
        cwd: dir,
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (err) {
      failed = true;
      const payload = JSON.parse(err.stdout);
      assert.equal(payload.ok, false);
      assert.match(payload.error, /TTY/i);
    }
    assert.equal(failed, true, 'addendum approve deve falhar fora de TTY');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
