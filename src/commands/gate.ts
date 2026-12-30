import { join, resolve } from 'path';
import { checkExistingInstallation, normalizeGateMode } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { GATE_BY_NAME, GATE_DEFINITIONS } from '../workflow/definitions.js';
import { isGateName } from '../workflow/gates.js';
import { preflightHumanGate, recordHumanGate } from '../workflow/gate-service.js';
import type { GateDecision } from '../types/specman.js';
import type { GateName, GateOutcome } from '../workflow/types.js';
import { getCurrentAutonomy, setAutonomyLevel } from '../workflow/autonomy.js';

const GATE_DESCRIPTIONS: Record<string, string> = {
  task: 'Padrão — pausa para aprovação humana após cada Task concluída.',
  autopilot: 'Piloto automático (autopilot) — após aprovação do plano, continua até uma decisão ou autorização necessária.',
};

export const APPROVABLE_GATES: readonly GateName[] = GATE_DEFINITIONS
  .filter((gate) => !gate.internal)
  .map((gate) => gate.name);

export const HUMAN_INTERACTIVE_GATES = new Set<GateName>(
  GATE_DEFINITIONS.filter((gate) => gate.human).map((gate) => gate.name)
);

function getFlagValue(args: string[], name: string): string | null {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name) return args[i + 1] ?? null;
    if (args[i].startsWith(`${name}=`)) return args[i].slice(name.length + 1);
  }
  return null;
}

export {
  recordGateDecision,
  getGitUserIdentity,
  computeGateEntryHash,
} from '../workflow/gate-record.js';
export type { RecordGateOptions } from '../workflow/gate-record.js';

function gateHelp(jsonOutput: boolean, gateMode: string): void {
  if (jsonOutput) {
    console.log(JSON.stringify({
      ok: true,
      gates: APPROVABLE_GATES,
      human: [...HUMAN_INTERACTIVE_GATES],
      gate_mode: gateMode,
    }, null, 2));
    return;
  }
  console.log(`\n  Modo atual: ${gateMode}`);
  console.log(`\n  Gates aprovaveis: ${APPROVABLE_GATES.join(', ')}`);
  console.log('  Gates humanos exigem confirmacao interativa; agente, script ou CI nao aprovam nem dispensam.\n');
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
  const state = readJsonSafe<Record<string, unknown>>(statePath);
  const positional = args.filter((a) => !a.startsWith('-'));
  const sub = positional[0];

  if (sub === 'approve' || sub === 'reject' || sub === 'waive') {
    const decisionMap: Record<'approve' | 'reject' | 'waive', GateDecision> = {
      approve: 'approved',
      reject: 'rejected',
      waive: 'waived',
    };
    const rawGate = positional[1];
    const gateName: GateName | null =
      rawGate && isGateName(rawGate) && APPROVABLE_GATES.includes(rawGate) ? rawGate : null;
    if (!gateName) {
      const msg = `Gate inválido: "${rawGate ?? ''}". Permitidos: ${APPROVABLE_GATES.join(', ')}`;
      if (jsonOutput) {
        console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
      } else {
        const { default: chalk } = await import('chalk');
        console.error(chalk.red(`\n  ${msg}\n`));
      }
      process.exitCode = 1;
      return;
    }
    const definition = GATE_BY_NAME[gateName];
    const decision = decisionMap[sub];

    const outcomeRaw = getFlagValue(args, '--outcome');
    const cycleRaw = getFlagValue(args, '--cycle');
    const cycle = cycleRaw ? Number.parseInt(cycleRaw, 10) : undefined;
    if (cycleRaw && (!Number.isInteger(cycle) || (cycle ?? -1) < 1)) {
      const msg = `--cycle inválido: "${cycleRaw}". Use um número de ciclo positivo.`;
      if (jsonOutput) console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
      else console.error(`\n  ✖ ${msg}\n`);
      process.exitCode = 1;
      return;
    }

    const outputFolder = String(state.output_folder || '.specman');
    const demandId = typeof state.active_demand === 'string' ? state.active_demand : '';

    if (cycle != null && gateName !== 'discovery_review') {
      const msg = '--cycle só é aceito para discovery_review.';
      if (jsonOutput) console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
      else console.error(`\n  ✖ ${msg}\n`);
      process.exitCode = 1;
      return;
    }

    try {
      preflightHumanGate(projectRoot, demandId, {
        gateName,
        decision,
        cycle: cycle ?? null,
        outcome: (outcomeRaw as GateOutcome | null) ?? null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (jsonOutput) console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
      else console.error(`\n  ✖ ${msg}\n`);
      process.exitCode = 1;
      return;
    }

    let interactiveConfirmed = false;
    if ((sub === 'approve' || sub === 'waive') && definition.human) {
      if (sub === 'waive' && !definition.waivable) {
        const msg = `Gate "${gateName}" não pode ser dispensado.`;
        if (jsonOutput) console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
        else console.error(`\n  ✖ ${msg}\n`);
        process.exitCode = 1;
        return;
      }
      const isInteractive = Boolean(process.stdin.isTTY && process.stdout.isTTY && !process.env.CI);
      if (!isInteractive) {
        const action = sub === 'waive' ? 'dispensado' : 'aprovado';
        const msg = `Gate humano "${gateName}" só pode ser ${action} em terminal interativo com confirmação digitada (bloqueado em CI, pipe ou sessão não-interativa).`;
        if (jsonOutput) {
          console.log(JSON.stringify({ ok: false, blocked: true, error: msg }, null, 2));
        } else {
          const { default: chalk } = await import('chalk');
          console.error(chalk.red(`\n  ✗ ${msg}\n`));
        }
        process.exitCode = 1;
        return;
      }

      const prefix = sub === 'waive' ? 'DISPENSAR' : 'APROVAR';
      const expectedToken = `${prefix} ${gateName.toUpperCase()}`;
      const { default: inquirer } = await import('inquirer');
      const { confirmation } = await inquirer.prompt<{ confirmation: string }>([
        {
          type: 'input',
          name: 'confirmation',
          message: `Confirmação humana obrigatória para o gate "${gateName}". Digite "${expectedToken}":`,
          validate: (v: string) => v.trim() === expectedToken || `Digite exatamente "${expectedToken}".`,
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
      const { entry, path } = recordHumanGate(projectRoot, outputFolder, demandId, {
        gateName,
        decision,
        scope,
        note,
        approvedBy,
        interactiveConfirmed,
        cycle: cycle ?? null,
        outcome: (outcomeRaw as GateOutcome | null) ?? null,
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
    const current = getCurrentAutonomy(projectRoot);
    gateHelp(jsonOutput, current.level === 3 ? 'autopilot' : 'task');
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

  const changed = setAutonomyLevel(projectRoot, normalized === 'autopilot' ? 3 : 2);
  if (!changed.ok) {
    if (jsonOutput) console.log(JSON.stringify({ ok: false, error: changed.error }, null, 2));
    else console.error(`\n  ✖ ${changed.error}\n`);
    process.exitCode = 1;
    return;
  }

  if (jsonOutput) {
    console.log(JSON.stringify({
      ok: true,
      gate_mode: changed.gate_mode,
      mode: changed.mode,
      autonomy_level: changed.level,
      description: GATE_DESCRIPTIONS[normalized],
    }, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  console.log(chalk.cyan(`\n  ✓ Gate de execução alterado para: ${chalk.bold(normalized)}`));
  console.log(chalk.gray(`    ${GATE_DESCRIPTIONS[normalized]}`));
  console.log(chalk.gray('    (Gates de Spec, Planner e Merge/PR continuam sempre ativos.)\n'));
}
