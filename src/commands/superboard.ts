import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { commandExists } from '../installer/detector.js';
import { loadProjectConfig, updateTomlKey } from '../utils/config-loader.js';
import { readJsonSafe, writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';
import { resolveDemandDir, resolveDemandRelativePath } from '../utils/demand-paths.js';
import { hasGateApproval, readGatesLog } from '../validator/diff-checks.js';

export type GhRunner = (args: string[], cwd: string) => string;

export interface SuperboardTask {
  id: string;
  title: string;
  description?: string;
  specialty?: string;
  depends_on?: string[];
  files_scope?: string[];
  spec_refs?: string[];
  acceptance_criteria?: string[];
  status?: string;
  external_id?: string;
  issue_number?: number | null;
  issue_url?: string;
  subtasks?: Array<{ id: string; title: string; done?: boolean; status?: string }>;
  _epicId?: string;
  _storyId?: string;
}

interface BacklogLike {
  epics?: Array<{
    id: string;
    stories?: Array<{
      id: string;
      tasks?: SuperboardTask[];
    }>;
  }>;
}

function getFlagValue(args: string[], names: string[]): string | null {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    for (const name of names) {
      if (arg === name) return args[i + 1] ?? null;
      if (arg.startsWith(`${name}=`)) return arg.slice(name.length + 1);
    }
  }
  return null;
}

export function detectGitHubRepo(projectRoot: string): string {
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const match = url.match(/github\.com[:/]([^/]+\/[^/.]+)(?:\.git)?$/i);
    return match ? match[1] : '';
  } catch {
    return '';
  }
}

export function flattenBacklogTasks(backlog: BacklogLike | null | undefined): SuperboardTask[] {
  const tasks: SuperboardTask[] = [];
  for (const epic of backlog?.epics ?? []) {
    for (const story of epic.stories ?? []) {
      for (const task of story.tasks ?? []) {
        tasks.push({
          ...task,
          _epicId: epic.id,
          _storyId: story.id,
        });
      }
    }
  }
  return tasks;
}

export function topoSortTasks(tasks: SuperboardTask[] = []): SuperboardTask[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const visited = new Set<string>();
  const ordered: SuperboardTask[] = [];

  function visit(id: string): void {
    if (visited.has(id)) return;
    visited.add(id);
    const t = byId.get(id);
    if (!t) return;
    for (const dep of t.depends_on ?? []) {
      if (byId.has(dep)) visit(dep);
    }
    ordered.push(t);
  }

  for (const t of tasks) visit(t.id);
  return ordered;
}

export function extractAcceptanceCriteria(requirementsMd = '', specRefs: string[] = []): string[] {
  if (!requirementsMd || !specRefs?.length) return [];
  const lines = String(requirementsMd).replace(/\r\n/g, '\n').split('\n');
  const found: string[] = [];
  for (const ref of specRefs) {
    const line = lines.find((l) => l.includes(ref));
    if (line) found.push(line.trim());
    else found.push(`- [ ] ${ref}`);
  }
  return found;
}

export function deriveSuperboardLabels(task: SuperboardTask, demandType = 'feature'): string[] {
  const labels = ['specman'];
  if (demandType === 'bugfix' || demandType === 'hotfix') labels.push('bug');
  else if (task.specialty === 'qa') labels.push('qa');
  else labels.push('feature');

  if (task.specialty) labels.push(String(task.specialty).toLowerCase());
  return [...new Set(labels)];
}

