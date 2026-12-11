const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { loadProject } = require('../src/model.cjs');
const { render } = require('../src/render.cjs');

test('lê backlog, subtasks e alterações sem alterar os arquivos', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'specman-plugin-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, '.sdd-flow'));
  await fs.mkdir(path.join(root, '_sdd/specs/D001'), { recursive: true });
  await fs.writeFile(path.join(root, '.sdd-flow/state.json'), JSON.stringify({ project: 'Loja', active_demand: 'D001', gate_mode: 'task' }));
  const file = path.join(root, '_sdd/specs/D001/backlog.json');
  const backlog = { epics: [{ title: 'Produtos', stories: [{ title: 'Gerenciar', tasks: [{ id: 'T01', title: 'Cadastrar', status: 'ready_for_test', depends_on: [], subtasks: [{ id: 'S1', title: 'Testar', done: true }] }] }] }] };
  await fs.writeFile(file, JSON.stringify(backlog));
  await fs.writeFile(path.join(root, '_sdd/specs/D001/tasks.md'), '# Tasks');
  const first = await loadProject(root);
  assert.equal(first.tasks[0].status, 'ready_for_test');
  assert.equal(first.tasks[0].subtasks[0].done, true);
  assert.deepEqual(first.documents.map(d => d.name), ['tasks.md']);
  backlog.epics[0].stories[0].tasks[0].status = 'done';
  await fs.writeFile(file, JSON.stringify(backlog));
  assert.equal((await loadProject(root)).tasks[0].status, 'done');
});

test('rejeita caminhos fora do workspace e informa JSON inválido', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'specman-plugin-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  assert.equal((await loadProject(root)).kind, 'missing');
  await fs.mkdir(path.join(root, '.sdd-flow'));
  const state = path.join(root, '.sdd-flow/state.json');
  await fs.writeFile(state, '{');
  assert.equal((await loadProject(root)).kind, 'error');
  await fs.writeFile(state, JSON.stringify({ output_folder: '../outro', active_demand: 'D001' }));
  assert.equal((await loadProject(root)).kind, 'error');
  await fs.writeFile(state, JSON.stringify({ active_demand: '../fora' }));
  assert.equal((await loadProject(root)).kind, 'error');
});

test('renderização escapa conteúdo fornecido pelo projeto', () => {
  const resource = { csp: 'vscode-resource:', nonce: 'nonce', css: 'style', script: 'script', icons: {} };
  const html = render({ kind: 'ok', project: '<script>alert(1)</script>', gate: 'task', demand: null, tasks: [], documents: [] }, resource);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
});
