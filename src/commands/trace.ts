import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { execFileSync } from 'child_process';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe, writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';
import { resolveDemandDir, resolveDemandRelativePath } from '../utils/demand-paths.js';
import { readGatesLog } from '../validator/diff-checks.js';
import type { GateLogEntry, TaskItem } from '../types/specman.js';

interface ParsedReq {
  id: string;
  title: string;
  origin: string | null;
}

interface ParsedAc {
  id: string;
  verified: boolean;
  text: string;
}

interface CommitInfo {
  hash: string;
  short: string;
  date: string;
  subject: string;
}

interface TraceabilityMatrix {
  ok: true;
  demand_id: string;
  branch: string | null;
  generated_at: string;
  summary: {
    req_total: number;
    req_covered: number;
    req_with_origin: number;
    ac_total: number;
    ac_covered: number;
    ac_verified: number;
    ac_coverage_pct: number;
    tasks_total: number;
    tasks_done: number;
    commits_linked: number;
    gates_count: number;
  };
  requirements: Array<{
    id: string;
    title: string;
    origin: string | null;
    covered: boolean;
    tasks: string[];
    ac_count: number;
  }>;
  criteria: Array<{
    id: string;
    text: string;
    verified: boolean;
    tasks: Array<{ id: string; title: string; status: string }>;
    commits: Array<{ short: string; date: string; subject: string }>;
    status: string;
  }>;
  gates: GateLogEntry[];
  written_files: string[];
}

