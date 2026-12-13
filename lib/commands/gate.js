import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { checkExistingInstallation, normalizeGateMode } from '../installer/validator.js';
import { readJsonSafe, writeJsonAtomic, writeFileAtomic } from '../utils/json-safe.js';
import { updateTomlKey } from '../utils/config-loader.js';
import { validateAgainstSchema } from '../utils/schema-validator.js';

const GATE_DESCRIPTIONS = {
  task:      'Padrão — pausa para aprovação humana após cada Task concluída.',
  autopilot: 'Piloto automático — após aprovação do plano, continua até uma decisão ou autorização necessária.',
};

const APPROVABLE_GATES = [
  'business',
  'cto',
  'requirements',
  'design',
  'plan',
  'task',
  'db_migration',
  'dependency_approval',
  'delete_test',
  'diff_budget',
  'pr_merge',
  'rollback',
];

function getFlagValue(args, name) {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name) return args[i + 1] ?? null;
    if (args[i].startsWith(`${name}=`)) return args[i].slice(name.length + 1);
  }
  return null;
}

export function recordGateDecision(projectRoot, state, { gateName, decision = 'approved', scope = [], note = '', approvedBy = null }) {
  const demandId = state.active_demand;
  if (!demandId) {
    throw new Error('Nenhuma demanda ativa em .specman/state.json para registrar aprovação de gate.');
  }
  const outputFolder = state.output_folder || '_sdd';
  const gatesLogPath = join(projectRoot, outputFolder, 'specs', demandId, 'gates-log.jsonl');
  const entry = {
    timestamp: new Date().toISOString(),
    demand_id: demandId,
    gate: gateName,
    decision,
    approved_by: approvedBy || state.user_name || process.env.USER || process.env.USERNAME || 'unknown',
    ...(scope.length > 0 ? { scope } : {}),
    ...(note ? { note } : {}),
  };

  const check = validateAgainstSchema(entry, 'gates-log');
  if (!check.valid) {
    throw new Error(`Registro de gate inválido: ${check.errors.join('; ')}`);
  }

  mkdirSync(dirname(gatesLogPath), { recursive: true });
  appendFileSync(gatesLogPath, JSON.stringify(entry) + '\n', 'utf8');
  return { entry, path: gatesLogPath };
}

export default async function gate(args = []) {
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
    console.log('  Execute ' + chalk.bold('npx spec-man install') + ' primeiro.\n');
    return;
  }

  const statePath = join(projectRoot, '.specman', 'state.json');
  const configPath = join(projectRoot, '.specman', 'config.toml');
  const state = readJsonSafe(statePath);
  const positional = args.filter((a) => !a.startsWith('-'));
  const sub = positional[0];

  // Subcomando: specman gate approve|reject|waive <gateName> [--scope a,b] [--note "..."] [--by "..."]
  if (sub === 'approve' || sub === 'reject' || sub === 'waive') {
    const decisionMap = { approve: 'approved', reject: 'rejected', waive: 'waived' };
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
      });
      if (jsonOutput) {
        console.log(JSON.stringify({ ok: true, entry, path }, null, 2));
        return;
      }
      const { default: chalk } = await import('chalk');
      console.log(chalk.green(`\n  ✓ Decisão "${entry.decision}" registrada para o gate "${gateName}"`));
      console.log(chalk.gray(`    Demanda: ${entry.demand_id} · Autor: ${entry.approved_by}`));
      if (scope.length > 0) console.log(chalk.gray(`    Escopo: ${scope.join(', ')}`));
      if (note) console.log(chalk.gray(`    Nota: ${note}`));
      console.log('');
      return;
    } catch (err) {
      if (jsonOutput) {
        console.log(JSON.stringify({ ok: false, error: err.message }, null, 2));
      } else {
        const { default: chalk } = await import('chalk');
        console.error(chalk.red(`\n  ✗ ${err.message}\n`));
      }
      process.exitCode = 1;
      return;
    }
  }

  if (!sub) {
    const current = state.gate_mode ?? 'task';
    if (jsonOutput) {
      console.log(JSON.stringify({ ok: true, gate_mode: current, description: GATE_DESCRIPTIONS[current] ?? '' }, null, 2));
      return;
    }
    const { default: chalk } = await import('chalk');
    console.log(chalk.bold('\n  spec-man: Controle de Gate Humano\n'));
    console.log(`  Modo atual: ${chalk.cyan.bold(current)}`);
    console.log(`  ${chalk.gray(GATE_DESCRIPTIONS[current] ?? '')}\n`);
    console.log('  Para alterar a qualquer momento:');
    console.log('    npx spec-man gate task       ' + chalk.gray('(padrão — pausa após cada Task)'));
    console.log('    npx spec-man gate autopilot  ' + chalk.gray('(contínuo até PR final)'));
    console.log('  Para registrar aprovação de gate na demanda ativa:');
    console.log('    npx spec-man gate approve <business|cto|plan|db_migration|dependency_approval|delete_test|diff_budget> [--scope ...] [--note "..."]\n');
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
  writeJsonAtomic(statePath, state);

  if (existsSync(configPath)) {
    const rawConfig = readFileSync(configPath, 'utf8');
    const updatedConfig = updateTomlKey(rawConfig, 'gates', 'execution_level', normalized);
    writeFileAtomic(configPath, updatedConfig);
  }

  if (jsonOutput) {
    console.log(JSON.stringify({ ok: true, gate_mode: normalized, description: GATE_DESCRIPTIONS[normalized] }, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  console.log(chalk.cyan(`\n  ✓ Gate de execução alterado para: ${chalk.bold(normalized)}`));
  console.log(chalk.gray(`    ${GATE_DESCRIPTIONS[normalized]}`));
  console.log(chalk.gray('    (Gates de Spec, Planner e Merge/PR continuam sempre ativos.)\n'));
}
