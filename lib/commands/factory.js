import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import { checkExistingInstallation } from '../installer/validator.js';
import { detectEngines, ENGINES } from '../installer/detector.js';
import { buildDefaultAnswers } from '../installer/prompts.js';
import { Writer } from '../installer/writer.js';
import { buildManifest, saveManifest } from '../installer/manifest.js';
import { loadProjectConfig, updateTomlKey } from '../utils/config-loader.js';
import { readJsonSafe, writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';
import { CURRENT_SCHEMA_VERSION, validateAgainstSchema } from '../utils/schema-validator.js';
import { animateFactorySplash, renderFactoryLogo } from '../utils/banner.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');

const VALID_AUTONOMY = ['supervised', 'checkpoint', 'autonomous'];
const VALID_DEPLOY = ['none', 'docker', 'vercel', 'railway', 'fly'];

function getVersion() {
  try {
    return readJsonSafe(join(REPO_ROOT, 'package.json')).version ?? '2.4.0';
  } catch {
    return '2.4.0';
  }
}

function slugify(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'produto';
}

function getFlagValue(args, name) {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name) return args[i + 1] ?? null;
    if (args[i].startsWith(`${name}=`)) return args[i].slice(name.length + 1);
  }
  return null;
}

function extractIdea(args) {
  const valueFlags = new Set(['--dir', '--autonomy', '--stack', '--deploy', '--engines']);
  const parts = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (valueFlags.has(a)) {
      i++;
      continue;
    }
    if (a.startsWith('-')) continue;
    parts.push(a);
  }
  return parts.join(' ').trim();
}

export function hasExistingSourceCode(dirPath) {
  if (!existsSync(dirPath)) return false;
  const codeMarkers = [
    'src', 'app', 'packages', 'services', 'cmd', 'lib',
    'package.json', 'pom.xml', 'build.gradle', 'build.gradle.kts',
    'pyproject.toml', 'requirements.txt', 'go.mod', 'Cargo.toml', 'composer.json',
  ];
  return codeMarkers.some((m) => existsSync(join(dirPath, m)));
}

