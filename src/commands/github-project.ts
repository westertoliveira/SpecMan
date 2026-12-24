import { execFileSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { createInterface } from 'readline';
import chalk from 'chalk';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe, writeJsonAtomic } from '../utils/json-safe.js';
import { resolveDemandDir } from '../utils/demand-paths.js';
import {
  detectGitHubRepo,
  flattenBacklogTasks,
  topoSortTasks,
  type GhRunner,
  type SuperboardTask,
} from './superboard.js';

export const PROJECT_COLUMNS = [
  'Backlog',
  'Todo',
  'In Progress',
  'Ready for Test',
  'In Review',
  'Done',
  'Blocked',
] as const;

export type ProjectColumn = (typeof PROJECT_COLUMNS)[number];

export interface GitHubProjectMeta {
  repo: string;
  project_number: number;
  project_id?: string;
  project_title: string;
  owner: string;
  columns: string[];
  status_field?: string;
  linked_at: string;
}

interface ProjectField {
  id: string;
  name: string;
  options?: Array<{ id: string; name: string }>;
}

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}

function listProjectFields(gh: GhRunner, projectRoot: string, projectNumber: number, owner: string): ProjectField[] {
  const raw = gh(['project', 'field-list', String(projectNumber), '--owner', owner, '--format', 'json'], projectRoot);
  const parsed = parseJsonSafe<{ fields?: ProjectField[] }>(raw, {});
  return parsed.fields ?? [];
}

/**
 * Garante um campo single-select com as 7 colunas sem duplicar o Status padrão:
 * - se já existe campo (Status ou SpecMan Status) com todas as opções, reusa;
 * - senão cria "SpecMan Status" uma única vez (o Status padrão do GitHub não é
 *   editável via gh CLI e criar outro "Status" falha/duplica).
 */
function ensureStatusField(gh: GhRunner, projectRoot: string, projectNumber: number, owner: string): ProjectField {
  const fields = listProjectFields(gh, projectRoot, projectNumber, owner);
  const hasAll = (f: ProjectField) => PROJECT_COLUMNS.every((c) => (f.options ?? []).some((o) => o.name === c));
  const reusable = fields.find((f) => (f.name === 'SpecMan Status' || f.name === 'Status') && hasAll(f));
  if (reusable) return reusable;
  const existingSpec = fields.find((f) => f.name === 'SpecMan Status');
  if (existingSpec) return existingSpec;
  gh([
    'project', 'field-create', String(projectNumber),
    '--owner', owner,
    '--name', 'SpecMan Status',
    '--data-type', 'SINGLE_SELECT',
    '--single-select-options', PROJECT_COLUMNS.join(','),
  ], projectRoot);
  const after = listProjectFields(gh, projectRoot, projectNumber, owner);
  return after.find((f) => f.name === 'SpecMan Status') ?? { id: '', name: 'SpecMan Status', options: [] };
}

function setItemStatus(
  gh: GhRunner, projectRoot: string,
  opts: { projectId: string; itemId: string; field: ProjectField; column: ProjectColumn }
): boolean {
  const option = (opts.field.options ?? []).find((o) => o.name === opts.column);
  if (!opts.projectId || !opts.itemId || !opts.field.id || !option) return false;
  gh([
    'project', 'item-edit',
    '--id', opts.itemId,
    '--project-id', opts.projectId,
    '--field-id', opts.field.id,
    '--single-select-option-id', option.id,
  ], projectRoot);
  return true;
}

function listProjectItems(gh: GhRunner, projectRoot: string, projectNumber: number, owner: string): ProjectItemRemote[] {
  const raw = gh(['project', 'item-list', String(projectNumber), '--owner', owner, '--format', 'json', '--limit', '1000'], projectRoot);
  return parseJsonSafe<{ items?: ProjectItemRemote[] }>(raw, {}).items ?? [];
}

export interface ProjectItemRemote {
  id: string;
  title: string;
  status: string;
  url?: string;
}

