import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { checkExistingInstallation } from '../installer/validator.js';
import { recordGateDecision, getGitUserIdentity } from './gate.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');
const KB_TEMPLATES_DIR = join(REPO_ROOT, 'templates', 'knowledge');

export const KB_PILLARS = [
  'architecture-patterns',
  'security-policies',
  'coding-conventions',
  'approved-tech-stack',
  'past-decisions',
  'design-patterns',
  'testing-standards',
] as const;

function slugify(text: string): string {
  return (
    String(text || 'decision')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'decision'
  );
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

export function getKnowledgeDir(projectRoot: string, outputFolder = '.specman'): string {
  return join(projectRoot, outputFolder, 'knowledge');
}

export function ensureKnowledgeBase(
  projectRoot: string,
  outputFolder = '.specman',
  { dryRun = false }: { dryRun?: boolean } = {}
): { kbDir: string; proposalsDir: string; created: string[] } {
  const kbDir = getKnowledgeDir(projectRoot, outputFolder);
  const proposalsDir = join(kbDir, 'proposals');
  const created: string[] = [];

  if (!dryRun) {
    mkdirSync(proposalsDir, { recursive: true });
  }

  for (const pillar of KB_PILLARS) {
    const dest = join(kbDir, `${pillar}.md`);
    if (existsSync(dest)) continue;
    const tplPath = join(KB_TEMPLATES_DIR, `${pillar}.md`);
    const content = existsSync(tplPath)
      ? readFileSync(tplPath, 'utf8')
      : `# Base de Conhecimento — ${pillar}\n\n## Decisões Registradas\n`;
    created.push(`${outputFolder}/knowledge/${pillar}.md`);
    if (!dryRun) {
      writeFileSync(dest, content, 'utf8');
    }
  }

  return { kbDir, proposalsDir, created };
}

function nextProposalId(proposalsDir: string): string {
  let max = 0;
  if (existsSync(proposalsDir)) {
    for (const entry of readdirSync(proposalsDir)) {
      const m = entry.match(/^KB-(\d+)/i);
      if (m) max = Math.max(max, Number(m[1]));
    }
  }
  return `KB-${String(max + 1).padStart(3, '0')}`;
}

function parseProposalFile(absPath: string) {
  const raw = readFileSync(absPath, 'utf8');
  const statusMatch = raw.match(/-\s*\*\*Status:\*\*\s*`([^`]+)`/);
  const catMatch = raw.match(/-\s*\*\*Pilar alvo:\*\*\s*`([^`]+)`/);
  const titleMatch = raw.match(/##\s*Título\s*\n+([^\n]+)/);
  const decisionMatch = raw.match(/##\s*Decisão \/ Regra Proposta\s*\n+([\s\S]*?)(?=\n##\s|$)/);
  const rationaleMatch = raw.match(/##\s*Justificativa \/ Contexto\s*\n+([\s\S]*?)(?=\n##\s|$)/);
  const idMatch = raw.match(/KB-\d+/i);
  return {
    id: idMatch ? idMatch[0].toUpperCase() : '',
    status: statusMatch ? statusMatch[1].trim() : 'PENDING_HUMAN_APPROVAL',
    category: catMatch ? catMatch[1].trim() : '',
    title: titleMatch ? titleMatch[1].trim() : '',
    decision: decisionMatch ? decisionMatch[1].trim() : '',
    rationale: rationaleMatch ? rationaleMatch[1].trim() : '',
    raw,
    path: absPath,
  };
}

export function proposeKnowledgeUpdate(
  projectRoot: string,
  options: {
    category?: string | null;
    title?: string | null;
    decision?: string | null;
    rationale?: string;
    author?: string;
    outputFolder?: string;
  } = {}
) {
  const {
    category,
    title,
    decision,
    rationale = 'Decisão registrada durante o ciclo de engenharia.',
    author = 'agent',
    outputFolder = '.specman',
  } = options;

  if (!category || !(KB_PILLARS as readonly string[]).includes(category)) {
    return {
      ok: false as const,
      error: `Pilar inválido "${category ?? ''}". Use um dos 7 pilares: ${KB_PILLARS.join(', ')}.`,
    };
  }
  if (!String(title || '').trim() || !String(decision || '').trim()) {
    return { ok: false as const, error: 'Informe --title e --decision para criar uma proposta na Base de Conhecimento.' };
  }

  const { proposalsDir } = ensureKnowledgeBase(projectRoot, outputFolder);
  const id = nextProposalId(proposalsDir);
  const filename = `${id}-${slugify(String(title))}.md`;
  const absPath = join(proposalsDir, filename);
  const timestamp = new Date().toISOString();

  const tplPath = join(KB_TEMPLATES_DIR, 'proposal-template.md');
  const tpl = existsSync(tplPath)
    ? readFileSync(tplPath, 'utf8')
    : `# Proposta {{PROPOSAL_ID}}\n- **Status:** \`PENDING_HUMAN_APPROVAL\`\n- **Pilar alvo:** \`{{CATEGORY}}\`\n\n## Título\n{{TITLE}}\n\n## Decisão / Regra Proposta\n{{DECISION}}\n\n## Justificativa / Contexto\n{{RATIONALE}}\n`;

  const rendered = tpl
    .replaceAll('{{PROPOSAL_ID}}', id)
    .replaceAll('{{CATEGORY}}', category)
    .replaceAll('{{AUTHOR}}', author)
    .replaceAll('{{TIMESTAMP}}', timestamp)
    .replaceAll('{{TITLE}}', String(title).trim())
    .replaceAll('{{DECISION}}', String(decision).trim())
    .replaceAll('{{RATIONALE}}', String(rationale).trim());

  writeFileSync(absPath, rendered, 'utf8');

  return {
    ok: true as const,
    id,
    category,
    status: 'PENDING_HUMAN_APPROVAL',
    proposalPath: `${outputFolder}/knowledge/proposals/${filename}`,
  };
}

function findProposalFile(proposalsDir: string, proposalId: string | undefined): string | null {
  if (!existsSync(proposalsDir)) return null;
  const target = String(proposalId || '').toUpperCase();
  const match = readdirSync(proposalsDir).find((f) => f.toUpperCase().startsWith(target));
  return match ? join(proposalsDir, match) : null;
}

export function approveKnowledgeProposal(
  projectRoot: string,
  proposalId: string | undefined,
  options: { outputFolder?: string; interactiveConfirmed?: boolean } = {}
) {
  const { outputFolder = '.specman', interactiveConfirmed = true } = options;
  const { kbDir, proposalsDir } = ensureKnowledgeBase(projectRoot, outputFolder);
  const absProposal = findProposalFile(proposalsDir, proposalId);
  if (!absProposal) {
    return { ok: false as const, error: `Proposta "${proposalId ?? ''}" não encontrada em ${outputFolder}/knowledge/proposals/.` };
  }

  const parsed = parseProposalFile(absProposal);
  if (parsed.status === 'APPROVED') {
    return { ok: true as const, alreadyApproved: true, id: parsed.id, category: parsed.category, pillarPath: `${outputFolder}/knowledge/${parsed.category}.md` };
  }
  if (!(KB_PILLARS as readonly string[]).includes(parsed.category)) {
    return { ok: false as const, error: `Pilar inválido na proposta ${parsed.id}: "${parsed.category}".` };
  }

  const approver = getGitUserIdentity(projectRoot);
  const date = new Date().toISOString().slice(0, 10);
  const pillarAbs = join(kbDir, `${parsed.category}.md`);
  const existingPillar = existsSync(pillarAbs)
    ? readFileSync(pillarAbs, 'utf8')
    : `# Base de Conhecimento — ${parsed.category}\n\n## Decisões Registradas\n`;

  const entryBlock = [
    '',
    `### ${parsed.id} — ${parsed.title} (${date})`,
    `- **Aprovado por:** ${approver}`,
    `- **Regra / Decisão:** ${parsed.decision}`,
    `- **Justificativa:** ${parsed.rationale}`,
    '',
  ].join('\n');

  writeFileSync(pillarAbs, `${existingPillar.trimEnd()}\n${entryBlock}`, 'utf8');

  const updatedProposal = parsed.raw.replace(
    /-\s*\*\*Status:\*\*\s*`[^`]+`/,
    `- **Status:** \`APPROVED\` *(em ${date} por ${approver})*`
  );
  writeFileSync(absProposal, updatedProposal, 'utf8');

  let gateRecorded = false;
  try {
    const existing = checkExistingInstallation(projectRoot);
    if (existing.installed && existing.state?.active_demand) {
      recordGateDecision(projectRoot, existing.state, {
        gateName: 'kb_update',
        decision: 'approved',
        interactiveConfirmed,
        note: `${parsed.id} -> ${parsed.category}.md`,
      });
      gateRecorded = true;
    }
  } catch {
    // Não bloqueia aprovação da KB fora de demanda ativa
  }

  return {
    ok: true as const,
    id: parsed.id,
    category: parsed.category,
    pillarPath: `${outputFolder}/knowledge/${parsed.category}.md`,
    approver,
    gateRecorded,
  };
}

export function rejectKnowledgeProposal(
  projectRoot: string,
  proposalId: string | undefined,
  { reason = 'Rejeitado pelo humano', outputFolder = '.specman' }: { reason?: string; outputFolder?: string } = {}
) {
  const { proposalsDir } = ensureKnowledgeBase(projectRoot, outputFolder);
  const absProposal = findProposalFile(proposalsDir, proposalId);
  if (!absProposal) {
    return { ok: false as const, error: `Proposta "${proposalId ?? ''}" não encontrada.` };
  }
  const parsed = parseProposalFile(absProposal);
  const date = new Date().toISOString().slice(0, 10);
  const updated = parsed.raw.replace(
    /-\s*\*\*Status:\*\*\s*`[^`]+`/,
    `- **Status:** \`REJECTED\` *(em ${date}: ${reason})*`
  );
  writeFileSync(absProposal, updated, 'utf8');
  return { ok: true as const, id: parsed.id, status: 'REJECTED', reason };
}

export function getKnowledgeStatus(projectRoot: string, outputFolder = '.specman') {
  const kbDir = getKnowledgeDir(projectRoot, outputFolder);
  const proposalsDir = join(kbDir, 'proposals');
  const pillars = KB_PILLARS.map((pillar) => {
    const abs = join(kbDir, `${pillar}.md`);
    const exists = existsSync(abs);
    const decisions = exists ? (readFileSync(abs, 'utf8').match(/^###\s+KB-\d+/gm) || []).length : 0;
    return { pillar, exists, decisions, path: `${outputFolder}/knowledge/${pillar}.md` };
  });

  const proposals: Array<{ id: string; category: string; title: string; status: string; file: string }> = [];
  if (existsSync(proposalsDir)) {
    for (const entry of readdirSync(proposalsDir).sort()) {
      if (!entry.endsWith('.md')) continue;
      const p = parseProposalFile(join(proposalsDir, entry));
      proposals.push({
        id: p.id,
        category: p.category,
        title: p.title,
        status: p.status,
        file: `${outputFolder}/knowledge/proposals/${entry}`,
      });
    }
  }

  return {
    ok: true as const,
    kbDir: `${outputFolder}/knowledge`,
    pillars,
    proposals,
    pendingCount: proposals.filter((p) => p.status === 'PENDING_HUMAN_APPROVAL').length,
  };
}

export default async function kbCommand(args: string[] = []): Promise<void> {
  const sub = args.find((a) => !a.startsWith('-')) || 'status';
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);
  const outputFolder = existing.installed ? String(existing.state?.output_folder || '.specman') : '.specman';

  let result: Record<string, unknown>;
  if (sub === 'init') {
    const res = ensureKnowledgeBase(projectRoot, outputFolder);
    result = { ok: true, action: 'init', created: res.created };
  } else if (sub === 'propose') {
    result = proposeKnowledgeUpdate(projectRoot, {
      category: getFlagValue(args, ['--category', '-c']),
      title: getFlagValue(args, ['--title', '-t']),
      decision: getFlagValue(args, ['--decision', '-d']),
      rationale: getFlagValue(args, ['--rationale', '-r']) || undefined,
      author: getFlagValue(args, ['--author']) || 'agent',
      outputFolder,
    });
  } else if (sub === 'approve') {
    const id = args.filter((a) => !a.startsWith('-'))[1];
    const isInteractive = Boolean(process.stdin.isTTY && process.stdout.isTTY && !process.env.CI);
    if (!isInteractive) {
      result = {
        ok: false,
        error: 'Aprovação na Base de Conhecimento ("kb_update") exige terminal interativo humano (TTY). Agentes devem usar apenas "npx @wester.toliveira/spec-man kb propose" e aguardar aprovação humana.',
      };
    } else {
      result = approveKnowledgeProposal(projectRoot, id, { outputFolder, interactiveConfirmed: true });
    }
  } else if (sub === 'reject') {
    const id = args.filter((a) => !a.startsWith('-'))[1];
    const reason = getFlagValue(args, ['--reason', '-r']) || 'Rejeitado pelo humano';
    result = rejectKnowledgeProposal(projectRoot, id, { reason, outputFolder });
  } else if (sub === 'status') {
    result = getKnowledgeStatus(projectRoot, outputFolder);
  } else {
    result = { ok: false, error: `Subcomando desconhecido: "${sub}". Use: status | init | propose | approve | reject.` };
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

  if (sub === 'status') {
    const pillars = result.pillars as Array<{ pillar: string; exists: boolean; decisions: number }>;
    const proposals = result.proposals as Array<{ id: string; category: string; title: string; status: string }>;
    console.log(chalk.bold(`\n  Base de Conhecimento (${String(result.kbDir)})\n`));
    for (const p of pillars) {
      const icon = p.exists ? chalk.green('✓') : chalk.gray('○');
      console.log(`  ${icon} ${chalk.cyan(p.pillar.padEnd(24))} ${chalk.gray(`${p.decisions} decisão(ões) registrada(s)`)}`);
    }
    if (proposals.length > 0) {
      console.log(chalk.bold(`\n  Propostas (${String(result.pendingCount)} pendente(s)):\n`));
      for (const pr of proposals) {
        const badge = pr.status === 'APPROVED' ? chalk.green(pr.status) : (pr.status === 'REJECTED' ? chalk.red(pr.status) : chalk.yellow(pr.status));
        console.log(`  • ${chalk.bold(pr.id)} [${pr.category}] ${pr.title} — ${badge}`);
      }
    }
    console.log('');
  } else if (sub === 'propose') {
    console.log(chalk.yellow(`\n  ✓ Proposta ${String(result.id)} criada em ${String(result.proposalPath)}`));
    console.log(chalk.gray(`    Aguardando aprovação humana: npx @wester.toliveira/spec-man kb approve ${String(result.id)}\n`));
  } else if (sub === 'approve') {
    console.log(chalk.green(`\n  ✓ Proposta ${String(result.id)} aprovada e adicionada em ${String(result.pillarPath)}\n`));
  } else if (sub === 'reject') {
    console.log(chalk.red(`\n  ✗ Proposta ${String(result.id)} rejeitada (${String(result.reason)})\n`));
  } else {
    const created = (result.created as string[] | undefined) ?? [];
    console.log(chalk.green(`\n  ✓ Base de Conhecimento inicializada (${created.length} arquivo(s) criados)\n`));
  }
}