function parseRequirements(reqText: string): { reqs: ParsedReq[]; acs: ParsedAc[] } {
  const reqs = new Map<string, ParsedReq>();
  const acs = new Map<string, ParsedAc>();
  const lines = String(reqText ?? '').replace(/\r\n/g, '\n').split('\n');

  const blocks = String(reqText ?? '').replace(/\r\n/g, '\n').split(/(?=^###\s+)/m);
  for (const block of blocks) {
    const reqMatch = block.match(/\b(REQ-\d+)\b/);
    if (reqMatch && !reqs.has(reqMatch[1])) {
      const firstLine = block.split('\n')[0].replace(/^#+\s*/, '').trim();
      const originMatch = block.match(/(?:Origem|Origin)\s*:\s*\**\s*([^\n]+)/i);
      const origin = originMatch ? originMatch[1].replace(/\*\*/g, '').trim() : null;
      reqs.set(reqMatch[1], { id: reqMatch[1], title: firstLine, origin });
    }
  }
  for (const line of lines) {
    const reqMatches = line.match(/\bREQ-\d+\b/g) ?? [];
    for (const id of reqMatches) {
      if (!reqs.has(id)) {
        const cleanTitle = line.replace(/^#+\s*/, '').trim();
        reqs.set(id, { id, title: cleanTitle, origin: null });
      }
    }
    const acMatch = line.match(/-\s+\[([ xX])\]\s*(?:\*\*)?(AC-\d+\.\d+)(?::)?(?:\*\*)?\s*:?\s*(.*)$/);
    if (acMatch) {
      const verified = acMatch[1].toLowerCase() === 'x';
      const id = acMatch[2];
      const text = acMatch[3].trim();
      acs.set(id, { id, verified, text });
    } else {
      const bareAcs = line.match(/\bAC-\d+\.\d+\b/g) ?? [];
      for (const id of bareAcs) {
        if (!acs.has(id)) acs.set(id, { id, verified: false, text: line.trim() });
      }
    }
  }
  return { reqs: [...reqs.values()], acs: [...acs.values()] };
}

function readGitCommits(projectRoot: string, limit = 200): CommitInfo[] {
  if (!existsSync(join(projectRoot, '.git'))) return [];
  try {
    const out = execFileSync(
      'git',
      ['log', `--max-count=${limit}`, '--date=short', '--format=%H%x1f%h%x1f%ad%x1f%s'],
      { cwd: projectRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    if (!out) return [];
    return out.split('\n').filter(Boolean).map((line) => {
      const [hash, short, date, subject] = line.split('\x1f');
      return { hash, short, date, subject: subject || '' };
    });
  } catch {
    return [];
  }
}

function readCurrentBranch(projectRoot: string): string | null {
  if (!existsSync(join(projectRoot, '.git'))) return null;
  try {
    const out = execFileSync('git', ['branch', '--show-current'], {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return out || null;
  } catch {
    return null;
  }
}

function renderTraceabilityMarkdown(matrix: TraceabilityMatrix): string {
  const s = matrix.summary;
  const lines = [
    `# Matriz de Rastreabilidade — ${matrix.demand_id}`,
    '',
    `> Gerado deterministicamente por \`specman trace\` em ${matrix.generated_at}${matrix.branch ? ` · Branch: \`${matrix.branch}\`` : ''}`,
    '',
    '## Resumo de Cobertura',
    `- **Requisitos (\`REQ\`):** ${s.req_covered}/${s.req_total} coberto(s)`,
    `- **Critérios de Aceite (\`AC\`):** ${s.ac_covered}/${s.ac_total} coberto(s) (${s.ac_coverage_pct}%) · ${s.ac_verified}/${s.ac_total} verificado(s) pelo QA`,
    `- **Tasks:** ${s.tasks_done}/${s.tasks_total} concluída(s) · **Commits vinculados:** ${s.commits_linked}`,
    `- **Gates registrados:** ${s.gates_count}`,
    '',
    '## Matriz `AC → Task → Commit → Status`',
    '| Critério | Verificado (`[x]`) | Tasks Vinculadas | Commits | Status |',
    '| :--- | :---: | :--- | :--- | :--- |',
  ];

  for (const row of matrix.criteria) {
    const tasksStr = row.tasks.length > 0
      ? row.tasks.map((t) => `${t.id} (${t.status})`).join(', ')
      : '—';
    const commitsStr = row.commits.length > 0
      ? row.commits.map((c) => `\`${c.short}\``).join(', ')
      : '—';
    lines.push(`| \`${row.id}\` | ${row.verified ? '✅' : '⏳'} | ${tasksStr} | ${commitsStr} | ${row.status} |`);
  }

  lines.push('', '## Histórico de Gates Aprovados');
  if (matrix.gates.length === 0) {
    lines.push('- *(Nenhum gate registrado em `gates-log.jsonl` ainda.)*');
  } else {
    lines.push('| Timestamp | Gate | Decisão | Aprovado por | Nota |');
    lines.push('| :--- | :--- | :--- | :--- | :--- |');
    for (const g of matrix.gates) {
      lines.push(`| ${g.timestamp} | \`${g.gate}\` | ${g.decision} | ${g.approved_by || '-'} | ${g.note || '-'} |`);
    }
  }
  lines.push('');
  return lines.join('\n');
}

export function buildTraceabilityMatrix(
  projectRoot: string,
  { write = true }: { write?: boolean } = {}
): TraceabilityMatrix | { ok: false; error: string } {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    return { ok: false, error: 'O spec-man não está instalado neste projeto.' };
  }

  const demandId = typeof existing.state.active_demand === 'string' ? existing.state.active_demand : null;
  if (!demandId) {
    return { ok: false, error: 'Nenhuma demanda ativa em .specman/state.json para gerar rastreabilidade.' };
  }

  const outputFolder = String(existing.state.output_folder || '.specman');
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const relDemandDir = resolveDemandRelativePath(projectRoot, outputFolder, demandId);
  const reqPath = join(demandDir, 'requirements.md');
  const backlogPath = join(demandDir, 'backlog.json');
  const gatesLogPath = join(demandDir, 'gates-log.jsonl');

  const reqData = existsSync(reqPath)
    ? parseRequirements(readFileSync(reqPath, 'utf8'))
    : { reqs: [], acs: [] };

  const allTasks: TaskItem[] = [];
  if (existsSync(backlogPath)) {
    try {
      const backlog = readJsonSafe<{ epics?: Array<{ stories?: Array<{ tasks?: TaskItem[] }> }> }>(backlogPath);
      for (const epic of backlog.epics ?? []) {
        for (const story of epic.stories ?? []) {
          for (const task of story.tasks ?? []) {
            allTasks.push(task);
          }
        }
      }
    } catch { /* handled in validate */ }
  }

  const gates = readGatesLog(gatesLogPath).entries;
  const commits = readGitCommits(projectRoot);

  const findCommitsForTokens = (tokens: string[]): CommitInfo[] => {
    const unique = new Map<string, CommitInfo>();
    for (const c of commits) {
      for (const tok of tokens) {
        const re = new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (re.test(c.subject)) {
          unique.set(c.hash, c);
          break;
        }
      }
    }
    return [...unique.values()];
  };

  const criteria = reqData.acs.map((ac) => {
    const linkedTasks = allTasks.filter((t) =>
      (t.spec_refs ?? []).includes(ac.id) || (t.acceptance_criteria ?? []).includes(ac.id)
    );
    const taskIds = linkedTasks.map((t) => t.id);
    const linkedCommits = findCommitsForTokens([ac.id, ...taskIds]);
    const allTasksDone =
      linkedTasks.length > 0 &&
      linkedTasks.every((t) => t.status === 'done' || t.status === 'completed');

    let status = 'uncovered';
    if (ac.verified) status = 'verified';
    else if (allTasksDone) status = 'implemented';
    else if (linkedTasks.length > 0) status = 'planned';

    return {
      id: ac.id,
      text: ac.text,
      verified: ac.verified,
      tasks: linkedTasks.map((t) => ({ id: t.id, title: t.title, status: t.status || 'backlog' })),
      commits: linkedCommits.map((c) => ({ short: c.short, date: c.date, subject: c.subject })),
      status,
    };
  });

  const requirements = reqData.reqs.map((req) => {
    const linkedTasks = allTasks.filter((t) => (t.spec_refs ?? []).includes(req.id));
    const reqNum = req.id.replace('REQ-', '');
    const childAcs = criteria.filter((c) => c.id.startsWith(`AC-${reqNum}.`));
    const covered = linkedTasks.length > 0 || childAcs.some((c) => c.tasks.length > 0);
    return {
      id: req.id,
      title: req.title,
      origin: req.origin ?? null,
      covered,
      tasks: linkedTasks.map((t) => t.id),
      ac_count: childAcs.length,
    };
  });

  const allLinkedCommitHashes = new Set<string>();
  for (const c of criteria) {
    for (const cm of c.commits) allLinkedCommitHashes.add(cm.short);
  }
  const tasksDone = allTasks.filter((t) => t.status === 'done' || t.status === 'completed').length;
  const acCovered = criteria.filter((c) => c.tasks.length > 0).length;
  const acVerified = criteria.filter((c) => c.verified).length;
  const reqCovered = requirements.filter((r) => r.covered).length;

  const matrix: TraceabilityMatrix = {
    ok: true,
    demand_id: demandId,
    branch: readCurrentBranch(projectRoot),
    generated_at: new Date().toISOString(),
    summary: {
      req_total: requirements.length,
      req_covered: reqCovered,
      req_with_origin: requirements.filter((r) => Boolean(r.origin)).length,
      ac_total: criteria.length,
      ac_covered: acCovered,
      ac_verified: acVerified,
      ac_coverage_pct: criteria.length > 0 ? Math.round((acCovered / criteria.length) * 100) : 100,
      tasks_total: allTasks.length,
      tasks_done: tasksDone,
      commits_linked: allLinkedCommitHashes.size,
      gates_count: gates.length,
    },
    requirements,
    criteria,
    gates,
    written_files: [],
  };

  if (write && existsSync(demandDir)) {
    const jsonOut = join(demandDir, 'traceability.json');
    const mdOut = join(demandDir, 'traceability.md');
    writeJsonAtomic(jsonOut, matrix);
    writeFileAtomic(mdOut, renderTraceabilityMarkdown(matrix));
    matrix.written_files = [
      `${relDemandDir}/traceability.json`,
      `${relDemandDir}/traceability.md`,
    ];
  }

  return matrix;
}

export default async function traceCommand(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const strict = args.includes('--strict');
  const noWrite = args.includes('--no-write');
  const projectRoot = resolve(process.cwd());

  const result = buildTraceabilityMatrix(projectRoot, { write: !noWrite });
  if (!result.ok) {
    if (jsonOutput) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      const { default: chalk } = await import('chalk');
      console.error(chalk.red(`\n  ✗ ${result.error}\n`));
    }
    process.exitCode = 1;
    return;
  }

  let okResult: boolean = result.ok;
  const uncoveredCount = result.summary.ac_total - result.summary.ac_covered;
  if (strict && uncoveredCount > 0) {
    okResult = false;
    process.exitCode = 1;
  }

  if (jsonOutput) {
    console.log(JSON.stringify({ ...result, ok: okResult }, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  const s = result.summary;
  console.log(chalk.bold(`\n  spec-man: Matriz de Rastreabilidade (${result.demand_id})\n`));
  console.log(`  ${chalk.cyan('Requisitos (REQ):')} ${s.req_covered}/${s.req_total} coberto(s)`);
  console.log(`  ${chalk.cyan('Critérios (AC):')}   ${s.ac_covered}/${s.ac_total} coberto(s) (${s.ac_coverage_pct}%) · ${s.ac_verified}/${s.ac_total} verificado(s)`);
  console.log(`  ${chalk.cyan('Tasks:')}            ${s.tasks_done}/${s.tasks_total} concluída(s) · Commits vinculados: ${s.commits_linked}`);
  console.log(`  ${chalk.cyan('Gates aprovados:')}  ${s.gates_count}`);

  if (result.criteria.length > 0) {
    console.log('');
    for (const c of result.criteria) {
      const icon = c.status === 'verified' ? chalk.green('✅') : (c.status === 'uncovered' ? chalk.red('✗') : chalk.yellow('•'));
      const tasks = c.tasks.map((t) => t.id).join(', ') || 'sem task';
      const cm = c.commits.map((x) => x.short).join(', ') || 'sem commit';
      console.log(`    ${icon} ${chalk.bold(c.id)} → tasks: [${tasks}] · commits: [${cm}] (${c.status})`);
    }
  }

  if (result.written_files.length > 0) {
    console.log(chalk.gray(`\n  ✓ Gerado em: ${result.written_files.join(' e ')}`));
  }
  console.log('');
}