function defaultGhRunner(args: string[], cwd: string): string {
  return execFileSync('gh', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

export function mapTaskStatusToColumn(status?: string): ProjectColumn {
  const s = String(status || 'backlog').toLowerCase();
  if (s === 'done' || s === 'completed') return 'Done';
  if (s === 'blocked') return 'Blocked';
  if (s === 'in_review' || s === 'pr_open') return 'In Review';
  if (s === 'ready_for_test' || s === 'in_qa') return 'Ready for Test';
  if (s === 'in_progress') return 'In Progress';
  if (s === 'todo' || s === 'pending' || s === 'specification') return 'Todo';
  return 'Backlog';
}

export function mapColumnToTaskStatus(column: string): string {
  const c = String(column || '').trim().toLowerCase();
  if (c === 'done') return 'done';
  if (c === 'blocked') return 'blocked';
  if (c === 'in review') return 'in_review';
  if (c === 'ready for test') return 'ready_for_test';
  if (c === 'in progress') return 'in_progress';
  if (c === 'todo') return 'pending';
  return 'backlog';
}

function extractTaskIdFromTitle(title: string): string | null {
  const m = String(title || '').match(/^\[([A-Za-z0-9._-]+)\]/);
  return m ? m[1] : null;
}

function formatDetailedTaskBody(task: SuperboardTask, demandId: string): string {
  const lines: string[] = [
    `**Demanda:** \`${demandId}\``,
    `**Task ID:** \`${task.id}\``,
    '',
    '### Descrição',
    task.description || task.title,
  ];
  if (Array.isArray(task.acceptance_criteria) && task.acceptance_criteria.length > 0) {
    lines.push('', '### Critérios de aceite');
    for (const ac of task.acceptance_criteria) lines.push(`- [ ] ${ac}`);
  }
  if (Array.isArray(task.files_scope) && task.files_scope.length > 0) {
    lines.push('', '### Escopo de arquivos (`files_scope`)');
    for (const f of task.files_scope) lines.push(`- \`${f}\``);
  }
  if (Array.isArray(task.depends_on) && task.depends_on.length > 0) {
    lines.push('', `**Dependências:** ${task.depends_on.join(', ')}`);
  }
  return lines.join('\n');
}

function getFlagValue(args: string[], name: string): string | null {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name) return args[i + 1] ?? null;
    if (args[i].startsWith(`${name}=`)) return args[i].slice(name.length + 1);
  }
  return null;
}

export function getLinkedGitHubProject(projectRoot: string, outputFolder: string): GitHubProjectMeta | null {
  const statePath = join(projectRoot, outputFolder, 'state.json');
  if (!existsSync(statePath)) return null;
  const state = readJsonSafe<Record<string, unknown>>(statePath);
  const meta = state.github_project as GitHubProjectMeta | undefined;
  if (meta && meta.repo && typeof meta.project_number === 'number') return meta;
  return null;
}

