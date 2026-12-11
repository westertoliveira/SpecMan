import { existsSync, rmSync, unlinkSync, statSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadManifest, fileStatus } from '../installer/manifest.js';

export default async function uninstall(args = []) {
  const { default: chalk } = await import('chalk');
  const autoYes = args.includes('--yes') || args.includes('-y');
  const projectRoot = resolve(process.cwd());

  console.log(chalk.bold('\n  spec-man: Desinstalação\n'));

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    console.log(chalk.yellow('  O spec-man não está instalado neste diretório.\n'));
    return;
  }

  const state = existing.state;
  const createdFiles = state.created_files ?? [];
  const outputFolder = state.output_folder ?? '_sdd';
  const manifest = loadManifest(projectRoot);

  const toRemove = [];
  const modifiedFiles = [];

  // Detecta TODOS os arquivos modificados via manifest (inclusive dentro de diretórios de skills)
  for (const [relPath, hash] of Object.entries(manifest)) {
    const normalized = relPath.replace(/\\/g, '/');
    const status = fileStatus(projectRoot, normalized, hash);
    if (status === 'modified') {
      modifiedFiles.push(normalized);
    }
  }

  for (const relPath of createdFiles) {
    const normalized = relPath.replace(/\\/g, '/');
    if (modifiedFiles.includes(normalized)) continue;
    const absPath = join(projectRoot, normalized);
    if (existsSync(absPath)) toRemove.push(normalized);
  }

  if (modifiedFiles.length > 0) {
    console.log(chalk.yellow(`  ${modifiedFiles.length} arquivo(s) modificados por você serão preservados:`));
    modifiedFiles.forEach((f) => console.log(chalk.gray(`    ✎  ${f}`)));
    console.log('');
  }

  if (!autoYes) {
    const { default: inquirer } = await import('inquirer');
    const { confirmed } = await inquirer.prompt([
      {
        type: 'input',
        name: 'confirmed',
        message: `Digite ${chalk.red('"remover"')} para confirmar a desinstalação:`,
        validate: (v) => v === 'remover' || 'Digite exatamente "remover" para confirmar.',
      },
    ]);
    if (confirmed !== 'remover') {
      console.log(chalk.gray('\n  Desinstalação cancelada.\n'));
      return;
    }
  }

  for (const relPath of toRemove) {
    const absPath = join(projectRoot, relPath);
    if (!existsSync(absPath)) continue;
    // Se é um diretório de skill que contém arquivos modificados, pule a remoção do diretório
    const containsModified = modifiedFiles.some((m) => m.startsWith(relPath + '/'));
    if (containsModified) continue;
    try {
      if (statSync(absPath).isDirectory()) rmSync(absPath, { recursive: true, force: true });
      else unlinkSync(absPath);
    } catch { /* ignore */ }
  }

  const sddDir = join(projectRoot, '.sdd-flow');
  if (existsSync(sddDir)) {
    rmSync(sddDir, { recursive: true, force: true });
  }

  const outputDir = join(projectRoot, outputFolder);
  if (existsSync(outputDir) && !autoYes) {
    const { default: inquirer } = await import('inquirer');
    const { removeOutput } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'removeOutput',
        message: `Deseja remover também a pasta de specs e planos (${outputFolder}/)?`,
        default: false,
      },
    ]);
    if (removeOutput) {
      rmSync(outputDir, { recursive: true, force: true });
      console.log(chalk.red(`  ✗ ${outputFolder}/ removida.`));
    } else {
      console.log(chalk.gray(`  → ${outputFolder}/ preservada.`));
    }
  }

  console.log(chalk.cyan('\n  sdd-flow removido com sucesso.\n'));
}
