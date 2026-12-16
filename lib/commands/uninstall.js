import { existsSync, readFileSync, rmSync, unlinkSync, statSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadManifest, fileStatus } from '../installer/manifest.js';
import { removeManagedBlock } from '../installer/writer.js';
import { ENGINES } from '../installer/detector.js';

export default async function uninstall(args = []) {
  const autoYes = args.includes('--yes') || args.includes('-y');
  const dryRun = args.includes('--dry-run');
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());

  const chalk = jsonOutput ? null : (await import('chalk')).default;

  if (!jsonOutput) {
    console.log(chalk.bold(`\n  spec-man: Desinstalação${dryRun ? ' (--dry-run)' : ''}\n`));
  }

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    if (jsonOutput) {
      console.log(JSON.stringify({ ok: false, error: 'O spec-man não está instalado neste diretório.' }, null, 2));
      process.exitCode = 1;
      return;
    }
    console.log(chalk.yellow('  O spec-man não está instalado neste diretório.\n'));
    return;
  }

  const state = existing.state;
  const createdFiles = state.created_files ?? [];
  const mergedFiles = new Set((state.merged_files ?? []).map((f) => f.replace(/\\/g, '/')));
  const outputFolder = state.output_folder ?? '.specman';
  const manifest = loadManifest(projectRoot);

  // Também detecta entry files instalados que possuam bloco delimitado junto a conteúdo prévio
  for (const engine of ENGINES) {
    if (!engine.entryFile) continue;
    const norm = engine.entryFile.replace(/\\/g, '/');
    if (createdFiles.includes(norm)) continue;
    const abs = join(projectRoot, norm);
    if (existsSync(abs)) {
      const content = readFileSync(abs, 'utf8');
      if (content.includes('<!-- spec-man:start -->') || content.includes('<!-- spec-man -->')) {
        mergedFiles.add(norm);
      }
    }
  }

  const toRemove = [];
  const toStripBlock = [];
  const modifiedFiles = [];

  for (const [relPath, hash] of Object.entries(manifest)) {
    const normalized = relPath.replace(/\\/g, '/');
    const status = fileStatus(projectRoot, normalized, hash);
    if (status === 'modified') {
      modifiedFiles.push(normalized);
    }
  }

  for (const relPath of createdFiles) {
    const normalized = relPath.replace(/\\/g, '/');
    if (mergedFiles.has(normalized)) continue;
    if (modifiedFiles.includes(normalized)) continue;
    const absPath = join(projectRoot, normalized);
    if (existsSync(absPath)) toRemove.push(normalized);
  }

  for (const relPath of mergedFiles) {
    const absPath = join(projectRoot, relPath);
    if (!existsSync(absPath)) continue;
    const res = removeManagedBlock(readFileSync(absPath, 'utf8'));
    if (res.removed) {
      toStripBlock.push({ path: relPath, nextContent: res.content, isEmpty: res.isEmpty });
    }
  }

  if (dryRun) {
    const payload = {
      ok: true,
      dry_run: true,
      to_remove: toRemove,
      to_strip_managed_block: toStripBlock.map((b) => b.path),
      preserved_modified: modifiedFiles,
    };
    if (jsonOutput) {
      console.log(JSON.stringify(payload, null, 2));
      return;
    }
    console.log(chalk.cyan('  Simulação de desinstalação (nenhum arquivo alterado):'));
    console.log(chalk.red(`    - Remover: ${toRemove.length} item(ns) + .specman/`));
    console.log(chalk.yellow(`    ~ Remover apenas bloco Spec-Man (preservando conteúdo do projeto): ${toStripBlock.length} arquivo(s)`));
    console.log(chalk.gray(`    ✎ Preservar customizados: ${modifiedFiles.length} arquivo(s)\n`));
    return;
  }

  if (!jsonOutput && modifiedFiles.length > 0) {
    console.log(chalk.yellow(`  ${modifiedFiles.length} arquivo(s) modificados por você serão preservados:`));
    modifiedFiles.forEach((f) => console.log(chalk.gray(`    ✎  ${f}`)));
    console.log('');
  }

  if (!autoYes && !jsonOutput) {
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

  const removedFiles = [];
  for (const relPath of toRemove) {
    const absPath = join(projectRoot, relPath);
    if (!existsSync(absPath)) continue;
    const containsModified = modifiedFiles.some((m) => m.startsWith(relPath + '/'));
    if (containsModified) continue;
    try {
      if (statSync(absPath).isDirectory()) rmSync(absPath, { recursive: true, force: true });
      else unlinkSync(absPath);
      removedFiles.push(relPath);
    } catch { /* ignore */ }
  }

  const strippedFiles = [];
  for (const item of toStripBlock) {
    const absPath = join(projectRoot, item.path);
    if (!existsSync(absPath)) continue;
    if (item.isEmpty) {
      unlinkSync(absPath);
      removedFiles.push(item.path);
    } else {
      writeFileSync(absPath, item.nextContent, 'utf8');
      strippedFiles.push(item.path);
    }
  }

  const sddDir = join(projectRoot, '.specman');
  if (existsSync(sddDir)) {
    rmSync(sddDir, { recursive: true, force: true });
  }

  const outputDir = join(projectRoot, outputFolder);
  if (existsSync(outputDir) && !autoYes && !jsonOutput) {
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

  if (jsonOutput) {
    console.log(JSON.stringify({
      ok: true,
      removed: removedFiles,
      stripped_managed_blocks: strippedFiles,
      preserved_modified: modifiedFiles,
    }, null, 2));
    return;
  }

  if (strippedFiles.length > 0) {
    console.log(chalk.gray(`  ✓ Bloco Spec-Man removido preservando conteúdo do projeto em: ${strippedFiles.join(', ')}`));
  }
  console.log(chalk.cyan('\n  Spec-Man removido com sucesso.\n'));
}