export function buildIssuePayload(
  task: SuperboardTask,
  {
    demandId,
    demandType = 'feature',
    requirementsMd = '',
    resolvedIssueMap = {},
  }: {
    demandId: string;
    demandType?: string;
    requirementsMd?: string;
    resolvedIssueMap?: Record<string, string | number>;
  }
) {
  const title = `[${task.id}] ${task.title}`;
  const labels = deriveSuperboardLabels(task, demandType);
  const blockedLines = (task.depends_on ?? []).map((depId) => {
    const num = resolvedIssueMap[depId];
    return num ? `Blocked by #${num}` : `Blocked by ${depId}`;
  });
  const acLines = extractAcceptanceCriteria(requirementsMd, task.spec_refs ?? []);
  const scopeLines = (task.files_scope ?? []).map((s) => `- \`${s}\``);
  const subtaskLines = (task.subtasks ?? []).map((st) => {
    const mark = st.status === 'done' || st.done ? 'x' : ' ';
    return `- [${mark}] ${st.id} ${st.title}`;
  });

  const body = [
    `> **SpecMan Demand:** \`${demandId}\` · **Task:** \`${task.id}\` · **Specialty:** \`${task.specialty || 'backend'}\``,
    ...(blockedLines.length > 0 ? ['', ...blockedLines] : []),
    '',
    '## Objetivo',
    task.description || task.title,
    '',
    '## files_scope (Enforcement determinístico)',
    ...(scopeLines.length > 0 ? scopeLines : ['- *(definir files_scope antes de implementar)*']),
    '',
    '## Critérios de Aceite (`spec_refs`)',
    ...(acLines.length > 0 ? acLines : (task.acceptance_criteria ?? []).map((c) => `- [ ] ${c}`)),
    '',
    ...(subtaskLines.length > 0 ? ['## Subtasks', ...subtaskLines, ''] : []),
    '## Guardrails SpecMan (Obrigatório nas lanes `super-qa` e `super-review`)',
    `- [ ] Carregar pilares relevantes de \`.specman/knowledge/*.md\``,
    `- [ ] Executar \`npx @wester.toliveira/spec-man validate --diff --task ${task.id}\``,
    '- [ ] Executar `npx @wester.toliveira/spec-man trace` antes de liberar para Human Review (`gate approve pr_merge`)',
    '',
  ].join('\n');

  return { title, labels, body };
}

