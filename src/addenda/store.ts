import { existsSync, mkdirSync, readFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { readJsonSafe, writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';
import { resolveDemandDir } from '../utils/demand-paths.js';
import { getAspectById, suggestAddenda } from './catalog.js';
import {
  appendBulletToSection,
  computeAddendumHash,
  countSectionBullets,
  hasBlockingPendingDecision,
  parseAddendum,
  replaceSectionContent,
  serializeFrontmatter,
} from './parser.js';
import type {
  AddendaIndex,
  AddendumAspectId,
  AddendumIndexItem,
  AddendumRisk,
  AddendumSource,
  AddendumStatus,
  ApplicationArchetypeId,
} from './types.js';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function slugify(text: string): string {
  return String(text || 'aditivo')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'aditivo';
}

export function getAddendaDir(projectRoot: string, outputFolder: string, demandId: string): string {
  return join(resolveDemandDir(projectRoot, outputFolder, demandId), 'addenda');
}

export function getAddendaIndexPath(projectRoot: string, outputFolder: string, demandId: string): string {
  return join(getAddendaDir(projectRoot, outputFolder, demandId), 'index.json');
}

export function readAddendaIndex(
  projectRoot: string,
  outputFolder: string,
  demandId: string
): AddendaIndex {
  const indexPath = getAddendaIndexPath(projectRoot, outputFolder, demandId);
  if (!existsSync(indexPath)) {
    return {
      schema_version: '1.0',
      demand_id: demandId,
      archetypes: [],
      updated_at: new Date().toISOString(),
      items: [],
    };
  }
  const parsed = readJsonSafe<AddendaIndex>(indexPath);
  if (!parsed || !Array.isArray(parsed.items)) {
    return {
      schema_version: '1.0',
      demand_id: demandId,
      archetypes: [],
      updated_at: new Date().toISOString(),
      items: [],
    };
  }
  return parsed;
}

export function writeAddendaIndex(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  index: AddendaIndex
): string {
  const indexPath = getAddendaIndexPath(projectRoot, outputFolder, demandId);
  mkdirSync(dirname(indexPath), { recursive: true });
  const updated: AddendaIndex = {
    ...index,
    schema_version: index.schema_version || '1.0',
    demand_id: demandId,
    updated_at: new Date().toISOString(),
  };
  writeJsonAtomic(indexPath, updated);
  return indexPath;
}

function loadAddendumTemplate(projectRoot: string, outputFolder: string): string {
  const localPath = join(projectRoot, outputFolder, 'templates', 'addendum-template.md');
  if (existsSync(localPath)) return readFileSync(localPath, 'utf8');
  const pkgPath = join(PACKAGE_ROOT, 'templates', 'artifacts', 'addendum-template.md');
  if (existsSync(pkgPath)) return readFileSync(pkgPath, 'utf8');
  throw new Error('Template addendum-template.md não encontrado.');
}

function nextAddendumId(index: AddendaIndex): string {
  let max = 0;
  for (const item of index.items) {
    const n = Number.parseInt(item.id, 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return String(max + 1).padStart(3, '0');
}

function updateStatusSection(body: string, item: AddendumIndexItem): string {
  const lines = [
    `- Estado: ${item.status}`,
    `- Aspecto: ${item.aspect}`,
    `- Agente responsável: ${item.owner_agent}`,
    `- Versão: v${item.version}`,
    `- Risco: ${item.risk}`,
    `- Bloqueante para \`plan\` / código: ${item.blocking ? 'sim' : 'não'}`,
  ];
  return replaceSectionContent(body, 'Status', lines.join('\n'));
}

function syncItemCounts(item: AddendumIndexItem, content: string): void {
  const parsed = parseAddendum(content);
  item.approved_decisions_count = countSectionBullets(parsed.sections.get('Decisões aprovadas')).length;
  item.pending_decisions_count = countSectionBullets(parsed.sections.get('Decisões pendentes')).length;
  item.blocking_pending_decisions = hasBlockingPendingDecision(parsed.sections.get('Decisões pendentes'));
}

export interface CreateAddendumOptions {
  title: string;
  aspect: AddendumAspectId;
  ownerAgent?: string;
  risk?: AddendumRisk;
  blocking?: boolean;
  source?: AddendumSource;
  reason?: string;
  dependsOn?: string[];
  status?: AddendumStatus;
  archetypes?: ApplicationArchetypeId[];
}

export function createAddendum(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  options: CreateAddendumOptions
): { item: AddendumIndexItem; filePath: string; indexPath: string } {
  const aspectDef = getAspectById(options.aspect);
  if (!aspectDef) {
    throw new Error(`Aspecto inválido "${options.aspect}". Consulte o catálogo em docs/REFINE.md.`);
  }

  const index = readAddendaIndex(projectRoot, outputFolder, demandId);
  const id = nextAddendumId(index);
  const slug = slugify(options.title);
  const relFile = `addenda/${id}-${slug}.md`;
  const filePath = join(resolveDemandDir(projectRoot, outputFolder, demandId), relFile);
  const now = new Date().toISOString();
  const status: AddendumStatus = options.status ?? 'rascunho';
  const risk: AddendumRisk = options.risk ?? aspectDef.defaultRisk;
  const ownerAgent = options.ownerAgent ?? aspectDef.defaultOwnerAgent;
  const blocking = options.blocking ?? aspectDef.defaultBlocking;
  const source: AddendumSource = options.source ?? 'user_request';
  const reason = options.reason?.trim() || `Detalhar "${options.title}" para reduzir risco e ambiguidade antes da implementação.`;

  const template = loadAddendumTemplate(projectRoot, outputFolder);
  const content = template
    .replaceAll('{{ID}}', id)
    .replaceAll('{{SLUG}}', slug)
    .replaceAll('{{TITLE}}', options.title)
    .replaceAll('{{ASPECT}}', options.aspect)
    .replaceAll('{{STATUS}}', status)
    .replaceAll('{{OWNER_AGENT}}', ownerAgent)
    .replaceAll('{{RISK}}', risk)
    .replaceAll('{{BLOCKING}}', String(blocking))
    .replaceAll('{{BLOCKING_LABEL}}', blocking ? 'sim' : 'não')
    .replaceAll('{{SOURCE}}', source)
    .replaceAll('{{CREATED_AT}}', now)
    .replaceAll('{{UPDATED_AT}}', now)
    .replaceAll('{{REASON}}', reason);

  mkdirSync(dirname(filePath), { recursive: true });
  writeFileAtomic(filePath, content);

  const item: AddendumIndexItem = {
    id,
    slug,
    title: options.title,
    aspect: options.aspect,
    status,
    owner_agent: ownerAgent,
    risk,
    review_cost: aspectDef.defaultReviewCost,
    blocking,
    version: 1,
    file: relFile,
    source,
    trigger_reason: reason,
    created_at: now,
    updated_at: now,
    approved_at: null,
    approved_by: null,
    approved_version: null,
    approved_sha256: null,
    waived_reason: null,
    waived_by: null,
    waived_at: null,
    depends_on: options.dependsOn ?? [],
    requirements_refs: [],
    design_refs: [],
    task_refs: [],
    test_refs: [],
    gate_refs: blocking ? ['plan'] : [],
    history: [
      {
        version: 1,
        date: now,
        action: 'created',
        summary: `Aditivo criado (${source})`,
      },
    ],
  };
  syncItemCounts(item, content);

  if (options.archetypes && options.archetypes.length > 0) {
    index.archetypes = Array.from(new Set([...(index.archetypes ?? []), ...options.archetypes]));
  }
  index.items.push(item);
  const indexPath = writeAddendaIndex(projectRoot, outputFolder, demandId, index);
  return { item, filePath, indexPath };
}

export function listAddenda(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  filters: { status?: string; aspect?: string; risk?: string; owner?: string } = {}
): AddendumIndexItem[] {
  const index = readAddendaIndex(projectRoot, outputFolder, demandId);
  return index.items.filter((item) => {
    if (filters.status && item.status !== filters.status) return false;
    if (filters.aspect && item.aspect !== filters.aspect) return false;
    if (filters.risk && item.risk !== filters.risk) return false;
    if (filters.owner && item.owner_agent !== filters.owner) return false;
    return true;
  });
}

export function getAddendum(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  id: string
): { item: AddendumIndexItem; content: string; filePath: string; drifted: boolean } | null {
  const index = readAddendaIndex(projectRoot, outputFolder, demandId);
  const item = index.items.find((i) => i.id === id);
  if (!item) return null;
  const filePath = join(resolveDemandDir(projectRoot, outputFolder, demandId), item.file);
  if (!existsSync(filePath)) return null;
  const content = readFileSync(filePath, 'utf8');
  const currentHash = computeAddendumHash(content);
  const drifted = Boolean(item.status === 'aprovado' && item.approved_sha256 && item.approved_sha256 !== currentHash);
  return { item, content, filePath, drifted };
}

export function markDependentTasksForReview(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  addendumId: string
): string[] {
  const backlogPath = join(resolveDemandDir(projectRoot, outputFolder, demandId), 'backlog.json');
  if (!existsSync(backlogPath)) return [];
  const backlog = readJsonSafe<{ epics?: Array<{ stories?: Array<{ tasks?: Array<Record<string, unknown>> }> }> }>(backlogPath);
  if (!backlog?.epics) return [];

  const affected: string[] = [];
  for (const epic of backlog.epics) {
    for (const story of epic.stories ?? []) {
      for (const task of story.tasks ?? []) {
        const refs = Array.isArray(task.addenda_refs) ? (task.addenda_refs as string[]) : [];
        const matched = refs.some((r) => r === addendumId || r.startsWith(`${addendumId}#`) || r.startsWith(`${addendumId}:`));
        if (matched && typeof task.id === 'string') {
          task.needs_review = true;
          affected.push(task.id);
        }
      }
    }
  }
  if (affected.length > 0) {
    writeJsonAtomic(backlogPath, backlog);
  }
  return affected;
}

export function approveAddendum(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  id: string,
  { approvedBy, note }: { approvedBy: string; note?: string }
): { item: AddendumIndexItem; filePath: string; approvedSha256: string } {
  const index = readAddendaIndex(projectRoot, outputFolder, demandId);
  const item = index.items.find((i) => i.id === id);
  if (!item) throw new Error(`Aditivo "${id}" não encontrado na demanda ${demandId}.`);

  const filePath = join(resolveDemandDir(projectRoot, outputFolder, demandId), item.file);
  if (!existsSync(filePath)) throw new Error(`Arquivo do aditivo não encontrado: ${item.file}`);

  const now = new Date().toISOString();
  const parsed = parseAddendum(readFileSync(filePath, 'utf8'));
  const wasApproved = item.status === 'aprovado';

  item.status = 'aprovado';
  item.updated_at = now;
  item.approved_at = now;
  item.approved_by = approvedBy;
  item.approved_version = item.version;
  item.history = item.history ?? [];
  item.history.push({
    version: item.version,
    date: now,
    action: wasApproved ? 'reapproved' : 'approved',
    summary: note?.trim() || 'Aprovado por humano.',
    actor: approvedBy,
  });

  let body = updateStatusSection(parsed.body, item);
  const decisionText = note?.trim()
    ? `${now.slice(0, 10)} (${approvedBy}): ${note.trim()}`
    : `${now.slice(0, 10)} (${approvedBy}): Aditivo v${item.version} aprovado para orientar requirements, design e tasks.`;
  body = appendBulletToSection(body, 'Decisões aprovadas', decisionText);
  body = appendBulletToSection(body, 'Histórico de polimento', `v${item.version} (${now}): aprovado por ${approvedBy}.`);

  const nextFm: Record<string, string | number | boolean | null | string[]> = {
    ...parsed.frontmatter,
    status: item.status,
    version: item.version,
    updated_at: now,
    approved_at: now,
    approved_version: item.version,
    approved_sha256: null,
  };
  const draftContent = serializeFrontmatter(nextFm, body);
  const sha = computeAddendumHash(draftContent);
  nextFm.approved_sha256 = sha;
  const finalContent = serializeFrontmatter(nextFm, body);

  writeFileAtomic(filePath, finalContent);
  item.approved_sha256 = sha;
  syncItemCounts(item, finalContent);
  writeAddendaIndex(projectRoot, outputFolder, demandId, index);

  return { item, filePath, approvedSha256: sha };
}

export function transitionAddendumStatus(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  id: string,
  nextStatus: AddendumStatus,
  { reason, actor = 'user' }: { reason: string; actor?: string }
): { item: AddendumIndexItem; filePath: string; affectedTasks: string[] } {
  const index = readAddendaIndex(projectRoot, outputFolder, demandId);
  const item = index.items.find((i) => i.id === id);
  if (!item) throw new Error(`Aditivo "${id}" não encontrado na demanda ${demandId}.`);

  const filePath = join(resolveDemandDir(projectRoot, outputFolder, demandId), item.file);
  if (!existsSync(filePath)) throw new Error(`Arquivo do aditivo não encontrado: ${item.file}`);

  const now = new Date().toISOString();
  const parsed = parseAddendum(readFileSync(filePath, 'utf8'));
  const wasApproved = item.status === 'aprovado';

  item.version += 1;
  item.status = nextStatus;
  item.updated_at = now;
  if (wasApproved && nextStatus !== 'aprovado') {
    item.approved_sha256 = null;
    item.approved_at = null;
    item.approved_version = null;
  }
  if (nextStatus === 'dispensado') {
    item.waived_reason = reason;
    item.waived_by = actor;
    item.waived_at = now;
  }

  item.history = item.history ?? [];
  item.history.push({
    version: item.version,
    date: now,
    action: nextStatus === 'em_revisao' ? 'request_changes' : nextStatus,
    summary: reason,
    actor,
  });

  let body = updateStatusSection(parsed.body, item);
  const actionLabel =
    nextStatus === 'em_revisao'
      ? `ajuste pedido — ${reason}`
      : nextStatus === 'rejeitado'
        ? `rejeitado — ${reason}`
        : nextStatus === 'pos_gate'
          ? `movido para pós-gate — ${reason}`
          : nextStatus === 'dispensado'
            ? `dispensado — ${reason}`
            : reason;
  body = appendBulletToSection(body, 'Histórico de polimento', `v${item.version} (${now}): ${actionLabel}`);

  const nextFm = {
    ...parsed.frontmatter,
    status: item.status,
    version: item.version,
    updated_at: now,
    approved_at: item.approved_at ?? null,
    approved_version: item.approved_version ?? null,
    approved_sha256: item.approved_sha256 ?? null,
  };
  const finalContent = serializeFrontmatter(nextFm, body);
  writeFileAtomic(filePath, finalContent);

  syncItemCounts(item, finalContent);
  writeAddendaIndex(projectRoot, outputFolder, demandId, index);

  const affectedTasks = wasApproved
    ? markDependentTasksForReview(projectRoot, outputFolder, demandId, id)
    : [];

  return { item, filePath, affectedTasks };
}

export function suggestAddendaForDemand(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  extraText = ''
) {
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const parts: string[] = [demandId, extraText];
  for (const name of ['intent.md', 'brief.md', 'requirements.md', 'design.md']) {
    const fp = join(demandDir, name);
    if (existsSync(fp)) {
      parts.push(readFileSync(fp, 'utf8'));
    }
  }
  const index = readAddendaIndex(projectRoot, outputFolder, demandId);
  const existingAspects = index.items.map((i) => i.aspect);
  return suggestAddenda(parts.join('\n'), { existingAspects });
}
