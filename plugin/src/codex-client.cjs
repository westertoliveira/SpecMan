const { spawn } = require('node:child_process');
const readline = require('node:readline');
const { EventEmitter } = require('node:events');
const { existsSync } = require('node:fs');
const path = require('node:path');

function resolveCodex(command, env = process.env, platform = process.platform, arch = process.arch) {
  if (command) return command;
  if (platform !== 'win32') return 'codex';
  const target = arch === 'arm64' ? 'aarch64' : 'x86_64';
  const pkg = arch === 'arm64' ? 'codex-win32-arm64' : 'codex-win32-x64';
  const suffix = ['node_modules', '@openai', 'codex', 'node_modules', '@openai', pkg, 'vendor', `${target}-pc-windows-msvc`, 'bin', 'codex.exe'];
  for (const root of [env.APPDATA && path.join(env.APPDATA, 'npm'), env.ProgramFiles && path.join(env.ProgramFiles, 'nodejs')].filter(Boolean)) {
    const candidate = path.join(root, ...suffix);
    if (existsSync(candidate)) return candidate;
  }
  return 'codex.exe';
}

class CodexClient extends EventEmitter {
  constructor(cwd, options = {}) { super(); this.cwd = cwd; this.spawn = options.spawn || spawn; this.command = resolveCodex(options.command); this.timeoutMs = options.timeoutMs || 30000; this.proc = null; this.id = 0; this.pending = new Map(); this.threadId = null; this.turnId = null; }
  send(message) { if (!this.proc?.stdin?.writable) throw new Error('Codex não está conectado.'); this.proc.stdin.write(JSON.stringify(message) + '\n'); }
  request(method, params = {}) { const id = ++this.id; return new Promise((resolve, reject) => { const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`Tempo esgotado aguardando ${method}. Verifique o Codex e a autenticação.`)); }, this.timeoutMs); this.pending.set(id, { resolve: value => { clearTimeout(timer); resolve(value); }, reject: err => { clearTimeout(timer); reject(err); } }); try { this.send({ id, method, params }); } catch (err) { this.pending.delete(id); clearTimeout(timer); reject(err); } }); }
  async connect() {
    if (this.proc) return;
    const proc = this.spawn(this.command, ['app-server', '--listen', 'stdio://'], { cwd: this.cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    this.proc = proc;
    readline.createInterface({ input: proc.stdout }).on('line', line => { try { this.receive(JSON.parse(line)); } catch { this.emit('notice', 'Evento inválido recebido do Codex.'); } });
    proc.stderr.on('data', chunk => this.emit('diagnostic', String(chunk)));
    proc.on('error', err => this.disconnected(err));
    proc.on('exit', (code, signal) => this.disconnected(new Error(`Codex encerrado (${signal || code}).`)));
    try {
      await this.request('initialize', { clientInfo: { name: 'specman', title: 'Spec-Man', version: '0.2.0' } });
      this.send({ method: 'initialized', params: {} });
      const response = await this.request('thread/start', { cwd: this.cwd, approvalPolicy: 'on-request', sandbox: 'read-only' });
      this.threadId = response.thread.id;
    } catch (err) { this.close(); throw err; }
  }
  receive(message) {
    if (message.method && message.id !== undefined) { this.emit('approval', message); return; }
    if (message.id !== undefined && this.pending.has(message.id)) {
      const pending = this.pending.get(message.id); this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message || 'Erro do Codex')); else pending.resolve(message.result);
      return;
    }
    if (message.method === 'item/agentMessage/delta') this.emit('delta', message.params?.delta || '');
    if (message.method === 'error') this.emit('serverError', message.params?.error?.message || 'O Codex informou um erro.');
    if (message.method === 'turn/completed') { this.turnId = null; this.emit('completed', message.params?.turn || {}); }
    if (['item/started', 'item/completed'].includes(message.method)) this.emit('activity', message.params?.item || {});
  }
  async start(text, mode) {
    await this.connect();
    const instruction = mode === 'plan' ? 'Modo Plan do Spec-Man: investigue e apresente um plano. Não altere arquivos nem execute ações de escrita local ou externa, inclusive por MCP.' : 'Modo Code do Spec-Man: execute somente o plano aprovado pelo usuário, respeitando as instruções do projeto e as permissões.';
    const policy = mode === 'plan' ? { type: 'readOnly' } : { type: 'workspaceWrite', writableRoots: [this.cwd], networkAccess: false };
    const response = await this.request('turn/start', { threadId: this.threadId, cwd: this.cwd, approvalPolicy: 'on-request', sandboxPolicy: policy, input: [{ type: 'text', text: `${instruction}\n\n${text}` }] });
    this.turnId = response.turn.id; return response;
  }
  respond(id, result) { this.send({ id, result }); }
  async interrupt() { if (this.threadId && this.turnId) await this.request('turn/interrupt', { threadId: this.threadId, turnId: this.turnId }); else if (this.proc) this.close(); }
  disconnected(err) { if (!this.proc) return; this.proc = null; this.threadId = null; this.turnId = null; for (const p of this.pending.values()) p.reject(err); this.pending.clear(); this.emit('disconnected', err.message); }
  close() { const p = this.proc; this.proc = null; this.threadId = null; this.turnId = null; for (const pending of this.pending.values()) pending.reject(new Error('Conexão encerrada.')); this.pending.clear(); if (p) p.kill(); }
}
module.exports = { CodexClient, resolveCodex };