export function bootstrapGitHubProject(
  projectRoot: string,
  options: {
    outputFolder?: string;
    demandId?: string;
    repoName?: string;
    owner?: string;
    visibility?: 'private' | 'public';
    createRepo?: boolean;
    dryRun?: boolean;
    ghRunner?: GhRunner;
  } = {}
): {
  ok: boolean;
  is_new_repo: boolean;
  needs_repo_prompt: boolean;
  repo: string;
  project_number: number | null;
  columns: string[];
  tasks_registered: number;
  message: string;
} {
  const gh = options.ghRunner ?? defaultGhRunner;
  const outputFolder = options.outputFolder ?? '.specman';
  const statePath = join(projectRoot, outputFolder, 'state.json');
  const state = existsSync(statePath) ? readJsonSafe<Record<string, unknown>>(statePath) : {};
  const demandId = options.demandId || String(state.active_demand || '');
  const detectedRepo = options.repoName || detectGitHubRepo(projectRoot);
  const linkedEarly = getLinkedGitHubProject(projectRoot, outputFolder);
  const isNewRepo = !detectedRepo && !linkedEarly;

  if (isNewRepo && !options.createRepo) {
    return {
      ok: true,
      is_new_repo: true,
      needs_repo_prompt: true,
      repo: '',
      project_number: null,
      columns: [...PROJECT_COLUMNS],
      tasks_registered: 0,
      message: 'Projeto novo sem repositório GitHub remoto. Pergunte ao usuário se deseja criar um repo novo e o Project com as 7 colunas.',
    };
  }

  const projectSlug = String(state.project || 'specman-project')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'specman-project';
  const owner = options.owner || (detectedRepo ? detectedRepo.split('/')[0] : '@me');
  const targetRepo = detectedRepo || linkedEarly?.repo || `${owner}/${projectSlug}`;
  const visibility = options.visibility ?? 'private';

  if (options.dryRun) {
    return {
      ok: true,
      is_new_repo: isNewRepo,
      needs_repo_prompt: false,
      repo: targetRepo,
      project_number: null,
      columns: [...PROJECT_COLUMNS],
      tasks_registered: 0,
      message: `[dry-run] Criaria/vincularia repo ${targetRepo} e Project com colunas: ${PROJECT_COLUMNS.join(', ')}`,
    };
  }

  if (isNewRepo && options.createRepo) {
    gh(['repo', 'create', targetRepo, `--${visibility}`, '--source=.', '--remote=origin'], projectRoot);
  }

  const projectTitle = `${projectSlug} — SpecMan`;
  const linked = getLinkedGitHubProject(projectRoot, outputFolder);
  let projectNumber: number | null = null;
  let projectId = '';
  let reusedProject = false;

  if (linked && linked.repo === targetRepo) {
    projectNumber = linked.project_number;
    projectId = linked.project_id ?? '';
    reusedProject = true;
  } else {
    // Reusa Project existente com o mesmo título antes de criar outro.
    try {
      const listRaw = gh(['project', 'list', '--owner', owner, '--format', 'json', '--limit', '100'], projectRoot);
      const listed = parseJsonSafe<{ projects?: Array<{ number: number; id?: string; title: string }> }>(listRaw, {});
      const found = (listed.projects ?? []).find((pr) => pr.title === projectTitle);
      if (found) {
        projectNumber = found.number;
        projectId = found.id ?? '';
        reusedProject = true;
      }
    } catch { /* segue para criação */ }
  }
  if (!projectNumber) {
    const createdProjRaw = gh(
      ['project', 'create', '--owner', owner, '--title', projectTitle, '--format', 'json'],
      projectRoot
    );
    const createdProj = parseJsonSafe<{ number?: number; id?: string }>(createdProjRaw, {});
    projectNumber = Number(createdProj.number ?? 1);
    projectId = createdProj.id ?? '';
  }
  if (!projectId) {
    try {
      const viewRaw = gh(['project', 'view', String(projectNumber), '--owner', owner, '--format', 'json'], projectRoot);
      projectId = parseJsonSafe<{ id?: string }>(viewRaw, {}).id ?? '';
    } catch { /* status será definido quando o ID estiver disponível */ }
  }

  const statusField = ensureStatusField(gh, projectRoot, projectNumber, owner);

  // Issues/cards idempotentes: reusa por [taskId] no título.
  let tasksRegistered = 0;
  let tasksReused = 0;
  const backlogPath = demandId ? join(resolveDemandDir(projectRoot, outputFolder, demandId), 'backlog.json') : '';
  if (backlogPath && existsSync(backlogPath)) {
    const backlog = readJsonSafe<{ epics?: Array<{ id: string; stories?: Array<{ id: string; tasks?: SuperboardTask[] }> }> }>(backlogPath);
    const ordered = topoSortTasks(flattenBacklogTasks(backlog));
    const existingIssues = new Map<string, string>();
    try {
      const issuesRaw = gh(['issue', 'list', '--repo', targetRepo, '--state', 'all', '--limit', '1000', '--json', 'title,url'], projectRoot);
      for (const issue of parseJsonSafe<Array<{ title: string; url: string }>>(issuesRaw, [])) {
        const tid = extractTaskIdFromTitle(issue.title);
        if (tid && issue.url) existingIssues.set(tid, issue.url);
      }
    } catch { /* sem listagem, criação segue e o título [taskId] evita ambiguidade */ }
    const existingItems = new Map<string, ProjectItemRemote>();
    try {
      for (const item of listProjectItems(gh, projectRoot, projectNumber, owner)) {
        const tid = extractTaskIdFromTitle(item.title);
        if (tid) existingItems.set(tid, item);
      }
    } catch { /* idem */ }

    for (const task of ordered) {
      const title = `[${task.id}] ${task.title}`;
      const col = mapTaskStatusToColumn(task.status);
      let issueUrl = existingIssues.get(task.id) ?? '';
      if (!issueUrl) {
        issueUrl = gh(
          ['issue', 'create', '--repo', targetRepo, '--title', title, '--body', formatDetailedTaskBody(task, demandId)],
          projectRoot
        );
        tasksRegistered += 1;
      } else {
        tasksReused += 1;
      }
      let item = existingItems.get(task.id);
      if (!item && issueUrl) {
        const addedRaw = gh(
          ['project', 'item-add', String(projectNumber), '--owner', owner, '--url', issueUrl, '--format', 'json'],
          projectRoot
        );
        const added = parseJsonSafe<{ id?: string }>(addedRaw, {});
        item = { id: added.id ?? '', title, status: '' };
      }
      if (item?.id) {
        try { setItemStatus(gh, projectRoot, { projectId, itemId: item.id, field: statusField, column: col }); } catch { /* card existe; status pode ser ajustado via sync-task */ }
      }
      if (issueUrl) task.external_id = issueUrl;
    }
    writeJsonAtomic(backlogPath, backlog);
  }

  if (existsSync(statePath)) {
    state.github_project = {
      repo: targetRepo,
      project_number: projectNumber,
      project_id: projectId || undefined,
      project_title: projectTitle,
      owner,
      columns: [...PROJECT_COLUMNS],
      status_field: statusField.name,
      linked_at: linked?.linked_at ?? new Date().toISOString(),
    } satisfies GitHubProjectMeta;
    writeJsonAtomic(statePath, state);
  }

  return {
    ok: true,
    is_new_repo: isNewRepo,
    needs_repo_prompt: false,
    repo: targetRepo,
    project_number: projectNumber,
    columns: [...PROJECT_COLUMNS],
    tasks_registered: tasksRegistered,
    message: `GitHub Project #${projectNumber} ${reusedProject ? 'reusado' : 'criado'} e vinculado (${tasksRegistered} tasks novas, ${tasksReused} reusadas, campo "${statusField.name}").`,
  };
}

