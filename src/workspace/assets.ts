import type { WorkspaceTheme } from './theme.js';
import type { WorkspacePayload } from './builder.js';

export function renderStylesCss(theme: WorkspaceTheme): string {
  return `:root {
  --bg: ${theme.bg};
  --surface: ${theme.surface};
  --surface-alt: ${theme.surfaceAlt};
  --border: ${theme.border};
  --text: ${theme.text};
  --muted: ${theme.muted};
  --accent: ${theme.accent};
  --accent-soft: ${theme.accentSoft};
  --success: ${theme.success};
  --warning: ${theme.warning};
  --danger: ${theme.danger};
  --info: ${theme.info};
  --font-body: ${theme.fontBody};
  --font-mono: ${theme.fontMono};
  --radius: ${theme.radius};
}

* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: var(--font-body);
  background: var(--bg);
  color: var(--text);
  line-height: 1.5;
}
.shell {
  display: grid;
  grid-template-columns: 260px 1fr;
  min-height: 100vh;
}
.sidebar {
  background: var(--surface);
  border-right: 1px solid var(--border);
  padding: 20px 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.brand h1 { font-size: 16px; margin: 0 0 4px; }
.brand p { font-size: 12px; color: var(--muted); margin: 0; word-break: break-word; }
.nav { display: flex; flex-direction: column; gap: 6px; }
.nav button {
  background: transparent;
  color: var(--muted);
  border: 1px solid transparent;
  border-radius: 8px;
  padding: 9px 12px;
  text-align: left;
  cursor: pointer;
  font-size: 13px;
}
.nav button:hover, .nav button.active {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--text);
}
.main { padding: 24px 28px; overflow-x: hidden; }
.topbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip {
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
}
.chip.ok { border-color: var(--success); color: var(--success); }
.chip.warn { border-color: var(--warning); color: var(--warning); }
.chip.err { border-color: var(--danger); color: var(--danger); }
.grid-kpi {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}
.kpi-val { font-size: 26px; font-weight: 700; margin-top: 4px; }
.muted { color: var(--muted); font-size: 13px; }
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}
input, select, textarea {
  background: var(--surface-alt);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px 10px;
  font-family: inherit;
  font-size: 13px;
}
.grid-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 14px;
}
.addendum-card { cursor: pointer; transition: border-color 0.15s ease; }
.addendum-card:hover { border-color: var(--accent); }
.board {
  display: grid;
  grid-template-columns: repeat(6, minmax(210px, 1fr));
  gap: 12px;
  overflow-x: auto;
  padding-bottom: 10px;
}
.board-col {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.board-item {
  background: var(--surface-alt);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px;
  cursor: pointer;
}
pre, code {
  font-family: var(--font-mono);
  font-size: 12px;
}
pre {
  background: #070b16;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 12px;
  overflow-x: auto;
  white-space: pre-wrap;
}
.btn {
  background: var(--accent-soft);
  color: var(--text);
  border: 1px solid var(--accent);
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}
.btn:hover { background: var(--accent); color: #070b16; }
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
th, td {
  border-bottom: 1px solid var(--border);
  padding: 8px 10px;
  text-align: left;
  vertical-align: top;
}
.section-block { margin-top: 14px; }
.section-block h4 { margin: 0 0 6px; font-size: 13px; color: var(--info); }
.notice {
  background: rgba(251, 191, 36, 0.12);
  border: 1px solid var(--warning);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12px;
  margin-bottom: 14px;
}
.danger-box {
  background: rgba(248, 113, 113, 0.12);
  border: 1px solid var(--danger);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12px;
  margin-bottom: 14px;
}
@media (max-width: 900px) {
  .shell { grid-template-columns: 1fr; }
  .sidebar { border-right: none; border-bottom: 1px solid var(--border); }
  .nav { flex-direction: row; flex-wrap: wrap; }
}
`;
}

export function renderIndexHtml(payload: WorkspacePayload): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>SpecMan Workspace — ${payload.demand_id}</title>
  <link rel="stylesheet" href="./styles.css">
</head>
<body>
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">
        <h1>SpecMan Workspace</h1>
        <p>${payload.demand_id}</p>
        <p>Tema: ${payload.theme.name} (${payload.theme.source})</p>
      </div>
      <nav class="nav" id="nav"></nav>
      <div class="muted" style="margin-top:auto;font-size:11px;">
        Projeção visual offline.<br>
        Fonte da verdade: Markdown/JSON em <code>.specman/</code>.
      </div>
    </aside>
    <main class="main">
      <div class="topbar" id="topbar"></div>
      <div id="view"></div>
    </main>
  </div>
  <script src="./data/spec-workspace.js"></script>
  <script src="./app.js"></script>
