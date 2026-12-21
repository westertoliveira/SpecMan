import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  PROJECT_COLUMNS,
  bootstrapGitHubProject,
  mapColumnToTaskStatus,
  mapTaskStatusToColumn,
  pullGitHubProjectStatus,
  syncTaskCardStatus,
} from '../../dist/commands/github-project.js';

function setupProject() {
  const dir = mkdtempSync(join(tmpdir(), 'specman-gh-proj-'));
  const demandId = '001-D001-demo-app';
  const specDir = join(dir, '.specman', 'specs', demandId);
  mkdirSync(specDir, { recursive: true });
  writeFileSync(
    join(dir, '.specman', 'state.json'),
    JSON.stringify({
      schema_version: '2.4',
      version: '6.0.0',
      project: 'demo-app',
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
    join(specDir, 'backlog.json'),
    JSON.stringify({
      schema_version: '2.4',
      demand_id: demandId,
      epics: [{
        id: 'E01',
        title: 'Core',
        stories: [{
          id: 'H01',
          title: 'Setup',
          tasks: [
            {
              id: 'T01',
              title: 'Configurar banco',
              description: 'Criar schema inicial',
              acceptance_criteria: ['AC-01'],
              status: 'backlog',
              depends_on: [],
              files_scope: ['src/db.ts'],
            },
            {
              id: 'T02',
              title: 'Expor rota health',
              description: 'Criar GET /health',
              acceptance_criteria: ['AC-02'],
              status: 'backlog',
              depends_on: ['T01'],
              files_scope: ['src/server.ts'],
            },
          ],
        }],
      }],
    }, null, 2),
    'utf8'
  );
  return { dir, demandId, specDir };
}

test('PROJECT_COLUMNS contém exatamente as 7 colunas solicitadas e mapeamento bidirecional', () => {
  assert.deepEqual(PROJECT_COLUMNS, [
    'Backlog',
    'Todo',
    'In Progress',
    'Ready for Test',
    'In Review',
    'Done',
    'Blocked',
  ]);
  for (const col of PROJECT_COLUMNS) {
    const status = mapColumnToTaskStatus(col);
    assert.equal(mapTaskStatusToColumn(status), col);
  }
});

test('bootstrapGitHubProject detecta projeto novo, cria repo/project/7 colunas, faz pull e sync-task', () => {
  const { dir, specDir } = setupProject();
  const calls = [];
  const ghRunner = (args) => {
    calls.push(args);
    if (args[0] === 'repo' && args[1] === 'create') return 'https://github.com/org/demo-app';
    if (args[0] === 'project' && args[1] === 'list') return JSON.stringify({ projects: [] });
    if (args[0] === 'project' && args[1] === 'create') return JSON.stringify({ number: 7, id: 'PVT_7' });
    if (args[0] === 'project' && args[1] === 'view') return JSON.stringify({ id: 'PVT_7', number: 7 });
    if (args[0] === 'project' && args[1] === 'field-list') {
      return JSON.stringify({ fields: [
        { id: 'F_STATUS', name: 'Status', options: [{ id: 'O_TODO', name: 'Todo' }, { id: 'O_DONE', name: 'Done' }] },
        ...(calls.some((c) => c[0] === 'project' && c[1] === 'field-create')
          ? [{ id: 'F_SPEC', name: 'SpecMan Status', options: PROJECT_COLUMNS.map((name, i) => ({ id: `O_${i}`, name })) }]
          : []),
      ] });
    }
    if (args[0] === 'project' && args[1] === 'field-create') return '{}';
    if (args[0] === 'issue' && args[1] === 'list') {
      return JSON.stringify(calls.filter((c) => c[0] === 'issue' && c[1] === 'create').map((c) => {
        const title = c[c.indexOf('--title') + 1];
        return { title, url: `https://github.com/org/demo-app/issues/${title.includes('T01') ? 1 : 2}` };
      }));
    }
    if (args[0] === 'issue' && args[1] === 'create') {
      const title = args[args.indexOf('--title') + 1];
      return `https://github.com/org/demo-app/issues/${title.includes('T01') ? 1 : 2}`;
    }
    if (args[0] === 'project' && args[1] === 'item-add') return JSON.stringify({ id: `ITEM-${args.join(' ').includes('issues/1') ? 1 : 2}` });
    if (args[0] === 'project' && args[1] === 'item-list') {
      return JSON.stringify({
        items: [
          { id: 'ITEM-1', title: '[T01] Configurar banco', status: 'In Review' },
          { id: 'ITEM-2', title: '[T02] Expor rota health', status: 'Backlog' },
        ],
      });
    }
    if (args[0] === 'project' && args[1] === 'item-edit') return '{}';
    return '';
  };

  try {
    // Sem createRepo, avisa que é projeto novo e pede confirmação
    const promptRes = bootstrapGitHubProject(dir, { ghRunner });
    assert.equal(promptRes.is_new_repo, true);
    assert.equal(promptRes.needs_repo_prompt, true);

    // Com createRepo, cria repo, Project com 7 colunas e registra 2 tasks
    const bootRes = bootstrapGitHubProject(dir, { owner: 'org', createRepo: true, ghRunner });
    assert.equal(bootRes.ok, true);
    assert.equal(bootRes.project_number, 7);
    assert.equal(bootRes.tasks_registered, 2);
    assert.ok(calls.some((c) => c[0] === 'project' && c[1] === 'field-create' && c.includes('SpecMan Status') && c.includes(PROJECT_COLUMNS.join(','))));
    // Segunda execução é idempotente: não cria issues nem campo de novo
    const createsBefore = calls.filter((c) => c[1] === 'create').length;
    const boot2 = bootstrapGitHubProject(dir, { owner: 'org', createRepo: true, ghRunner });
    assert.equal(boot2.ok, true);
    assert.equal(boot2.tasks_registered, 0);
    assert.equal(calls.filter((c) => c[1] === 'create').length, createsBefore);

    // Pull atualiza T01 localmente para in_review
    const pullRes = pullGitHubProjectStatus(dir, { ghRunner });
    assert.equal(pullRes.offline, false);
    assert.deepEqual(pullRes.updated_tasks, [{ id: 'T01', from: 'backlog', to: 'in_review' }]);

    const backlogAfterPull = JSON.parse(readFileSync(join(specDir, 'backlog.json'), 'utf8'));
    assert.equal(backlogAfterPull.epics[0].stories[0].tasks[0].status, 'in_review');

    // sync-task move T01 para Done no GitHub Project e atualiza localmente
    const syncRes = syncTaskCardStatus(dir, 'T01', 'done', { ghRunner });
    assert.equal(syncRes.synced, true);
    assert.equal(syncRes.column, 'Done');
    assert.ok(calls.some((c) => c[0] === 'project' && c[1] === 'item-edit' && c.includes('--single-select-option-id') && c.includes('O_5')));

    // Fallback offline seguro
    const offlinePull = pullGitHubProjectStatus(dir, {
      ghRunner: () => { throw new Error('network down'); },
    });
    assert.equal(offlinePull.ok, true);
    assert.equal(offlinePull.offline, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
