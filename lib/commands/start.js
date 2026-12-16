import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import readline from 'readline';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadProjectConfig } from '../utils/config-loader.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { appendHistoryEntry, formatSeq, getNextHistorySeq } from '../utils/history.js';
import { initLearnLesson } from './learn.js';
import { DEFAULT_LEARN_LEVEL, VALID_LEARN_LEVELS } from '../validator/learn-checks.js';
import { deriveSourceName, inspectSourceProject } from '../utils/source-inspector.js';
import { CURRENT_SCHEMA_VERSION } from '../utils/schema-validator.js';

function slugify(text) {
  return (
    String(text || 'demanda')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36) || 'demanda'
  );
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

function detectGitBaseBranches(projectRoot) {
  const hasBranch = (name) => {
    try {
      execFileSync('git', ['show-ref', '--verify', '--quiet', `refs/heads/${name}`], {
        cwd: projectRoot,
        stdio: 'ignore',
      });
      return true;
    } catch {
      return false;
    }
  };

  const prodBranch = hasBranch('main') ? 'main' : hasBranch('master') ? 'master' : 'main';
  const developBranch = hasBranch('develop') ? 'develop' : prodBranch;
  return { prodBranch, developBranch };
}

export function suggestGitFlowBranch(demandId, slug, demandType, projectRoot = process.cwd()) {
  const { prodBranch, developBranch } = detectGitBaseBranches(projectRoot);
  const safeId = String(demandId || 'D001').toLowerCase();
  const safeSlug = slugify(slug);

  if (demandType === 'hotfix') {
    return {
      branch: `hotfix/${safeId}-${safeSlug}`,
      baseBranch: prodBranch,
    };
  }
  if (demandType === 'bugfix') {
    return {
      branch: `bugfix/${safeId}-${safeSlug}`,
      baseBranch: developBranch,
    };
  }
  return {
    branch: `feature/${safeId}-${safeSlug}`,
    baseBranch: developBranch,
  };
}

