import { createHash } from 'crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'fs';
import { homedir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { AGENT_REGISTRY, SDLC_PHASES } from '../agents/registry.js';
import { loadProjectConfig } from '../utils/config-loader.js';
import { readJsonSafe, writeJsonAtomic } from '../utils/json-safe.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');
const MIRROR_MANIFEST_FILE = '.specman-mirror.json';

function sha256(content) {
  return createHash('sha256').update(String(content ?? ''), 'utf8').digest('hex');
}

function expandHome(p) {
  if (!p) return p;
  if (p === '~') return homedir();
  if (p.startsWith('~/') || p.startsWith('~\\')) {
    return join(homedir(), p.slice(2));
  }
  return p;
}

function getFlagValue(args, names) {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    for (const name of names) {
      if (arg === name) return args[i + 1] ?? null;
      if (arg.startsWith(`${name}=`)) return arg.slice(name.length + 1);
    }
  }
  return null;
}

function getAgentsSourceRoot(projectRoot) {
  const localAgents = join(projectRoot, 'agents', 'specman', 'SKILL.md');
  if (existsSync(localAgents)) return join(projectRoot, 'agents');
  return join(REPO_ROOT, 'agents');
}

export function resolveOpenBotRoot(projectRoot, explicitTarget = null) {
  if (explicitTarget) return resolve(expandHome(explicitTarget));
  try {
    const loaded = loadProjectConfig(projectRoot);
    const cfgDir = loaded?.config?.openbot?.root_dir;
    if (cfgDir) return resolve(expandHome(cfgDir));
  } catch {
    // fallback para ~/OpenBot quando fora de um projeto instalado
  }
  return resolve(join(homedir(), 'OpenBot'));
}

function buildAgentInstructions(agent, skillContent) {
  const phases = (agent.phases ?? []).join(' | ');
  const pillars = (agent.knowledgePillars ?? []).map((p) => `.specman/knowledge/${p}.md`).join(', ');
  return [
    `<!-- specman-mirror: ${agent.id} -->`,
    `# ${agent.name} (${agent.id})`,
    '',
    `- **Papel:** ${agent.role}`,
    `- **Fases SDLC:** ${phases}`,
    `- **Base de Conhecimento (carregar antes de cada tarefa):** ${pillars || '(nenhum)'}`,
    '- **Mecanismos obrigatórios:** revisão de todo artefato contra a KB (com limite `max_review_cycles`), escalonamento humano em falhas/ambiguidade/risco (`risk_approval`), e propostas na KB via `npx @wester.toliveira/spec-man kb propose` (aprovação via `kb approve`).',
    '- **Guardrails determinísticos:** execute `npx @wester.toliveira/spec-man validate --diff` e `npx @wester.toliveira/spec-man trace` na Fase 5; gates humanos sempre via `npx @wester.toliveira/spec-man gate approve <gate>`.',
    '',
    '---',
    '',
    skillContent.trim(),
    '',
  ].join('\n');
}

