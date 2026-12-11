import { existsSync, readdirSync, rmSync, writeFileSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import semver from 'semver';
import { checkExistingInstallation } from '../installer/validator.js';
import { migrateV1ToV2 } from '../migrations/v2.0.0.js';
import { loadManifest, saveManifest, buildManifest, fileStatus } from '../installer/manifest.js';
import { Writer } from '../installer/writer.js';
import { ENGINES } from '../installer/detector.js';
import { listAllAgentIds } from '../installer/prompts.js';
import { readJsonSafe, writeJsonAtomic } from '../utils/json-safe.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');

function getPackageVersion() {
  try {
    return readJsonSafe(join(REPO_ROOT, 'package.json')).version ?? '1.0.0';
  } catch {
    return '1.0.0';
  }
}

export default async function update(args = []) {
  const { default: chalk } = await import('chalk');
  const { default: ora } = await import('ora');

  const autoYes = args.includes('--yes') || args.includes('-y');
  const cleanAll = args.includes('--clean');
  const projectRoot = resolve(process.cwd());

  console.log(chalk.bold('\n  spec-man: Atualização\n'));

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    console.log(chalk.yellow('  O spec-man não está instalado neste diretório.'));
    console.log('  Execute ' + chalk.bold('npx spec-man install') + ' primeiro.\n');
    return;
  }

  const pkgVersion = getPackageVersion();
  const manifest = loadManifest(projectRoot);
  const state = existing.state;
  const fromVersion = state.version ?? '1.0.0';
  const needsV2Migration = semver.valid(fromVersion) && semver.lt(fromVersion, '2.0.0');
  const allAgents = listAllAgentIds();
  const installedEngines = ENGINES.filter((e) => (state.engines ?? []).includes(e.id));

  const modified = [];
  const intact = [];
  const missing = [];

  for (const [relPath, hash] of Object.entries(manifest)) {
    const status = fileStatus(projectRoot, relPath, hash);
    if (status === 'modified') modified.push(relPath);
    else if (status === 'missing') missing.push(relPath);
    else intact.push(relPath);
  }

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

  if (!autoYes) {
    const { default: inquirer } = await import('inquirer');
    const { confirm } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirm',
        message: `Atualizar arquivos intactos para v${pkgVersion}?`,
        default: true,
      },
    ]);
    if (!confirm) {
      console.log(chalk.gray('\n  Atualização cancelada.\n'));
      return;
    }
  }

  const writer = new Writer(projectRoot);
  const modifiedSet = new Set(modified.map((f) => f.replace(/\\/g, '/')));
  const spinner = ora({ text: 'Atualizando agentes e templates...', color: 'cyan' }).start();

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
            if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
            await writer.installSkill(agent, dir);
          }
        }
      }
    }

    writer.refreshArtifactTemplates(modifiedSet);

    for (const engine of installedEngines) {
      if (!engine.entryFile) continue;
      const hash = manifest[engine.entryFile];
      if (!hash) continue;
      const status = fileStatus(projectRoot, engine.entryFile, hash);
      if (status === 'intact' || status === 'missing') {
        await writer.installEntryFile(engine, {
          force: true,
          nonInteractive: true,
          outputFolder: state.output_folder ?? '_sdd',
          gateMode: state.gate_mode ?? 'task',
          gitStrategy: state.git_strategy ?? 'story',
        });
      }
    }

    const statePath = join(projectRoot, '.sdd-flow', 'state.json');
    const nextState = readJsonSafe(statePath);
    let migrationInfo = null;
    if (needsV2Migration) {
      migrationInfo = migrateV1ToV2(projectRoot, nextState);
    }
    nextState.agents = allAgents;
    nextState.version = pkgVersion;
    writeJsonAtomic(statePath, nextState);
    writeFileSync(join(projectRoot, '.sdd-flow', 'version'), pkgVersion + '\n', 'utf8');

    writer.saveCreatedFiles();
    const newManifest = buildManifest(projectRoot, writer.manifestPaths);
    const preservedEntries = {};
    let removedObsolete = 0;

    for (const [relPath, oldHash] of Object.entries(manifest)) {
      if (newManifest[relPath]) continue;
      // Configuração, estado e recursos locais não são arquivos obsoletos só
      // porque o Writer não precisou recriá-los nesta atualização.
      if (relPath.replace(/\\/g, '/').startsWith('.sdd-flow/')) {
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

    // Limpar pastas de skill legadas (sdd-flow) e templates v1 obsoletos
    const legacyTemplates = [
      'spec-template.md',
      'plan-template.md',
      'live-status-template.md',
      'traceability-template.md',
      'task-summary-template.md',
      'architecture-template.md',
    ];
    for (const tpl of legacyTemplates) {
      const rel = `.sdd-flow/templates/${tpl}`;
      if (!modifiedSet.has(rel) || cleanAll) {
        const abs = join(projectRoot, rel);
        if (existsSync(abs)) {
          rmSync(abs, { force: true });
          removedObsolete++;
        }
      }
    }
    for (const engine of installedEngines) {
      const dirs = [engine.skillsDir, engine.universalSkillsDir].filter(Boolean);
      for (const dir of new Set(dirs)) {
        for (const legacySkill of ['sdd-flow', 'sdd', 'sdd-flow-help']) {
          const legacyRelDir = `${dir}/${legacySkill}`.replace(/\\/g, '/');
          const hasEdit = modified.some((f) => f.replace(/\\/g, '/').startsWith(legacyRelDir));
          const legacyAbs = join(projectRoot, dir, legacySkill);
          if (existsSync(legacyAbs) && (!hasEdit || cleanAll)) {
            rmSync(legacyAbs, { recursive: true, force: true });
            removedObsolete++;
          }
        }
      }
    }

    saveManifest(projectRoot, { ...preservedEntries, ...newManifest });

    spinner.succeed(chalk.cyan(`spec-man atualizado para v${pkgVersion}!`));
    if (removedObsolete > 0) {
      console.log(chalk.gray(`  ✓ ${removedObsolete} arquivo(s)/pasta(s) obsoletos da versão anterior removidos`));
    }
    if (migrationInfo) {
      console.log(chalk.gray(`  ✓ Migração v1 → v2 aplicada (gate: ${migrationInfo.gateMode}, demandas convertidas: ${migrationInfo.migratedDemands})`));
    }
  } catch (err) {
    spinner.fail(chalk.red('Erro durante a atualização.'));
    throw err;
  }

  console.log('');
}