export function analyzeDemandRisk(rawText = '') {
  const text = String(rawText || '').toLowerCase();
  const riskFlags = [];

  const rules = [
    { flag: 'auth', rx: /\b(auth|login|oauth|jwt|rbac|permiss[aã]o|senha|sess[aã]o|2fa|sso)\b/ },
    { flag: 'payment', rx: /\b(pagament|pix|stripe|checkout|billing|assinatura|cart[aã]o|fatura|webhook)\b/ },
    { flag: 'pii', rx: /\b(lgpd|pii|cpf|cnpj|dado pessoal|sens[ií]vel|criptograf|privacidade)\b/ },
    { flag: 'migration', rx: /\b(migration|migra[cç][aã]o|alter table|nova tabela|novo campo|schema|banco de dados|prisma|flyway|liquibase)\b/ },
    { flag: 'multi_tenant', rx: /\b(multi[- ]?tenant|tenant_id|isolamento de tenant)\b/ },
    { flag: 'shared_ui', rx: /\b(design system|componente compartilhado|todos os bot[oõ]es|tema global|tokens?\.css|tokens?\.json)\b/ },
    { flag: 'public_contract', rx: /\b(contrato p[uú]blico|breaking change|openapi|swagger|graphql schema|novo endpoint|api p[uú]blica)\b/ },
    { flag: 'dependency_upgrade', rx: /\b(upgrade|atualizar stack|migrar vers[aã]o|migra[cç][aã]o de stack|spring boot \d|java \d+|node \d+|react \d+|next\.?js \d+|typescript \d+|angular \d+)\b/ },
    { flag: 'frontend', rx: /\b(bot[aã]o|tela|modal|formul[aá]rio|p[aá]gina|css|estilo|cor|layout|ui|ux|frontend|react|vue|angular|html)\b/ },
  ];

  for (const r of rules) {
    if (r.rx.test(text) && !riskFlags.includes(r.flag)) {
      riskFlags.push(r.flag);
    }
  }

  let demandType = 'feature';
  if (/\b(hotfix|urgente|produ[cç][aã]o caiu|em produ[cç][aã]o|500|crash)\b/.test(text)) {
    demandType = 'hotfix';
  } else if (/\b(bug|erro|falha|corrigir|fix|quebr|n[aã]o funciona|typo)\b/.test(text)) {
    demandType = 'bugfix';
  } else if (/\b(upgrade|atualizar stack|migrar vers[aã]o|migra[cç][aã]o de stack|atualizar.*para.*(v?\d+))\b/.test(text) || riskFlags.includes('dependency_upgrade')) {
    demandType = 'upgrade';
  } else if (/\b(refactor|refatorar|limpar|extrair|renomear)\b/.test(text)) {
    demandType = 'refactor';
  } else if (
    /\b(cor|bot[aã]o|alinhar|texto|label|espa[cç]amento|mover|trocar.*lugar|mudar.*cor)\b/.test(text) &&
    !/\b(criar m[oó]dulo|novo fluxo|nova tela completa|sistema de)\b/.test(text)
  ) {
    demandType = 'ui_tweak';
  }

  const controlTriggers = ['auth', 'payment', 'pii', 'migration', 'multi_tenant', 'shared_ui', 'public_contract', 'dependency_upgrade'];
  const hasControlTrigger = riskFlags.some((f) => controlTriggers.includes(f));
  const isLargeFeature =
    (demandType === 'feature' || demandType === 'upgrade') &&
    !/\b(simples|pequeno|pequena|ajuste|texto|bot[aã]o|cor)\b/.test(text);
  const multiLayer =
    (riskFlags.includes('frontend') && riskFlags.includes('migration')) ||
    /\b(endpoint.*tela|tela.*endpoint|backend.*frontend|exportar.*relat[oó]rio|fluxo completo)\b/.test(text);

  // Eixo 1 (Fatias): planejamento multi-task entra apenas quando passa de 1 task
  const needsPlanner = isLargeFeature || multiLayer;
  const sliceScope = needsPlanner ? 'multi_task' : 'single_task';

  // Eixo 2 (Risco): Architect e playbook de Security (no Architect + Reviewer) entram por risco da fatia
  const needsSecurity = riskFlags.some((f) => ['auth', 'payment', 'pii', 'multi_tenant', 'dependency_upgrade'].includes(f));
  const needsArchitect = hasControlTrigger || isLargeFeature || demandType === 'refactor';

  // Regra explícita: start NUNCA propõe factory automaticamente; roteia apenas entre lite e control.
  const recommendedTrack = hasControlTrigger || needsPlanner ? 'control' : 'lite';

  const activeAgents =
    recommendedTrack === 'lite'
      ? [
          'specman',
          riskFlags.includes('frontend') ? 'specman-dev-senior-frontend' : 'specman-dev-senior-backend',
          'specman-qa',
          'specman-reviewer',
        ]
      : [
          'specman',
          ...(needsArchitect ? ['specman-arquiteto'] : []),
          ...(needsPlanner ? ['specman-planner'] : []),
          ...(riskFlags.includes('frontend') ? ['specman-designer', 'specman-dev-senior-frontend'] : []),
          'specman-dev-senior-backend',
          'specman-qa',
          'specman-reviewer',
          'specman-ops',
        ];

  const reason = hasControlTrigger && !needsPlanner
    ? `1 task arriscada (${riskFlags.filter((f) => controlTriggers.includes(f)).join(', ')}) — sem Planner, com especialista`
    : hasControlTrigger
      ? `2+ tasks + risco (${riskFlags.filter((f) => controlTriggers.includes(f)).join(', ')})`
      : needsPlanner
        ? '2+ tasks com dependência entre fatias (Planner ativo)'
        : `1 task pontual (${demandType}) sem gatilhos de risco`;

  return {
    demandType,
    riskFlags,
    sliceScope,
    needsPlanner,
    needsArchitect,
    needsSecurity,
    recommendedTrack,
    activeAgents: [...new Set(activeAgents)],
    reason,
  };
}

