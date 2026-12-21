import { createInterface } from 'readline';
import { resolve } from 'path';
import chalk from 'chalk';
import { checkExistingInstallation } from '../installer/validator.js';
import { getGitUserIdentity, recordGateDecision } from './gate.js';
import {
  approveAddendum,
  createAddendum,
  getAddendum,
  listAddenda,
  suggestAddendaForDemand,
  transitionAddendumStatus,
} from '../addenda/store.js';
import type { AddendumAspectId, AddendumRisk } from '../addenda/types.js';

function getFlagValue(args: string[], name: string): string | null {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name) return args[i + 1] ?? null;
    if (args[i].startsWith(`${name}=`)) return args[i].slice(name.length + 1);
  }
  return null;
}

function getPositionalArgs(args: string[]): string[] {
  const positional: string[] = [];
  const flagsWithValue = new Set(['--demand', '--status', '--aspect', '--risk', '--owner', '--note', '--reason', '--depends-on']);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      if (!arg.includes('=') && flagsWithValue.has(arg)) i++;
      continue;
    }
    positional.push(arg);
  }
  return positional;
}

async function promptInteractiveConfirmation(expectedPhrase: string): Promise<boolean> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return false;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await new Promise<string>((res) => {
      rl.question(`\n  Confirmação humana obrigatória.\n  Digite exatamente "${expectedPhrase}" para confirmar: `, res);
    });
    return answer.trim() === expectedPhrase;
  } finally {
    rl.close();
  }
}

function resolveContext(cwd: string, args: string[]) {
  const existing = checkExistingInstallation(cwd);
  if (!existing?.state) {
    throw new Error('Spec-Man não encontrado neste diretório. Execute "npx @wester.toliveira/spec-man install".');
  }
  const state = existing.state as Record<string, unknown>;
  const outputFolder = String(state.output_folder || '.specman');
  const demandId = getFlagValue(args, '--demand') || (typeof state.active_demand === 'string' ? state.active_demand : '');
  if (!demandId) {
    throw new Error('Nenhuma demanda ativa encontrada. Passe --demand <id> ou inicie uma com "specman start".');
  }
  return { state, outputFolder, demandId };
}

