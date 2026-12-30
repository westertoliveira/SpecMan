import { resolve, relative } from 'node:path';
import { startDemand } from './start.js';
import { ensureDiscoveryScaffold } from '../workflow/discovery.js';

export default async function newProduct(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const idea = args.filter((arg) => arg !== '--json').join(' ').trim();

  if (!idea) {
    const msg = 'Informe a ideia do produto: specman new "<ideia>" [--json]';
    if (jsonOutput) console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
    else console.error(`\n  ✖ ${msg}\n`);
    process.exitCode = 1;
    return;
  }

  const projectRoot = resolve(process.cwd());
  const started = startDemand(projectRoot, idea, {
    workflow: 'new',
    mode: 'control',
    track: 'control',
  });

  if (!started.ok) {
    if (jsonOutput) console.log(JSON.stringify({ ok: false, error: started.error }, null, 2));
    else console.error(`\n  ✖ ${started.error}\n`);
    process.exitCode = 1;
    return;
  }

  const scaffold = ensureDiscoveryScaffold(
    projectRoot,
    started.output_folder,
    started.demand_id,
    idea
  );
  const createdStories = scaffold.map((path) => relative(projectRoot, path).replace(/\\/g, '/'));
  if (!started.created_files.includes(createdStories[0] ?? '')) {
    started.created_files.push(...createdStories);
  }

  if (jsonOutput) {
    console.log(JSON.stringify({
      ...started,
      workflow: 'new',
      workflow_phase: 'discovery',
      discovery_files: createdStories,
    }, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  console.log(chalk.green(`\n  ✓ Novo produto iniciado: ${started.demand_id}`));
  console.log(chalk.gray(`    Workflow: ${started.workflow} · Fase inicial: discovery`));
  for (const path of createdStories) {
    console.log(chalk.gray(`    + ${path}`));
  }
  console.log(chalk.cyan('\n  Próximo passo:'));
  console.log(chalk.gray('    Preencha discovery/brief.md e discovery/validation-plan.md no papel de PM/BA,'));
  console.log(chalk.gray('    rode o primeiro ciclo e aprove o gate discovery_brief com confirmação humana.\n'));
}