</body>
</html>
`;
}

export function renderAppJs(): string {
  return `(function () {
  const data = window.SPEC_WORKSPACE;
  if (!data) {
    document.getElementById('view').innerHTML = '<div class="danger-box">Dados não encontrados em data/spec-workspace.js. Regenere com <code>specman spec workspace</code>.</div>';
    return;
  }

  const VIEWS = [
    { id: 'overview', label: 'Visão geral' },
    { id: 'aspects', label: 'Mapa de aspectos' },
    { id: 'addenda', label: 'Aditivos' },
    { id: 'decisions', label: 'Decisões aprovadas' },
    { id: 'options', label: 'Opções em aberto' },
    { id: 'board', label: 'Quadro de polimento' },
    { id: 'impact', label: 'Impacto e rastreabilidade' },
    { id: 'history', label: 'Histórico' },
  ];

  const BOARD_COLS = [
    { id: 'sugerido', label: 'Sugerido' },
    { id: 'rascunho', label: 'Rascunho' },
    { id: 'em_revisao', label: 'Em revisão' },
    { id: 'aprovado', label: 'Aprovado' },
    { id: 'rejeitado', label: 'Rejeitado' },
    { id: 'pos_gate', label: 'Pós-gate' },
  ];

  let activeView = 'overview';
  let selectedId = data.addenda[0] ? data.addenda[0].id : null;
  let filters = { q: '', status: '', risk: '', owner: '' };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function copyCmd(cmd) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(cmd).catch(function () {});
    }
    window.prompt('Copie o comando CLI:', cmd);
  }

  window.__specCopy = copyCmd;
  window.__specOpenAddendum = function (id) {
    selectedId = id;
    activeView = 'addenda';
    render();
  };
  window.__specRequestPatch = function (id) {
    const el = document.getElementById('patch-note-' + id);
    const note = el ? el.value.trim() : '';
    const cmd = 'npx @wester.toliveira/spec-man refine request-changes ' + id + ' "' + (note || 'detalhar ajuste solicitado') + '"';
    copyCmd(cmd);
  };

  function statusClass(s) {
    if (s === 'aprovado') return 'ok';
    if (s === 'em_revisao' || s === 'rascunho') return 'warn';
    if (s === 'rejeitado') return 'err';
    return '';
  }

  function filteredAddenda() {
    const q = filters.q.toLowerCase();
    return data.addenda.filter(function (a) {
      if (filters.status && a.status !== filters.status) return false;
      if (filters.risk && a.risk !== filters.risk) return false;
      if (filters.owner && a.owner_agent !== filters.owner) return false;
      if (q) {
        const hay = (a.id + ' ' + a.title + ' ' + a.aspect + ' ' + a.owner_agent + ' ' + a.trigger_reason).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderNav() {
    const nav = document.getElementById('nav');
    nav.innerHTML = VIEWS.map(function (v) {
      return '<button class="' + (activeView === v.id ? 'active' : '') + '" data-view="' + v.id + '">' + esc(v.label) + '</button>';
    }).join('');
    nav.querySelectorAll('button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeView = btn.getAttribute('data-view');
        render();
      });
    });
  }

  function renderTopbar() {
    const readyBadge = data.summary.ready_for_plan
      ? '<span class="chip ok">Pronto para gate plan</span>'
      : '<span class="chip err">Bloqueios pendentes: ' + (data.summary.blocking_pending.length + data.summary.drifted.length) + '</span>';
    document.getElementById('topbar').innerHTML =
      '<div><strong>' + esc(data.project) + '</strong> <span class="muted">· ' + esc(data.demand_id) + '</span></div>' +
      '<div class="chips">' +
      '<span class="chip">Modo: ' + esc(data.mode) + '</span>' +
      '<span class="chip">Autonomia: ' + esc(data.autonomy_level) + '</span>' +
      readyBadge +
      '</div>';
  }

  function renderOverview() {
    const alerts = [];
    if (data.summary.drifted.length > 0) {
      alerts.push('<div class="danger-box"><strong>Alteração pós-aprovação detectada:</strong> aditivos ' + esc(data.summary.drifted.join(', ')) + ' precisam de nova aprovação.</div>');
    }
    if (data.summary.tasks_needing_review.length > 0) {
      alerts.push('<div class="notice"><strong>Tasks marcadas para revisão:</strong> ' + esc(data.summary.tasks_needing_review.join(', ')) + '</div>');
    }
    return alerts.join('') +
      '<div class="grid-kpi">' +
      '<div class="card"><div class="muted">Total de aditivos</div><div class="kpi-val">' + data.summary.total + '</div></div>' +
      '<div class="card"><div class="muted">Aprovados</div><div class="kpi-val" style="color:var(--success)">' + (data.summary.by_status.aprovado || 0) + '</div></div>' +
      '<div class="card"><div class="muted">Em revisão / rascunho</div><div class="kpi-val" style="color:var(--warning)">' + ((data.summary.by_status.em_revisao || 0) + (data.summary.by_status.rascunho || 0)) + '</div></div>' +
      '<div class="card"><div class="muted">Decisões aprovadas</div><div class="kpi-val">' + data.summary.approved_decisions_total + '</div></div>' +
      '<div class="card"><div class="muted">Opções em aberto</div><div class="kpi-val">' + data.summary.pending_decisions_total + '</div></div>' +
      '</div>' +
      '<div class="card"><h3>Objetivo da demanda</h3><p>' + esc(data.objective) + '</p>' +
      '<p class="muted">Arquétipos detectados: ' + esc((data.archetypes || []).join(', ') || 'genérico') + '</p></div>';
  }

  function renderFilters() {
    const owners = Array.from(new Set(data.addenda.map(function (a) { return a.owner_agent; })));
    return '<div class="filters">' +
      '<input id="flt-q" placeholder="Buscar aspecto, título, ID..." value="' + esc(filters.q) + '">' +
      '<select id="flt-status"><option value="">Todos status</option>' +
      ['sugerido', 'rascunho', 'em_revisao', 'aprovado', 'rejeitado', 'pos_gate', 'dispensado'].map(function (s) {
        return '<option value="' + s + '" ' + (filters.status === s ? 'selected' : '') + '>' + s + '</option>';
      }).join('') + '</select>' +
      '<select id="flt-risk"><option value="">Todos riscos</option>' +
      ['critical', 'high', 'medium', 'low'].map(function (r) {
        return '<option value="' + r + '" ' + (filters.risk === r ? 'selected' : '') + '>' + r + '</option>';
      }).join('') + '</select>' +
      '<select id="flt-owner"><option value="">Todos agentes</option>' +
      owners.map(function (o) {
        return '<option value="' + esc(o) + '" ' + (filters.owner === o ? 'selected' : '') + '>' + esc(o) + '</option>';
      }).join('') + '</select>' +
      '</div>';
  }

  function bindFilters() {
    const q = document.getElementById('flt-q');
    const s = document.getElementById('flt-status');
    const r = document.getElementById('flt-risk');
    const o = document.getElementById('flt-owner');
    if (q) q.addEventListener('input', function () { filters.q = q.value; render(); });
    if (s) s.addEventListener('change', function () { filters.status = s.value; render(); });
    if (r) r.addEventListener('change', function () { filters.risk = r.value; render(); });
    if (o) o.addEventListener('change', function () { filters.owner = o.value; render(); });
  }

  function renderAspects() {
    const items = filteredAddenda();
    if (items.length === 0) {
      return renderFilters() + '<div class="card muted">Nenhum aditivo corresponde aos filtros.</div>';
    }
    return renderFilters() + '<div class="grid-cards">' + items.map(function (a) {
      return '<div class="card addendum-card" onclick="window.__specOpenAddendum(\'' + esc(a.id) + '\')">' +
        '<div class="chips" style="margin-bottom:8px;">' +
        '<span class="chip ' + statusClass(a.status) + '">' + esc(a.status) + '</span>' +
        '<span class="chip">v' + a.version + '</span>' +
        '<span class="chip">' + esc(a.risk) + '</span>' +
        (a.blocking ? '<span class="chip err">bloqueante</span>' : '') +
        (a.drifted ? '<span class="chip err">drift</span>' : '') +
        '</div>' +
        '<strong>' + esc(a.id) + ' — ' + esc(a.title) + '</strong>' +
        '<div class="muted" style="margin-top:6px;">' + esc(a.aspect) + ' · ' + esc(a.owner_agent) + '</div>' +
        '<p class="muted" style="margin-top:8px;">' + esc(a.trigger_reason) + '</p>' +
        '</div>';
    }).join('') + '</div>';
  }

  function renderAddendaDetail() {
    if (data.addenda.length === 0) return '<div class="card muted">Nenhum aditivo aberto nesta demanda.</div>';
    const current = data.addenda.find(function (a) { return a.id === selectedId; }) || data.addenda[0];
    const selector = '<div class="chips" style="margin-bottom:14px;">' + data.addenda.map(function (a) {
      return '<button class="btn" onclick="window.__specOpenAddendum(\'' + esc(a.id) + '\')">' + esc(a.id) + ' · ' + esc(a.status) + '</button>';
    }).join('') + '</div>';

    return selector + '<div class="card">' +
      (current.drifted ? '<div class="danger-box">Este aditivo foi alterado após a aprovação (SHA-256 divergente).</div>' : '') +
      '<div class="chips" style="margin-bottom:8px;">' +
      '<span class="chip ' + statusClass(current.status) + '">' + esc(current.status) + '</span>' +
      '<span class="chip">v' + current.version + '</span>' +
      '<span class="chip">' + esc(current.aspect) + '</span>' +
      '<span class="chip">' + esc(current.owner_agent) + '</span>' +
      (current.blocking ? '<span class="chip err">bloqueante</span>' : '') +
      '</div>' +
      '<h2>Aditivo ' + esc(current.id) + ' — ' + esc(current.title) + '</h2>' +
      '<div class="chips" style="margin:10px 0;">' +
      '<button class="btn" onclick="window.__specCopy(\'npx @wester.toliveira/spec-man refine approve ' + esc(current.id) + '\')">Copiar comando: Aprovar</button>' +
      '<button class="btn" onclick="window.__specCopy(\'npx @wester.toliveira/spec-man refine defer ' + esc(current.id) + ' &quot;movido para pós-gate&quot;\')">Copiar comando: Pós-gate</button>' +
      '<button class="btn" onclick="window.__specCopy(\'npx @wester.toliveira/spec-man refine reject ' + esc(current.id) + ' &quot;motivo&quot;\')">Copiar comando: Rejeitar</button>' +
      '</div>' +
      '<div class="section-block"><h4>Por que este aditivo existe</h4><pre>' + esc(current.sections.why) + '</pre></div>' +
      '<div class="section-block"><h4>Contexto e fatos confirmados</h4><pre>' + esc(current.sections.facts) + '</pre></div>' +
      '<div class="section-block"><h4>Proposta detalhada</h4><pre>' + esc(current.sections.proposal) + '</pre></div>' +
      '<div class="section-block"><h4>Experiência / visualização</h4><pre>' + esc(current.sections.visualization) + '</pre></div>' +
      '<div class="section-block"><h4>Decisões aprovadas</h4>' +
      (current.sections.approved_decisions.length ? '<ul>' + current.sections.approved_decisions.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>' : '<div class="muted">Nenhuma decisão aprovada ainda.</div>') + '</div>' +
      '<div class="section-block"><h4>Decisões pendentes</h4>' +
      (current.sections.pending_decisions.length ? '<ul>' + current.sections.pending_decisions.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>' : '<div class="muted">Nenhuma pendência registrada.</div>') + '</div>' +
      '<div class="section-block"><h4>Alternativas rejeitadas</h4><pre>' + esc(current.sections.rejected_alternatives) + '</pre></div>' +
      '<div class="section-block"><h4>Fora de escopo / pós-gate</h4><pre>' + esc(current.sections.out_of_scope) + '</pre></div>' +
      '<div class="section-block"><h4>Impacto</h4><pre>' + esc(current.sections.impact) + '</pre></div>' +
      '<div class="section-block"><h4>Solicitar ajuste (gera comando explícito — o HTML não é fonte da verdade)</h4>' +
      '<textarea id="patch-note-' + esc(current.id) + '" rows="2" style="width:100%;margin-bottom:8px;" placeholder="Ex.: mudar carência de 7 para 14 dias e detalhar erro 402..."></textarea>' +
      '<button class="btn" onclick="window.__specRequestPatch(\'' + esc(current.id) + '\')">Gerar comando request-changes</button></div>' +
      '</div>';
  }

  function renderDecisions() {
    if (data.decisions.length === 0) return '<div class="card muted">Nenhuma decisão aprovada registrada ainda.</div>';
    return '<div class="card"><h3>Decisões aprovadas (fonte de verdade)</h3><table><thead><tr><th>Aditivo</th><th>Decisão</th><th>Aprovado por</th><th>Data</th><th>Tasks</th></tr></thead><tbody>' +
      data.decisions.map(function (d) {
        return '<tr><td><button class="btn" onclick="window.__specOpenAddendum(\'' + esc(d.addendum_id) + '\')">' + esc(d.addendum_id) + '</button></td>' +
          '<td>' + esc(d.text) + '</td><td>' + esc(d.approved_by || '-') + '</td><td>' + esc(d.approved_at || '-') + '</td><td>' + esc((d.task_refs || []).join(', ') || '-') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function renderOptions() {
    if (data.open_options.length === 0) return '<div class="card muted">Nenhuma opção em aberto no momento.</div>';
    return '<div class="notice">Itens abaixo são <strong>opções/pendências</strong> e <strong>não</strong> decisões aprovadas.</div>' +
      '<div class="grid-cards">' + data.open_options.map(function (o) {
        return '<div class="card"><div class="chips" style="margin-bottom:6px;">' +
          '<span class="chip">' + esc(o.addendum_id) + '</span>' +
          '<span class="chip">' + esc(o.risk) + '</span>' +
          (o.blocking ? '<span class="chip err">bloqueante</span>' : '') +
          '</div><strong>' + esc(o.addendum_title) + '</strong><p>' + esc(o.text) + '</p>' +
          '<div class="muted">' + esc(o.owner_agent) + '</div></div>';
      }).join('') + '</div>';
  }

  function renderBoard() {
    return '<div class="board">' + BOARD_COLS.map(function (col) {
      const items = data.addenda.filter(function (a) { return a.status === col.id; });
      return '<div class="board-col"><strong>' + esc(col.label) + ' (' + items.length + ')</strong>' +
        items.map(function (a) {
          return '<div class="board-item" onclick="window.__specOpenAddendum(\'' + esc(a.id) + '\')">' +
            '<div><strong>' + esc(a.id) + '</strong> · v' + a.version + '</div>' +
            '<div style="font-size:12px;margin-top:4px;">' + esc(a.title) + '</div>' +
            '<div class="muted" style="font-size:11px;margin-top:4px;">' + esc(a.risk) + (a.blocking ? ' · bloqueante' : '') + '</div></div>';
        }).join('') + '</div>';
    }).join('') + '</div>';
  }

  function renderImpact() {
    return '<div class="card"><h3>Matriz de Impacto e Rastreabilidade</h3><table><thead><tr><th>Aditivo</th><th>Status</th><th>Dependências</th><th>Requirements</th><th>Tasks</th><th>Testes</th><th>Gates</th></tr></thead><tbody>' +
      data.addenda.map(function (a) {
        return '<tr><td><button class="btn" onclick="window.__specOpenAddendum(\'' + esc(a.id) + '\')">' + esc(a.id) + '</button> ' + esc(a.title) + '</td>' +
          '<td><span class="chip ' + statusClass(a.status) + '">' + esc(a.status) + '</span></td>' +
          '<td>' + esc(a.depends_on.join(', ') || '-') + '</td>' +
          '<td>' + esc(a.requirements_refs.join(', ') || '-') + '</td>' +
          '<td>' + esc(a.task_refs.join(', ') || '-') + '</td>' +
          '<td>' + esc(a.test_refs.join(', ') || '-') + '</td>' +
          '<td>' + esc(a.gate_refs.join(', ') || '-') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function renderHistory() {
    if (data.history.length === 0) return '<div class="card muted">Nenhum evento de histórico ainda.</div>';
    return '<div class="card"><h3>Histórico de polimento e aprovações</h3><table><thead><tr><th>Data</th><th>Aditivo</th><th>Versão</th><th>Ação</th><th>Resumo</th><th>Ator</th></tr></thead><tbody>' +
      data.history.map(function (h) {
        return '<tr><td>' + esc(h.date) + '</td><td>' + esc(h.addendum_id) + '</td><td>v' + h.version + '</td><td>' + esc(h.action) + '</td><td>' + esc(h.summary) + '</td><td>' + esc(h.actor || '-') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function render() {
    renderNav();
    renderTopbar();
    const view = document.getElementById('view');
    if (activeView === 'overview') view.innerHTML = renderOverview();
    else if (activeView === 'aspects') { view.innerHTML = renderAspects(); bindFilters(); }
    else if (activeView === 'addenda') view.innerHTML = renderAddendaDetail();
    else if (activeView === 'decisions') view.innerHTML = renderDecisions();
    else if (activeView === 'options') view.innerHTML = renderOptions();
    else if (activeView === 'board') view.innerHTML = renderBoard();
    else if (activeView === 'impact') view.innerHTML = renderImpact();
    else if (activeView === 'history') view.innerHTML = renderHistory();
  }

  render();
})();
`;
}