function nextDemandId(specsDir, prefix) {
  let maxNum = 0;
  if (existsSync(specsDir)) {
    for (const entry of readdirSync(specsDir)) {
      const m = entry.match(new RegExp(`(?:^|\\-)${prefix}(\\d+)`, 'i'));
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

export function startDemand(projectRoot, rawText, options = {}) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    return { ok: false, error: 'O spec-man não está instalado neste projeto. Execute "npx spec-man install".' };
  }

  const effectiveRawText =
    !String(rawText || '').trim() && options.from
      ? `Adaptar projeto ${deriveSourceName(options.from)}${options.stack ? ` para ${options.stack}` : ''}`
      : String(rawText || '').trim();

  const analysis = analyzeDemandRisk(effectiveRawText);
  const requestedTrack = options.track || null;
  if (requestedTrack && !['lite', 'control', 'factory'].includes(requestedTrack)) {
    return { ok: false, error: `Trilha inválida "${requestedTrack}". Use: lite, control ou factory.` };
  }

  const loadedCfg = loadProjectConfig(projectRoot);
  const allowFactory = loadedCfg.config?.mode?.allow_factory_mode !== false;
  if (requestedTrack === 'factory' && !allowFactory) {
    return {
      ok: false,
      error: 'Trava corporativa ativa: [mode].allow_factory_mode = false bloqueia a trilha factory neste repositório.',
    };
  }

  const outputFolder = existing.state.output_folder || '.specman';
  const statePath = join(projectRoot, '.specman', 'state.json');
  const currentState = readJsonSafe(statePath) || existing.state;
  const learnMode = Boolean(options.learn);
  const stack = options.stack || currentState.stack || '';
  const rawLevel = options.level ? String(options.level).trim().toLowerCase() : null;
  if (rawLevel && !VALID_LEARN_LEVELS.includes(rawLevel)) {
    return {
      ok: false,
      error: `Nível learn inválido "${options.level}". Use: ${VALID_LEARN_LEVELS.join(' | ')}.`,
    };
  }

  let sourceAnalysis = null;
  if (options.from) {
    sourceAnalysis = inspectSourceProject(options.from, {
      targetDir: projectRoot,
      outputFolder,
      targetStack: stack,
    });
    if (!sourceAnalysis.ok) {
      return { ok: false, error: sourceAnalysis.error };
    }
  }

  const track = requestedTrack || (sourceAnalysis ? 'control' : analysis.recommendedTrack);
  const specsDir = join(projectRoot, outputFolder, 'specs');
  mkdirSync(specsDir, { recursive: true });

  const seq = getNextHistorySeq(projectRoot, outputFolder, currentState.history_seq);
  const seqStr = formatSeq(seq);

  const prefix = track === 'lite' ? 'L' : track === 'factory' ? 'F' : 'D';
  const numId = nextDemandId(specsDir, prefix);
  const slug = slugify(effectiveRawText);
  const demandId = `${seqStr}-${numId}-${slug}`;
  const demandDir = join(specsDir, demandId);
  mkdirSync(demandDir, { recursive: true });

  const gitFlow = suggestGitFlowBranch(numId, slug, analysis.demandType, projectRoot);
  const createdFiles = [];
  if (sourceAnalysis?.analysis_path) {
    createdFiles.push(sourceAnalysis.analysis_path);
  }

  if (track === 'lite') {
    const templateCandidates = [
      join(projectRoot, '.specman', 'templates', 'brief-template.md'),
      resolve(import.meta.dirname, '..', '..', 'templates', 'artifacts', 'brief-template.md'),
    ];
    const tplPath = templateCandidates.find((p) => existsSync(p));
    let briefContent = tplPath
      ? readFileSync(tplPath, 'utf8')
      : `# Brief Lite — ${demandId}\n\n## 1. Problema / Objetivo\n${effectiveRawText}\n\n## 5. \`files_scope\`\n- \`src/\`\n`;
    briefContent = briefContent
      .replaceAll('{{SEQ}}', seqStr)
      .replaceAll('{{DEMAND_ID}}', demandId)
      .replaceAll('{{TITLE}}', effectiveRawText || demandId)
      .replaceAll('{{DEMAND_TYPE}}', analysis.demandType)
      .replaceAll('{{BRANCH}}', gitFlow.branch)
      .replaceAll('{{BASE_BRANCH}}', gitFlow.baseBranch)
      .replaceAll('{{GOAL}}', effectiveRawText || 'Descrever o ajuste pontual.');
    if (sourceAnalysis) {
      briefContent += `\n## Projeto de Referência (\`--from\`)\n- **Origem:** \`${sourceAnalysis.source_ref}\` (${sourceAnalysis.detected_stack.join(', ') || 'origem'} → \`${stack || 'alvo'}\`)\n- **Análise:** \`${sourceAnalysis.analysis_path}\`\n`;
    }
    const briefPath = join(demandDir, 'brief.md');
    writeFileSync(briefPath, briefContent, 'utf8');
    createdFiles.push(`${outputFolder}/specs/${demandId}/brief.md`);
  }

  if (track === 'factory') {
    const nowIso = new Date().toISOString();
    writeFileSync(
      join(demandDir, 'idea.md'),
      [
        `# Ideia — ${demandId}`,
        '',
        `> **Modo:** SpecFactory${learnMode ? ` + Learn` : ''} | **Stack:** \`${stack || 'auto'}\` | **Criado em:** ${nowIso}`,
        '',
        '## Briefing Inicial',
        effectiveRawText,
        ...(sourceAnalysis
          ? [
              '',
              '## Projeto de Referência & Adaptação (`--from`)',
              `- **Origem:** \`${sourceAnalysis.source_ref}\` (${sourceAnalysis.kind})`,
              `- **Stack detectada na origem:** ${sourceAnalysis.detected_stack.join(', ') || 'não detectada'}`,
              `- **Stack alvo:** \`${stack || 'a definir'}\``,
              `- **Análise completa:** \`${sourceAnalysis.analysis_path}\``,
            ]
          : []),
        '',
      ].join('\n'),
      'utf8'
    );
    writeFileSync(
      join(demandDir, 'factory-run.json'),
      `${JSON.stringify({
        schema_version: CURRENT_SCHEMA_VERSION,
        demand_id: demandId,
        idea: effectiveRawText,
        autonomy: 'checkpoint',
        stack: stack || 'auto',
        ...(sourceAnalysis ? { source_ref: sourceAnalysis.source_ref } : {}),
        ...(learnMode ? { learn_mode: true } : {}),
        deploy_target: 'docker',
        stage: 'business',
        created_at: nowIso,
        updated_at: nowIso,
      }, null, 2)}\n`,
      'utf8'
    );
    createdFiles.push(
      `${outputFolder}/specs/${demandId}/idea.md`,
      `${outputFolder}/specs/${demandId}/factory-run.json`
    );
  }

  appendHistoryEntry(projectRoot, outputFolder, {
    seq,
    demandId,
    track,
    demandType: analysis.demandType,
    title: effectiveRawText,
    branch: gitFlow.branch,
  });
  createdFiles.push(`${outputFolder}/HISTORY.md`);

  const learnLevel = learnMode
    ? (rawLevel || (VALID_LEARN_LEVELS.includes(currentState.learn_level) ? currentState.learn_level : DEFAULT_LEARN_LEVEL))
    : null;

  const activeAgents = learnMode
    ? [
        ...analysis.activeAgents.filter(
          (a) => a !== 'specman-dev-senior-backend' && a !== 'specman-dev-senior-frontend'
        ),
        'specman-mentor',
      ]
    : analysis.activeAgents;

  let currentLesson = null;
  if (learnMode) {
    currentLesson = `${seqStr}-${numId}`;
    const learnArtifacts = initLearnLesson(projectRoot, {
      demandId,
      lessonId: currentLesson,
      title: effectiveRawText || demandId,
      stack,
      level: learnLevel,
      outputFolder,
    });
    createdFiles.push(
      `${outputFolder}/learn/curriculum.md`,
      `${outputFolder}/learn/progress.json`,
      `${outputFolder}/learn/error-notebook.md`,
      `${outputFolder}/learn/concept-map.md`,
      `${outputFolder}/learn/${currentLesson}/lesson.md`,
      `${outputFolder}/learn/${currentLesson}/hints.md`,
      ...(learnArtifacts.solutionPath ? [`${outputFolder}/learn/${currentLesson}/solution.md`] : []),
      `${outputFolder}/learn/${currentLesson}/notes.md`
    );
  }

  const nextState = {
    ...currentState,
    mode: track === 'factory' ? 'factory' : 'control',
    track,
    learn_mode: learnMode,
    ...(learnLevel ? { learn_level: learnLevel } : {}),
    ...(stack ? { stack } : {}),
    ...(sourceAnalysis ? { source_ref: sourceAnalysis.source_ref } : {}),
    current_lesson: currentLesson,
    hint_level: 0,
    demand_type: analysis.demandType,
    risk_flags: analysis.riskFlags,
    history_seq: seq,
    active_demand: demandId,
  };
  writeFileSync(statePath, `${JSON.stringify(nextState, null, 2)}\n`, 'utf8');

  return {
    ok: true,
    seq,
    seq_label: `#${seqStr}`,
    demand_id: demandId,
    track,
    learn_mode: learnMode,
    learn_level: learnLevel,
    stack: stack || null,
    source_analysis: sourceAnalysis,
    current_lesson: currentLesson,
    recommended_track: analysis.recommendedTrack,
    demand_type: analysis.demandType,
    slice_scope: analysis.sliceScope,
    needs_planner: analysis.needsPlanner,
    needs_architect: analysis.needsArchitect,
    needs_security: analysis.needsSecurity,
    risk_flags: analysis.riskFlags,
    reason: analysis.reason,
    active_agents: activeAgents,
    branch: gitFlow.branch,
    base_branch: gitFlow.baseBranch,
    created_files: createdFiles,
  };
}

async function promptTrackGate(chalk, rawText, analysis) {
  const isLite = analysis.recommendedTrack === 'lite';
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise((res) => rl.question(q, (ans) => res(ans)));

  console.log('');
  console.log(chalk.bold(`  ▶ Triagem da demanda: "${rawText}"`));
  console.log(
    `    Tipo: ${chalk.cyan(analysis.demandType)} · Risco: ${
      analysis.riskFlags.length > 0 ? chalk.yellow(analysis.riskFlags.join(', ')) : chalk.green('baixo')
    }`
  );
  console.log(`    Motivo: ${chalk.gray(analysis.reason)}`);
  console.log('');
  if (isLite) {
    console.log(`    ${chalk.green.bold('[1] Seguir em LITE')} ${chalk.gray('(Recomendado — fluxo menor: brief.md + Dev + QA + Reviewer)')}`);
    console.log(`    ${chalk.cyan('[2] Subir para CONTROL')} ${chalk.gray('(fluxo completo: requirements → design → tasks)')}`);
  } else {
    console.log(`    ${chalk.cyan.bold('[1] Seguir em CONTROL')} ${chalk.gray('(Recomendado — envolve risco ou escopo maior)')}`);
    console.log(`    ${chalk.green('[2] Forçar LITE')} ${chalk.gray('(apenas se for ajuste trivial sem risco estrutural)')}`);
  }

  const answer = (await ask(chalk.bold('\n  Escolha [1/2] (Enter = 1): '))).trim();
  rl.close();
  if (answer === '2') {
    return isLite ? 'control' : 'lite';
  }
  return analysis.recommendedTrack;
}

export default async function start(args = []) {
  const jsonMode = args.includes('--json');
  const skipPrompt = args.includes('--yes') || args.includes('-y');
  const learn = args.includes('--learn');
  const stack = getFlagValue(args, ['--stack', '-s']);
  const level = getFlagValue(args, ['--level', '-l']);
  const from = getFlagValue(args, ['--from']);
  let requestedTrack = getFlagValue(args, ['--track', '-t']);
  const textParts = args.filter(
    (a, idx) =>
      !a.startsWith('-') &&
      args[idx - 1] !== '--track' &&
      args[idx - 1] !== '-t' &&
      args[idx - 1] !== '--stack' &&
      args[idx - 1] !== '-s' &&
      args[idx - 1] !== '--level' &&
      args[idx - 1] !== '-l' &&
      args[idx - 1] !== '--from'
  );
  const rawText = textParts.join(' ').trim();

  if (!rawText && !from) {
    const err = { ok: false, error: 'Informe a descrição da demanda ou --from <pasta-ou-repo>. Ex: npx spec-man start "corrigir cor do botão salvar"' };
    if (jsonMode) console.log(JSON.stringify(err, null, 2));
    else console.error(`\n  ${err.error}\n`);
    process.exitCode = 1;
    return;
  }

  const { default: chalk } = await import('chalk');
  if (!requestedTrack && !skipPrompt && !jsonMode && process.stdin.isTTY && process.stdout.isTTY) {
    const preview = analyzeDemandRisk(rawText || from);
    requestedTrack = await promptTrackGate(chalk, rawText || from, preview);
  }

  const res = startDemand(process.cwd(), rawText, { track: requestedTrack, learn, stack, level, from });
  if (jsonMode) {
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exitCode = 1;
    return;
  }

  if (!res.ok) {
    console.error(chalk.red(`\n  ✖ ${res.error}\n`));
    process.exitCode = 1;
    return;
  }

  console.log('');
  console.log(chalk.bold(`  ▶ Demanda iniciada: ${chalk.cyan(res.demand_id)}`));
  console.log(`    Trilha:      ${chalk.hex(res.track === 'lite' ? '#22c55e' : '#38bdf8').bold(res.track)} (${res.reason})`);
  console.log(`    Tipo:        ${res.demand_type}`);
  console.log(`    GitFlow:     ${chalk.yellow(res.branch)} (base: ${res.base_branch})`);
  console.log(`    Riscos:      ${res.risk_flags.length > 0 ? res.risk_flags.join(', ') : 'nenhum crítico'}`);
  if (res.learn_mode) {
    console.log(`    Modo Learn:  ativo (nível: ${chalk.green.bold(res.learn_level)} · stack: ${res.stack || 'agnóstico'})`);
  }
  console.log(`    Squad ativo: ${res.active_agents.join(', ')}`);
  if (res.created_files.length > 0) {
    console.log(`    Artefato:    ${res.created_files.join(', ')}`);
  }
  console.log('');
}
