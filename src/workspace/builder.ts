import { existsSync, mkdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { readJsonSafe, writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';
import { resolveDemandDir } from '../utils/demand-paths.js';
import { getAddendaIndexPath, readAddendaIndex } from '../addenda/store.js';
import {
  computeAddendumHash,
  countSectionBullets,
  parseAddendum,
} from '../addenda/parser.js';
import { computeAddendaSourceDigest } from '../validator/addenda-checks.js';
import { readGatesLog } from '../validator/diff-checks.js';
import { resolveWorkspaceTheme, type WorkspaceTheme } from './theme.js';
import { renderAppJs, renderIndexHtml, renderStylesCss } from './assets.js';
import type { AddendumHistoryEntry, AddendumStatus } from '../addenda/types.js';

export interface WorkspaceAddendumCard {
  id: string;
  slug: string;
  title: string;
  aspect: string;
  status: AddendumStatus;
  owner_agent: string;
  risk: string;
  review_cost: string;
  blocking: boolean;
  version: number;
  file: string;
  source: string;
  trigger_reason: string;
  updated_at: string;
  approved_at: string | null;
  approved_by: string | null;
  approved_version: number | null;
  drifted: boolean;
  depends_on: string[];
  requirements_refs: string[];
  design_refs: string[];
  task_refs: string[];
  test_refs: string[];
  gate_refs: string[];
  sections: {
    why: string;
    facts: string;
    proposal: string;
    visualization: string;
    approved_decisions: string[];
    pending_decisions: string[];
    rejected_alternatives: string;
    out_of_scope: string;
    impact: string;
    acceptance: string;
    history_text: string;
  };
  history: AddendumHistoryEntry[];
}

export interface WorkspacePayload {
  schema_version: string;
  generated_at: string;
  source_sha256: string | null;
  demand_id: string;
  project: string;
  mode: string;
  autonomy_level: number;
  archetypes: string[];
  theme: WorkspaceTheme;
  summary: {
    total: number;
    by_status: Record<string, number>;
    approved_decisions_total: number;
    pending_decisions_total: number;
    blocking_pending: string[];
    drifted: string[];
    tasks_needing_review: string[];
    ready_for_plan: boolean;
  };
  objective: string;
  gates: Array<{ gate: string; decision: string; timestamp: string; note?: string; approved_by?: string }>;
  tasks: Array<{ id: string; title: string; status: string; addenda_refs: string[]; needs_review: boolean }>;
  addenda: WorkspaceAddendumCard[];
  decisions: Array<{ addendum_id: string; addendum_title: string; text: string; approved_at: string | null; approved_by: string | null; task_refs: string[] }>;
  open_options: Array<{ addendum_id: string; addendum_title: string; risk: string; blocking: boolean; text: string; owner_agent: string }>;
  history: Array<{ addendum_id: string; addendum_title: string; version: number; date: string; action: string; summary: string; actor?: string }>;
}

function readObjective(demandDir: string): string {
  for (const name of ['intent.md', 'brief.md', 'requirements.md']) {
    const fp = join(demandDir, name);
    if (!existsSync(fp)) continue;
    const raw = readFileSync(fp, 'utf8').trim();
    const firstLines = raw
      .split('\n')
      .filter((l) => l.trim() && !l.startsWith('#'))
      .slice(0, 3)
      .join(' ');
    if (firstLines) return firstLines;
  }
  return 'Objetivo não descrito ainda em intent.md.';
}

export function buildWorkspacePayload(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  state: Record<string, unknown>
): WorkspacePayload {
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const index = readAddendaIndex(projectRoot, outputFolder, demandId);
  const theme = resolveWorkspaceTheme(projectRoot, outputFolder, demandId);
  const sourceDigest = existsSync(getAddendaIndexPath(projectRoot, outputFolder, demandId))
    ? computeAddendaSourceDigest(projectRoot, outputFolder, demandId)
    : null;

  const tasks: WorkspacePayload['tasks'] = [];
  const tasksByAddendum = new Map<string, string[]>();
  const backlogPath = join(demandDir, 'backlog.json');
  if (existsSync(backlogPath)) {
    const backlog = readJsonSafe<{
      epics?: Array<{ stories?: Array<{ tasks?: Array<Record<string, unknown>> }> }>;
    }>(backlogPath);
    for (const epic of backlog.epics ?? []) {
      for (const story of epic.stories ?? []) {
        for (const t of story.tasks ?? []) {
          const tid = String(t.id ?? '');
          const refs = Array.isArray(t.addenda_refs) ? t.addenda_refs.map(String) : [];
          tasks.push({
            id: tid,
            title: String(t.title ?? ''),
            status: String(t.status ?? 'backlog'),
            addenda_refs: refs,
            needs_review: Boolean(t.needs_review),
          });
          for (const r of refs) {
            const aid = r.split(/[#:\s]/)[0]?.trim();
            if (!aid) continue;
            const list = tasksByAddendum.get(aid) ?? [];
            if (!list.includes(tid)) list.push(tid);
            tasksByAddendum.set(aid, list);
          }
        }
      }
    }
  }

  const byStatus: Record<string, number> = {
    sugerido: 0,
    rascunho: 0,
    em_revisao: 0,
    aprovado: 0,
    rejeitado: 0,
    pos_gate: 0,
    dispensado: 0,
  };
  const blockingPending: string[] = [];
  const drifted: string[] = [];
  const addenda: WorkspaceAddendumCard[] = [];
  const decisions: WorkspacePayload['decisions'] = [];
  const openOptions: WorkspacePayload['open_options'] = [];
  const history: WorkspacePayload['history'] = [];

  for (const item of index.items) {
    byStatus[item.status] = (byStatus[item.status] ?? 0) + 1;
    const fp = join(demandDir, item.file);
    const raw = existsSync(fp) ? readFileSync(fp, 'utf8') : '';
    const parsed = parseAddendum(raw);
    const isDrifted = Boolean(
      item.status === 'aprovado' &&
      item.approved_sha256 &&
      raw &&
      computeAddendumHash(raw) !== item.approved_sha256
    );
    if (isDrifted) drifted.push(item.id);
    const settled = ['aprovado', 'dispensado', 'pos_gate', 'rejeitado'].includes(item.status);
    if (item.blocking && !settled) blockingPending.push(item.id);

    const approvedList = countSectionBullets(parsed.sections.get('Decisões aprovadas'));
    const pendingList = countSectionBullets(parsed.sections.get('Decisões pendentes'));
    const linkedTasks = Array.from(new Set([...(item.task_refs ?? []), ...(tasksByAddendum.get(item.id) ?? [])]));

    for (const d of approvedList) {
      decisions.push({
        addendum_id: item.id,
        addendum_title: item.title,
        text: d,
        approved_at: item.approved_at ?? null,
        approved_by: item.approved_by ?? null,
        task_refs: linkedTasks,
      });
    }
    for (const p of pendingList) {
      openOptions.push({
        addendum_id: item.id,
        addendum_title: item.title,
        risk: item.risk,
        blocking: item.blocking,
        text: p,
        owner_agent: item.owner_agent,
      });
    }
    for (const h of item.history ?? []) {
      history.push({
        addendum_id: item.id,
        addendum_title: item.title,
        version: h.version,
        date: h.date,
        action: h.action,
        summary: h.summary,
        actor: h.actor,
      });
    }

    addenda.push({
      id: item.id,
      slug: item.slug,
      title: item.title,
      aspect: item.aspect,
      status: item.status,
      owner_agent: item.owner_agent,
      risk: item.risk,
      review_cost: item.review_cost ?? 'medium',
      blocking: item.blocking,
      version: item.version,
      file: item.file,
      source: item.source,
      trigger_reason: item.trigger_reason ?? '',
      updated_at: item.updated_at,
      approved_at: item.approved_at ?? null,
      approved_by: item.approved_by ?? null,
      approved_version: item.approved_version ?? null,
      drifted: isDrifted,
      depends_on: item.depends_on ?? [],
      requirements_refs: item.requirements_refs ?? [],
      design_refs: item.design_refs ?? [],
      task_refs: linkedTasks,
      test_refs: item.test_refs ?? [],
      gate_refs: item.gate_refs ?? [],
      sections: {
        why: parsed.sections.get('Por que este aditivo existe') ?? '',
        facts: parsed.sections.get('Contexto e fatos confirmados') ?? '',
        proposal: parsed.sections.get('Proposta detalhada') ?? '',
        visualization: parsed.sections.get('Experiência / visualização') ?? '',
        approved_decisions: approvedList,
        pending_decisions: pendingList,
        rejected_alternatives: parsed.sections.get('Alternativas consideradas e rejeitadas') ?? '',
        out_of_scope: parsed.sections.get('Fora de escopo / pós-gate') ?? '',
        impact: parsed.sections.get('Impacto') ?? '',
        acceptance: parsed.sections.get('Critérios de aceite do aditivo') ?? '',
        history_text: parsed.sections.get('Histórico de polimento') ?? '',
      },
      history: item.history ?? [],
    });
  }

  history.sort((a, b) => b.date.localeCompare(a.date));

  const gatesLog = readGatesLog(join(demandDir, 'gates-log.jsonl')).entries;
  const gates = gatesLog.slice(-20).map((g) => ({
    gate: g.gate,
    decision: g.decision,
    timestamp: g.timestamp,
    note: typeof g.note === 'string' ? g.note : undefined,
    approved_by: typeof g.approved_by === 'string' ? g.approved_by : undefined,
  }));

  const tasksNeedingReview = tasks.filter((t) => t.needs_review).map((t) => t.id);

  return {
    schema_version: '1.0',
    generated_at: new Date().toISOString(),
    source_sha256: sourceDigest,
    demand_id: demandId,
    project: String(state.project || demandId),
    mode: String(state.mode || 'control'),
    autonomy_level: Number(state.autonomy_level ?? 2),
    archetypes: index.archetypes ?? [],
    theme,
    summary: {
      total: addenda.length,
      by_status: byStatus,
      approved_decisions_total: decisions.length,
      pending_decisions_total: openOptions.length,
      blocking_pending: blockingPending,
      drifted,
      tasks_needing_review: tasksNeedingReview,
      ready_for_plan: blockingPending.length === 0 && drifted.length === 0,
    },
    objective: readObjective(demandDir),
    gates,
    tasks,
    addenda,
    decisions,
    open_options: openOptions,
    history,
  };
}

export function generateWorkspace(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  state: Record<string, unknown>
): { outDir: string; indexPath: string; jsonPath: string; jsPath: string; payload: WorkspacePayload } {
  const payload = buildWorkspacePayload(projectRoot, outputFolder, demandId, state);
  const outDir = join(resolveDemandDir(projectRoot, outputFolder, demandId), 'workspace');
  const dataDir = join(outDir, 'data');
  mkdirSync(dataDir, { recursive: true });

  const jsonPath = join(dataDir, 'spec-workspace.json');
  const jsPath = join(dataDir, 'spec-workspace.js');
  const indexPath = join(outDir, 'index.html');
  const cssPath = join(outDir, 'styles.css');
  const appPath = join(outDir, 'app.js');

  writeJsonAtomic(jsonPath, payload);
  writeFileAtomic(jsPath, `window.SPEC_WORKSPACE = ${JSON.stringify(payload, null, 2)};\n`);
  writeFileAtomic(cssPath, renderStylesCss(payload.theme));
  writeFileAtomic(appPath, renderAppJs());
  writeFileAtomic(indexPath, renderIndexHtml(payload));

  return { outDir, indexPath, jsonPath, jsPath, payload };
}