function defaultGhRunner(args: string[], cwd: string): string {
  return execFileSync('gh', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

export function setupSuperboard(
  projectRoot: string,
  options: { dryRun?: boolean; projectNumber?: string | number | null; repo?: string | null; autoMerge?: boolean } = {}
) {
  const { dryRun = false, projectNumber = null, repo: explicitRepo = null, autoMerge = false } = options;
  const existing = checkExistingInstallation(projectRoot);
  const outputFolder = existing.installed ? String(existing.state?.output_folder || '.specman') : '.specman';
  const detectedRepo = explicitRepo || detectGitHubRepo(projectRoot);

  const prereqs = {
    git: commandExists('git'),
    gh: commandExists('gh'),
    jq: commandExists('jq'),
    python3: commandExists('python3'),
  };

  const guardrailsPath = join(projectRoot, outputFolder, 'superboard-guardrails.md');
  const guardrailsContent = [
    '# SpecMan ↔ EricTechPro/super-board — Guardrails e Onboarding',
    '',
    '## 1. Pré-requisitos (1 vez na máquina)',
    '```bash',
    'gh auth login',
    'gh auth refresh -s project,read:project,repo',
    'curl -fsSL https://raw.githubusercontent.com/EricTechPro/super-board/main/get.sh | bash',
    '```',
    '',
    '## 2. Onboarding do Quadro Kanban (1 vez por repositório)',
    'No seu harness (Claude Code / OpenBot), execute:',
    '```text',
    '/super-board onboard',
    '```',
    '',
    '## 3. Verificação obrigatória nas lanes `super-qa` e `super-review`',
    'Configure os comandos de verificação para rodar os guardrails determinísticos do SpecMan:',
    '```bash',
    'npx @wester.toliveira/spec-man validate --diff --task <Txx>',
    'npx @wester.toliveira/spec-man trace',
    '```',
    '',
    '## 4. Fluxo diário',
    '1. Aprove o plano no SpecMan: `npx @wester.toliveira/spec-man gate approve plan`',
    '2. Publique as tasks na coluna `Ready`: `npx @wester.toliveira/spec-man superboard push`',
    '3. Inicie o quadro autônomo: `/super-board run`',
    `4. Merge gate: \`auto_merge = ${Boolean(autoMerge)}\` (${autoMerge ? 'squash-merge automático após super-review + validate --diff' : 'para em In Review para Human Review / gate approve pr_merge'})`,
    '5. Sincronize de volta para `.specman/`: `npx @wester.toliveira/spec-man superboard pull`',
    '',
  ].join('\n');

  if (!dryRun) {
    mkdirSync(dirname(guardrailsPath), { recursive: true });
    writeFileSync(guardrailsPath, guardrailsContent, 'utf8');

    const configPath = join(projectRoot, '.specman', 'config.toml');
    if (existsSync(configPath)) {
      let cfg = readFileSync(configPath, 'utf8');
      if (!/^\[superboard\]/m.test(cfg)) {
        cfg = `${cfg.trimEnd()}\n\n[superboard]\nenabled = true\nrepo = "${detectedRepo}"\nproject_number = ${Number(projectNumber) || 0}\nready_column = "Ready"\nauto_merge = ${Boolean(autoMerge)}\n`;
      } else {
        cfg = updateTomlKey(cfg, 'superboard', 'enabled', true);
        if (detectedRepo) cfg = updateTomlKey(cfg, 'superboard', 'repo', detectedRepo);
        if (projectNumber !== null) cfg = updateTomlKey(cfg, 'superboard', 'project_number', Number(projectNumber) || 0);
        cfg = updateTomlKey(cfg, 'superboard', 'auto_merge', Boolean(autoMerge));
      }
      writeFileAtomic(configPath, cfg);
    }
  }

  return {
    ok: true as const,
    action: 'setup' as const,
    dryRun,
    repo: detectedRepo,
    guardrailsPath: `${outputFolder}/superboard-guardrails.md`,
    prereqs,
    missingPrereqs: Object.entries(prereqs).filter(([, ok]) => !ok).map(([k]) => k),
  };
}

export function pushToSuperboard(
  projectRoot: string,
  options: {
    dryRun?: boolean;
    force?: boolean;
    projectNumber?: string | number | null;
    owner?: string | null;
    repo?: string | null;
    ghRunner?: GhRunner;
  } = {}
) {
  const {
    dryRun = false,
    force = false,
    projectNumber = null,
    owner = null,
    repo: explicitRepo = null,
    ghRunner = defaultGhRunner,
  } = options;

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    return { ok: false as const, error: 'O spec-man não está instalado neste projeto.' };
  }
  const demandId = typeof existing.state.active_demand === 'string' ? existing.state.active_demand : null;
  if (!demandId) {
    return { ok: false as const, error: 'Nenhuma demanda ativa encontrada em .specman/state.json.' };
  }

  const outputFolder = String(existing.state.output_folder || '.specman');
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const backlogPath = join(demandDir, 'backlog.json');
  if (!existsSync(backlogPath)) {
    return { ok: false as const, error: `backlog.json não encontrado em ${resolveDemandRelativePath(projectRoot, outputFolder, demandId)}/backlog.json.` };
  }

  const gatesLog = readGatesLog(join(demandDir, 'gates-log.jsonl')).entries;
  if (!dryRun && !force && !hasGateApproval(gatesLog, 'plan')) {
    return {
      ok: false as const,
      error: 'Gate humano "plan" ainda não aprovado. Aprove com "npx @wester.toliveira/spec-man gate approve plan" antes de publicar no super-board (ou use --dry-run).',
    };
  }

  const loadedCfg = loadProjectConfig(projectRoot);
  const sbCfg = (loadedCfg?.config?.superboard ?? {}) as Record<string, unknown>;
  const targetRepo = explicitRepo || String(sbCfg.repo || '') || detectGitHubRepo(projectRoot);
  const targetProject = Number(projectNumber ?? sbCfg.project_number ?? 0);
  const reqPath = join(demandDir, 'requirements.md');
  const requirementsMd = existsSync(reqPath) ? readFileSync(reqPath, 'utf8') : '';

  const backlog = readJsonSafe<BacklogLike>(backlogPath);
  const flatTasks = topoSortTasks(flattenBacklogTasks(backlog));

  const resolvedIssueMap: Record<string, string | number> = {};
  for (const t of flatTasks) {
    if (t.issue_number) resolvedIssueMap[t.id] = t.issue_number;
  }

  const planned: Array<{ taskId: string; title: string; labels: string[]; depends_on: string[]; body: string }> = [];
  const created: Array<{ taskId: string; issueNumber: number | null; url: string }> = [];
  const skipped: Array<{ taskId: string; issueNumber: string | number; reason: string }> = [];

  for (const task of flatTasks) {
    const payload = buildIssuePayload(task, {
      demandId,
      demandType: String(existing.state.demand_type || 'feature'),
      requirementsMd,
      resolvedIssueMap,
    });

    if (task.external_id || task.issue_number) {
      skipped.push({ taskId: task.id, issueNumber: task.issue_number || task.external_id || '', reason: 'Já sincronizada' });
      continue;
    }

    planned.push({ taskId: task.id, title: payload.title, labels: payload.labels, depends_on: task.depends_on ?? [], body: payload.body });

    if (dryRun) {
      resolvedIssueMap[task.id] = `DRY-${task.id}`;
      continue;
    }

    const ghArgs = ['issue', 'create', '--title', payload.title, '--body', payload.body];
    if (targetRepo) ghArgs.push('--repo', targetRepo);
    for (const lbl of payload.labels) ghArgs.push('--label', lbl);

    const url = ghRunner(ghArgs, projectRoot);
    const numMatch = url.match(/\/issues\/(\d+)/);
    const issueNumber = numMatch ? Number(numMatch[1]) : null;
    if (issueNumber) resolvedIssueMap[task.id] = issueNumber;

    if (targetProject > 0 && url) {
      const projArgs = ['project', 'item-add', String(targetProject), '--url', url];
      if (owner) projArgs.push('--owner', owner);
      else if (targetRepo.includes('/')) projArgs.push('--owner', targetRepo.split('/')[0]);
      try {
        ghRunner(projArgs, projectRoot);
      } catch {
        // Não bloqueia se o item-add exigir configuração manual de projeto
      }
    }

    for (const epic of backlog.epics ?? []) {
      for (const story of epic.stories ?? []) {
        for (const t of story.tasks ?? []) {
          if (t.id === task.id) {
            t.external_id = issueNumber ? `#${issueNumber}` : url;
            t.issue_number = issueNumber;
            t.issue_url = url;
          }
        }
      }
    }

    created.push({ taskId: task.id, issueNumber, url });
  }

  if (!dryRun && created.length > 0) {
    writeJsonAtomic(backlogPath, backlog);
  }

  return {
    ok: true as const,
    action: 'push' as const,
    dryRun,
    demandId,
    repo: targetRepo,
    projectNumber: targetProject,
    plannedCount: planned.length,
    created,
    skipped,
    planned: dryRun ? planned : undefined,
  };
}

export function pullFromSuperboard(
  projectRoot: string,
  options: { dryRun?: boolean; repo?: string | null; ghRunner?: GhRunner } = {}
) {
  const { dryRun = false, repo: explicitRepo = null, ghRunner = defaultGhRunner } = options;
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    return { ok: false as const, error: 'O spec-man não está instalado neste projeto.' };
  }
  const demandId = typeof existing.state.active_demand === 'string' ? existing.state.active_demand : null;
  if (!demandId) {
    return { ok: false as const, error: 'Nenhuma demanda ativa encontrada em .specman/state.json.' };
  }

  const outputFolder = String(existing.state.output_folder || '.specman');
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const backlogPath = join(demandDir, 'backlog.json');
  if (!existsSync(backlogPath)) {
    return { ok: false as const, error: `backlog.json não encontrado em ${resolveDemandRelativePath(projectRoot, outputFolder, demandId)}/backlog.json.` };
  }

  const loadedCfg = loadProjectConfig(projectRoot);
  const sbCfg = (loadedCfg?.config?.superboard ?? {}) as Record<string, unknown>;
  const targetRepo = explicitRepo || String(sbCfg.repo || '') || detectGitHubRepo(projectRoot);
  const backlog = readJsonSafe<BacklogLike>(backlogPath);
  const updated: Array<{ taskId: string; issueNumber: number; from: string | undefined; to: string }> = [];

  for (const epic of backlog.epics ?? []) {
    for (const story of epic.stories ?? []) {
      for (const task of story.tasks ?? []) {
        if (!task.issue_number) continue;
        const viewArgs = ['issue', 'view', String(task.issue_number), '--json', 'state,labels'];
        if (targetRepo) viewArgs.push('--repo', targetRepo);
        const raw = ghRunner(viewArgs, projectRoot);
        const parsed = JSON.parse(raw) as { state?: string };
        const nextStatus = String(parsed.state || '').toUpperCase() === 'CLOSED' ? 'done' : (task.status || 'in_progress');
        if (nextStatus !== task.status) {
          updated.push({ taskId: task.id, issueNumber: task.issue_number, from: task.status, to: nextStatus });
          task.status = nextStatus;
        }
      }
    }
  }

  if (!dryRun && updated.length > 0) {
    writeJsonAtomic(backlogPath, backlog);
    const tasksMdPath = join(demandDir, 'tasks.md');
    if (existsSync(tasksMdPath)) {
      let tasksMd = readFileSync(tasksMdPath, 'utf8');
      for (const u of updated) {
        if (u.to === 'done') {
          tasksMd = tasksMd.replace(new RegExp(`(- \\[ \\])(\\s*\\*{0,2}${u.taskId}\\b)`, 'g'), '- [x]$2');
        }
      }
      writeFileSync(tasksMdPath, tasksMd, 'utf8');
    }
  }

  return {
    ok: true as const,
    action: 'pull' as const,
    dryRun,
    demandId,
    updated,
  };
}

