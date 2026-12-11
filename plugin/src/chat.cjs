const vscode = require('vscode');
const crypto = require('node:crypto');
const { CodexClient } = require('./codex-client.cjs');
const { loadProject } = require('./model.cjs');

function openChat(context) {
  const root = vscode.workspace.workspaceFolders?.[0];
  if (!root || root.uri.scheme !== 'file') return vscode.window.showErrorMessage('Abra um workspace local antes de iniciar o chat.');
  const panel = vscode.window.createWebviewPanel('specman.chat', 'Spec-Man', vscode.ViewColumn.Active, { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')] });
  const nonce = crypto.randomBytes(16).toString('hex');
  const css = panel.webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, 'media', 'chat.css'));
  const js = panel.webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, 'media', 'chat.js'));
  const icon = panel.webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, 'media', 'mark.svg'));
  panel.webview.html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${panel.webview.cspSource}; style-src ${panel.webview.cspSource}; script-src 'nonce-${nonce}'"><link rel="stylesheet" href="${css}"></head><body><div class="shell"><header class="header"><div class="brand"><img src="${icon}" alt=""><div><h1>Spec-Man</h1><span>Seu espaço de trabalho</span></div></div><span class="agent-label">● Codex</span></header><nav class="tabs" aria-label="Seções"><button class="tab active" type="button" data-tab="chat">Chat</button><button class="tab" type="button" data-tab="tasks">Tasks</button><button class="tab" type="button" data-tab="docs">Documentos</button><button class="tab" type="button" data-tab="overview">Status</button></nav><section class="screen active" id="tab-chat"><main id="messages" aria-live="polite"><div id="welcome"><img src="${icon}" alt=""><h2>O que vamos construir?</h2><p>Descreva uma demanda para começar em modo Plan.</p></div></main><div class="composer"><p id="status" role="status">Plan: planejamento em sandbox local de leitura.</p><form id="form"><label class="sr-only" for="input">Mensagem</label><textarea id="input" placeholder="Descreva sua demanda ou faça uma pergunta..." required rows="3"></textarea><div class="composer-actions"><label for="mode" class="sr-only">Modo</label><select id="mode"><option value="plan">Plan</option><option value="code">Code</option></select><button class="secondary" id="approve" type="button" disabled>Aprovar plano</button><button class="secondary" id="stop" type="button" disabled>Interromper</button><button class="send" id="send" type="submit">Enviar</button></div></form><p class="hint">Code exige aprovação do plano. Ferramentas externas seguem suas permissões.</p></div></section><section class="screen scroll" id="tab-tasks" hidden><div class="section-head"><div><h2>Tasks</h2><p>Dados registrados no backlog local.</p></div><button class="secondary refresh" type="button">Atualizar</button></div><div id="tasks-list"></div></section><section class="screen scroll" id="tab-docs" hidden><div class="section-head"><div><h2>Documentos</h2><p>Abra os artefatos como abas do editor.</p></div><button class="secondary refresh" type="button">Atualizar</button></div><div id="docs-list"></div></section><section class="screen scroll" id="tab-overview" hidden><div class="section-head"><div><h2>Status</h2><p>Situação informada pelos arquivos locais.</p></div><button class="secondary refresh" type="button">Atualizar</button></div><div id="overview-content"></div><p class="hint">A conclusão de uma task não confirma QA, CI ou merge. O painel não executa workflows.</p></section></div><script nonce="${nonce}" src="${js}"></script></body></html>`;
  const configuredPath = vscode.workspace.getConfiguration('specman').get('codexPath', '').trim();
  const client = new CodexClient(root.uri.fsPath, { command: configuredPath || undefined });
  let busy = false, planCompleted = false, approved = false, currentMode = 'plan';
  let currentDocuments = new Map();
  const post = (type, data = {}) => panel.webview.postMessage({ type, ...data });
  const refresh = async () => { const model = await loadProject(root.uri.fsPath); currentDocuments = new Map((model.documents || []).map(d => [d.name, d.file])); post('project', { model: { ...model, documents: (model.documents || []).map(d => ({ name: d.name })) } }); };
  client.on('delta', text => post('delta', { text }));
  client.on('activity', item => { if (['commandExecution', 'fileChange', 'mcpToolCall'].includes(item.type)) post('activity', { text: `${item.type}: ${item.status || 'iniciado'}${item.command ? ` — ${item.command}` : ''}` }); });
  client.on('disconnected', message => { busy = false; approved = false; post('completed', { status: 'failed', error: message }); });
  client.on('serverError', message => post('status', { text: `Codex: ${message}` }));
  client.on('completed', turn => { busy = false; if (currentMode === 'plan' && turn.status === 'completed') planCompleted = true; post('completed', { status: turn.status, error: turn.error?.message }); });
  client.on('approval', async req => {
    if (!['item/commandExecution/requestApproval', 'item/fileChange/requestApproval'].includes(req.method)) {
      post('status', { text: `O Codex solicitou ${req.method}, ainda não suportado pelo chat.` });
      client.send({ id: req.id, error: { code: -32601, message: 'Solicitação ainda não suportada pelo Spec-Man.' } }); return;
    }
    if (currentMode === 'plan') { client.respond(req.id, { decision: 'decline' }); return; }
    const detail = req.params?.command || req.params?.reason || req.params?.grantRoot || 'Verifique a solicitação no Codex.';
    const answer = await vscode.window.showWarningMessage(`Codex solicita autorização: ${String(detail).slice(0, 1000)}`, { modal: true }, 'Permitir uma vez');
    try { client.respond(req.id, { decision: answer === 'Permitir uma vez' ? 'accept' : 'decline' }); } catch { post('status', { text: 'Solicitação expirada.' }); }
  });
  panel.webview.onDidReceiveMessage(async msg => {
    if (msg.type === 'ready' || msg.type === 'refresh') { await refresh(); return; }
    if (msg.type === 'openDocument' && typeof msg.name === 'string') { const file = currentDocuments.get(msg.name); if (file) { try { await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(file))); } catch (err) { post('status', { text: `Não foi possível abrir: ${err.message}` }); } } return; }
    if (msg.type === 'approve') { if (busy || !planCompleted) return post('status', { text: 'Conclua e revise um plano antes de aprovar.' }); approved = true; return post('approved'); }
    if (msg.type === 'stop') { try { await client.interrupt(); } catch (err) { post('status', { text: err.message }); } return; }
    if (msg.type !== 'send' || typeof msg.text !== 'string' || !msg.text.trim() || busy) return;
    const mode = msg.mode === 'code' ? 'code' : 'plan';
    if (mode === 'code' && !approved) return post('status', { text: 'Aprove o plano antes de usar Code.' });
    if (mode === 'plan') { approved = false; planCompleted = false; }
    busy = true; currentMode = mode; post('started', { text: msg.text, mode });
    try { await client.start(msg.text, mode); } catch (err) { busy = false; post('completed', { status: 'failed', error: err.message }); }
  }, undefined, context.subscriptions);
  const watcher = vscode.workspace.createFileSystemWatcher('**/{state.json,backlog.json,requirements.md,bugfix.md,design.md,tasks.md,board.md,spec.md,plan.md,handoff.md,ci-report.md}');
  const subscriptions = [watcher, watcher.onDidChange(refresh), watcher.onDidCreate(refresh), watcher.onDidDelete(refresh)];
  panel.onDidDispose(() => subscriptions.forEach(item => item.dispose()));
  panel.onDidDispose(() => client.close(), undefined, context.subscriptions);
}
module.exports = { openChat };