function buildSdlcWorkflowDefinition() {
  return {
    schema: 'specman-openbot-workflow/v2',
    name: 'SpecMan SDLC — 7 Fases + 3 Mecanismos (10 Agentes)',
    paused_by_default: true,
    phases: SDLC_PHASES,
    mechanisms: {
      knowledge_base: '.specman/knowledge/',
      review_all_artifacts_against_kb: true,
      max_review_cycles: 2,
      human_escalation_triggers: ['max_review_cycles_reached', 'ambiguity', 'high_risk_domain'],
    },
    nodes: [
      { id: 'phase-1-requirements', phase: 1, title: 'Requirements & Analysis', agents: ['specman-arquiteto'], reviewer: 'specman-reviewer', gate: 'requirements (opcional) / risk_approval' },
      { id: 'phase-2-design', phase: 2, title: 'Design & Architecture', agents: ['specman-arquiteto', 'specman-designer'], reviewer: 'specman-reviewer', gate: 'design (se UI) / risk_approval' },
      { id: 'phase-3-planning', phase: 3, title: 'Planning & Decomposition', agents: ['specman-planner'], reviewer: 'specman-reviewer', gate: 'plan (humano)', human_approval_required: true },
      { id: 'phase-4-build', phase: 4, title: 'Implementation & Build', agents: ['specman-dev-senior-backend', 'specman-dev-senior-frontend'], reviewer: 'specman-reviewer', gate: 'db_migration / dependency_approval / risk_approval' },
      { id: 'phase-5-verification', phase: 5, title: 'Test & Verification', agents: ['specman-qa', 'specman-reviewer'], command: 'npx @wester.toliveira/spec-man validate --diff && npx @wester.toliveira/spec-man trace', gate: 'pr_merge (humano)', human_approval_required: true },
      { id: 'phase-6-deployment', phase: 6, title: 'Deployment & Release', agents: ['specman-ops', 'specman-qa'], reviewer: 'specman-reviewer', command: 'npx @wester.toliveira/spec-man validate --phase release', gate: 'deploy (humano)', human_approval_required: true },
      { id: 'phase-7-operations', phase: 7, title: 'Operations & Maintenance', agents: ['specman-ops', 'specman'], reviewer: 'specman-reviewer', gate: 'rollback / kb_update (humano)' },
    ],
    edges: [
      { from: 'phase-1-requirements', to: 'phase-2-design', requires_kb_review: true },
      { from: 'phase-2-design', to: 'phase-3-planning', requires_kb_review: true },
      { from: 'phase-3-planning', to: 'phase-4-build', requires_kb_review: true, requires_human_gate: 'plan' },
      { from: 'phase-4-build', to: 'phase-5-verification' },
      { from: 'phase-5-verification', to: 'phase-4-build', condition: 'qa_or_kb_review_failed_within_limit' },
      { from: 'phase-5-verification', to: 'phase-6-deployment', requires_kb_review: true, requires_human_gate: 'pr_merge' },
      { from: 'phase-6-deployment', to: 'phase-7-operations', requires_human_gate: 'deploy' },
      { from: 'phase-7-operations', to: 'phase-1-requirements', kind: 'knowledge_proposal' },
    ],
    demand_presets: {
      greenfield: ['phase-1-requirements', 'phase-2-design', 'phase-3-planning', 'phase-4-build', 'phase-5-verification', 'phase-6-deployment', 'phase-7-operations'],
      feature: ['phase-1-requirements', 'phase-2-design', 'phase-3-planning', 'phase-4-build', 'phase-5-verification', 'phase-6-deployment', 'phase-7-operations'],
      lite: ['phase-1-requirements', 'phase-4-build', 'phase-5-verification', 'phase-7-operations'],
      bugfix: ['phase-1-requirements', 'phase-4-build', 'phase-5-verification', 'phase-6-deployment', 'phase-7-operations'],
      refactor: ['phase-1-requirements', 'phase-2-design', 'phase-3-planning', 'phase-4-build', 'phase-5-verification', 'phase-7-operations'],
      investigate: ['phase-1-requirements', 'phase-7-operations'],
      upgrade: ['phase-1-requirements', 'phase-2-design', 'phase-3-planning', 'phase-4-build', 'phase-5-verification', 'phase-6-deployment', 'phase-7-operations'],
    },
  };
}

function collectAgentFiles(agentsSourceRoot, agentId) {
  const baseDir = join(agentsSourceRoot, agentId);
  const files = [];
  const skillPath = join(baseDir, 'SKILL.md');
  if (existsSync(skillPath)) {
    files.push({ rel: 'SKILL.md', abs: skillPath, content: readFileSync(skillPath, 'utf8') });
  }
  const refsDir = join(baseDir, 'references');
  if (existsSync(refsDir)) {
    for (const entry of readdirSync(refsDir).sort()) {
      if (!entry.endsWith('.md')) continue;
      const abs = join(refsDir, entry);
      files.push({ rel: `references/${entry}`, abs, content: readFileSync(abs, 'utf8') });
    }
  }
  return files;
}

function loadMirrorManifest(openbotRoot) {
  const path = join(openbotRoot, MIRROR_MANIFEST_FILE);
  if (!existsSync(path)) return { schema_version: '1.0', synced_at: null, files: {} };
  try {
    const parsed = readJsonSafe(path);
    return { schema_version: parsed.schema_version || '1.0', synced_at: parsed.synced_at || null, files: parsed.files || {} };
  } catch {
    return { schema_version: '1.0', synced_at: null, files: {} };
  }
}

