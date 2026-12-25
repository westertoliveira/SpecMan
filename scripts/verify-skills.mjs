#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { AGENT_REGISTRY } from '../dist/agents/registry.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const AGENTS_DIR = join(ROOT, 'agents');
const TEMPLATES_ARTIFACTS_DIR = join(ROOT, 'templates', 'artifacts');
const TEMPLATES_LEARN_DIR = join(ROOT, 'templates', 'learn');

let errors = 0;
const fail = (msg) => { console.error(`  ✗ ${msg}`); errors++; };
const pass = (msg) => console.log(`  ✓ ${msg}`);

const HEADER_FIELDS = [
  'ID',
  'Papel',
  'Camada',
  'Atua em',
  'Acionado por',
  'Pré-condições',
  'Base de Conhecimento (lê)',
  'Entradas obrigatórias',
  'Limite de escrita',
  'Entregas',
  'Gate de saída',
  'Handoff',
];

const REQUIRED_SECTIONS = [
  '## Etapas',
  '## Atividades por Etapa',
  '## Checklists do Escopo',
  '## Entregas',
  '## Situações Especiais',
  '## Estilo de Comunicação',
];

function normalize(text) {
  return String(text ?? '').replace(/\r\n/g, '\n');
}

function sectionContent(text, heading) {
  const idx = text.indexOf(heading);
  if (idx === -1) return '';
  const rest = text.slice(idx + heading.length);
  const next = rest.search(/\n##\s+/);
  return next === -1 ? rest : rest.slice(0, next);
}

function checkTemplates(agentId, text) {
  const refs = [...text.matchAll(/`(\.specman\/templates\/[^`\s]+?\.(?:md|html))`/g)].map((m) => m[1]);
  const seen = new Set();
  for (const ref of refs) {
    if (seen.has(ref)) continue;
    seen.add(ref);
    if (/[<*?]/.test(ref)) continue;
    const rest = ref.replace(/^\.specman\/templates\//, '');
    const candidates = rest.startsWith('learn/')
      ? [join(TEMPLATES_LEARN_DIR, rest.slice('learn/'.length))]
      : [join(TEMPLATES_ARTIFACTS_DIR, rest), join(TEMPLATES_LEARN_DIR, rest)];
    if (!candidates.some((p) => existsSync(p))) {
      fail(`${agentId}: template referenciado não existe: ${ref}`);
    }
  }
}

function checkReferences(agentId, text) {
  const refs = [...text.matchAll(/`references\/([A-Za-z0-9_.-]+\.md)`/g)].map((m) => m[1]);
  const seen = new Set();
  for (const ref of refs) {
    if (seen.has(ref)) continue;
    seen.add(ref);
    const p = join(AGENTS_DIR, agentId, 'references', ref);
    if (!existsSync(p)) {
      fail(`${agentId}: referência não existe: references/${ref}`);
    }
  }
}

function collectMdFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '.git') continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) collectMdFiles(full, acc);
    else if (entry.endsWith('.md')) acc.push(full);
  }
  return acc;
}

console.log('\n=== Verificação Estrutural das Skills (Cabeçalho + Escopo) ===\n');

const registryIds = AGENT_REGISTRY.map((a) => a.id).sort();
const dirIds = readdirSync(AGENTS_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();
if (JSON.stringify(registryIds) !== JSON.stringify(dirIds)) {
  fail(`Registro de agentes difere de agents/: registry=${registryIds.join(', ')} · dirs=${dirIds.join(', ')}`);
} else {
  pass(`Registro único cobre todos os ${registryIds.length} agentes de agents/`);
}

let skillsOk = 0;

for (const agent of AGENT_REGISTRY) {
  const agentId = agent.id;
  const skillPath = join(AGENTS_DIR, agentId, 'SKILL.md');
  if (!existsSync(skillPath)) {
    fail(`${agentId}: SKILL.md ausente`);
    continue;
  }
  const text = normalize(readFileSync(skillPath, 'utf8'));
  let agentErrors = 0;
  const agentFail = (msg) => { fail(`${agentId}: ${msg}`); agentErrors++; };

  // Frontmatter name = id
  const nameMatch = text.match(/^---\n[\s\S]*?^name:\s*([^\s]+)\s*$/m);
  if (!nameMatch || nameMatch[1] !== agentId) {
    agentFail('frontmatter name não corresponde ao ID do registro/diretório');
  }

  const header = sectionContent(text, '## Cabeçalho do Agente');
  if (!header) {
    agentFail('seção "## Cabeçalho do Agente" ausente');
  } else {
    for (const field of HEADER_FIELDS) {
      const re = new RegExp(`\\|\\s*\\*{0,2}${field.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\*{0,2}\\s*\\|\\s*[^|\\n]+\\|`);
      if (!re.test(header)) agentFail(`campo "${field}" ausente/vazio no Cabeçalho do Agente`);
    }
    const idRow = header.match(/\|\s*\*{0,2}ID\*{0,2}\s*\|\s*`?([^`|\n]+)`?\s*\|/);
    if (!idRow || idRow[1].trim() !== agentId) {
      agentFail(`campo ID do cabeçalho deve ser "${agentId}"`);
    }
    const camadaRow = header.match(/\|\s*\*{0,2}Camada\*{0,2}\s*\|\s*([^|\n]+)\|/);
    if (camadaRow && !camadaRow[1].toLowerCase().includes(agent.tier)) {
      agentFail(`camada do cabeçalho deve conter o tier "${agent.tier}"`);
    }
  }

  for (const heading of REQUIRED_SECTIONS) {
    if (!text.includes(`\n${heading}`)) agentFail(`seção "${heading}" ausente`);
  }

  const checklists = sectionContent(text, '## Checklists do Escopo');
  const checklistCount = (checklists.match(/^- \[ \]/gm) || []).length;
  if (checklistCount < 3) {
    agentFail(`Checklists do Escopo precisa de pelo menos 3 itens "- [ ]" (encontrou ${checklistCount})`);
  }

  const entregas = sectionContent(text, '## Entregas');
  if (!entregas.includes('|')) {
    agentFail('seção Entregas deve conter tabela de artefatos');
  }

  if (/14 agentes|14 Agentes/.test(text)) {
    agentFail('texto obsoleto "14 agentes" encontrado');
  }

  checkTemplates(agentId, text);
  checkReferences(agentId, text);

  if (agentErrors === 0) skillsOk++;
}

// Docs principais não podem ficar defasados quanto ao total de skills/agentes.
const totalAgents = AGENT_REGISTRY.length;
const docsToCheck = [
  join(ROOT, 'README.md'),
  join(ROOT, 'AGENTS.md'),
  join(ROOT, 'docs', 'AGENTS.md'),
  join(ROOT, 'docs', 'WORKFLOW.md'),
  join(ROOT, 'docs', 'LEARN.md'),
];
for (const file of docsToCheck) {
  if (!existsSync(file)) continue;
  const text = normalize(readFileSync(file, 'utf8'));
  if (/14 agentes|14 Agentes/.test(text)) {
    fail(`${file.replace(`${ROOT}/`, '')}: texto obsoleto "14 agentes"`);
  }
}

// communication-guide precisa cobrir todos os cargos/entrypoints.
const guidePath = join(TEMPLATES_ARTIFACTS_DIR, 'communication-guide.md');
if (existsSync(guidePath)) {
  const guide = normalize(readFileSync(guidePath, 'utf8'));
  for (const agent of AGENT_REGISTRY) {
    if (!guide.includes(agent.id)) {
      fail(`communication-guide.md não menciona o agente ${agent.id}`);
    }
  }
} else {
  fail('templates/artifacts/communication-guide.md ausente');
}

// Varredura simples de Markdown de agentes/docs contra referências a templates quebradas.
const mdFiles = [
  ...collectMdFiles(AGENTS_DIR),
  ...collectMdFiles(join(ROOT, 'docs')),
  join(ROOT, 'README.md'),
  join(ROOT, 'AGENTS.md'),
].filter((p) => existsSync(p));
for (const file of mdFiles) {
  const text = normalize(readFileSync(file, 'utf8'));
  for (const m of text.matchAll(/`(\.specman\/templates\/[^`\s]+?\.(?:md|html))`/g)) {
    const ref = m[1];
    if (/[<*?]/.test(ref)) continue;
    const rest = ref.replace(/^\.specman\/templates\//, '');
    const candidates = rest.startsWith('learn/')
      ? [join(TEMPLATES_LEARN_DIR, rest.slice('learn/'.length))]
      : [join(TEMPLATES_ARTIFACTS_DIR, rest), join(TEMPLATES_LEARN_DIR, rest)];
    if (!candidates.some((p) => existsSync(p))) {
      fail(`${file.replace(`${ROOT}/`, '')}: template referenciado não existe: ${ref}`);
    }
  }
}

// Varredura de consistência: todo "gate approve <nome>" citado em AGENTS.md/agents deve existir em gate.ts.
const gateTsPath = join(ROOT, 'src', 'commands', 'gate.ts');
if (existsSync(gateTsPath)) {
  const gateSrc = normalize(readFileSync(gateTsPath, 'utf8'));
  const blockMatch = gateSrc.match(/const APPROVABLE_GATES\s*=\s*\[([\s\S]*?)\];/);
  const approvable = new Set(
    blockMatch ? [...blockMatch[1].matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]) : []
  );
  if (approvable.size > 0) {
    let invalidGateRefs = 0;
    for (const file of [...collectMdFiles(AGENTS_DIR), join(ROOT, 'AGENTS.md')].filter((p) => existsSync(p))) {
      const text = normalize(readFileSync(file, 'utf8'));
      for (const m of text.matchAll(/gate approve\s+([a-z0-9_]+)/g)) {
        const g = m[1];
        if (!approvable.has(g)) {
          fail(`${file.replace(`${ROOT}/`, '')}: gate inexistente em APPROVABLE_GATES: "${g}"`);
          invalidGateRefs++;
        }
      }
    }
    if (invalidGateRefs === 0) {
      pass(`Todos os comandos "gate approve <gate>" em agents/ e AGENTS.md existem em APPROVABLE_GATES (${approvable.size})`);
    }
  }
}

if (skillsOk === totalAgents) {
  pass(`Estrutura completa (cabeçalho + etapas + checklists + entregas) nos ${totalAgents} agentes`);
}

console.log('\n' + '='.repeat(60));
console.log(errors === 0 ? 'RESULTADO: ✓ APROVADO (0 violações)\n' : `RESULTADO: ✗ ${errors} violação(ões)\n`);
process.exit(errors === 0 ? 0 : 1);
