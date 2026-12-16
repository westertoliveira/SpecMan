import { join, resolve, dirname } from 'path';
import { existsSync, readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { detectEngines, ENGINES } from '../installer/detector.js';
import { checkExistingInstallation, normalizeGateMode } from '../installer/validator.js';
import { runInstallPrompts, buildDefaultAnswers, ALL_AGENTS } from '../installer/prompts.js';
import { Writer } from '../installer/writer.js';
import { buildManifest, saveManifest, loadManifest } from '../installer/manifest.js';
import { createBackup, finalizeBackup, listBackups, restoreBackup } from '../installer/backup.js';
import { migrateLegacyAgentSkills } from '../installer/agent-migrations.js';
import { normalizeMode } from './mode.js';
import { syncToOpenBot } from './openbot.js';
import { setupSuperboard } from './superboard.js';
import { readJsonSafe, writeJsonAtomic, writeFileAtomic } from '../utils/json-safe.js';
import { migrateState } from '../utils/schema-validator.js';
import { updateTomlKey } from '../utils/config-loader.js';
import { clearTerminalForLogo, renderArcadeHeader, renderLogo, renderGhost, AGENT_GHOSTS, animateSplash, animateSquadEntrance } from '../utils/banner.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');

function getVersion() {
  try {
    return readJsonSafe(join(REPO_ROOT, 'package.json')).version ?? '1.0.0';
  } catch {
    return '1.0.0';
  }
}

function parseFlags(args = []) {
  const flags = {
    yes: false,
    noAnim: false,
    dryRun: false,
    offline: false,
    json: false,
    rollback: false,
    rollbackId: null,
    listBackups: false,
    engines: null,
    gate: null,
    mode: null,
    withOpenbot: false,
    withSuperboard: false,
    openbotDir: null,
  };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--yes' || arg === '-y') flags.yes = true;
    else if (arg === '--no-anim') flags.noAnim = true;
    else if (arg === '--dry-run') flags.dryRun = true;
    else if (arg === '--offline') flags.offline = true;
    else if (arg === '--json') flags.json = true;
    else if (arg === '--full') {
      flags.withOpenbot = true;
      flags.withSuperboard = true;
    } else if (arg === '--with-openbot') {
      flags.withOpenbot = true;
    } else if (arg === '--with-superboard') {
      flags.withSuperboard = true;
    } else if (arg === '--openbot-dir' && args[i + 1]) {
      flags.openbotDir = args[++i];
    } else if (arg.startsWith('--openbot-dir=')) {
      flags.openbotDir = arg.slice('--openbot-dir='.length) || null;
    } else if (arg === '--list-backups') flags.listBackups = true;
    else if (arg === '--rollback') {
      flags.rollback = true;
      if (args[i + 1] && !args[i + 1].startsWith('-')) {
        flags.rollbackId = args[i + 1];
        i++;
      }
    } else if (arg.startsWith('--rollback=')) {
      flags.rollback = true;
      flags.rollbackId = arg.slice('--rollback='.length) || null;
    } else if (arg.startsWith('--engines=')) {
      flags.engines = arg.slice('--engines='.length).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (arg.startsWith('--gate=')) {
      flags.gate = normalizeGateMode(arg.slice('--gate='.length));
    } else if (arg.startsWith('--mode=')) {
      flags.mode = normalizeMode(arg.slice('--mode='.length));
    } else if (arg === '--learn') {
      flags.mode = 'learn';
    } else if (arg === '--factory') {
      flags.mode = 'factory';
    }
  }
  return flags;
}

