import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import readline from 'readline';
import type { ChalkInstance } from 'chalk';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { appendHistoryEntry, formatSeq, getNextHistorySeq } from '../utils/history.js';
import { initLearnLesson } from './learn.js';
import { DEFAULT_LEARN_LEVEL, VALID_LEARN_LEVELS } from '../validator/learn-checks.js';
import { deriveSourceName, inspectSourceProject, type InspectSourceResult } from '../utils/source-inspector.js';
import { impliesAutopilotGate, normalizeMode, normalizeTrack, type SpecManMode, type SpecManTrack } from './mode.js';
import { suggestAddendaForDemand } from '../addenda/store.js';
import { CANONICAL_DEMANDS_DIR, getDemandsRoot } from '../utils/demand-paths.js';
import { WORKFLOW_BY_ID, workflowIdForDemandType } from '../workflow/definitions.js';
import { createRunForWorkflow } from '../workflow/run.js';
import type { WorkflowId } from '../workflow/types.js';
import { autonomyLevelForModeSwitch, getCurrentAutonomy, setAutonomyLevel } from '../workflow/autonomy.js';

export interface DemandRiskAnalysis {
  demandType: 'feature' | 'bugfix' | 'hotfix' | 'ui_tweak' | 'refactor' | 'upgrade';
  riskFlags: string[];
  sliceScope: 'single_task' | 'multi_task';
  needsPlanner: boolean;
  needsArchitect: boolean;
  needsSecurity: boolean;
  recommendedMode: SpecManMode;
  recommendedTrack: SpecManTrack;
  activeAgents: string[];
  reason: string;
}

export interface StartDemandOptions {
  mode?: string | null;
  track?: string | null;
  gateMode?: string | null;
  learn?: boolean;
  stack?: string | null;
  level?: string | null;
  from?: string | null;
  workflow?: WorkflowId | null;
}

function slugify(text: string): string {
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

function getFlagValue(args: string[], names: string[]): string | null {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    for (const name of names) {
      if (arg === name) return args[i + 1] ?? null;
      if (arg.startsWith(`${name}=`)) return arg.slice(name.length + 1);
    }
  }
  return null;
}

