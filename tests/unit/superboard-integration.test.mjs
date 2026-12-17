import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import install from '../../lib/commands/install.js';
import { recordGateDecision } from '../../lib/commands/gate.js';
import {
  buildIssuePayload,
  pullFromSuperboard,
  pushToSuperboard,
  setupSuperboard,
  topoSortTasks,
} from '../../lib/commands/superboard.js';

function initRepo(dir) {
  execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'dev@spec-man.dev'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Dev'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['remote', 'add', 'origin', 'https://github.com/acme/demo-app.git'], { cwd: dir, stdio: 'ignore' });
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'src', 'index.js'), 'export const ok = true;\n', 'utf8');
  execFileSync('git', ['add', '-A'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: init'], { cwd: dir, stdio: 'ignore' });
}

test('topoSortTasks e buildIssuePayload montam Blocked by #N, files_scope, AC-xx.y e labels do super-board', () => {
  const ordered = topoSortTasks([
    { id: 'T02', title: 'API Users', depends_on: ['T01'], specialty: 'backend', files_scope: ['src/users.ts'], spec_refs: ['AC-01.1'] },
    { id: 'T01', title: 'Migration users', depends_on: [], specialty: 'backend', files_scope: ['prisma/migrations/**'], spec_refs: ['AC-01.1'] },
  ]);
  assert.deepEqual(ordered.map((t) => t.id), ['T01', 'T02']);

  const payload = buildIssuePayload(ordered[1], {
    demandId: '001-D001-users',
    demandType: 'feature',
    requirementsMd: '- [ ] **AC-01.1:** Criar usuário retorna 201',
    resolvedIssueMap: { T01: 42 },
  });
  assert.equal(payload.title, '[T02] API Users');
  assert.ok(payload.labels.includes('feature'));
  assert.ok(payload.labels.includes('specman'));
  assert.ok(payload.body.includes('Blocked by #42'));
  assert.ok(payload.body.includes('`src/users.ts`'));
  assert.ok(payload.body.includes('AC-01.1'));
  assert.ok(payload.body.includes('npx @wester.toliveira/spec-man validate --diff --task T02'));
});

test('install --full configura SpecMan + OpenBot + Super-Board em 1 comando e push/pull funcionam com idempotência', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-sb-full-'));
  const openbotDir = mkdtempSync(join(tmpdir(), 'specman-sb-ob-'));
  const prevCwd = process.cwd();
  try {
    initRepo(dir);
    process.chdir(dir);

    // 1. Instalação unificada --full (SpecMan + OpenBot + SuperBoard)
    await install(['--yes', '--full', '--engines=claude-code', `--openbot-dir=${openbotDir}`, '--no-anim']);

    assert.equal(existsSync(join(dir, '.specman', 'knowledge', 'security-policies.md')), true);
    assert.equal(existsSync(join(dir, '.specman', 'superboard-guardrails.md')), true);
    assert.equal(existsSync(join(openbotDir, 'Shared', 'Workflows', 'specman-sdlc-7-phases.json')), true);
    assert.equal(existsSync(join(openbotDir, 'Agents', 'specman-planner', 'avatar.png')), true);

    const cfgText = readFileSync(join(dir, '.specman', 'config.toml'), 'utf8');
    assert.match(cfgText, /\[openbot\][\s\S]*enabled = true/);
    assert.match(cfgText, /\[superboard\][\s\S]*enabled = true/);
    assert.match(cfgText, /repo = "acme\/demo-app"/);

    // 2. Cria demanda ativa + backlog com dependência T02 -> T01
    const demandId = '001-D001-users';
    const specDir = join(dir, '.specman', 'specs', demandId);
    mkdirSync(specDir, { recursive: true });
    const statePath = join(dir, '.specman', 'state.json');
    const state = JSON.parse(readFileSync(statePath, 'utf8'));
    state.active_demand = demandId;
    writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf8');

    writeFileSync(join(specDir, 'requirements.md'), '### REQ-01\n- [ ] **AC-01.1:** Criar usuário retorna 201\n', 'utf8');
    writeFileSync(join(specDir, 'tasks.md'), '# Tasks\n- [ ] T01 Migration\n- [ ] T02 API Users\n', 'utf8');
    writeFileSync(
      join(specDir, 'backlog.json'),
      JSON.stringify({
        schema_version: '2.4',
        demand_id: demandId,
        epics: [{
          id: 'E01',
          title: 'Users',
          stories: [{
            id: 'H01',
            title: 'CRUD',
            tasks: [
              { id: 'T02', title: 'API Users', description: 'CRUD', acceptance_criteria: ['AC-01.1'], specialty: 'backend', status: 'backlog', depends_on: ['T01'], files_scope: ['src/index.js'], spec_refs: ['AC-01.1'], subtasks: [] },
              { id: 'T01', title: 'Migration', description: 'Schema', acceptance_criteria: ['AC-01.1'], specialty: 'backend', status: 'backlog', depends_on: [], files_scope: ['src/index.js'], spec_refs: ['AC-01.1'], subtasks: [] },
            ],
          }],
        }],
      }, null, 2),
      'utf8'
    );

    // Sem gate plan aprovado, push real deve bloquear
    const blockedPush = pushToSuperboard(dir, { ghRunner: () => 'https://github.com/acme/demo-app/issues/1' });
    assert.equal(blockedPush.ok, false);
    assert.match(blockedPush.error, /plan/);

    // Aprova gate plan e roda push com ghRunner mockado
    recordGateDecision(dir, state, { gateName: 'plan', decision: 'approved', interactiveConfirmed: true });
    let nextIssue = 100;
    const calls = [];
    const mockGh = (args) => {
      calls.push(args);
      if (args[0] === 'issue' && args[1] === 'create') {
        nextIssue++;
        return `https://github.com/acme/demo-app/issues/${nextIssue}`;
      }
      if (args[0] === 'issue' && args[1] === 'view') {
        return JSON.stringify({ state: 'CLOSED', labels: [] });
      }
      return '';
    };

    const pushed = pushToSuperboard(dir, { ghRunner: mockGh });
    assert.equal(pushed.ok, true);
    assert.equal(pushed.created.length, 2);
    // T01 deve ter sido criada primeiro (#101), e T02 (#102) deve conter Blocked by #101
    assert.equal(pushed.created[0].taskId, 'T01');
    assert.equal(pushed.created[0].issueNumber, 101);
    assert.equal(pushed.created[1].taskId, 'T02');
    const t02CreateArgs = calls[1];
    const bodyIdx = t02CreateArgs.indexOf('--body');
    assert.ok(t02CreateArgs[bodyIdx + 1].includes('Blocked by #101'));

    // Re-executar push deve ser idempotente (0 recriadas, 2 puladas)
    const pushedAgain = pushToSuperboard(dir, { ghRunner: mockGh });
    assert.equal(pushedAgain.created.length, 0);
    assert.equal(pushedAgain.skipped.length, 2);

    // Pull sincroniza issues CLOSED -> done em backlog.json e checkboxes em tasks.md
    const pulled = pullFromSuperboard(dir, { ghRunner: mockGh });
    assert.equal(pulled.ok, true);
    assert.equal(pulled.updated.length, 2);
    const updatedTasksMd = readFileSync(join(specDir, 'tasks.md'), 'utf8');
    assert.ok(updatedTasksMd.includes('- [x] T01'));
    assert.ok(updatedTasksMd.includes('- [x] T02'));
  } finally {
    process.chdir(prevCwd);
    rmSync(dir, { recursive: true, force: true });
    rmSync(openbotDir, { recursive: true, force: true });
  }
});