export default async function install(args = []) {
  const flags = parseFlags(args);
  const projectRoot = resolve(process.cwd());
  const version = getVersion();

  if (flags.listBackups) {
    const backups = listBackups(projectRoot);
    if (flags.json) {
      console.log(JSON.stringify({ ok: true, backups }, null, 2));
      return;
    }
    const { default: chalk } = await import('chalk');
    console.log(chalk.bold('\n  spec-man: Backups de Instalação\n'));
    if (backups.length === 0) {
      console.log(chalk.gray('  Nenhum backup encontrado em .specman/.backups/.\n'));
      return;
    }
    for (const b of backups) {
      console.log(`  • ${chalk.cyan(b.id)} (${b.reason}, v${b.version || '?'}) — ${b.snapshotted_count} snapshot(s), ${b.created_count} criado(s)`);
    }
    console.log('');
    return;
  }

  if (flags.rollback) {
    try {
      const restored = restoreBackup(projectRoot, flags.rollbackId);
      if (flags.json) {
        console.log(JSON.stringify(restored, null, 2));
        return;
      }
      const { default: chalk } = await import('chalk');
      console.log(chalk.green(`\n  ✓ Rollback concluído a partir do backup "${restored.id}"`));
      console.log(chalk.gray(`    Restaurados: ${restored.restoredFiles.length} · Removidos: ${restored.removedFiles.length}\n`));
      return;
    } catch (err) {
      if (flags.json) {
        console.log(JSON.stringify({ ok: false, error: err.message }, null, 2));
      } else {
        const { default: chalk } = await import('chalk');
        console.error(chalk.red(`\n  ✗ Falha no rollback: ${err.message}\n`));
      }
      process.exitCode = 1;
      return;
    }
  }

  const silentMode = flags.json;
  const nonInteractive = flags.yes || flags.dryRun || flags.json;
  const chalk = silentMode ? null : (await import('chalk')).default;
  const ora = silentMode ? null : (await import('ora')).default;

  if (!silentMode) {
    clearTerminalForLogo();
    if (!flags.dryRun) {
      if (!flags.yes && !flags.noAnim && process.stdout.isTTY && !process.env.CI && !process.env.NO_COLOR) {
        console.log(renderArcadeHeader(chalk));
        console.log('');
        await animateSplash(chalk);
        await animateSquadEntrance(chalk);
        console.log('');
      } else {
        console.log(renderLogo(chalk));
        console.log('');
      }
    } else {
      console.log(chalk.bold(`\n  spec-man v${version}: Simulação de Instalação (--dry-run)\n`));
    }
    console.log(chalk.hex('#38bdf8').bold('  [1/3] Ambiente & Detecção'));
    console.log(chalk.gray(`  Diretório: ${projectRoot}`));
    if (flags.offline) {
      console.log(chalk.green('  ✓ Modo offline ativo (zero requisições de rede, zero telemetria)'));
    }
    console.log('');
  }

  const existing = checkExistingInstallation(projectRoot);
  if (existing.installed && !nonInteractive) {
    console.log(chalk.yellow(`  O spec-man já está instalado (v${existing.version}) neste projeto.\n`));
    const { default: inquirer } = await import('inquirer');
    const { proceed } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'proceed',
        message: 'Deseja reinstalar ou atualizar a configuração?',
        default: false,
      },
    ]);
    if (!proceed) {
      console.log(chalk.gray('\n  Instalação cancelada.\n'));
      return;
    }
  }

  const detectedEngines = detectEngines(projectRoot);
  const detectedNames = detectedEngines.filter((e) => e.detected).map((e) => e.name);
  if (!silentMode && !nonInteractive) {
    if (detectedNames.length > 0) {
      console.log(chalk.green(`  ✓ Harnesses detectados: ${detectedNames.join(', ')}\n`));
    } else {
      console.log(chalk.gray('  ○ Nenhum harness pré-detectado — selecione abaixo os que você usa.\n'));
    }
    console.log(chalk.hex('#38bdf8').bold('  [2/3] Configuração do Squad\n'));
  }

  let answers;
  if (nonInteractive) {
    answers = buildDefaultAnswers(projectRoot, detectedEngines);
    if (flags.engines && flags.engines.length > 0) {
      const validIds = new Set(ENGINES.map((e) => e.id));
      answers.engines = flags.engines.filter((id) => validIds.has(id));
      if (answers.engines.length === 0) answers.engines = ['claude-code', 'antigravity', 'codex'];
    }
    if (flags.gate) answers.gate_mode = flags.gate;
    if (flags.mode) answers.mode = flags.mode;
  } else {
    try {
      answers = await runInstallPrompts(projectRoot, detectedEngines);
    } catch (err) {
      if (err.isTtyError || err.message?.includes('cancel')) {
        console.log(chalk.gray('\n  Instalação cancelada.\n'));
        return;
      }
      throw err;
    }
  }

  const selectedEngines = ENGINES.filter((e) => answers.engines.includes(e.id));

  // Snapshot pré-instalação (somente quando não for dry-run)
  let backup = null;
  if (!flags.dryRun) {
    const candidateFiles = [
      '.gitignore',
      '.specman/state.json',
      '.specman/config.toml',
      '.specman/_config/files-manifest.json',
      ...selectedEngines.map((e) => e.entryFile).filter(Boolean),
    ];
    backup = createBackup(projectRoot, candidateFiles, { reason: 'install', version });
  }

  if (!silentMode && !flags.dryRun) {
    console.log('');
    console.log(chalk.hex('#38bdf8').bold('  [3/3] Instalando agentes, templates e manifesto\n'));
  }

  const writer = new Writer(projectRoot, { dryRun: flags.dryRun });
  const agentCount = Math.max(1, answers.agents.length - 1);
  const spinner = !silentMode && !flags.dryRun
    ? ora({ text: `Instalando os ${agentCount} agentes e guia de ajuda...`, color: 'cyan' }).start()
    : null;

  const existingManifestBefore = existing.installed ? loadManifest(projectRoot) : {};
  const legacyMigration = existing.installed
    ? migrateLegacyAgentSkills(projectRoot, selectedEngines, existingManifestBefore, { dryRun: flags.dryRun })
    : { migratedDirs: [], migratedCustomFiles: [], removedLegacyManifestKeys: [] };

  try {
    for (const agent of answers.agents) {
      for (const engine of selectedEngines) {
        await writer.installSkill(agent, engine.skillsDir);
        if (engine.universalSkillsDir && engine.universalSkillsDir !== engine.skillsDir) {
          await writer.installSkill(agent, engine.universalSkillsDir);
        }
      }
    }

    spinner?.stop();

    const seenEntryFiles = new Set();
    for (const engine of selectedEngines) {
      if (!engine.entryFile || seenEntryFiles.has(engine.entryFile)) continue;
      seenEntryFiles.add(engine.entryFile);
      await writer.installEntryFile(engine, {
        nonInteractive,
        outputFolder: answers.output_folder,
        gateMode: answers.gate_mode,
        gitStrategy: answers.git_strategy,
      });
    }

    if (!flags.dryRun) spinner?.start('Criando estrutura .specman/ e Base de Conhecimento...');
    writer.createStateAndConfig(answers, version);

    if (!flags.dryRun && existing.installed) {
      const statePath = join(projectRoot, '.specman', 'state.json');
      const configPath = join(projectRoot, '.specman', 'config.toml');
      if (existsSync(statePath)) {
        const { state: s } = migrateState(readJsonSafe(statePath), version);
        s.engines = answers.engines;
        s.agents = answers.agents;
        s.gate_mode = answers.gate_mode;
        s.git_strategy = answers.git_strategy;
        s.tracker = { ...(s.tracker ?? {}), provider: answers.tracker_provider };
        if (legacyMigration.migratedDirs.length > 0) {
          const removedSet = new Set(legacyMigration.migratedDirs.map((d) => d.from));
          s.created_files = (s.created_files ?? []).filter((p) => !removedSet.has(p.replace(/\\/g, '/')));
        }
        writeJsonAtomic(statePath, s);
      }
      if (existsSync(configPath)) {
        const nextCfg = updateTomlKey(readFileSync(configPath, 'utf8'), 'agents', 'installed', answers.agents);
        writeFileAtomic(configPath, nextCfg);
      }
    }

    writer.updateGitignore(answers.output_folder, answers.git_artifacts === 'gitignore');
    writer.saveCreatedFiles();

    if (!flags.dryRun) {
      if (spinner) spinner.text = 'Gerando manifest SHA-256...';
      const cleanedPrev = {};
      const removedLegacy = new Set(legacyMigration.removedLegacyManifestKeys);
      for (const [k, v] of Object.entries(existingManifestBefore)) {
        if (!removedLegacy.has(k.replace(/\\/g, '/'))) cleanedPrev[k] = v;
      }
      const newManifest = buildManifest(projectRoot, writer.manifestPaths);
      saveManifest(projectRoot, { ...cleanedPrev, ...newManifest });
      if (backup) {
        finalizeBackup(backup.manifestPath, [
          ...writer.createdFiles,
          '.specman/_config/files-manifest.json',
        ]);
      }
      spinner?.succeed(chalk.cyan('Instalação do Spec-Man concluída!'));
    }
  } catch (err) {
    spinner?.fail(chalk.red('Erro durante a instalação.'));
    throw err;
  }

  const enableOpenbot = Boolean(flags.withOpenbot || answers.with_openbot);
  const enableSuperboard = Boolean(flags.withSuperboard || answers.with_superboard);
  let openbotRes = null;
  let superboardRes = null;

  if (enableOpenbot) {
    openbotRes = syncToOpenBot(projectRoot, { target: flags.openbotDir, dryRun: flags.dryRun });
    if (!flags.dryRun) {
      const cfgPath = join(projectRoot, '.specman', 'config.toml');
      if (existsSync(cfgPath)) {
        let cfg = updateTomlKey(readFileSync(cfgPath, 'utf8'), 'openbot', 'enabled', true);
        if (flags.openbotDir) cfg = updateTomlKey(cfg, 'openbot', 'root_dir', flags.openbotDir);
        writeFileAtomic(cfgPath, cfg);
      }
    }
  }

  if (enableSuperboard) {
    superboardRes = setupSuperboard(projectRoot, { dryRun: flags.dryRun });
  }

  if (flags.dryRun) {
    const summary = {
      ok: true,
      dry_run: true,
      offline: true,
      version,
      project: answers.project_name,
      engines: answers.engines,
      gate_mode: answers.gate_mode,
      openbot: openbotRes,
      superboard: superboardRes,
      operations: writer.operations,
    };
    if (flags.json) {
      console.log(JSON.stringify(summary, null, 2));
      return;
    }
    const created = writer.operations.filter((o) => o.action === 'create');
    const merged = writer.operations.filter((o) => o.action === 'merge' || o.action === 'update-block');
    const skipped = writer.operations.filter((o) => o.action === 'skip');
    console.log(chalk.cyan(`  Planejado (nenhum arquivo foi alterado):`));
    console.log(chalk.green(`    + Criar: ${created.length} item(ns)`));
    console.log(chalk.yellow(`    ~ Mesclar/atualizar bloco: ${merged.length} arquivo(s)`));
    console.log(chalk.gray(`    = Preservar/pular: ${skipped.length} item(ns)\n`));
    for (const op of writer.operations.filter((o) => o.preview)) {
      console.log(chalk.bold(`  [${op.action.toUpperCase()}] ${op.path}`));
      for (const line of op.preview.split('\n')) {
        if (line.startsWith('+ ')) console.log('    ' + chalk.green(line));
        else if (line.startsWith('- ')) console.log('    ' + chalk.red(line));
        else console.log('    ' + chalk.gray(line));
      }
      console.log('');
    }
    return;
  }

  if (flags.json) {
    console.log(JSON.stringify({
      ok: true,
      dry_run: false,
      offline: true,
      version,
      project: answers.project_name,
      engines: answers.engines,
      gate_mode: answers.gate_mode,
      backup_id: backup?.id ?? null,
      created_files: writer.createdFiles,
      merged_files: writer.mergedFiles,
      openbot: openbotRes,
      superboard: superboardRes,
    }, null, 2));
    return;
  }

  const hasSlash = selectedEngines.some((e) => e.slashCommands);
  const startCmd = hasSlash ? '/specman' : 'specman';

  console.log('');
  console.log(chalk.hex('#2563eb')('  ────────────────────────────────────────────────────────────────────'));
  console.log(`  ${chalk.hex('#facc15').bold('◐')} ${chalk.bold('Resumo da Instalação · Spec-Man')} ${chalk.gray(`v${version}`)}`);
  console.log(chalk.hex('#2563eb')('  ────────────────────────────────────────────────────────────────────'));
  console.log(`  ${chalk.cyan('Projeto:')}    ${answers.project_name}`);
  console.log(`  ${chalk.cyan('Harnesses:')}  ${selectedEngines.map((e) => e.name).join(', ')}`);
  console.log(`  ${chalk.cyan('Agentes:')}    ${ALL_AGENTS.length} instalados (9 Core + 1 Mentor · 7 Fases + 3 Mecanismos)`);
  const squadItems = Object.entries(AGENT_GHOSTS)
    .filter(([id]) => id !== 'specman-help')
    .map(([id, info]) => `${renderGhost(chalk, id)} ${chalk.hex(info.color)(info.persona.padEnd(13))}`);
  for (let i = 0; i < squadItems.length; i += 5) {
    const prefix = i === 0 ? `  ${chalk.cyan('Squad:')}      ` : '              ';
    console.log(`${prefix}${squadItems.slice(i, i + 5).join(' ')}`);
  }
  const modeLabel =
    answers.allow_factory_mode === false
      ? `${answers.mode} (factory bloqueado)`
      : answers.mode;
  console.log(`  ${chalk.cyan('Modo:')}       ${modeLabel}`);
  console.log(`  ${chalk.cyan('Gate atual:')} ${answers.gate_mode} (altere a qualquer momento com "npx spec-man gate task|autopilot")`);
  console.log(`  ${chalk.cyan('Git:')}        ${answers.git_strategy}`);
  console.log(`  ${chalk.cyan('KB:')}         7 pilares em .specman/knowledge/`);
  if (openbotRes?.ok) {
    console.log(`  ${chalk.cyan('OpenBot:')}    ${chalk.green('espelhado')} (${openbotRes.agentsCount} agentes em ${openbotRes.openbotRoot})`);
  }
  if (superboardRes?.ok) {
    console.log(`  ${chalk.cyan('SuperBoard:')} ${chalk.green('configurado')} (${superboardRes.guardrailsPath})`);
  }
  if (backup) {
    console.log(`  ${chalk.cyan('Backup:')}     ${backup.id} (desfaça com "npx spec-man install --rollback")`);
  }
  console.log(chalk.hex('#2563eb')('  ────────────────────────────────────────────────────────────────────'));
  console.log('');
  console.log(chalk.cyan(`  → Abra seu harness e digite "${startCmd}" para começar uma nova demanda.`));
  console.log(chalk.gray(`  → Execute "npx spec-man doctor" para checar o ambiente e conectores.`));
  console.log(chalk.hex('#a855f7')(`  → Execute "npx spec-man squad" para ver o squad neon animado.\n`));
}