function nextFactoryDemandId(specsDir, slug) {
  let maxNum = 0;
  if (existsSync(specsDir)) {
    for (const entry of readdirSync(specsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const m = entry.name.match(/^F(\d+)-/i);
      if (m) maxNum = Math.max(maxNum, Number.parseInt(m[1], 10));
    }
  }
  const padded = String(maxNum + 1).padStart(3, '0');
  return `F${padded}-${slug}`;
}

export async function bootstrapFactoryRun(options = {}) {
  const {
    idea,
    targetDir,
    autonomy = 'checkpoint',
    stack = 'auto',
    deployTarget = 'docker',
    engines = null,
    allowExisting = false,
    dryRun = false,
  } = options;

  if (!idea || idea.trim().length < 3) {
    return { ok: false, error: 'Informe a ideia do software (ex.: npx spec-man factory "SaaS de agendamentos para clínicas").' };
  }
  if (!VALID_AUTONOMY.includes(autonomy)) {
    return { ok: false, error: `Autonomia inválida: "${autonomy}". Use: ${VALID_AUTONOMY.join(' | ')}.` };
  }
  if (!VALID_DEPLOY.includes(deployTarget)) {
    return { ok: false, error: `Deploy target inválido: "${deployTarget}". Use: ${VALID_DEPLOY.join(' | ')}.` };
  }

  const resolvedDir = resolve(targetDir);
  const existing = existsSync(resolvedDir) ? checkExistingInstallation(resolvedDir) : { installed: false };
  const loadedCfg = existing.installed ? loadProjectConfig(resolvedDir) : null;

  if (loadedCfg && loadedCfg.config.mode?.allow_factory_mode === false) {
    return {
      ok: false,
      blocked: true,
      error: 'SpecFactory bloqueada neste repositório (mode.allow_factory_mode = false em .specman/config.toml).',
    };
  }

  const allowExistingCfg = loadedCfg?.config.factory?.allow_existing_repo === true;
  if (hasExistingSourceCode(resolvedDir) && !allowExisting && !allowExistingCfg) {
    const suggested = `./${slugify(idea)}`;
    return {
      ok: false,
      blocked: true,
      error: `Diretório "${resolvedDir}" já contém código-fonte existente. Para evitar alterações indesejadas em projeto existente, passe --dir ${suggested} ou --allow-existing.`,
    };
  }

  const slug = slugify(idea);
  const outputFolder = existing.installed ? (existing.state.output_folder || '_sdd') : '_sdd';
  const specsDir = join(resolvedDir, outputFolder, 'specs');
  const demandId = nextFactoryDemandId(specsDir, slug);
  const demandDir = join(specsDir, demandId);
  const version = getVersion();
  const now = new Date().toISOString();

  const factoryRun = {
    schema_version: CURRENT_SCHEMA_VERSION,
    demand_id: demandId,
    idea: idea.trim(),
    autonomy,
    stack,
    deploy_target: deployTarget,
    stage: 'business',
    max_phase_retries: loadedCfg?.config.factory?.max_phase_retries ?? 3,
    retries: {},
    created_at: now,
    updated_at: now,
  };

  const schemaCheck = validateAgainstSchema(factoryRun, 'factory-run');
  if (!schemaCheck.valid) {
    return { ok: false, error: `factory-run.json inválido: ${schemaCheck.errors.join('; ')}` };
  }

  const phases = [
    { phase: 'business', agent: 'specman-po-product', artifact: 'business-case.md', gate: 'validate --phase business' },
    { phase: 'cto', agent: 'specman-cto', artifact: 'cto-blueprint.md', gate: 'validate --phase cto' },
    ...(autonomy === 'checkpoint' || autonomy === 'supervised'
      ? [{ phase: 'checkpoint', agent: 'human', artifact: 'gates-log.jsonl', gate: '1 confirmação rápida de produto/monetização/stack' }]
      : []),
    { phase: 'requirements', agent: 'specman-arquiteto', artifact: 'requirements.md', gate: 'validate --phase requirements' },
    { phase: 'design', agent: 'specman-arquiteto', artifact: 'design.md', gate: 'validate --phase design' },
    { phase: 'tasks', agent: 'specman-planner', artifact: 'tasks.md + backlog.json', gate: 'validate --phase tasks' },
    { phase: 'execution', agent: 'specman-coordinator', artifact: 'código + testes em ondas', gate: 'validate --diff' },
    { phase: 'verify', agent: 'specman-ci + specman-qa + specman-reviewer', artifact: 'ci/qa/review reports', gate: 'validate --diff --strict' },
    { phase: 'release', agent: 'specman-release', artifact: 'Dockerfile + smoke test + release-report.md', gate: 'validate --phase release' },
  ];

  if (dryRun) {
    return {
      ok: true,
      dry_run: true,
      target_dir: resolvedDir,
      installed_before: existing.installed,
      demand_id: demandId,
      mode: 'factory',
      factory_run: factoryRun,
      phases,
    };
  }

  mkdirSync(resolvedDir, { recursive: true });

  // Inicializa Git se for pasta nova/sem repositório
  if (!existsSync(join(resolvedDir, '.git'))) {
    try {
      execFileSync('git', ['init'], { cwd: resolvedDir, stdio: 'ignore' });
    } catch { /* ignore if git absent */ }
  }

  // Instala SpecMan automaticamente na pasta nova se ainda não instalado
  if (!existing.installed) {
    const detected = detectEngines(resolvedDir);
    const answers = buildDefaultAnswers(resolvedDir, detected);
    answers.mode = 'factory';
    answers.gate_mode = autonomy === 'supervised' ? 'task' : 'autopilot';
    if (engines && engines.length > 0) {
      const validIds = new Set(ENGINES.map((e) => e.id));
      const filtered = engines.filter((id) => validIds.has(id));
      if (filtered.length > 0) answers.engines = filtered;
    }

    const selectedEngines = ENGINES.filter((e) => answers.engines.includes(e.id));
    const writer = new Writer(resolvedDir);
    for (const agent of answers.agents) {
      for (const eng of selectedEngines) {
        await writer.installSkill(agent, eng.skillsDir);
        if (eng.universalSkillsDir && eng.universalSkillsDir !== eng.skillsDir) {
          await writer.installSkill(agent, eng.universalSkillsDir);
        }
      }
    }
    const seenEntry = new Set();
    for (const eng of selectedEngines) {
      if (!eng.entryFile || seenEntry.has(eng.entryFile)) continue;
      seenEntry.add(eng.entryFile);
      await writer.installEntryFile(eng, {
        nonInteractive: true,
        outputFolder: answers.output_folder,
        gateMode: answers.gate_mode,
        gitStrategy: answers.git_strategy,
      });
    }
    writer.createStateAndConfig(answers, version);
    writer.updateGitignore(answers.output_folder, false);
    writer.saveCreatedFiles();
    saveManifest(resolvedDir, buildManifest(resolvedDir, writer.manifestPaths));
  }

  // Atualiza state.json e config.toml para mode = factory + active_demand
  const statePath = join(resolvedDir, '.specman', 'state.json');
  const configPath = join(resolvedDir, '.specman', 'config.toml');
  const state = readJsonSafe(statePath);
  if (state.active_demand && state.active_demand !== demandId) {
    state.paused_demands = [...new Set([...(state.paused_demands ?? []), state.active_demand])];
  }
  state.mode = 'factory';
  state.active_demand = demandId;
  state.gate_mode = autonomy === 'supervised' ? 'task' : 'autopilot';
  writeJsonAtomic(statePath, state);

  if (existsSync(configPath)) {
    let cfgText = readFileSync(configPath, 'utf8');
    cfgText = updateTomlKey(cfgText, 'mode', 'active', 'factory');
    cfgText = updateTomlKey(cfgText, 'factory', 'autonomy', autonomy);
    cfgText = updateTomlKey(cfgText, 'factory', 'default_stack', stack);
    cfgText = updateTomlKey(cfgText, 'factory', 'deploy_target', deployTarget);
    cfgText = updateTomlKey(cfgText, 'gates', 'execution_level', state.gate_mode);
    writeFileAtomic(configPath, cfgText);
  }

  // Cria artefatos iniciais da fábrica
  mkdirSync(demandDir, { recursive: true });
  writeFileSync(
    join(demandDir, 'idea.md'),
    [
      `# Ideia — ${demandId}`,
      '',
      `> **Modo:** SpecFactory | **Autonomia:** \`${autonomy}\` | **Stack:** \`${stack}\` | **Deploy:** \`${deployTarget}\``,
      `> **Criado em:** ${now}`,
      '',
      '## Briefing Inicial',
      idea.trim(),
      '',
    ].join('\n'),
    'utf8'
  );
  writeJsonAtomic(join(demandDir, 'factory-run.json'), factoryRun);

  return {
    ok: true,
    dry_run: false,
    target_dir: resolvedDir,
    demand_id: demandId,
    mode: 'factory',
    factory_run: factoryRun,
    phases,
  };
}

export default async function factoryCommand(args = []) {
  const jsonOutput = args.includes('--json');
  const dryRun = args.includes('--dry-run');
  const noAnim = args.includes('--no-anim');
  const allowExisting = args.includes('--allow-existing');

  const idea = extractIdea(args);
  const rawDir = getFlagValue(args, '--dir');
  const autonomy = getFlagValue(args, '--autonomy') ?? 'checkpoint';
  const stack = getFlagValue(args, '--stack') ?? 'auto';
  const deployTarget = getFlagValue(args, '--deploy') ?? 'docker';
  const rawEngines = getFlagValue(args, '--engines');
  const engines = rawEngines ? rawEngines.split(',').map((s) => s.trim()).filter(Boolean) : null;

  const targetDir = rawDir ? resolve(process.cwd(), rawDir) : resolve(process.cwd());

  const result = await bootstrapFactoryRun({
    idea,
    targetDir,
    autonomy,
    stack,
    deployTarget,
    engines,
    allowExisting,
    dryRun,
  });

  if (!result.ok) {
    if (jsonOutput) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      const { default: chalk } = await import('chalk');
      console.error(chalk.red(`\n  ✗ ${result.error}\n`));
    }
    process.exitCode = 1;
    return;
  }

  if (jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  console.log(renderFactoryLogo(chalk));
  console.log('');
  if (!noAnim && !dryRun) {
    await animateFactorySplash(chalk);
  }

  const title = dryRun ? 'Simulação SpecFactory (--dry-run)' : 'SpecFactory Inicializada!';
  console.log(chalk.hex('#e879f9').bold(`  ⚙ ${title}`));
  console.log(chalk.gray('  ────────────────────────────────────────────────────────────────────'));
  console.log(`  ${chalk.cyan('Demanda:')}     ${result.demand_id}`);
  console.log(`  ${chalk.cyan('Diretório:')}   ${result.target_dir}`);
  console.log(`  ${chalk.cyan('Ideia:')}       ${result.factory_run.idea}`);
  console.log(`  ${chalk.cyan('Autonomia:')}   ${result.factory_run.autonomy}`);
  console.log(`  ${chalk.cyan('Stack:')}       ${result.factory_run.stack}`);
  console.log(`  ${chalk.cyan('Deploy:')}      ${result.factory_run.deploy_target}`);
  console.log(chalk.gray('  ────────────────────────────────────────────────────────────────────'));
  console.log(chalk.bold('\n  Pipeline da Fábrica:'));
  for (const p of result.phases) {
    console.log(`    • ${chalk.hex('#f97316')(p.phase.padEnd(13))} ${p.agent} ${chalk.gray(`→ ${p.artifact} (${p.gate})`)}`);
  }
  console.log('');
  if (!dryRun) {
    console.log(chalk.hex('#10b981')(`  → Abra seu harness em "${result.target_dir}" e digite "/specman" (retomada automática já inicia a fase PO/Negócio).`));
    console.log(chalk.gray('  → Após ir para produção, rode "npx spec-man mode control" para manutenção com controle máximo.\n'));
  }
}
