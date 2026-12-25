import { createHash } from 'crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { execFileSync } from 'child_process';
import { checkExistingInstallation, normalizeGateMode } from '../installer/validator.js';
import { readJsonSafe, writeJsonAtomic, writeFileAtomic } from '../utils/json-safe.js';
import { updateTomlKey } from '../utils/config-loader.js';
import { validateAgainstSchema } from '../utils/schema-validator.js';
import { hashFile } from '../installer/manifest.js';
import { hasGateApproval, readGatesLog } from '../validator/diff-checks.js';
import { resolveArtifactForGate as resolveBaseArtifactForGate } from '../validator/gate-artifacts.js';
import { validateAddenda } from '../validator/addenda-checks.js';
import { resolveDemandDir } from '../utils/demand-paths.js';
import type { GateDecision, GateLogEntry } from '../types/specman.js';

const GATE_DESCRIPTIONS: Record<string, string> = {
  task:      'Padrão — pausa para aprovação humana após cada Task concluída.',
  autopilot: 'Piloto automático (autopilot) — após aprovação do plano, continua até uma decisão ou autorização necessária.',
};

const APPROVABLE_GATES = [
  'intent',
  'requirements',
  'design_brief',
  'design',
  'plan',
  'task',
  'policy',
  'db_migration',
  'dependency_approval',
  'delete_test',
  'diff_budget',
  'risk_approval',
  'kb_update',
  'pr_merge',
  'deploy',
  'rollback',
];

export const HUMAN_INTERACTIVE_GATES = new Set([
  'intent',
  'requirements',
  'design_brief',
  'design',
  'plan',
  'policy',
  'db_migration',
  'risk_approval',
  'kb_update',
  'pr_merge',
  'deploy',
]);

function getFlagValue(args: string[], name: string): string | null {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name) return args[i + 1] ?? null;
    if (args[i].startsWith(`${name}=`)) return args[i].slice(name.length + 1);
  }
  return null;
}

