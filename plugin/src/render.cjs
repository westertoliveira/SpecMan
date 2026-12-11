const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const list = values => values.length ? values.map(escape).join(', ') : 'Não informado';
const statuses = { pending: 'Pendente', backlog: 'Pendente', specification: 'Especificação', in_progress: 'Em andamento', ready_for_test: 'Pronta para testes', in_qa: 'Em QA', in_review: 'Em revisão', pr_open: 'PR aberto', done: 'Concluída', completed: 'Concluída', blocked: 'Bloqueada' };
const groups = [
  ['Pendentes', ['pending', 'backlog', 'specification']],
  ['Em andamento', ['in_progress']],
  ['Verificação e revisão', ['ready_for_test', 'in_qa', 'in_review', 'pr_open']],
  ['Concluídas', ['done', 'completed']],
  ['Bloqueadas', ['blocked']],
];
const agents = [['mark','Mark','Orquestrador'],['alan','Alan','Escavador'],['martin','Martin','Arquiteto'],['elon','Elon','Planner'],['grace','Grace','Scribber'],['linus','Linus','Coordenador'],['steve','Steve','UX'],['dieter','Dieter','UI'],['larry','Larry','Banco'],['bob','Bob','Backend'],['dan','Dan','Frontend'],['margaret','Margaret','QA'],['james','James','CI'],['guido','Guido','Reviewer']];

function taskHtml(task) {
  const subtasks = task.subtasks.map(s => `<li>${s.done ? '✓' : '○'} ${escape(s.id)} ${escape(s.title)}</li>`).join('');
  return `<details class="task"><summary><span>${escape(task.id)} — ${escape(task.title)}</span><span class="badge">${escape(statuses[task.status] || task.status)}</span></summary><div class="task-body">
    <p>${escape(task.description || 'Objetivo não informado.')}</p>
    <p><strong>Épico / história:</strong> ${escape(task.epic)} / ${escape(task.story)}</p>
    <p><strong>Responsável:</strong> ${list(task.agents)} ${task.specialty ? `· ${escape(task.specialty)}` : ''}</p>
    <p><strong>Dependências:</strong> ${list(task.dependsOn)}</p><p><strong>Requisitos:</strong> ${list(task.refs)}</p><p><strong>Arquivos previstos:</strong> ${list(task.scope)}</p>
    <p><strong>Critérios:</strong> ${list(task.criteria)}</p><strong>Subtasks</strong><ul>${subtasks || '<li>Não informadas</li>'}</ul>
    <p class="note">O estado vem do backlog; não indica aprovação de QA ou merge sem registro correspondente.</p></div></details>`;
}

function render(model, resources) {
  const csp = `default-src 'none'; img-src ${resources.csp} data:; style-src ${resources.csp}; script-src 'nonce-${resources.nonce}';`;
  let body;
  if (model.kind !== 'ok') body = `<p class="notice">${escape(model.message)}</p>`;
  else {
    const cards = groups.map(([name, values]) => {
      const items = model.tasks.filter(t => values.includes(t.status));
      return `<section><h3>${escape(name)} <small>${items.length}</small></h3>${items.map(taskHtml).join('') || '<p class="muted">Nenhuma tarefa.</p>'}</section>`;
    }).join('');
    const unknown = model.tasks.filter(t => !groups.some(([, values]) => values.includes(t.status)));
    const docs = model.documents.map(d => `<button type="button" data-doc="${escape(d.name)}">${escape(d.name)}</button>`).join('');
    body = `<div class="identity"><img src="${escape(resources.icons.mark)}" alt=""><div><h1>Spec-Man</h1><span>Explorar · Especificar · Evoluir</span></div></div>
      <p><strong>Projeto:</strong> ${escape(model.project)}<br><strong>Ritmo:</strong> ${escape(model.gate)}<br><strong>Demanda:</strong> ${escape(model.demand || 'Nenhuma ativa')}</p>
      ${model.warning ? `<p class="notice">${escape(model.warning)}</p>` : ''}
      <div class="documents">${docs}</div>
      ${model.demand ? `<h2>Quadro de tarefas</h2><p class="muted">Estados do backlog local. QA e merge dependem de registro próprio.</p>${cards}${unknown.length ? `<section><h3>Outros estados</h3>${unknown.map(taskHtml).join('')}</section>` : ''}` : '<p class="muted">Inicie uma demanda com o agente hospedeiro para acompanhar suas tasks.</p>'}
      <details><summary><strong>Agentes</strong></summary><div class="agents">${agents.map(([id,name,role]) => `<div class="agent"><img src="${escape(resources.icons[id])}" alt=""><span><strong>${name}</strong><br>${role}</span></div>`).join('')}</div></details>
      <p class="note">Acompanhamento local somente leitura. Este painel não executa workflows nem sincroniza trackers.</p>`;
  }
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${escape(csp)}"><link rel="stylesheet" href="${escape(resources.css)}"><title>Spec-Man</title></head><body>${body}<script nonce="${escape(resources.nonce)}" src="${escape(resources.script)}"></script></body></html>`;
}
module.exports = { render, escape };