export function getSuperboardStatus(projectRoot: string) {
  const existing = checkExistingInstallation(projectRoot);
  const outputFolder = existing.installed ? String(existing.state?.output_folder || '.specman') : '.specman';
  const loadedCfg = existing.installed ? loadProjectConfig(projectRoot) : null;
  const sbCfg = (loadedCfg?.config?.superboard ?? {}) as Record<string, unknown>;

  const prereqs = {
    git: commandExists('git'),
    gh: commandExists('gh'),
    jq: commandExists('jq'),
    python3: commandExists('python3'),
  };

  let synced = 0;
  let localOnly = 0;
  const demandId = existing.installed && typeof existing.state?.active_demand === 'string'
    ? existing.state.active_demand
    : null;
  if (demandId) {
    const backlogPath = join(projectRoot, outputFolder, 'specs', demandId, 'backlog.json');
    if (existsSync(backlogPath)) {
      const backlog = readJsonSafe<BacklogLike>(backlogPath);
      for (const t of flattenBacklogTasks(backlog)) {
        if (t.issue_number || t.external_id) synced++;
        else localOnly++;
      }
    }
  }

  return {
    ok: true as const,
    action: 'status' as const,
    enabled: Boolean(sbCfg.enabled),
    repo: String(sbCfg.repo || '') || detectGitHubRepo(projectRoot),
    projectNumber: Number(sbCfg.project_number || 0),
    autoMerge: Boolean(sbCfg.auto_merge),
    guardrailsExists: existsSync(join(projectRoot, outputFolder, 'superboard-guardrails.md')),
    prereqs,
    demandId,
    tasks: { synced, localOnly },
  };
}

