import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { commandExists } from '../installer/detector.js';
import { loadProjectConfig, updateTomlKey } from '../utils/config-loader.js';
import { readJsonSafe, writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';
import { hasGateApproval, readGatesLog } from '../validator/diff-checks.js';

function getFlagValue(args, names) {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    for (const name of names) {
      if (arg === name) return args[i + 1] ?? null;
      if (arg.startsWith(`${name}=`)) return arg.slice(name.length + 1);
    }
  }
  return null;
}

export function detectGitHubRepo(projectRoot) {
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

export function flattenBacklogTasks(backlog) {
  const tasks = [];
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

export function topoSortTasks(tasks = []) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const visited = new Set();
  const ordered = [];

  function visit(id) {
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

export function extractAcceptanceCriteria(requirementsMd = '', specRefs = []) {
  if (!requirementsMd || !specRefs?.length) return [];
  const lines = String(requirementsMd).replace(/\r\n/g, '\n').split('\n');
  const found = [];
  for (const ref of specRefs) {
    const line = lines.find((l) => l.includes(ref));
    if (line) found.push(line.trim());
    else found.push(`- [ ] ${ref}`);
  }
  return found;
}

export function deriveSuperboardLabels(task, demandType = 'feature') {
  const labels = ['specman'];
  if (demandType === 'bugfix' || demandType === 'hotfix') labels.push('bug');
  else if (task.specialty === 'qa') labels.push('qa');
  else labels.push('feature');

  if (task.specialty) labels.push(String(task.specialty).toLowerCase());
  return [...new Set(labels)];
}

export function buildIssuePayload(task, { demandId, demandType = 'feature', requirementsMd = '', resolvedIssueMap = {} } = {}) {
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

function defaultGhRunner(args, cwd) {
  return execFileSync('gh', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

export function setupSuperboard(projectRoot, options = {}) {
  const { dryRun = false, projectNumber = null, repo: explicitRepo = null, autoMerge = false } = options;
  const existing = checkExistingInstallation(projectRoot);
  const outputFolder = existing.installed ? (existing.state.output_folder || '.specman') : '.specman';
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
    ok: true,
    action: 'setup',
    dryRun,
    repo: detectedRepo,
    guardrailsPath: `${outputFolder}/superboard-guardrails.md`,
    prereqs,
    missingPrereqs: Object.entries(prereqs).filter(([, ok]) => !ok).map(([k]) => k),
  };
}

export function pushToSuperboard(projectRoot, options = {}) {
  const {
    dryRun = false,
    force = false,
    projectNumber = null,
    owner = null,
    repo: explicitRepo = null,
    ghRunner = defaultGhRunner,
  } = options;

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    return { ok: false, error: 'O spec-man não está instalado neste projeto.' };
  }
  const demandId = existing.state.active_demand;
  if (!demandId) {
    return { ok: false, error: 'Nenhuma demanda ativa encontrada em .specman/state.json.' };
  }

  const outputFolder = existing.state.output_folder || '.specman';
  const demandDir = join(projectRoot, outputFolder, 'specs', demandId);
  const backlogPath = join(demandDir, 'backlog.json');
  if (!existsSync(backlogPath)) {
    return { ok: false, error: `backlog.json não encontrado em ${outputFolder}/specs/${demandId}/backlog.json.` };
  }

  const gatesLog = readGatesLog(join(demandDir, 'gates-log.jsonl')).entries;
  if (!dryRun && !force && !hasGateApproval(gatesLog, 'plan')) {
    return {
      ok: false,
      error: 'Gate humano "plan" ainda não aprovado. Aprove com "npx @wester.toliveira/spec-man gate approve plan" antes de publicar no super-board (ou use --dry-run).',
    };
  }

  const loadedCfg = loadProjectConfig(projectRoot);
  const sbCfg = loadedCfg?.config?.superboard || {};
  const targetRepo = explicitRepo || sbCfg.repo || detectGitHubRepo(projectRoot);
  const targetProject = Number(projectNumber ?? sbCfg.project_number ?? 0);
  const reqPath = join(demandDir, 'requirements.md');
  const requirementsMd = existsSync(reqPath) ? readFileSync(reqPath, 'utf8') : '';

  const backlog = readJsonSafe(backlogPath);
  const flatTasks = topoSortTasks(flattenBacklogTasks(backlog));

  const resolvedIssueMap = {};
  for (const t of flatTasks) {
    if (t.issue_number) resolvedIssueMap[t.id] = t.issue_number;
  }

  const planned = [];
  const created = [];
  const skipped = [];

  for (const task of flatTasks) {
    const payload = buildIssuePayload(task, {
      demandId,
      demandType: existing.state.demand_type || 'feature',
      requirementsMd,
      resolvedIssueMap,
    });

    if (task.external_id || task.issue_number) {
      skipped.push({ taskId: task.id, issueNumber: task.issue_number || task.external_id, reason: 'Já sincronizada' });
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

    // Salva referência no backlog.json original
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
    ok: true,
    action: 'push',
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

export function pullFromSuperboard(projectRoot, options = {}) {
  const { dryRun = false, repo: explicitRepo = null, ghRunner = defaultGhRunner } = options;
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    return { ok: false, error: 'O spec-man não está instalado neste projeto.' };
  }
  const demandId = existing.state.active_demand;
  if (!demandId) {
    return { ok: false, error: 'Nenhuma demanda ativa encontrada em .specman/state.json.' };
  }

  const outputFolder = existing.state.output_folder || '.specman';
  const demandDir = join(projectRoot, outputFolder, 'specs', demandId);
  const backlogPath = join(demandDir, 'backlog.json');
  if (!existsSync(backlogPath)) {
    return { ok: false, error: `backlog.json não encontrado em ${outputFolder}/specs/${demandId}/backlog.json.` };
  }

  const loadedCfg = loadProjectConfig(projectRoot);
  const targetRepo = explicitRepo || loadedCfg?.config?.superboard?.repo || detectGitHubRepo(projectRoot);
  const backlog = readJsonSafe(backlogPath);
  const updated = [];

  for (const epic of backlog.epics ?? []) {
    for (const story of epic.stories ?? []) {
      for (const task of story.tasks ?? []) {
        if (!task.issue_number) continue;
        const viewArgs = ['issue', 'view', String(task.issue_number), '--json', 'state,labels'];
        if (targetRepo) viewArgs.push('--repo', targetRepo);
        const raw = ghRunner(viewArgs, projectRoot);
        const parsed = JSON.parse(raw);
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
    ok: true,
    action: 'pull',
    dryRun,
    demandId,
    updated,
  };
}

export function getSuperboardStatus(projectRoot) {
  const existing = checkExistingInstallation(projectRoot);
  const outputFolder = existing.installed ? (existing.state.output_folder || '.specman') : '.specman';
  const loadedCfg = existing.installed ? loadProjectConfig(projectRoot) : { config: {} };
  const sbCfg = loadedCfg?.config?.superboard || {};

  const prereqs = {
    git: commandExists('git'),
    gh: commandExists('gh'),
    jq: commandExists('jq'),
    python3: commandExists('python3'),
  };

  let synced = 0;
  let localOnly = 0;
  const demandId = existing.installed ? existing.state.active_demand : null;
  if (demandId) {
    const backlogPath = join(projectRoot, outputFolder, 'specs', demandId, 'backlog.json');
    if (existsSync(backlogPath)) {
      const backlog = readJsonSafe(backlogPath);
      for (const t of flattenBacklogTasks(backlog)) {
        if (t.issue_number || t.external_id) synced++;
        else localOnly++;
      }
    }
  }

  return {
    ok: true,
    action: 'status',
    enabled: Boolean(sbCfg.enabled),
    repo: sbCfg.repo || detectGitHubRepo(projectRoot),
    projectNumber: Number(sbCfg.project_number || 0),
    autoMerge: Boolean(sbCfg.auto_merge),
    guardrailsExists: existsSync(join(projectRoot, outputFolder, 'superboard-guardrails.md')),
    prereqs,
    demandId,
    tasks: { synced, localOnly },
  };
}

export default async function superboardCommand(args = []) {
  const sub = args.find((a) => !a.startsWith('-')) || 'status';
  const dryRun = args.includes('--dry-run');
  const force = args.includes('--force');
  const jsonOutput = args.includes('--json');
  const projectNumber = getFlagValue(args, ['--project', '-p']);
  const owner = getFlagValue(args, ['--owner', '-o']);
  const repo = getFlagValue(args, ['--repo', '-r']);
  const projectRoot = resolve(process.cwd());

  let result;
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
    console.error(chalk.red(`\n  ✗ ${result.error}\n`));
    return;
  }

  console.log(chalk.bold(`\n  spec-man ↔ super-board (${result.action}${dryRun ? ' --dry-run' : ''})\n`));
  if (result.action === 'setup') {
    console.log(chalk.green(`  ✓ Guardrails gravados em ${result.guardrailsPath}`));
    if (result.repo) console.log(chalk.gray(`    Repositório detectado: ${result.repo}`));
    if (result.missingPrereqs.length > 0) {
      console.log(chalk.yellow(`  ⚠ Pré-requisitos ausentes no PATH: ${result.missingPrereqs.join(', ')}`));
    }
  } else if (result.action === 'push') {
    console.log(chalk.green(`  ✓ ${dryRun ? `${result.plannedCount} issue(s) planejada(s)` : `${result.created.length} issue(s) criada(s)`} · ${result.skipped.length} já sincronizada(s)`));
  } else if (result.action === 'pull') {
    console.log(chalk.green(`  ✓ ${result.updated.length} task(s) atualizada(s) no backlog.json e tasks.md`));
  } else {
    console.log(`  Ativo: ${result.enabled ? chalk.green('sim') : chalk.gray('não')} · Repo: ${result.repo || '(não detectado)'} · Projeto #${result.projectNumber || '?'}`);
    console.log(`  Tasks sincronizadas: ${chalk.green(result.tasks.synced)} · Apenas locais: ${chalk.yellow(result.tasks.localOnly)}`);
  }
  console.log('');
}
