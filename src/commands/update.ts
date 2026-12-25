import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadManifest, saveManifest, buildManifest, fileStatus } from '../installer/manifest.js';
import { Writer, MARKER_START, MARKER_END } from '../installer/writer.js';
import { createBackup, finalizeBackup } from '../installer/backup.js';
import { ENGINES } from '../installer/detector.js';
import { listAllAgentIds } from '../installer/prompts.js';
import { readJsonSafe, writeJsonAtomic, writeFileAtomic } from '../utils/json-safe.js';
import { migrateState } from '../utils/schema-validator.js';
import { updateTomlKey } from '../utils/config-loader.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');

function getPackageVersion(): string {
  try {
    return readJsonSafe<{ version?: string }>(join(REPO_ROOT, 'package.json')).version ?? '1.0.0';
  } catch {
    return '1.0.0';
  }
}

export default async function update(args: string[] = []): Promise<void> {
  const autoYes = args.includes('--yes') || args.includes('-y');
  const cleanAll = args.includes('--clean');
  const dryRun = args.includes('--dry-run');
  const jsonOutput = args.includes('--json');
  const projectRoot = resolve(process.cwd());

  const chalk = jsonOutput ? null : (await import('chalk')).default;
  const ora = jsonOutput ? null : (await import('ora')).default;

  if (!jsonOutput && chalk) {
    console.log(chalk.bold(`\n  spec-man: Atualização${dryRun ? ' (--dry-run)' : ''}\n`));
  }

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    if (jsonOutput) {
      console.log(JSON.stringify({ ok: false, error: 'O spec-man não está instalado neste diretório.' }, null, 2));
      process.exitCode = 1;
      return;
    }
    if (chalk) {
      console.log(chalk.yellow('  O spec-man não está instalado neste diretório.'));
      console.log('  Execute ' + chalk.bold('npx @wester.toliveira/spec-man install') + ' primeiro.\n');
    }
    return;
  }

  const pkgVersion = getPackageVersion();
  const manifest = loadManifest(projectRoot);
  const state = existing.state;
  const allAgents = listAllAgentIds();
  const stateEngines = (state.engines as string[] | undefined) ?? [];
  const installedEngines = ENGINES.filter((e) => stateEngines.includes(e.id));

  const modified: string[] = [];
  const intact: string[] = [];
  const missing: string[] = [];

  for (const [relPath, hash] of Object.entries(manifest)) {
    const status = fileStatus(projectRoot, relPath, hash);
    if (status === 'modified') modified.push(relPath);
    else if (status === 'missing') missing.push(relPath);
    else intact.push(relPath);
  }
  void intact;

  if (!jsonOutput && chalk) {
    if (modified.length > 0) {
      console.log(chalk.yellow(`  ${modified.length} arquivo(s) modificados por você serão preservados:`));
      modified.forEach((f) => console.log(chalk.gray(`    ✎  ${f}`)));
      console.log('');
    }
    if (missing.length > 0) {
      console.log(chalk.cyan(`  ${missing.length} arquivo(s) ausentes serão restaurados:`));
      missing.forEach((f) => console.log(chalk.gray(`    +  ${f}`)));
      console.log('');
    }
  }

  if (!autoYes && !dryRun && !jsonOutput) {
    const { default: inquirer } = await import('inquirer');
    const { confirm } = await inquirer.prompt<{ confirm: boolean }>([
      {
        type: 'confirm',
        name: 'confirm',
        message: `Atualizar arquivos intactos para v${pkgVersion}?`,
        default: true,
      },
    ]);
    if (!confirm) {
      if (chalk) console.log(chalk.gray('\n  Atualização cancelada.\n'));
      return;
    }
  }

  let backup = null;
  if (!dryRun) {
    const candidates = [
      '.specman/state.json',
      '.specman/config.toml',
      '.specman/version',
      '.specman/_config/files-manifest.json',
      ...installedEngines.map((e) => e.entryFile).filter((f): f is string => Boolean(f)),
    ];
    backup = createBackup(projectRoot, candidates, { reason: 'update', version: pkgVersion });
  }

  const writer = new Writer(projectRoot, { dryRun });
  const modifiedSet = new Set(modified.map((f) => f.replace(/\\/g, '/')));
  const spinner = !jsonOutput && !dryRun && ora
    ? ora({ text: 'Atualizando agentes e templates...', color: 'cyan' }).start()
    : null;

  try {
    for (const agent of allAgents) {
      for (const engine of installedEngines) {
        const dirs = [engine.skillsDir];
        if (engine.universalSkillsDir && engine.universalSkillsDir !== engine.skillsDir) {
          dirs.push(engine.universalSkillsDir);
        }
        for (const dir of dirs) {
          const relDir = `${dir}/${agent}`.replace(/\\/g, '/');
          const hasUserEdit = modified.some((f) => f.replace(/\\/g, '/').startsWith(relDir));
          if (!hasUserEdit) {
            const dest = join(projectRoot, dir, agent);
            if (!dryRun && existsSync(dest)) rmSync(dest, { recursive: true, force: true });
            await writer.installSkill(agent, dir, { forceSubagent: true });
          } else {
            writer._installNativeSubagent(agent, dir, { force: false });
          }
        }
      }
    }

    writer.refreshArtifactTemplates(modifiedSet);

    const seenEntry = new Set<string>();
    const stateMergedFiles = (state.merged_files as string[] | undefined) ?? [];
    for (const engine of installedEngines) {
      if (!engine.entryFile || seenEntry.has(engine.entryFile)) continue;
      seenEntry.add(engine.entryFile);

      const absEntry = join(projectRoot, engine.entryFile);
      const hash = manifest[engine.entryFile];
      const isMerged = stateMergedFiles.includes(engine.entryFile);
      const hasManagedMarkers =
        existsSync(absEntry) &&
        readFileSync(absEntry, 'utf8').includes(MARKER_START) &&
        readFileSync(absEntry, 'utf8').includes(MARKER_END);

      const status = hash ? fileStatus(projectRoot, engine.entryFile, hash) : 'missing';
      if (status === 'intact' || status === 'missing' || isMerged || hasManagedMarkers) {
        await writer.installEntryFile(engine, {
          force: true,
          nonInteractive: true,
          outputFolder: String(state.output_folder ?? '.specman'),
          gateMode: String(state.gate_mode ?? 'task'),
          gitStrategy: String(state.git_strategy ?? 'story'),
        });
      }
    }

    const statePath = join(projectRoot, '.specman', 'state.json');
    const configPath = join(projectRoot, '.specman', 'config.toml');
    const { state: migratedState, migrationsApplied } = migrateState(readJsonSafe(statePath), pkgVersion);
    migratedState.agents = allAgents;

    if (dryRun) {
      const payload = {
        ok: true,
        dry_run: true,
        from_version: existing.version,
        to_version: pkgVersion,
        preserved_modified: modified,
        restored_missing: missing,
        migrations: migrationsApplied,
        operations: writer.operations,
      };
      if (jsonOutput) {
        console.log(JSON.stringify(payload, null, 2));
        return;
      }
      if (chalk) {
        console.log(chalk.cyan(`  Simulação v${existing.version} → v${pkgVersion} (nenhum arquivo alterado):`));
        console.log(chalk.gray(`    Operações planejadas: ${writer.operations.length}`));
        if (migrationsApplied.length > 0) {
          console.log(chalk.cyan(`    Migrações de schema: ${migrationsApplied.join(', ')}`));
        }
        console.log('');
      }
      return;
    }

    writeJsonAtomic(statePath, migratedState);
    writeFileSync(join(projectRoot, '.specman', 'version'), pkgVersion + '\n', 'utf8');
    if (existsSync(configPath)) {
      let nextCfg = updateTomlKey(readFileSync(configPath, 'utf8'), 'agents', 'installed', allAgents);
      nextCfg = updateTomlKey(nextCfg, 'mode', 'active', migratedState.mode);
      writeFileAtomic(configPath, nextCfg);
    }

    writer.saveCreatedFiles();
    const newManifest = buildManifest(projectRoot, writer.manifestPaths);
    const preservedEntries: Record<string, string> = {};
    let removedObsolete = 0;

    for (const [relPath, oldHash] of Object.entries(manifest)) {
      if (newManifest[relPath]) continue;
      if (relPath.replace(/\\/g, '/').startsWith('.specman/')) {
        if (existsSync(join(projectRoot, relPath))) preservedEntries[relPath] = oldHash;
        continue;
      }
      const st = fileStatus(projectRoot, relPath, oldHash);
      const absPath = join(projectRoot, relPath);
      if (st === 'intact' || cleanAll) {
        if (existsSync(absPath)) {
          rmSync(absPath, { force: true });
          removedObsolete++;
          let parent = dirname(absPath);
          while (parent !== projectRoot && existsSync(parent) && readdirSync(parent).length === 0) {
            rmSync(parent, { recursive: true, force: true });
            parent = dirname(parent);
          }
        }
      } else if (st === 'modified') {
        preservedEntries[relPath] = oldHash;
      }
    }

    saveManifest(projectRoot, { ...preservedEntries, ...newManifest });
    if (backup) finalizeBackup(backup.manifestPath, writer.createdFiles);

    if (jsonOutput) {
      console.log(JSON.stringify({
        ok: true,
        dry_run: false,
        from_version: existing.version,
        to_version: pkgVersion,
        backup_id: backup?.id ?? null,
        preserved_modified: modified,
        removed_obsolete: removedObsolete,
        migrations: migrationsApplied,
      }, null, 2));
      return;
    }

    if (chalk) {
      spinner?.succeed(chalk.cyan(`Spec-Man atualizado para v${pkgVersion}!`));
      if (migrationsApplied.length > 0) {
        console.log(chalk.gray(`  ✓ Schema migrado: ${migrationsApplied.join(', ')}`));
      }
      if (removedObsolete > 0) {
        console.log(chalk.gray(`  ✓ ${removedObsolete} arquivo(s)/pasta(s) obsoletos da versão anterior removidos`));
      }
      if (backup) {
        console.log(chalk.gray(`  ✓ Backup salvo: ${backup.id} (reverta com "npx @wester.toliveira/spec-man install --rollback")`));
      }
    }
  } catch (err) {
    if (chalk) spinner?.fail(chalk.red('Erro durante a atualização.'));
    throw err;
  }

  console.log('');
}
