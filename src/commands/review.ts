import { resolve } from 'node:path';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { join } from 'node:path';
import { loadReviewCycles } from '../utils/review-cycles.js';
import { recordWorkflowReview } from '../workflow/review.js';

function getFlagValue(args: string[], name: string): string | null {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name) return args[i + 1] ?? null;
    if (args[i].startsWith(`${name}=`)) return args[i].slice(name.length + 1);
  }
  return null;
}

function collectFindings(args: string[]): string[] {
  const findings: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--finding' || arg === '--findings') {
      const value = args[i + 1] ?? '';
      if (arg === '--findings') {
        findings.push(...value.split(/;\n?|\n/).map((item) => item.trim()).filter(Boolean));
      } else if (value.trim()) {
        findings.push(value.trim());
      }
    } else if (arg.startsWith('--finding=') || arg.startsWith('--findings=')) {
      const value = arg.slice(arg.indexOf('=') + 1);
      findings.push(...value.split(/;\n?|\n/).map((item) => item.trim()).filter(Boolean));
    }
  }
  return findings;
}

export default async function review(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    const msg = 'O spec-man não está instalado neste diretório.';
    if (jsonOutput) console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
    else console.error(`\n  ✖ ${msg}\n`);
    process.exitCode = 1;
    return;
  }

  const state = readJsonSafe<Record<string, unknown>>(join(projectRoot, '.specman', 'state.json'));
  const outputFolder = String(state.output_folder || '.specman');
  const demandId = typeof state.active_demand === 'string' ? state.active_demand : '';
  const positional = args.filter((arg, index) => !arg.startsWith('--') && !['--finding', '--findings'].includes(args[index - 1] ?? ''));
  const sub = positional[0] || 'status';

  if (!demandId) {
    const msg = 'Nenhuma demanda ativa para registrar revisão.';
    if (jsonOutput) console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
    else console.error(`\n  ✖ ${msg}\n`);
    process.exitCode = 1;
    return;
  }

  if (sub === 'status' || sub === 'list') {
    const cycles = loadReviewCycles(projectRoot, demandId, outputFolder);
    if (jsonOutput) {
      console.log(JSON.stringify({ ok: true, ...cycles }, null, 2));
      return;
    }
    console.log(`\n  Ciclos de review — ${demandId}\n`);
    const entries = Object.entries(cycles.artifacts);
    if (entries.length === 0) console.log('  Nenhuma revisão registrada.\n');
    for (const [artifact, cycle] of entries) {
      console.log(`  ${artifact}: ${cycle.attempts}/${cycle.max_cycles ?? '?'} · ${cycle.status}`);
    }
    console.log('');
    return;
  }

  if (sub === 'record') {
    const artifact = positional[1];
    const verdict = getFlagValue(args, '--verdict') ?? positional[2];
    const findings = collectFindings(args);
    if (!artifact || !verdict) {
      const msg = 'Uso: specman review record <artefato> --verdict APPROVED|REJECTED [--finding "..."] [--json]';
      if (jsonOutput) console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
      else console.error(`\n  ✖ ${msg}\n`);
      process.exitCode = 1;
      return;
    }
    try {
      const result = recordWorkflowReview(projectRoot, outputFolder, demandId, { artifact, verdict, findings });
      if (jsonOutput) {
        console.log(JSON.stringify({ ok: true, ...result }, null, 2));
        return;
      }
      const { default: chalk } = await import('chalk');
      console.log(chalk.green(`\n  ✓ Revisão de ${result.artifact}: ciclo ${result.cycle}/${result.maxCycles} (${result.status})`));
      if (result.escalateToHuman) {
        console.log(chalk.yellow('    Limite atingido: ESCALATED_TO_HUMAN. O processo deve parar para decisão humana.\n'));
      } else {
        console.log('');
      }
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (jsonOutput) console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
      else console.error(`\n  ✖ ${msg}\n`);
      process.exitCode = 1;
      return;
    }
  }

  const msg = `Subcomando desconhecido: "${sub}". Use: status | record.`;
  if (jsonOutput) console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
  else console.error(`\n  ✖ ${msg}\n`);
  process.exitCode = 1;
}