export function pullGitHubProjectStatus(
  projectRoot: string,
  options: { outputFolder?: string; demandId?: string; ghRunner?: GhRunner } = {}
): {
  ok: boolean;
  offline: boolean;
  updated_tasks: Array<{ id: string; from: string; to: string }>;
  error?: string;
} {
  const outputFolder = options.outputFolder ?? '.specman';
  const meta = getLinkedGitHubProject(projectRoot, outputFolder);
  if (!meta) {
    return { ok: true, offline: false, updated_tasks: [] };
  }
  const statePath = join(projectRoot, outputFolder, 'state.json');
  const state = existsSync(statePath) ? readJsonSafe<Record<string, unknown>>(statePath) : {};
  const demandId = options.demandId || String(state.active_demand || '');
  const backlogPath = demandId ? join(resolveDemandDir(projectRoot, outputFolder, demandId), 'backlog.json') : '';
  if (!backlogPath || !existsSync(backlogPath)) {
    return { ok: true, offline: false, updated_tasks: [] };
  }

  const gh = options.ghRunner ?? defaultGhRunner;
  try {
    const raw = gh(
      ['project', 'item-list', String(meta.project_number), '--owner', meta.owner, '--format', 'json'],
      projectRoot
    );
    const parsed = JSON.parse(raw) as { items?: ProjectItemRemote[] };
    const remoteByTaskId = new Map<string, string>();
    for (const item of parsed.items ?? []) {
      const tid = extractTaskIdFromTitle(item.title);
      if (tid && item.status) {
        remoteByTaskId.set(tid, mapColumnToTaskStatus(item.status));
      }
    }

    const backlog = readJsonSafe<{ epics?: Array<{ stories?: Array<{ tasks?: Array<Record<string, unknown>> }> }> }>(backlogPath);
    const updated: Array<{ id: string; from: string; to: string }> = [];
    for (const epic of backlog.epics ?? []) {
      for (const story of epic.stories ?? []) {
        for (const task of story.tasks ?? []) {
          const tid = String(task.id ?? '');
          const nextStatus = remoteByTaskId.get(tid);
          const prevStatus = String(task.status ?? 'backlog');
          if (nextStatus && nextStatus !== prevStatus) {
            task.status = nextStatus;
            updated.push({ id: tid, from: prevStatus, to: nextStatus });
          }
        }
      }
    }

    if (updated.length > 0) {
      writeJsonAtomic(backlogPath, backlog);
    }
    return { ok: true, offline: false, updated_tasks: updated };
  } catch (err) {
    return {
      ok: true,
      offline: true,
      updated_tasks: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function syncTaskCardStatus(
  projectRoot: string,
  taskId: string,
  newStatus: string,
  options: { outputFolder?: string; demandId?: string; ghRunner?: GhRunner } = {}
): { ok: boolean; synced: boolean; column: ProjectColumn; error?: string } {
  const column = mapTaskStatusToColumn(newStatus);
  const outputFolder = options.outputFolder ?? '.specman';
  const meta = getLinkedGitHubProject(projectRoot, outputFolder);
  if (!meta) {
    return { ok: true, synced: false, column };
  }

  const gh = options.ghRunner ?? defaultGhRunner;
  try {
    const raw = gh(
      ['project', 'item-list', String(meta.project_number), '--owner', meta.owner, '--format', 'json'],
      projectRoot
    );
    const parsed = JSON.parse(raw) as { items?: ProjectItemRemote[] };
    const found = (parsed.items ?? []).find((item) => extractTaskIdFromTitle(item.title) === taskId);
    if (!found) {
      return { ok: true, synced: false, column, error: `Card para task ${taskId} não encontrado no Project #${meta.project_number}.` };
    }

    const field = ensureStatusField(gh, projectRoot, meta.project_number, meta.owner);
    let projectId = meta.project_id ?? '';
    if (!projectId) {
      const viewRaw = gh(['project', 'view', String(meta.project_number), '--owner', meta.owner, '--format', 'json'], projectRoot);
      projectId = parseJsonSafe<{ id?: string }>(viewRaw, {}).id ?? '';
    }
    const edited = setItemStatus(gh, projectRoot, { projectId, itemId: found.id, field, column });
    if (!edited) {
      return { ok: true, synced: false, column, error: `Não foi possível resolver IDs do Project/campo "${field.name}" para mover o card.` };
    }

    const statePath = join(projectRoot, outputFolder, 'state.json');
    const state = existsSync(statePath) ? readJsonSafe<Record<string, unknown>>(statePath) : {};
    const demandId = options.demandId || String(state.active_demand || '');
    const backlogPath = demandId ? join(resolveDemandDir(projectRoot, outputFolder, demandId), 'backlog.json') : '';
    if (backlogPath && existsSync(backlogPath)) {
      const backlog = JSON.parse(readFileSync(backlogPath, 'utf8')) as {
        epics?: Array<{ stories?: Array<{ tasks?: Array<Record<string, unknown>> }> }>;
      };
      for (const epic of backlog.epics ?? []) {
        for (const story of epic.stories ?? []) {
          for (const task of story.tasks ?? []) {
            if (task.id === taskId) task.status = newStatus;
          }
        }
      }
      writeJsonAtomic(backlogPath, backlog);
    }

    return { ok: true, synced: true, column };
  } catch (err) {
    return {
      ok: true,
      synced: false,
      column,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function askYesNo(promptText: string): Promise<boolean> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return false;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await new Promise<string>((res) => rl.question(promptText, res));
    return /^s(im)?|y(es)?$/i.test(answer.trim());
  } finally {
    rl.close();
  }
}

export default async function githubProject(args: string[] = []): Promise<void> {
  const cwd = resolve(process.cwd());
  const jsonMode = args.includes('--json');
  const sub = args.find((a) => !a.startsWith('--')) || 'status';
  const existing = checkExistingInstallation(cwd);
  const outputFolder = String((existing?.state as Record<string, unknown> | undefined)?.output_folder || '.specman');

  if (sub === 'status') {
    const meta = getLinkedGitHubProject(cwd, outputFolder);
    const repo = detectGitHubRepo(cwd);
    if (jsonMode) {
      console.log(JSON.stringify({ ok: true, repo, linked: Boolean(meta), project: meta }, null, 2));
      return;
    }
    console.log(chalk.cyan.bold('\n  GitHub & Projects'));
    console.log(`  Repo detectado: ${repo || '(nenhum — projeto novo)'}`);
    console.log(`  Project vinculado: ${meta ? `#${meta.project_number} (${meta.project_title})` : '(não vinculado)'}\n`);
    return;
  }

  if (sub === 'bootstrap') {
    let createRepo = args.includes('--create-repo') || args.includes('--yes');
    if (!detectGitHubRepo(cwd) && !createRepo && !args.includes('--dry-run')) {
      createRepo = await askYesNo('\n  Projeto novo sem repo remoto. Criar repo novo no GitHub + Project com 7 colunas? (s/N): ');
    }
    const res = bootstrapGitHubProject(cwd, {
      outputFolder,
      repoName: getFlagValue(args, '--repo') ?? undefined,
      owner: getFlagValue(args, '--owner') ?? undefined,
      visibility: args.includes('--public') ? 'public' : 'private',
      createRepo,
      dryRun: args.includes('--dry-run'),
    });
    if (jsonMode) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    console.log(chalk.green(`\n  ✓ ${res.message}\n`));
    return;
  }

  if (sub === 'pull') {
    const res = pullGitHubProjectStatus(cwd, { outputFolder });
    if (jsonMode) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    if (res.offline) console.log(chalk.yellow('\n  ⚠ Offline / gh indisponível — mantendo status locais.\n'));
    else console.log(chalk.green(`\n  ✓ Pull concluído (${res.updated_tasks.length} tasks atualizadas).\n`));
    return;
  }

  if (sub === 'sync-task') {
    const positional = args.filter((a) => !a.startsWith('--'));
    const taskId = positional[1];
    const nextStatus = positional[2];
    if (!taskId || !nextStatus) {
      console.error(chalk.red('\n  Uso: specman github sync-task <taskId> <status>\n'));
      process.exit(1);
    }
    const res = syncTaskCardStatus(cwd, taskId, nextStatus, { outputFolder });
    if (jsonMode) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    console.log(res.synced
      ? chalk.green(`\n  ✓ Task ${taskId} movida para "${res.column}" no GitHub Project.\n`)
      : chalk.yellow(`\n  ⚠ Task ${taskId} não sincronizada remotamente (${res.error || 'sem Project vinculado'}).\n`));
    return;
  }

  console.error(chalk.red(`\n  Subcomando desconhecido: "${sub}". Use: status | bootstrap | pull | sync-task.\n`));
  process.exit(1);
}