export default async function refine(args: string[] = []): Promise<void> {
  const cwd = resolve(process.cwd());
  const jsonMode = args.includes('--json');
  const positional = getPositionalArgs(args);
  const sub = positional[0] || 'list';

  try {
    const { state, outputFolder, demandId } = resolveContext(cwd, args);

    if (sub === 'suggest') {
      const extraText = positional.slice(1).join(' ');
      const result = suggestAddendaForDemand(cwd, outputFolder, demandId, extraText);
      if (jsonMode) {
        console.log(JSON.stringify({ ok: true, demand_id: demandId, ...result }, null, 2));
        return;
      }
      console.log(chalk.cyan.bold(`\n  Sugestões de refinamento — ${demandId}`));
      if (result.archetypes.length > 0) {
        console.log(chalk.gray(`  Arquétipos detectados: ${result.archetypes.join(', ')}`));
      }
      if (result.suggestions.length === 0) {
        console.log(chalk.gray('  Nenhum gatilho de risco encontrado para abrir refinamento novo.\n'));
        return;
      }
      for (const s of result.suggestions) {
        const tag = s.blocking ? chalk.red('[bloqueante]') : chalk.yellow('[opcional]');
        console.log(`  - ${s.aspect} ${tag} (${s.risk} · custo: ${s.review_cost} · ${s.owner_agent})`);
        console.log(chalk.gray(`    ${s.title} — ${s.reason}`));
      }
      console.log('');
      return;
    }

    if (sub === 'list') {
      const items = listAddenda(cwd, outputFolder, demandId, {
        status: getFlagValue(args, '--status') ?? undefined,
        aspect: getFlagValue(args, '--aspect') ?? undefined,
        risk: getFlagValue(args, '--risk') ?? undefined,
        owner: getFlagValue(args, '--owner') ?? undefined,
      });
      if (jsonMode) {
        console.log(JSON.stringify({ ok: true, demand_id: demandId, count: items.length, items }, null, 2));
        return;
      }
      console.log(chalk.cyan.bold(`\n  Refinamentos de Especificação — ${demandId} (${items.length})`));
      if (items.length === 0) {
        console.log(chalk.gray('  Nenhum refinamento encontrado.\n'));
        return;
      }
      for (const item of items) {
        const lock = item.blocking ? chalk.red('bloqueante') : chalk.gray('opcional');
        console.log(`  ${item.id}  [${item.status}]  v${item.version}  (${item.risk} · ${lock})  ${item.title}  — ${item.owner_agent}`);
      }
      console.log('');
      return;
    }

    if (sub === 'show') {
      const id = positional[1];
      if (!id) throw new Error('Informe o ID do refinamento: specman refine show <id>');
      const found = getAddendum(cwd, outputFolder, demandId, id);
      if (!found) throw new Error(`Refinamento "${id}" não encontrado.`);
      if (jsonMode) {
        console.log(JSON.stringify({ ok: true, demand_id: demandId, ...found }, null, 2));
        return;
      }
      if (found.drifted) {
        console.log(chalk.red.bold(`\n  ⚠ ALERTA: o refinamento ${id} foi alterado após a aprovação (SHA-256 divergente).`));
      }
      console.log(found.content);
      return;
    }

    if (sub === 'create') {
      const title = positional.slice(1).join(' ').trim();
      const aspect = (getFlagValue(args, '--aspect') || 'riscos-tradeoffs') as AddendumAspectId;
      if (!title) throw new Error('Informe o título: specman refine create "<título>" --aspect <aspecto>');
      const dependsRaw = getFlagValue(args, '--depends-on');
      const created = createAddendum(cwd, outputFolder, demandId, {
        title,
        aspect,
        ownerAgent: getFlagValue(args, '--owner') ?? undefined,
        risk: (getFlagValue(args, '--risk') as AddendumRisk | null) ?? undefined,
        blocking: args.includes('--blocking') ? true : undefined,
        reason: getFlagValue(args, '--reason') ?? undefined,
        dependsOn: dependsRaw ? dependsRaw.split(',').map((s) => s.trim()).filter(Boolean) : [],
      });
      if (jsonMode) {
        console.log(JSON.stringify({ ok: true, demand_id: demandId, ...created }, null, 2));
        return;
      }
      console.log(chalk.green(`\n  ✓ Refinamento ${created.item.id} criado: ${created.item.file}\n`));
      return;
    }

    if (sub === 'approve') {
      const id = positional[1];
      if (!id) throw new Error('Informe o ID do refinamento: specman refine approve <id>');
      const expected = `APROVAR REFINE ${id}`;
      const confirmed = await promptInteractiveConfirmation(expected);
      if (!confirmed) {
        const msg = `Aprovação de refinamento "${id}" bloqueada: requer confirmação humana interativa (TTY) digitando "${expected}".`;
        if (jsonMode) {
          console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
        } else {
          console.error(chalk.red(`\n  ✖ ${msg}\n`));
        }
        process.exit(1);
      }
      const approvedBy = getGitUserIdentity(cwd);
      const note = getFlagValue(args, '--note') ?? undefined;
      const result = approveAddendum(cwd, outputFolder, demandId, id, { approvedBy, note });
      recordGateDecision(cwd, state, {
        gateName: 'refine',
        decision: 'approved',
        scope: [result.item.file],
        note: note || `Refinamento ${id} (${result.item.title}) aprovado.`,
        approvedBy,
        interactiveConfirmed: true,
      });
      if (jsonMode) {
        console.log(JSON.stringify({ ok: true, demand_id: demandId, ...result }, null, 2));
        return;
      }
      console.log(chalk.green(`\n  ✓ Refinamento ${id} aprovado (SHA-256: ${result.approvedSha256.slice(0, 12)}...)\n`));
      return;
    }

    if (sub === 'request-changes' || sub === 'reject' || sub === 'defer' || sub === 'waive') {
      const id = positional[1];
      const reason = positional.slice(2).join(' ').trim() || getFlagValue(args, '--reason') || '';
      if (!id) throw new Error(`Informe o ID do refinamento: specman refine ${sub} <id> "<motivo>"`);
      if (!reason) throw new Error(`Informe o motivo/ajuste: specman refine ${sub} <id> "<texto>"`);

      const statusMap = {
        'request-changes': 'em_revisao',
        reject: 'rejeitado',
        defer: 'pos_gate',
        waive: 'dispensado',
      } as const;

      const nextStatus = statusMap[sub];
      const actor = getGitUserIdentity(cwd);
      const current = listAddenda(cwd, outputFolder, demandId).find((i) => i.id === id);
      if (!current) throw new Error(`Refinamento "${id}" não encontrado.`);
      let interactiveConfirmed = false;
      if (sub !== 'request-changes' && current.blocking) {
        const verb = sub === 'waive' ? 'DISPENSAR' : sub === 'reject' ? 'REJEITAR' : 'ADIAR';
        const expected = `${verb} REFINE ${id}`;
        interactiveConfirmed = await promptInteractiveConfirmation(expected);
        if (!interactiveConfirmed) {
          const msg = `Refinamento bloqueante "${id}" não pode ser ${sub === 'waive' ? 'dispensado' : sub === 'reject' ? 'rejeitado' : 'adiado'} sem confirmação humana interativa (TTY) digitando "${expected}".`;
          if (jsonMode) console.log(JSON.stringify({ ok: false, blocked: true, error: msg }, null, 2));
          else console.error(chalk.red(`\n  ✖ ${msg}\n`));
          process.exit(1);
        }
      }
      const result = transitionAddendumStatus(cwd, outputFolder, demandId, id, nextStatus, { reason, actor });
      if (sub === 'waive' || (sub !== 'request-changes' && current.blocking)) {
        recordGateDecision(cwd, state, {
          gateName: 'refine',
          decision: sub === 'waive' ? 'waived' : sub === 'reject' ? 'rejected' : 'waived',
          scope: [result.item.file],
          note: `Refinamento ${id} ${sub}: ${reason}`,
          approvedBy: actor,
          interactiveConfirmed,
        });
      }
      if (jsonMode) {
        console.log(JSON.stringify({ ok: true, demand_id: demandId, ...result }, null, 2));
        return;
      }
      console.log(chalk.yellow(`\n  ↻ Refinamento ${id} atualizado para [${nextStatus}] (v${result.item.version}).`));
      if (result.affectedTasks.length > 0) {
        console.log(chalk.red(`  ⚠ Tasks marcadas para revisão: ${result.affectedTasks.join(', ')}`));
      }
      console.log('');
      return;
    }

    throw new Error(`Subcomando desconhecido: "${sub}". Use: suggest | list | show | create | approve | request-changes | reject | defer | waive.`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (jsonMode) {
      console.log(JSON.stringify({ ok: false, error: message }, null, 2));
    } else {
      console.error(chalk.red(`\n  ✖ ${message}\n`));
    }
    process.exit(1);
  }
}