export function syncToOpenBot(projectRoot, options = {}) {
  const { target = null, dryRun = false, force = false, preserveModelConfig = true } = options;
  const openbotRoot = resolveOpenBotRoot(projectRoot, target);
  const agentsSourceRoot = getAgentsSourceRoot(projectRoot);
  const manifest = loadMirrorManifest(openbotRoot);
  const nextManifestFiles = { ...manifest.files };

  const written = [];
  const skippedDrift = [];
  const preservedConfigs = [];

  function writeMirrored(relKey, absDest, content) {
    const nextHash = sha256(content);
    const prevHash = manifest.files[relKey];
    if (existsSync(absDest)) {
      const currentHash = sha256(readFileSync(absDest, 'utf8'));
      if (currentHash === nextHash) {
        nextManifestFiles[relKey] = nextHash;
        return;
      }
      if (prevHash && currentHash !== prevHash && !force) {
        skippedDrift.push({ path: relKey, reason: 'Modificado localmente no OpenBot (use "openbot pull" ou "--force")' });
        return;
      }
    }
    written.push(relKey);
    nextManifestFiles[relKey] = nextHash;
    if (!dryRun) {
      mkdirSync(dirname(absDest), { recursive: true });
      writeFileSync(absDest, content, 'utf8');
    }
  }

  for (const agent of AGENT_REGISTRY) {
    const files = collectAgentFiles(agentsSourceRoot, agent.id);
    const skillFile = files.find((f) => f.rel === 'SKILL.md');
    if (!skillFile) continue;

    // 1. Agents/<id>/AGENTS.md (padrão nativo do OpenBot) + Agents/<id>/instructions.md
    const instructionsContent = buildAgentInstructions(agent, skillFile.content);
    const agentsMdRel = `Agents/${agent.id}/AGENTS.md`;
    writeMirrored(agentsMdRel, join(openbotRoot, agentsMdRel), instructionsContent);

    const instructionsRel = `Agents/${agent.id}/instructions.md`;
    writeMirrored(instructionsRel, join(openbotRoot, instructionsRel), instructionsContent);

    // 2. Agents/<id>/avatar.png (512x512 HD) + agent.json (preserva model/provider definidos no OpenBot)
    const pngName = (agent.ghost || 'specman.svg').replace(/\.svg$/i, '.png');
    const avatarSrc = join(REPO_ROOT, 'assets', 'ghosts', pngName);
    const avatarRel = `Agents/${agent.id}/avatar.png`;
    if (existsSync(avatarSrc)) {
      written.push(avatarRel);
      if (!dryRun) {
        const avatarDest = join(openbotRoot, avatarRel);
        mkdirSync(dirname(avatarDest), { recursive: true });
        cpSync(avatarSrc, avatarDest);
      }
    }

    const agentJsonRel = `Agents/${agent.id}/agent.json`;
    const agentJsonAbs = join(openbotRoot, agentJsonRel);
    let existingAgentJson = {};
    if (existsSync(agentJsonAbs) && preserveModelConfig) {
      try {
        existingAgentJson = readJsonSafe(agentJsonAbs);
        preservedConfigs.push(agentJsonRel);
      } catch {
        existingAgentJson = {};
      }
    }
    const mergedAgentJson = {
      id: agent.id,
      name: agent.name,
      role: agent.role,
      tier: agent.tier,
      color: agent.color,
      avatar: existsSync(avatarSrc) ? 'avatar.png' : undefined,
      sdlc_phases: agent.phases,
      knowledge_pillars: agent.knowledgePillars,
      model: existingAgentJson.model ?? 'auto',
      provider: existingAgentJson.provider ?? 'default',
      ...existingAgentJson,
      specman_mirror: {
        source: 'spec-man',
        agent_id: agent.id,
        tier: agent.tier,
        sdlc_phases: agent.phases,
        knowledge_pillars: agent.knowledgePillars,
      },
    };
    const agentJsonText = JSON.stringify(mergedAgentJson, null, 2) + '\n';
    written.push(agentJsonRel);
    if (!dryRun) {
      mkdirSync(dirname(agentJsonAbs), { recursive: true });
      writeFileSync(agentJsonAbs, agentJsonText, 'utf8');
    }

    // 3. local-skills/<id>/* + Agents/<id>/.agents/skills/<id>/* + Agents/<id>/.claude/skills/<id>/*
    for (const f of files) {
      const localSkillRel = `local-skills/${agent.id}/${f.rel}`;
      writeMirrored(localSkillRel, join(openbotRoot, localSkillRel), f.content);

      const agentSkillRel = `Agents/${agent.id}/.agents/skills/${agent.id}/${f.rel}`;
      writeMirrored(agentSkillRel, join(openbotRoot, agentSkillRel), f.content);

      const claudeSkillRel = `Agents/${agent.id}/.claude/skills/${agent.id}/${f.rel}`;
      writeMirrored(claudeSkillRel, join(openbotRoot, claudeSkillRel), f.content);
    }
  }

  // 4. Workflow unificado de 7 fases + 3 mecanismos
  const wfRel = 'Shared/Workflows/specman-sdlc-7-phases.json';
  const wfContent = JSON.stringify(buildSdlcWorkflowDefinition(), null, 2) + '\n';
  writeMirrored(wfRel, join(openbotRoot, wfRel), wfContent);

  if (!dryRun) {
    mkdirSync(openbotRoot, { recursive: true });
    writeJsonAtomic(join(openbotRoot, MIRROR_MANIFEST_FILE), {
      schema_version: '1.0',
      synced_at: new Date().toISOString(),
      agents: AGENT_REGISTRY.map((a) => a.id),
      files: nextManifestFiles,
    });
  }

  return {
    ok: true,
    action: 'sync',
    dryRun,
    openbotRoot,
    agentsCount: AGENT_REGISTRY.length,
    written,
    skippedDrift,
    preservedConfigs,
  };
}

