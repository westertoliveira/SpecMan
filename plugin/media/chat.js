const vscode = acquireVsCodeApi();
const messages = document.getElementById('messages');
const status = document.getElementById('status');
const input = document.getElementById('input');
const send = document.getElementById('send');
const stop = document.getElementById('stop');
const approve = document.getElementById('approve');
const mode = document.getElementById('mode');
let current, receivedText = false;
const labels = { pending: 'Pendente', backlog: 'Pendente', in_progress: 'Em andamento', ready_for_test: 'Pronta para testes', in_qa: 'Em QA', in_review: 'Em revisão', pr_open: 'PR aberto', done: 'Concluída', completed: 'Concluída', blocked: 'Bloqueada' };
function node(tag, text, className) { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (className) el.className = className; return el; }
function add(role, text) { document.getElementById('welcome')?.remove(); const div = node('article', undefined, `message ${role === 'Você' ? 'user' : 'assistant'}`); const title = node('strong', role); const body = node('p', text); div.append(title, body); messages.append(div); messages.scrollTop = messages.scrollHeight; return body; }
function line(parent, title, values) { if (!values || !values.length) return; const p = node('p'); p.append(node('strong', `${title}: `), document.createTextNode(values.join(', '))); parent.append(p); }
function renderProject(model) {
  const tasks = document.getElementById('tasks-list'), docs = document.getElementById('docs-list'), overview = document.getElementById('overview-content');
  tasks.replaceChildren(); docs.replaceChildren(); overview.replaceChildren();
  if (model.kind !== 'ok') { tasks.append(node('p', model.message, 'empty')); docs.append(node('p', model.message, 'empty')); overview.append(node('p', model.message, 'empty')); return; }
  for (const task of model.tasks || []) {
    const details = node('details', undefined, 'task'); const summary = node('summary'); summary.append(node('strong', `${task.id} · ${task.title}`), node('span', labels[task.status] || task.status, 'badge')); details.append(summary);
    const body = node('div', undefined, 'task-body'); body.append(node('p', task.description || 'Objetivo não informado.'));
    line(body, 'Responsáveis', task.agents); line(body, 'Requisitos', task.refs); line(body, 'Dependências', task.dependsOn); line(body, 'Escopo', task.scope); line(body, 'Critérios', task.criteria);
    if (task.subtasks.length) { const ul = node('ul'); for (const sub of task.subtasks) ul.append(node('li', `${sub.done ? '✓' : '○'} ${sub.id} ${sub.title}`)); body.append(ul); }
    details.append(body); tasks.append(details);
  }
  if (!model.tasks?.length) tasks.append(node('p', model.warning || 'Nenhuma task disponível.', 'empty'));
  for (const doc of model.documents || []) { const button = node('button', `↗  ${doc.name}`, 'doc-button'); button.type = 'button'; button.addEventListener('click', () => vscode.postMessage({ type: 'openDocument', name: doc.name })); docs.append(button); }
  if (!model.documents?.length) docs.append(node('p', 'Nenhum documento disponível.', 'empty'));
  const data = [['Projeto', model.project], ['Demanda ativa', model.demand || 'Nenhuma'], ['Ritmo', model.gate], ['Tasks registradas', String(model.tasks?.length || 0)]];
  for (const [key, value] of data) { const row = node('div', undefined, 'status-row'); row.append(node('span', key), node('strong', value)); overview.append(row); }
  if (model.warning) overview.append(node('p', model.warning, 'empty'));
}
document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => { document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b === button)); document.querySelectorAll('.screen').forEach(s => { const active = s.id === `tab-${button.dataset.tab}`; s.hidden = !active; s.classList.toggle('active', active); }); }));
document.querySelectorAll('.refresh').forEach(button => button.addEventListener('click', () => vscode.postMessage({ type: 'refresh' })));
document.getElementById('form').addEventListener('submit', e => { e.preventDefault(); if (!input.value.trim()) return; vscode.postMessage({ type: 'send', text: input.value, mode: mode.value }); });
input.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') document.getElementById('form').requestSubmit(); });
approve.addEventListener('click', () => vscode.postMessage({ type: 'approve' }));
stop.addEventListener('click', () => vscode.postMessage({ type: 'stop' }));
window.addEventListener('message', ({ data }) => {
  if (data.type === 'project') renderProject(data.model);
  if (data.type === 'started') { add('Você', data.text); input.value = ''; current = add('Codex', 'Conectando ao Codex…'); receivedText = false; send.disabled = true; stop.disabled = false; approve.disabled = true; status.textContent = `${data.mode === 'plan' ? 'Plan' : 'Code'} em andamento`; }
  if (data.type === 'delta') { if (!current) current = add('Codex', ''); if (!receivedText) { current.textContent = ''; receivedText = true; } current.textContent += data.text; messages.scrollTop = messages.scrollHeight; }
  if (data.type === 'activity') { if (!receivedText && current) current.textContent = 'Codex está trabalhando…'; status.textContent = data.text; }
  if (data.type === 'status') status.textContent = data.text;
  if (data.type === 'approved') { mode.value = 'code'; status.textContent = 'Plano aprovado. O modo Code está disponível.'; }
  if (data.type === 'completed') { send.disabled = false; stop.disabled = true; const ok = data.status === 'completed'; if (current && !receivedText) current.textContent = ok ? 'Turno concluído sem resposta textual.' : `Não foi possível concluir: ${data.error || data.status || 'erro desconhecido'}.`; status.textContent = ok ? 'Turno concluído.' : `Falha: ${data.error || data.status || 'erro desconhecido'}`; approve.disabled = !(ok && mode.value === 'plan'); current = null; }
});
vscode.postMessage({ type: 'ready' });