export default async function superboardCommand(args: string[] = []): Promise<void> {
  const sub = args.find((a) => !a.startsWith('-')) || 'status';
  const dryRun = args.includes('--dry-run');
  const force = args.includes('--force');
  const jsonOutput = args.includes('--json');
  const projectNumber = getFlagValue(args, ['--project', '-p']);
  const owner = getFlagValue(args, ['--owner', '-o']);
  const repo = getFlagValue(args, ['--repo', '-r']);
  const projectRoot = resolve(process.cwd());

  let result: Record<string, unknown>;
  if (sub === 'setup') {
    result = setupSuperboard(projectRoot, { dryRun, projectNumber, repo });
  } else if (sub === 'push') {
    result = pushToSuperboard(projectRoot, { dryRun, force, projectNumber, owner, repo });
  } else if (sub === 'pull') {
    result = pullFromSuperboard(projectRoot, { dryRun, repo });
  } else if (sub === 'status') {
    result = getSuperboardStatus(projectRoot);
  } else {
    result = { ok: false, error: `Subcomando desconhecido: "${sub}". Use: setup | push | pull | status.` };
  }

  if (!result.ok) process.exitCode = 1;

  if (jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  if (!result.ok) {
    console.error(chalk.red(`\n  ✗ ${String(result.error)}\n`));
    return;
  }

  console.log(chalk.bold(`\n  spec-man ↔ super-board (${String(result.action)}${dryRun ? ' --dry-run' : ''})\n`));
  if (result.action === 'setup') {
    console.log(chalk.green(`  ✓ Guardrails gravados em ${String(result.guardrailsPath)}`));
    if (result.repo) console.log(chalk.gray(`    Repositório detectado: ${String(result.repo)}`));
    const missingPrereqs = (result.missingPrereqs as string[] | undefined) ?? [];
    if (missingPrereqs.length > 0) {
      console.log(chalk.yellow(`  ⚠ Pré-requisitos ausentes no PATH: ${missingPrereqs.join(', ')}`));
    }
  } else if (result.action === 'push') {
    const created = (result.created as unknown[] | undefined) ?? [];
    const skipped = (result.skipped as unknown[] | undefined) ?? [];
    console.log(chalk.green(`  ✓ ${dryRun ? `${String(result.plannedCount)} issue(s) planejada(s)` : `${created.length} issue(s) criada(s)`} · ${skipped.length} já sincronizada(s)`));
  } else if (result.action === 'pull') {
    const updated = (result.updated as unknown[] | undefined) ?? [];
    console.log(chalk.green(`  ✓ ${updated.length} task(s) atualizada(s) no backlog.json e tasks.md`));
  } else {
    const tasks = result.tasks as { synced: number; localOnly: number };
    console.log(`  Ativo: ${result.enabled ? chalk.green('sim') : chalk.gray('não')} · Repo: ${String(result.repo || '(não detectado)')} · Projeto #${String(result.projectNumber || '?')}`);
    console.log(`  Tasks sincronizadas: ${chalk.green(tasks.synced)} · Apenas locais: ${chalk.yellow(tasks.localOnly)}`);
  }
  console.log('');
}