function detectGitBaseBranches(projectRoot: string): { prodBranch: string; developBranch: string } {
  const hasBranch = (name: string): boolean => {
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

export function suggestGitFlowBranch(
  demandId: string,
  slug: string,
  demandType: string,
  projectRoot = process.cwd()
): { branch: string; baseBranch: string } {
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

export function analyzeDemandRisk(rawText = ''): DemandRiskAnalysis {
  const text = String(rawText || '').toLowerCase();
  const riskFlags: string[] = [];

  const rules: Array<{ flag: string; rx: RegExp }> = [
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

  let demandType: DemandRiskAnalysis['demandType'] = 'feature';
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

  const highRiskTriggers = ['auth', 'payment', 'pii', 'migration', 'multi_tenant', 'shared_ui', 'public_contract', 'dependency_upgrade'];
  const hasRiskTrigger = riskFlags.some((f) => highRiskTriggers.includes(f));
  const isLargeFeature =
    (demandType === 'feature' || demandType === 'upgrade') &&
    !/\b(simples|pequeno|pequena|ajuste|texto|bot[aã]o|cor)\b/.test(text);
  const multiLayer =
    (riskFlags.includes('frontend') && riskFlags.includes('migration')) ||
    /\b(endpoint.*tela|tela.*endpoint|backend.*frontend|exportar.*relat[oó]rio|fluxo completo)\b/.test(text);

  const needsPlanner = isLargeFeature || multiLayer;
  const sliceScope: DemandRiskAnalysis['sliceScope'] = needsPlanner ? 'multi_task' : 'single_task';
  const needsSecurity = riskFlags.some((f) => ['auth', 'payment', 'pii', 'multi_tenant', 'dependency_upgrade'].includes(f));
  const needsArchitect = hasRiskTrigger || isLargeFeature || demandType === 'refactor';

  const recommendedMode: SpecManMode = 'control';
  const recommendedTrack: SpecManTrack = needsPlanner || hasRiskTrigger ? 'control' : 'lite';

  const activeAgents = [
    'specman',
    ...(needsArchitect ? ['specman-architect'] : []),
    ...(needsPlanner ? ['specman-planner'] : []),
    ...(riskFlags.includes('frontend') ? ['specman-product-designer', 'specman-frontend-engineer'] : []),
    'specman-backend-engineer',
    'specman-qa-engineer',
    'specman-security-reviewer',
    ...(needsPlanner || hasRiskTrigger ? ['specman-release-ops'] : []),
  ];

  const reason = hasRiskTrigger && !needsPlanner
    ? `1 task com gatilho de risco (${riskFlags.filter((f) => highRiskTriggers.includes(f)).join(', ')}) — especialista ativo`
    : hasRiskTrigger
      ? `2+ tasks + risco (${riskFlags.filter((f) => highRiskTriggers.includes(f)).join(', ')})`
      : needsPlanner
        ? '2+ tasks com dependência entre fatias (Planner ativo)'
        : `1 task pontual (${demandType}) sem gatilhos críticos`;

  return {
    demandType,
    riskFlags,
    sliceScope,
    needsPlanner,
    needsArchitect,
    needsSecurity,
    recommendedMode,
    recommendedTrack,
    activeAgents: [...new Set(activeAgents)],
    reason,
  };
}

function nextDemandId(specsDir: string, prefix: string): string {
  let maxNum = 0;
  if (existsSync(specsDir)) {
    for (const entry of readdirSync(specsDir)) {
      const m = entry.match(new RegExp(`(?:^|\\-)${prefix}(\\d+)`, 'i'));
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

export function startDemand(projectRoot: string, rawText: string, options: StartDemandOptions = {}) {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed || !existing.state) {
    return { ok: false as const, error: 'O spec-man não está instalado neste projeto. Execute "npx @wester.toliveira/spec-man install".' };
  }

  const effectiveRawText =
    !String(rawText || '').trim() && options.from
      ? `Adaptar projeto ${deriveSourceName(options.from)}${options.stack ? ` para ${options.stack}` : ''}`
      : String(rawText || '').trim();

  const analysis = analyzeDemandRisk(effectiveRawText);
  const workflow: WorkflowId =
    options.workflow && options.workflow in WORKFLOW_BY_ID
      ? options.workflow
      : workflowIdForDemandType(analysis.demandType);
  const outputFolder = String(existing.state.output_folder || '.specman');
  const statePath = join(projectRoot, '.specman', 'state.json');
  const currentState = readJsonSafe<Record<string, unknown>>(statePath) || existing.state;

  const requestedModeRaw = options.learn ? 'learn' : options.mode;
  let mode: SpecManMode;
  if (requestedModeRaw) {
    const parsedMode = normalizeMode(requestedModeRaw);
    if (!parsedMode) {
      return { ok: false as const, error: `Modo inválido "${requestedModeRaw}". Use: control | learn (lite é trilha dentro de control).` };
    }
    mode = parsedMode;
  } else {
    mode = normalizeMode(currentState.mode) ?? 'control';
  }

  const track: SpecManTrack =
    normalizeTrack(options.track) ??
    (normalizeTrack(requestedModeRaw) === 'lite' ? 'lite' : analysis.recommendedTrack);
  const currentAutonomy = getCurrentAutonomy(projectRoot).level;
  let desiredLevel: number;
  if (mode === 'learn' || options.learn) desiredLevel = 0;
  else if (options.gateMode === 'autopilot' || impliesAutopilotGate(requestedModeRaw)) desiredLevel = 3;
  else if (options.gateMode === 'task') desiredLevel = 2;
  else if (requestedModeRaw) desiredLevel = autonomyLevelForModeSwitch(projectRoot, requestedModeRaw);
  else desiredLevel = currentAutonomy;
  mode = desiredLevel === 0 ? 'learn' : 'control';
  const gateMode = desiredLevel === 3 ? 'autopilot' : 'task';
  const learnMode = mode === 'learn';
  const stack = options.stack || String(currentState.stack || '');
  const rawLevel = options.level ? String(options.level).trim().toLowerCase() : null;
  if (rawLevel && !(VALID_LEARN_LEVELS as readonly string[]).includes(rawLevel)) {
    return {
      ok: false as const,
      error: `Nível learn inválido "${options.level}". Use: ${VALID_LEARN_LEVELS.join(' | ')}.`,
    };
  }

  let sourceAnalysis: Extract<InspectSourceResult, { ok: true }> | null = null;
  if (options.from) {
    const inspected = inspectSourceProject(options.from, {
      targetDir: projectRoot,
      outputFolder,
      targetStack: stack,
    });
    if (!inspected.ok) {
      return { ok: false as const, error: inspected.error };
    }
    sourceAnalysis = inspected;
  }

  const specsDir = getDemandsRoot(projectRoot, outputFolder);
  mkdirSync(specsDir, { recursive: true });

  const seq = getNextHistorySeq(projectRoot, outputFolder, Number(currentState.history_seq) || 0);
  const seqStr = formatSeq(seq);

  const numId = nextDemandId(specsDir, 'D');
  const slug = slugify(effectiveRawText);
  const demandId = `${seqStr}-${numId}-${slug}`;
  const demandDir = join(specsDir, demandId);
  mkdirSync(demandDir, { recursive: true });

  const gitFlow = suggestGitFlowBranch(numId, slug, analysis.demandType, projectRoot);
  const createdFiles: string[] = [];
  const intentPath = join(demandDir, 'intent.md');
  const briefPath = join(demandDir, 'brief.md');
  const discoveryWorkflow = workflow === 'new';
  if (!discoveryWorkflow) {
    writeFileSync(intentPath, [
      `# Intent — ${demandId}`, '',
      '## Demanda (fato, nas palavras do humano)', effectiveRawText || '(sem descrição)', '',
      '## Triagem do SpecMan',
      `- Modo: \`${mode}\` (learn combinável: ${learnMode ? 'sim, ativo' : 'não'})`,
      `- Trilha: \`${track}\` (${track === 'lite' ? '1 task, 1 critério de pronto, 1 files_scope, 1 PR reversível' : 'fatiamento com Planner quando houver 2+ fatias ou risco'})`,
      `- Tipo: \`${analysis.demandType}\` · Fatias: \`${analysis.sliceScope}\``,
      `- Riscos detectados: ${analysis.riskFlags.length ? analysis.riskFlags.join(', ') : 'nenhum crítico'}`,
      `- Motivo: ${analysis.reason}`,
      `- Branch sugerida: \`${gitFlow.branch}\` (base: \`${gitFlow.baseBranch}\`)`, '',
      '## Decisões pendentes',
      '- Confirmar escopo, critério de pronto e files_scope antes de codar.',
      '- Abrir apenas os refinamentos (`specman refine`) que reduzirem ambiguidade real; em `lite`, nenhum por padrão (no máximo 1 curto sob risco).', '',
    ].join('\n'), 'utf8');
    writeFileSync(briefPath, [
      `# Brief — ${demandId}`, '',
      '## 1. Problema / Objetivo', effectiveRawText || '(sem descrição)', '',
      '## 2. Critério de pronto (testável)', '- [ ] Definir com o humano antes da implementação.', '',
      '## 3. Fora de escopo', '- Definir explicitamente; nada entra sem decisão registrada.', '',
      '## 4. Checklist interno (subtasks da task única em lite)', '- [ ] Explore (somente leitura)', '- [ ] Plan', '- [ ] Build', '- [ ] Verify', '- [ ] Test (evidência real)', '- [ ] Review', '',
      '## 5. `files_scope`', '- `(definir antes de editar — arquivos exatos ou globs mínimos, incluindo testes)`', '',
      '## 6. Refinamentos', '- Rode `specman refine suggest` e abra só o que o humano aprovar.', '',
    ].join('\n'), 'utf8');
    createdFiles.push(
      `${outputFolder}/${CANONICAL_DEMANDS_DIR}/${demandId}/intent.md`,
      `${outputFolder}/${CANONICAL_DEMANDS_DIR}/${demandId}/brief.md`
    );
  }
  let refineSuggestions: ReturnType<typeof suggestAddendaForDemand> | null = null;
  if (!discoveryWorkflow) {
    try { refineSuggestions = suggestAddendaForDemand(projectRoot, outputFolder, demandId, effectiveRawText); } catch { refineSuggestions = null; }
  }
  if (sourceAnalysis?.analysis_path) {
    createdFiles.push(sourceAnalysis.analysis_path);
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

  const currentLearnLevel = String(currentState.learn_level || '');
  const learnLevel = learnMode
    ? (rawLevel || ((VALID_LEARN_LEVELS as readonly string[]).includes(currentLearnLevel) ? currentLearnLevel : DEFAULT_LEARN_LEVEL))
    : null;

  const activeAgents = learnMode
    ? [
        ...analysis.activeAgents.filter(
          (a) => a !== 'specman-backend-engineer' && a !== 'specman-frontend-engineer'
        ),
        'specman-mentor',
      ]
    : analysis.activeAgents;

  let currentLesson: string | null = null;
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

  const nextState: Record<string, unknown> = {
    ...currentState,
    mode,
    track,
    gate_mode: gateMode,
    workflow,
    autonomy_level: desiredLevel,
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
  createRunForWorkflow(projectRoot, outputFolder, demandId, workflow);
  setAutonomyLevel(projectRoot, desiredLevel);
  createdFiles.push(`${outputFolder}/${CANONICAL_DEMANDS_DIR}/${demandId}/run.json`);

  return {
    ok: true as const,
    seq,
    seq_label: `#${seqStr}`,
    demand_id: demandId,
    output_folder: outputFolder,
    mode,
    track,
    gate_mode: gateMode,
    refine_suggestions: refineSuggestions,
    learn_mode: learnMode,
    learn_level: learnLevel,
    stack: stack || null,
    source_analysis: sourceAnalysis,
    current_lesson: currentLesson,
    demand_type: analysis.demandType,
    workflow,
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

async function promptModeSelection(
  chalk: ChalkInstance,
  rawText: string,
  analysis: DemandRiskAnalysis
): Promise<SpecManMode> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q: string): Promise<string> => new Promise((res) => rl.question(q, (ans) => res(ans)));

  console.log('');
  console.log(chalk.bold(`  ▶ Triagem da demanda: "${rawText}"`));
  console.log(
    `    Tipo: ${chalk.cyan(analysis.demandType)} · Risco: ${
      analysis.riskFlags.length > 0 ? chalk.yellow(analysis.riskFlags.join(', ')) : chalk.green('baixo')
    }`
  );
  console.log(`    Motivo: ${chalk.gray(analysis.reason)}`);
  console.log('');
  console.log(`    ${chalk.cyan.bold('[1] control')} ${chalk.gray('(Recomendado — revisão e aprovação humana a cada etapa/task)')}`);
  console.log(`    ${chalk.hex('#a855f7')('[2] lite')}       ${chalk.gray('(1 task pontual dentro de control, sem burocracia)')}`);
  console.log(`    ${chalk.green('[3] learn')}      ${chalk.gray('(gera Markdown completo passo a passo + código-fonte + motivos/decisões da task)')}`);

  const answer = (await ask(chalk.bold('\n  Escolha [1/2/3] (Enter = 1): '))).trim();
  rl.close();
  if (answer === '2') return 'lite' as SpecManMode;
  if (answer === '3') return 'learn';
  return 'control';
}

export default async function start(args: string[] = []): Promise<void> {
  const jsonMode = args.includes('--json');
  const skipPrompt = args.includes('--yes') || args.includes('-y');
  const learn = args.includes('--learn');
  const stack = getFlagValue(args, ['--stack', '-s']);
  const level = getFlagValue(args, ['--level', '-l']);
  const from = getFlagValue(args, ['--from']);
  let requestedMode = getFlagValue(args, ['--mode', '-m']) || (args.includes('--lite') ? 'lite' : (args.includes('--autopilot') ? 'autopilot' : (args.includes('--supervised') || args.includes('--control') ? 'control' : null)));
  const requestedTrack = getFlagValue(args, ['--track']);
  const requestedGate = args.includes('--gate-autopilot') ? 'autopilot' : getFlagValue(args, ['--gate']);
  const textParts = args.filter(
    (a, idx) =>
      !a.startsWith('-') &&
      args[idx - 1] !== '--mode' &&
      args[idx - 1] !== '-m' &&
      args[idx - 1] !== '--stack' &&
      args[idx - 1] !== '-s' &&
      args[idx - 1] !== '--level' &&
      args[idx - 1] !== '-l' &&
      args[idx - 1] !== '--from' &&
      args[idx - 1] !== '--track' &&
      args[idx - 1] !== '--gate'
  );
  const rawText = textParts.join(' ').trim();

  if (!rawText && !from) {
    const err = { ok: false, error: 'Informe a descrição da demanda ou --from <pasta-ou-repo>. Ex: npx @wester.toliveira/spec-man start "corrigir cor do botão salvar"' };
    if (jsonMode) console.log(JSON.stringify(err, null, 2));
    else console.error(`\n  ${err.error}\n`);
    process.exitCode = 1;
    return;
  }

  const { default: chalk } = await import('chalk');
  if (!requestedMode && !learn && !skipPrompt && !jsonMode && process.stdin.isTTY && process.stdout.isTTY) {
    const preview = analyzeDemandRisk(rawText || from || '');
    requestedMode = await promptModeSelection(chalk, rawText || from || '', preview);
  }

  const res = startDemand(process.cwd(), rawText, { mode: requestedMode, track: requestedTrack, gateMode: requestedGate, learn, stack, level, from });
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

  const modeColor = res.mode === 'learn' ? '#10b981' : '#38bdf8';
  console.log('');
  console.log(chalk.bold(`  ▶ Demanda iniciada: ${chalk.cyan(res.demand_id)}`));
  console.log(`    Modo:        ${chalk.hex(modeColor).bold(res.mode)} · trilha ${res.track} · gate ${res.gate_mode} (${res.reason})`);
  if (res.refine_suggestions && res.refine_suggestions.suggestions.length > 0) {
    console.log(`    Refinar:     ${res.refine_suggestions.suggestions.map((s) => s.aspect).join(', ')} — abra com "specman refine suggest" e aprove o que fizer sentido`);
  }
  console.log(`    Tipo:        ${res.demand_type}`);
  console.log(`    GitFlow:     ${chalk.yellow(res.branch)} (base: ${res.base_branch})`);
  console.log(`    Riscos:      ${res.risk_flags.length > 0 ? res.risk_flags.join(', ') : 'nenhum crítico'}`);
  if (res.learn_mode) {
    console.log(`    Modo Learn:  ativo (guia detalhado passo a passo · stack: ${res.stack || 'agnóstico'})`);
  }
  console.log(`    Squad ativo: ${res.active_agents.join(', ')}`);
  if (res.created_files.length > 0) {
    console.log(`    Artefato:    ${res.created_files.join(', ')}`);
  }
  console.log('');
}