export function getGitUserIdentity(projectRoot: string): string {
  try {
    const name = execFileSync('git', ['config', 'user.name'], {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const email = execFileSync('git', ['config', 'user.email'], {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (name && email) return `${name} <${email}>`;
    if (name || email) return name || email;
  } catch { /* ignore */ }
  return process.env.USER || process.env.USERNAME || 'unknown';
}

export function computeGateEntryHash(entryWithoutHash: Record<string, unknown>): string {
  const canonical = JSON.stringify(entryWithoutHash, Object.keys(entryWithoutHash).sort());
  return createHash('sha256').update(canonical).digest('hex');
}

function resolveArtifactForGate(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  gateName: string,
  scope: string[] = []
): { artifact_path?: string; artifact_sha256?: string } {
  if (gateName === 'policy' && scope.length > 0) {
    const hashes = scope
      .map((s) => `${s}:${hashFile(join(projectRoot, s)) || 'missing'}`)
      .sort()
      .join('|');
    return {
      artifact_path: scope.join(','),
      artifact_sha256: createHash('sha256').update(hashes).digest('hex'),
    };
  }
  return resolveBaseArtifactForGate(projectRoot, outputFolder, demandId, gateName) || {};
}

export function recordGateDecision(
  projectRoot: string,
  state: Record<string, unknown>,
  {
    gateName,
    decision = 'approved',
    scope = [],
    note = '',
    approvedBy = null,
    interactiveConfirmed = false,
  }: {
    gateName: string;
    decision?: GateDecision;
    scope?: string[];
    note?: string;
    approvedBy?: string | null;
    interactiveConfirmed?: boolean;
  }
): { entry: GateLogEntry & Record<string, unknown>; path: string; handoffPath: string | null } {
  const demandId = typeof state.active_demand === 'string' ? state.active_demand : null;
  if (!demandId) {
    throw new Error('Nenhuma demanda ativa em .specman/state.json para registrar aprovação de gate.');
  }
  const outputFolder = String(state.output_folder || '.specman');
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  if (gateName === 'plan' && decision === 'approved') {
    const addendaCheck = validateAddenda(projectRoot, outputFolder, demandId, { phase: 'plan' });
    if (addendaCheck.blockingPending.length > 0 || addendaCheck.drifted.length > 0) {
      throw new Error(
        `Gate plan bloqueado pelos aditivos: ${addendaCheck.errors.join(' | ')}`
      );
    }
  }
  const gatesLogPath = join(demandDir, 'gates-log.jsonl');
  const existingLog = readGatesLog(gatesLogPath).entries;
  if (gateName === 'design' && decision === 'approved') {
    const uiDir = join(demandDir, 'ui');
    const hasBrief = existsSync(uiDir) && readdirSync(uiDir).some((f) => f.endsWith('-brief.md'));
    if (hasBrief && !hasGateApproval(existingLog, 'design_brief')) {
      throw new Error(
        'Gate "design" bloqueado: existe ui/*-brief.md, mas o gate "design_brief" ainda não foi aprovado. Execute "npx @wester.toliveira/spec-man gate approve design_brief" primeiro.'
      );
    }
  }
  const lastEntry = existingLog.length > 0 ? existingLog[existingLog.length - 1] : null;
  const prevHash = lastEntry?.entry_hash || 'genesis';
  const gitUser = getGitUserIdentity(projectRoot);
  const artifactInfo = resolveArtifactForGate(projectRoot, outputFolder, demandId, gateName, scope);

  const payloadWithoutHash: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    demand_id: demandId,
    gate: gateName,
    decision,
    approved_by: approvedBy || (typeof state.user_name === 'string' ? state.user_name : null) || gitUser,
    git_user: gitUser,
    interactive_confirmed: Boolean(interactiveConfirmed),
    prev_hash: prevHash,
    ...artifactInfo,
    ...(scope.length > 0 ? { scope } : {}),
    ...(note ? { note } : {}),
  };

  const entry = {
    ...payloadWithoutHash,
    entry_hash: computeGateEntryHash(payloadWithoutHash),
  } as GateLogEntry & Record<string, unknown>;

  const check = validateAgainstSchema(entry, 'gates-log');
  if (!check.valid) {
    throw new Error(`Registro de gate inválido: ${check.errors.join('; ')}`);
  }

  mkdirSync(dirname(gatesLogPath), { recursive: true });
  appendFileSync(gatesLogPath, JSON.stringify(entry) + '\n', 'utf8');

  return { entry, path: gatesLogPath, handoffPath: null };
}

export default async function gate(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);

  if (!existing.installed) {
    if (jsonOutput) {
      console.log(JSON.stringify({ ok: false, error: 'O spec-man não está instalado neste diretório.' }, null, 2));
      process.exitCode = 1;
      return;
    }
    const { default: chalk } = await import('chalk');
    console.log(chalk.yellow('\n  O spec-man não está instalado neste diretório.'));
    console.log('  Execute ' + chalk.bold('npx @wester.toliveira/spec-man install') + ' primeiro.\n');
    return;
  }

  const statePath = join(projectRoot, '.specman', 'state.json');
  const configPath = join(projectRoot, '.specman', 'config.toml');
  const state = readJsonSafe<Record<string, unknown>>(statePath);
  const positional = args.filter((a) => !a.startsWith('-'));
  const sub = positional[0];

  if (sub === 'approve' || sub === 'reject' || sub === 'waive') {
    const decisionMap: Record<'approve' | 'reject' | 'waive', GateDecision> = {
      approve: 'approved',
      reject: 'rejected',
      waive: 'waived',
    };
    const gateName = positional[1];
    if (!gateName || !APPROVABLE_GATES.includes(gateName)) {
      const msg = `Gate inválido: "${gateName ?? ''}". Permitidos: ${APPROVABLE_GATES.join(', ')}`;
      if (jsonOutput) {
        console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
      } else {
        const { default: chalk } = await import('chalk');
        console.error(chalk.red(`\n  ${msg}\n`));
      }
      process.exitCode = 1;
      return;
    }

    let interactiveConfirmed = false;
    if (sub === 'approve' && HUMAN_INTERACTIVE_GATES.has(gateName)) {
      const isInteractive = Boolean(process.stdin.isTTY && process.stdout.isTTY && !process.env.CI);
      if (!isInteractive) {
        const msg = `Gate humano "${gateName}" só pode ser aprovado em terminal interativo com confirmação digitada (bloqueado em CI, pipe ou sessão não-interativa).`;
        if (jsonOutput) {
          console.log(JSON.stringify({ ok: false, blocked: true, error: msg }, null, 2));
        } else {
          const { default: chalk } = await import('chalk');
          console.error(chalk.red(`\n  ✗ ${msg}\n`));
        }
        process.exitCode = 1;
        return;
      }

      const expectedToken = `APROVAR ${gateName.toUpperCase()}`;
      const { default: inquirer } = await import('inquirer');
      const { confirmation } = await inquirer.prompt<{ confirmation: string }>([
        {
          type: 'input',
          name: 'confirmation',
          message: `Confirmação humana obrigatória para o gate "${gateName}". Digite "${expectedToken}":`,
          validate: (v: string) => v.trim() === expectedToken || `Digite exatamente "${expectedToken}" para aprovar.`,
        },
      ]);
      if (confirmation.trim() !== expectedToken) {
        process.exitCode = 1;
        return;
      }
      interactiveConfirmed = true;
    }

    const rawScope = getFlagValue(args, '--scope');
    const scope = rawScope ? rawScope.split(',').map((s) => s.trim()).filter(Boolean) : [];
    const note = getFlagValue(args, '--note') ?? '';
    const approvedBy = getFlagValue(args, '--by');

    try {
      const { entry, path } = recordGateDecision(projectRoot, state, {
        gateName,
        decision: decisionMap[sub],
        scope,
        note,
        approvedBy,
        interactiveConfirmed,
      });
      if (jsonOutput) {
        console.log(JSON.stringify({ ok: true, entry, path }, null, 2));
        return;
      }
      const { default: chalk } = await import('chalk');
      console.log(chalk.green(`\n  ✓ Decisão "${entry.decision}" registrada para o gate "${gateName}"`));
      console.log(chalk.gray(`    Demanda: ${String(entry.demand_id)} · Git User: ${String(entry.git_user)}`));
      if (entry.artifact_sha256) console.log(chalk.gray(`    Artifact SHA-256: ${entry.artifact_sha256.slice(0, 16)}...`));
      console.log(chalk.gray(`    Chain Hash: ${String(entry.entry_hash ?? '').slice(0, 16)}... (prev: ${String(entry.prev_hash ?? '').slice(0, 12)})`));
      if (scope.length > 0) console.log(chalk.gray(`    Escopo: ${scope.join(', ')}`));
      if (note) console.log(chalk.gray(`    Nota: ${note}`));
      console.log('');
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (jsonOutput) {
        console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
      } else {
        const { default: chalk } = await import('chalk');
        console.error(chalk.red(`\n  ✗ ${msg}\n`));
      }
      process.exitCode = 1;
      return;
    }
  }

  if (!sub) {
    const current = String(state.gate_mode ?? 'task');
    if (jsonOutput) {
      console.log(JSON.stringify({ ok: true, gate_mode: current, description: GATE_DESCRIPTIONS[current] ?? '' }, null, 2));
      return;
    }
    const { default: chalk } = await import('chalk');
    console.log(chalk.bold('\n  spec-man: Controle de Gate Humano\n'));
    console.log(`  Modo atual: ${chalk.cyan.bold(current)}`);
    console.log(`  ${chalk.gray(GATE_DESCRIPTIONS[current] ?? '')}\n`);
    console.log('  Para alterar a qualquer momento:');
    console.log('    npx @wester.toliveira/spec-man gate task       ' + chalk.gray('(pausa após cada Task)'));
    console.log('    npx @wester.toliveira/spec-man gate autopilot  ' + chalk.gray('(autopilot — contínuo até PR final)'));
    console.log('  Para registrar aprovação de gate na demanda ativa:');
    console.log('    npx @wester.toliveira/spec-man gate approve <intent|requirements|design_brief|design|plan|policy|db_migration|risk_approval|kb_update|pr_merge|deploy|rollback|dependency_approval|delete_test|diff_budget> [--scope ...] [--note "..."]\n');
    return;
  }

  const normalized = normalizeGateMode(sub);
  if (!normalized) {
    if (jsonOutput) {
      console.log(JSON.stringify({ ok: false, error: `Modo de gate inválido: "${sub}". Use: task | autopilot.` }, null, 2));
    } else {
      const { default: chalk } = await import('chalk');
      console.error(chalk.red(`\n  Modo de gate inválido: "${sub}".`));
      console.error('  Use um dos valores: task | autopilot (ou: approve|reject|waive <gate>).\n');
    }
    process.exitCode = 1;
    return;
  }

  state.gate_mode = normalized;
  if (state.mode !== 'learn') state.mode = 'control';
  writeJsonAtomic(statePath, state);

  if (existsSync(configPath)) {
    let updatedConfig = updateTomlKey(readFileSync(configPath, 'utf8'), 'gates', 'execution_level', normalized);
    if (state.mode !== 'learn') updatedConfig = updateTomlKey(updatedConfig, 'mode', 'active', 'control');
    writeFileAtomic(configPath, updatedConfig);
  }

  if (jsonOutput) {
    console.log(JSON.stringify({ ok: true, gate_mode: normalized, mode: state.mode, description: GATE_DESCRIPTIONS[normalized] }, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  console.log(chalk.cyan(`\n  ✓ Gate de execução alterado para: ${chalk.bold(normalized)}`));
  console.log(chalk.gray(`    ${GATE_DESCRIPTIONS[normalized]}`));
  console.log(chalk.gray('    (Gates de Spec, Planner e Merge/PR continuam sempre ativos.)\n'));
}
