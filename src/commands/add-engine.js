import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { ENGINES } from '../installer/detector.js';
import { Writer } from '../installer/writer.js';
import { buildManifest, loadManifest, saveManifest } from '../installer/manifest.js';
import { readJsonSafe, writeJsonAtomic } from '../utils/json-safe.js';

export default async function addEngine(args = []) {
  const { default: chalk } = await import('chalk');
  const { default: ora } = await import('ora');

  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);

  console.log(chalk.bold('\n  spec-man: Adicionar Harness\n'));

  if (!existing.installed) {
    console.log(chalk.yellow('  O spec-man não está instalado neste diretório.'));
    console.log('  Execute ' + chalk.bold('npx @wester.toliveira/spec-man install') + ' primeiro.\n');
    return;
  }

  const installedIds = existing.state.engines ?? [];
  const available = ENGINES.filter((e) => !installedIds.includes(e.id));

  if (available.length === 0) {
    console.log(chalk.cyan('  Todos os harnesses suportados já estão configurados.\n'));
    return;
  }

  let selectedIds = [];
  const explicitArg = args.find((a) => !a.startsWith('-'));
  if (explicitArg) {
    selectedIds = explicitArg.split(',').map((s) => s.trim()).filter((id) => available.some((e) => e.id === id));
    if (selectedIds.length === 0) {
      console.error(chalk.red(`  Harness inválido ou já instalado: "${explicitArg}".`));
      console.error('  Disponíveis: ' + available.map((e) => e.id).join(', ') + '\n');
      process.exitCode = 1;
      return;
    }
  } else {
    const { default: inquirer } = await import('inquirer');
    const { engines } = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'engines',
        message: 'Selecione os harnesses que deseja adicionar:',
        choices: available.map((e) => ({ name: `${e.name} (${e.id})`, value: e.id })),
        validate: (list) => list.length > 0 || 'Selecione pelo menos um harness.',
      },
    ]);
    selectedIds = engines;
  }

  const toAdd = ENGINES.filter((e) => selectedIds.includes(e.id));
  const writer = new Writer(projectRoot);
  const spinner = ora({ text: 'Configurando novos harnesses...', color: 'cyan' }).start();

  try {
    const agents = existing.state.agents ?? [];
    for (const agent of agents) {
      for (const engine of toAdd) {
        await writer.installSkill(agent, engine.skillsDir);
        if (engine.universalSkillsDir && engine.universalSkillsDir !== engine.skillsDir) {
          await writer.installSkill(agent, engine.universalSkillsDir);
        }
      }
    }

    spinner.stop();

    for (const engine of toAdd) {
      await writer.installEntryFile(engine, {
        nonInteractive: Boolean(explicitArg),
        outputFolder: existing.state.output_folder ?? '.specman',
        gateMode: existing.state.gate_mode ?? 'task',
        gitStrategy: existing.state.git_strategy ?? 'story',
      });
    }

    const statePath = join(projectRoot, '.specman', 'state.json');
    const state = readJsonSafe(statePath);
    state.engines = [...new Set([...(state.engines ?? []), ...selectedIds])];
    writeJsonAtomic(statePath, state);

    writer.saveCreatedFiles();
    const prevManifest = loadManifest(projectRoot);
    const nextManifest = buildManifest(projectRoot, writer.manifestPaths);
    saveManifest(projectRoot, { ...prevManifest, ...nextManifest });

    spinner.succeed(chalk.cyan(`Harnesses adicionados: ${toAdd.map((e) => e.name).join(', ')}`));
  } catch (err) {
    spinner.fail(chalk.red('Erro ao adicionar harness.'));
    throw err;
  }

  console.log('');
}
