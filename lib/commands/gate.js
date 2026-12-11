import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation, normalizeGateMode } from '../installer/validator.js';
import { readJsonSafe, writeJsonAtomic, writeFileAtomic } from '../utils/json-safe.js';

const GATE_DESCRIPTIONS = {
  task:      'Padrão — pausa para aprovação humana após cada Task concluída.',
  autopilot: 'Piloto automático — após aprovação do plano, continua até uma decisão ou autorização necessária.',
};

export default async function gate(args = []) {
  const { default: chalk } = await import('chalk');
  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);

  if (!existing.installed) {
    console.log(chalk.yellow('\n  O spec-man não está instalado neste diretório.'));
    console.log('  Execute ' + chalk.bold('npx spec-man install') + ' primeiro.\n');
    return;
  }

  const statePath = join(projectRoot, '.sdd-flow', 'state.json');
  const configPath = join(projectRoot, '.sdd-flow', 'config.toml');
  const state = readJsonSafe(statePath);
  const rawMode = args[0];

  if (!rawMode) {
    const current = state.gate_mode ?? 'task';
    console.log(chalk.bold('\n  spec-man: Controle de Gate Humano\n'));
    console.log(`  Modo atual: ${chalk.cyan.bold(current)}`);
    console.log(`  ${chalk.gray(GATE_DESCRIPTIONS[current] ?? '')}\n`);
    console.log('  Para alterar a qualquer momento:');
    console.log('    npx spec-man gate task       ' + chalk.gray('(padrão — pausa após cada Task)'));
    console.log('    npx spec-man gate autopilot  ' + chalk.gray('(contínuo até PR final)\n'));
    return;
  }

  const normalized = normalizeGateMode(rawMode);
  if (!normalized) {
    console.error(chalk.red(`\n  Modo de gate inválido: "${rawMode}".`));
    console.error('  Use um dos valores: task | autopilot.\n');
    process.exitCode = 1;
    return;
  }

  state.gate_mode = normalized;
  writeJsonAtomic(statePath, state);

  if (existsSync(configPath)) {
    const rawConfig = readFileSync(configPath, 'utf8');
    const updatedConfig = rawConfig.replace(
      /^execution_level\s*=\s*"[^"]*"/m,
      `execution_level = "${normalized}"`
    );
    writeFileAtomic(configPath, updatedConfig);
  }

  console.log(chalk.cyan(`\n  ✓ Gate de execução alterado para: ${chalk.bold(normalized)}`));
  console.log(chalk.gray(`    ${GATE_DESCRIPTIONS[normalized]}`));
  console.log(chalk.gray('    (Gates de Spec, Planner e Merge/PR continuam sempre ativos.)\n'));
}
