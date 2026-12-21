import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { approveAddendum, createAddendum } from '../../dist/addenda/store.js';
import { generateWorkspace } from '../../dist/workspace/builder.js';
import { validateAddenda } from '../../dist/validator/addenda-checks.js';

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..', '..');
const BIN = join(ROOT, 'bin', 'specman.js');

test('spec workspace gera projeção HTML/CSS/JS/data offline, adapta tema do projeto e detecta workspace desatualizado', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-workspace-'));
  const demandId = '001-D001-saas-onboarding';
  const specDir = join(dir, '.specman', 'specs', demandId);
  const dsDir = join(dir, '.specman', 'design-system');
  mkdirSync(specDir, { recursive: true });
  mkdirSync(dsDir, { recursive: true });

  const state = {
    schema_version: '2.4',
    project: 'onboard-saas',
    user_name: 'Dev',
    output_folder: '.specman',
    mode: 'control',
    autonomy_level: 4,
    gate_mode: 'task',
    git_strategy: 'story',
    active_demand: demandId,
    engines: ['claude-code'],
    agents: ['specman'],
  };

  try {
    writeFileSync(join(dir, '.specman', 'state.json'), JSON.stringify(state, null, 2), 'utf8');
    writeFileSync(
      join(dsDir, 'tokens.json'),
      JSON.stringify({ name: 'Marca Azul', colors: { accent: '#00aaff', bg: '#09111f' } }, null, 2),
      'utf8'
    );
    writeFileSync(join(specDir, 'intent.md'), '# Intent\nOnboarding multi-tenant para SaaS.\n', 'utf8');

    createAddendum(dir, '.specman', demandId, {
      title: 'Fluxo de onboarding e estados de tela',
      aspect: 'ux-ui-fluxos',
      blocking: false,
    });
    createAddendum(dir, '.specman', demandId, {
      title: 'Isolamento de tenancy e RBAC',
      aspect: 'seguranca-privacidade',
      blocking: true,
    });
    approveAddendum(dir, '.specman', demandId, '002', {
      approvedBy: 'TechLead',
      note: 'Tenant obrigatório em todas as queries.',
    });

    const out = generateWorkspace(dir, '.specman', demandId, state);
    assert.equal(existsSync(out.indexPath), true);
    assert.equal(existsSync(out.jsonPath), true);
    assert.equal(existsSync(out.jsPath), true);
    assert.equal(out.payload.theme.name, 'Marca Azul');
    assert.equal(out.payload.theme.accent, '#00aaff');
    assert.equal(out.payload.summary.total, 2);
    assert.equal(out.payload.summary.approved_decisions_total, 1);

    const jsBundle = readFileSync(out.jsPath, 'utf8');
    assert.match(jsBundle, /^window\.SPEC_WORKSPACE\s*=/);

    const html = readFileSync(out.indexPath, 'utf8');
    assert.match(html, /data\/spec-workspace\.js/);

    // Workspace sincronizado inicialmente
    const freshCheck = validateAddenda(dir, '.specman', demandId);
    assert.equal(freshCheck.staleWorkspace, false);

    // Após novo aditivo, detecta workspace desatualizado
    createAddendum(dir, '.specman', demandId, {
      title: 'Métricas e auditoria',
      aspect: 'observabilidade-auditoria',
      blocking: false,
    });
    const staleCheck = validateAddenda(dir, '.specman', demandId);
    assert.equal(staleCheck.staleWorkspace, true);

    // CLI spec workspace --check retorna exit != 0 quando desatualizado
    let checkFailed = false;
    try {
      execFileSync(process.execPath, [BIN, 'spec', 'workspace', '--check', '--json'], { cwd: dir, encoding: 'utf8' });
    } catch {
      checkFailed = true;
    }
    assert.equal(checkFailed, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
