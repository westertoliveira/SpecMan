import { resolve } from 'node:path';
import { AUTONOMY_LEVELS } from '../agents/registry.js';
import { getCurrentAutonomy, setAutonomyLevel } from '../workflow/autonomy.js';

export { getCurrentAutonomy, setAutonomyLevel, resolveAutonomyTarget } from '../workflow/autonomy.js';

export default async function autonomyCommand(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());
  const arg = args.find((a) => !a.startsWith('-')) ?? 'status';

  let result: Record<string, unknown>;
  if (arg === 'list') {
    const current = getCurrentAutonomy(projectRoot);
    result = { ok: true, current: current.level, levels: AUTONOMY_LEVELS };
  } else if (arg === 'status') {
    const current = getCurrentAutonomy(projectRoot);
    result = { ok: true, ...current };
  } else {
    result = setAutonomyLevel(projectRoot, arg) as unknown as Record<string, unknown>;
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

  if (arg === 'list') {
    console.log(chalk.bold('\n  Níveis de Autonomia (0–3)\n'));
    for (const item of AUTONOMY_LEVELS) {
      const marker = item.level === result.current ? chalk.green('▸') : ' ';
      console.log(`  ${marker} ${chalk.bold(String(item.level))} ${chalk.cyan(item.slug.padEnd(14))} ${chalk.gray(item.summary)}`);
    }
    console.log('');
  } else if (arg === 'status') {
    console.log(`\n  ${chalk.cyan('Autonomy Level:')} ${chalk.bold(`${String(result.level)} — ${String(result.slug)}`)} (${String(result.label)})`);
    console.log(chalk.gray(`  ${String(result.summary)}\n`));
  } else {
    console.log(chalk.green(`\n  ✓ Modo/autonomia atualizado para ${String(result.mode)} (nível ${String(result.level)} — ${String(result.slug)})`));
    console.log(chalk.gray(`    ${String(result.summary)}\n`));
  }
}
