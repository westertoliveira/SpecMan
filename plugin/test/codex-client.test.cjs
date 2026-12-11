const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { CodexClient, resolveCodex } = require('../src/codex-client.cjs');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function fakeServer() {
  const proc = new EventEmitter();
  proc.stdin = new PassThrough(); proc.stdout = new PassThrough(); proc.stderr = new PassThrough(); proc.kill = () => {};
  let buffer = ''; const requests = [];
  proc.stdin.on('data', data => {
    buffer += data.toString();
    while (buffer.includes('\n')) {
      const i = buffer.indexOf('\n'); const line = buffer.slice(0, i); buffer = buffer.slice(i + 1);
      const msg = JSON.parse(line); requests.push(msg);
      if (msg.method === 'initialize') proc.stdout.write(JSON.stringify({ id: msg.id, result: {} }) + '\n');
      if (msg.method === 'thread/start') proc.stdout.write(JSON.stringify({ id: msg.id, result: { thread: { id: 'thread-1' } } }) + '\n');
      if (msg.method === 'turn/start') proc.stdout.write(JSON.stringify({ id: msg.id, result: { turn: { id: 'turn-1' } } }) + '\n');
    }
  });
  return { proc, requests };
}

test('inicia sessão e aplica sandbox por modo sem liberar rede', async () => {
  const { proc, requests } = fakeServer();
  const client = new CodexClient(process.cwd(), { spawn: () => proc });
  await client.start('Planeje', 'plan');
  await client.start('Implemente', 'code');
  const turns = requests.filter(r => r.method === 'turn/start');
  assert.equal(turns[0].params.sandboxPolicy.type, 'readOnly');
  assert.deepEqual(turns[1].params.sandboxPolicy, { type: 'workspaceWrite', writableRoots: [process.cwd()], networkAccess: false });
  assert.equal(turns[1].params.approvalPolicy, 'on-request');
  client.close();
});

test('encaminha eventos e solicitações do servidor', () => {
  const client = new CodexClient(process.cwd()); let delta, approval;
  client.on('delta', value => { delta = value; }); client.on('approval', value => { approval = value; });
  client.receive({ method: 'item/agentMessage/delta', params: { delta: 'Olá' } });
  client.receive({ id: 9, method: 'item/fileChange/requestApproval', params: {} });
  assert.equal(delta, 'Olá'); assert.equal(approval.id, 9);
});

test('uma conexão sem resposta termina com erro visível e não fica pendente', async () => {
  const { proc } = fakeServer();
  proc.stdin.removeAllListeners('data');
  const client = new CodexClient(process.cwd(), { spawn: () => proc, timeoutMs: 20 });
  await assert.rejects(client.connect(), /Tempo esgotado aguardando initialize/);
  assert.equal(client.proc, null);
});

test('localiza Codex instalado pelo npm mesmo sem PATH do editor', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'specman-path-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const exe = path.join(root, 'nodejs', 'node_modules', '@openai', 'codex', 'node_modules', '@openai', 'codex-win32-x64', 'vendor', 'x86_64-pc-windows-msvc', 'bin', 'codex.exe');
  fs.mkdirSync(path.dirname(exe), { recursive: true }); fs.writeFileSync(exe, '');
  assert.equal(resolveCodex('', { ProgramFiles: root }, 'win32', 'x64'), exe);
  assert.equal(resolveCodex('escolhido', { ProgramFiles: root }, 'win32', 'x64'), 'escolhido');
});