export function pullFromOpenBot(projectRoot, options = {}) {
  const { target = null, dryRun = false } = options;
  const openbotRoot = resolveOpenBotRoot(projectRoot, target);
  const agentsSourceRoot = getAgentsSourceRoot(projectRoot);
  const manifest = loadMirrorManifest(openbotRoot);
  const nextManifestFiles = { ...manifest.files };

  const pulled = [];
  const unchanged = [];

  for (const agent of AGENT_REGISTRY) {
    const files = collectAgentFiles(agentsSourceRoot, agent.id);
    for (const f of files) {
      const localSkillRel = `local-skills/${agent.id}/${f.rel}`;
      const openbotAbs = join(openbotRoot, localSkillRel);
      if (!existsSync(openbotAbs)) continue;

      const openbotContent = readFileSync(openbotAbs, 'utf8');
      const openbotHash = sha256(openbotContent);
      const sourceHash = sha256(f.content);

      if (openbotHash === sourceHash) {
        unchanged.push(localSkillRel);
        continue;
      }

      pulled.push({ from: localSkillRel, to: `agents/${agent.id}/${f.rel}` });
      nextManifestFiles[localSkillRel] = openbotHash;
      if (!dryRun) {
        mkdirSync(dirname(f.abs), { recursive: true });
        writeFileSync(f.abs, openbotContent, 'utf8');
      }
    }
  }

  if (!dryRun && pulled.length > 0 && existsSync(openbotRoot)) {
    writeJsonAtomic(join(openbotRoot, MIRROR_MANIFEST_FILE), {
      schema_version: '1.0',
      synced_at: new Date().toISOString(),
      agents: AGENT_REGISTRY.map((a) => a.id),
      files: nextManifestFiles,
    });
  }

  return {
    ok: true,
    action: 'pull',
    dryRun,
    openbotRoot,
    pulled,
    unchangedCount: unchanged.length,
  };
}

