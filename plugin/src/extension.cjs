const vscode = require('vscode');
const crypto = require('node:crypto');
const { loadProject } = require('./model.cjs');
const { render } = require('./render.cjs');
const { openChat } = require('./chat.cjs');

function activate(context) {
  let view;
  let generation = 0;
  let currentDocuments = new Map();
  const refresh = async () => {
    if (!view) return;
    const version = ++generation;
    const folders = vscode.workspace.workspaceFolders || [];
    const root = folders[0];
    const model = !root ? { kind: 'missing', message: 'Abra uma pasta para acompanhar o Spec-Man.' } : root.uri.scheme !== 'file' ? { kind: 'error', message: 'Este painel requer um workspace local.' } : await loadProject(root.uri.fsPath);
    if (version !== generation) return;
    currentDocuments = new Map((model.documents || []).map(d => [d.name, d.file]));
    const webview = view.webview;
    const uri = name => webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, 'media', name)).toString();
    const icons = Object.fromEntries(['mark','alan','martin','elon','grace','linus','steve','dieter','larry','bob','dan','margaret','james','guido'].map(name => [name, uri(`${name}.svg`)]));
    webview.html = render(model, { csp: webview.cspSource, nonce: crypto.randomBytes(16).toString('hex'), icons, css: uri('panel.css'), script: uri('panel.js') });
  };
  const provider = {
    resolveWebviewView(webviewView) {
      view = webviewView;
      view.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')] };
      view.webview.onDidReceiveMessage(async message => {
        if (message?.type !== 'openDocument' || typeof message.name !== 'string') return;
        const file = currentDocuments.get(message.name);
        if (!file) return;
        try { await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(file))); }
        catch (err) { vscode.window.showErrorMessage(`Não foi possível abrir o documento: ${err.message}`); }
      }, undefined, context.subscriptions);
      refresh();
    },
  };
  context.subscriptions.push(vscode.window.registerWebviewViewProvider('specman.panel', provider));
  context.subscriptions.push(vscode.commands.registerCommand('specman.refresh', refresh));
  context.subscriptions.push(vscode.commands.registerCommand('specman.openChat', () => openChat(context)));
  const watcher = vscode.workspace.createFileSystemWatcher('**/{state.json,backlog.json,requirements.md,bugfix.md,design.md,tasks.md,board.md}');
  context.subscriptions.push(watcher, watcher.onDidChange(refresh), watcher.onDidCreate(refresh), watcher.onDidDelete(refresh), vscode.workspace.onDidChangeWorkspaceFolders(refresh));
}
module.exports = { activate };