export function getOpenBotMirrorStatus(projectRoot, options = {}) {
  const { target = null } = options;
  const openbotRoot = resolveOpenBotRoot(projectRoot, target);
  const agentsSourceRoot = getAgentsSourceRoot(projectRoot);
  const manifest = loadMirrorManifest(openbotRoot);

  const items = [];
  for (const agent of AGENT_REGISTRY) {
    const files = collectAgentFiles(agentsSourceRoot, agent.id);
    for (const f of files) {
      const relKey = `local-skills/${agent.id}/${f.rel}`;
      const obAbs = join(openbotRoot, relKey);
      const srcHash = sha256(f.content);
      const baseHash = manifest.files[relKey] ?? null;

      if (!existsSync(obAbs)) {
        items.push({ file: relKey, state: 'missing_in_openbot' });
        continue;
      }
      const obHash = sha256(readFileSync(obAbs, 'utf8'));
      if (srcHash === obHash) {
        items.push({ file: relKey, state: 'synced' });
      } else if (baseHash && obHash === baseHash) {
        items.push({ file: relKey, state: 'specman_ahead' });
      } else if (baseHash && srcHash === baseHash) {
        items.push({ file: relKey, state: 'openbot_ahead' });
      } else {
        items.push({ file: relKey, state: 'conflict' });
      }
    }
  }

  const summary = {
    synced: items.filter((i) => i.state === 'synced').length,
    specman_ahead: items.filter((i) => i.state === 'specman_ahead').length,
    openbot_ahead: items.filter((i) => i.state === 'openbot_ahead').length,
    conflict: items.filter((i) => i.state === 'conflict').length,
    missing_in_openbot: items.filter((i) => i.state === 'missing_in_openbot').length,
  };

  return {
    ok: true,
    action: 'status',
    openbotRoot,
    exists: existsSync(openbotRoot),
    lastSyncedAt: manifest.synced_at,
    summary,
    items,
  };
}

export default async function openbotCommand(args = []) {
  const sub = args.find((a) => !a.startsWith('-')) || 'status';
  const dryRun = args.includes('--dry-run');
  const force = args.includes('--force');
  const jsonOutput = args.includes('--json');
  const target = getFlagValue(args, ['--target', '-t']);
  const projectRoot = resolve(process.cwd());

  let result;
  if (sub === 'sync' || sub === 'push') {
    result = syncToOpenBot(projectRoot, { target, dryRun, force });
  } else if (sub === 'pull') {
    result = pullFromOpenBot(projectRoot, { target, dryRun });
  } else if (sub === 'status') {
    result = getOpenBotMirrorStatus(projectRoot, { target });
  } else {
    result = { ok: false, error: `Subcomando desconhecido: "${sub}". Use: sync | pull | status.` };
    process.exitCode = 1;
  }

  if (jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  const { default: chalk } = await import('chalk');
  if (!result.ok) {
    console.error(chalk.red(`\n  ✗ ${result.error}\n`));
    return;
  }

  console.log(chalk.bold(`\n  spec-man ↔ OpenBot (${result.action}${dryRun ? ' --dry-run' : ''})`));
  console.log(chalk.gray(`  Workspace alvo: ${result.openbotRoot}\n`));

  if (result.action === 'sync') {
    console.log(chalk.green(`  ✓ ${result.agentsCount} agentes (AGENTS.md + skills + avatar.png) e workflow de 7 fases processados (${result.written.length} arquivo(s) gravados)`));
    if (result.preservedConfigs.length > 0) {
      console.log(chalk.cyan(`  ℹ ${result.preservedConfigs.length} agent.json preservados (modelos/providers mantidos)`));
    }
    if (result.skippedDrift.length > 0) {
      console.log(chalk.yellow(`  ⚠ ${result.skippedDrift.length} arquivo(s) pulados por edição local no OpenBot:`));
      for (const d of result.skippedDrift) console.log(chalk.gray(`    - ${d.path}: ${d.reason}`));
    }
    console.log(chalk.gray('  ℹ Para exibir um agente novo na sidebar do app OpenBot, clique em "+ New Agent" na UI apontando para ~/OpenBot/Agents/<id>.'));
  } else if (result.action === 'pull') {
    console.log(chalk.green(`  ✓ ${result.pulled.length} arquivo(s) importado(s) do OpenBot para agents/ (${result.unchangedCount} intactos)`));
    for (const p of result.pulled) console.log(chalk.gray(`    ← ${p.from} → ${p.to}`));
  } else {
    const s = result.summary;
    console.log(`  Sincronizados: ${chalk.green(s.synced)} · SpecMan à frente: ${chalk.cyan(s.specman_ahead)} · OpenBot à frente: ${chalk.yellow(s.openbot_ahead)} · Conflitos: ${chalk.red(s.conflict)} · Ausentes no OpenBot: ${chalk.gray(s.missing_in_openbot)}`);
    if (result.lastSyncedAt) console.log(chalk.gray(`  Último sync: ${result.lastSyncedAt}`));
  }
  console.log('');
}
