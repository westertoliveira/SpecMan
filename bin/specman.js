#!/usr/bin/env node

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join, resolve } from 'path';
import chalk from 'chalk';
import {
  clearTerminalForLogo,
  renderArcadeHeader,
  renderLearnHeader,
  renderLogo,
  renderLearnLogo,
  animateSplash,
  animateSquadEntrance,
  animateLearnSplash,
} from '../dist/utils/banner.js';
import { detectResumableDemand } from '../dist/commands/resume.js';
import { shouldShowIntro } from '../dist/commands/intro.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8'));

const [, , command, ...args] = process.argv;

const commands = {
  start:        () => import('../dist/commands/start.js'),
  new:          () => import('../dist/commands/new.js'),
  install:      () => import('../dist/commands/install.js'),
  update:       () => import('../dist/commands/update.js'),
  status:       () => import('../dist/commands/status.js'),
  gate:         () => import('../dist/commands/gate.js'),
  autonomy:     () => import('../dist/commands/autonomy.js'),
  mode:         () => import('../dist/commands/mode.js'),
  refine:       () => import('../dist/commands/refine.js'),
  addendum:     () => import('../dist/commands/refine.js'), // alias legado
  flow:         () => import('../dist/commands/flow.js'),
  review:       () => import('../dist/commands/review.js'),
  spec:         () => import('../dist/commands/spec.js'),
  kb:           () => import('../dist/commands/kb.js'),
  resume:       () => import('../dist/commands/resume.js'),
  connect:      () => import('../dist/commands/connect.js'),
  modules:      () => import('../dist/commands/modules.js'),
  trace:        () => import('../dist/commands/trace.js'),
  metrics:      () => import('../dist/commands/metrics.js'),
  hooks:        () => import('../dist/commands/hooks.js'),
  intro:        () => import('../dist/commands/intro.js'),
  learn:        () => import('../dist/commands/learn.js'),
  validate:     () => import('../dist/commands/validate.js'),
  doctor:       () => import('../dist/commands/doctor.js'),
  mcp:          () => import('../dist/commands/mcp.js'),
  superboard:   () => import('../dist/commands/superboard.js'),
  github:       () => import('../dist/commands/github-project.js'),
  'add-engine': () => import('../dist/commands/add-engine.js'),
  uninstall:    () => import('../dist/commands/uninstall.js'),
  demo:         () => import('../dist/commands/demo.js'),
  squad:        async () => ({
    default: async (cmdArgs = []) => {
      const isLearn = cmdArgs.includes('--learn');
      const targetMode = isLearn ? 'learn' : 'control';
      const noAnim = cmdArgs.includes('--no-anim');
      clearTerminalForLogo();
      const canAnimate = !noAnim && process.stdout.isTTY && !process.env.CI && !process.env.NO_COLOR;
      if (canAnimate) {
        const header = targetMode === 'learn' ? renderLearnHeader(chalk) : renderArcadeHeader(chalk);
        console.log(header);
        console.log('');
        if (targetMode === 'learn') await animateLearnSplash(chalk);
        else await animateSplash(chalk);
        await animateSquadEntrance(chalk, process.stdout, { mode: targetMode });
      } else {
        const logo = targetMode === 'learn' ? renderLearnLogo(chalk) : renderLogo(chalk);
        console.log(logo);
      }
      console.log('');
    },
  }),
};

if (command === '--learn') {
  const mod = await commands.learn();
  await mod.default(args);
  process.exit(0);
}

if (!command || command === '--help' || command === '-h') {
  const noAnim = args.includes('--no-anim');
  const cwd = resolve(process.cwd());
  const resumable = detectResumableDemand(cwd);
  const activeMode = resumable.installed ? (resumable.mode || 'control') : 'control';
  const showIntro = !noAnim && shouldShowIntro(cwd);

  clearTerminalForLogo();
  const activeLogo = activeMode === 'learn' ? renderLearnLogo(chalk) : renderLogo(chalk);
  console.log(activeLogo + `

  spec-man v${pkg.version}  ·  12 Agentes · 7 Fases SDLC · 3 Mecanismos (KB + Revisão + Escalonamento Humano)

  Uso:
    npx @wester.toliveira/spec-man <comando>           (ou "specman <comando>")
    npx speclearn "<tema|projeto>"   (ou "specman --learn \"<tema|projeto>\"")

  Comandos:
    new "<ideia>"                 Inicia um projeto novo: Discovery de produto (PM/BA/Designer) → plano de produto → spec → 7 fases SDLC
    start "<demanda>"             Triagem automática, intent/brief, GitFlow e sugestões de refine (control|learn, trilha lite|control)
                                  Opções: --mode control|learn | --track lite|control | --learn | --stack <s1> | --from <pasta|repo> | --yes | --json
    kb [status|init|propose|approve|reject]  Base de Conhecimento viva (.specman/knowledge/) com aprovação humana
    refine [suggest|list|show|create|approve|request-changes|reject|defer|waive]  Refinamentos de especificação por demanda (alias legado: addendum)
    spec workspace [--open] [--check] [--json]  Gera workspace visual HTML offline dos refinamentos da demanda
    flow [status|advance|next]    Estado/evidência por task: explore→plan→build→verify→commit→test→review→done
    review [status|record]        Registra ciclos de revisão contra a KB e escalona no limite
    github [status|bootstrap|pull|sync-task]  Repo novo + GitHub Project (7 colunas) com pull/sync bidirecional
    --learn "<assunto>"           Atalho direto para o Modo SpecLearn: passe projeto, tema, tecnologia ou demanda
    learn [assunto|phase|status|level|generate|error|hint|checkpoint|complete|review|solution]  Modo SpecLearn progressivo por fases
    install                       Instala o spec-man, os 12 agentes e os 7 pilares da Base de Conhecimento
                                  Opções: --full | --with-superboard | --mode=control|learn | --yes | --dry-run | --offline | --rollback [id] | --json
    mode [control|learn]  Alterna modo (lite é trilha dentro de control; autopilot é ritmo de gate)
    resume [--json]               Detecta e mostra o estágio físico da demanda/sessão em andamento para retomada automática
    connect <provider> [--json]   Conecta Jira/Trello/Linear/GitHub ou Penpot/Pen.dev/FigCraft/Stitch/Figma em 1 passo
    modules [--json]              Lista módulos escavados progressivamente (.specman/steering/modules/) e alertas de atualização
    trace [--strict] [--json]     Gera matriz auditável REQ → AC → Task → Commit → Gate (traceability.json/.md)
    metrics [--demand id] [--write] [--json]  Métricas de produtividade, gargalos, retrabalho e desempenho dos agentes
    hooks [install|uninstall|status] Instala/remove git hook pre-push local rodando validate --diff
    intro [on|off|status] [--control|--learn] Exibe a intro animada ou ativa/desativa ao iniciar
    status [agente] [--json]      Mostra progresso (tasks/subtasks), retomada ou report de um agente
    <agente> status               Atalho: report direto do agente (ex: specman arquiteto status)
    gate [modo] [--json]          Altera gate (task|autopilot) ou registra aprovação (gate approve <gate>)
    autonomy [<0..3>|status|list] Consulta ou altera autonomy-level (0 learn, 1 supervised, 2 checkpoint, 3 autopilot)
    validate [opções]             Valida schemas, fases (requirements|design|tasks|release) e --diff
    doctor [--json]               Verifica saúde da instalação, schemas, modo, módulos, harnesses, Git e conectores
    mcp [list|add]                Conecta MCPs (Jira, Trello, Figma, Stitch, IntelliJ, Playwright...)
    superboard [setup|push|pull|status]  Integra backlog.json ao GitHub Project Kanban do EricTechPro/super-board
    update [--dry-run] [--clean]  Atualiza agentes e templates preservando customizações
    add-engine                    Adiciona suporte a mais harnesses (Claude, Codex, Gemini, etc.)
    squad [--learn]               Exibe a splashscreen animada e a galeria neon (SpecMan ou SpecLearn)
    demo [--fast]                 Simula uma demanda completa pelas 7 Fases → PR
    uninstall [--dry-run] [--json] Remove o spec-man preservando conteúdo pré-existente e customizações

  Comandos principais no chat da IA (após instalar):
    /specman                        Modo 1 (SpecMan): retoma demanda ou inicia desenvolvimento guiado por specs
    /specman new <ideia>            Inicia projeto novo: Discovery (PM/BA/Designer) → plano → spec → 7 fases
    /speclearn <assunto>            Modo 2 (SpecLearn / /specman --learn): aprendizado guiado progressivo por fases
    /specman mode control|learn     Alterna entre os 2 modos a qualquer momento
    /specman connect <provider>     Conecta Jira/Trello/Linear/GitHub ao fechar o plano
    /specman status [agente]        Mostra em que pé está, o que foi feito e o que falta
    /specman gate task|autopilot    Alterna ritmo dos gates humanos
    /specman review record <artefato> --verdict APPROVED|REJECTED  Registra ciclo de revisão e escalonamento
    /specman investigate <fluxo>    Analisa fluxo em modo somente leitura (gera mapa e invariantes)
    /specman refactor <alvo>        Melhora código mantendo comportamento (baseline + CI + QA)
    /specman pr-status              Verifica checks do CI remoto e comentários de review no PR
    /specman hotfix <bug>           Correção rápida com teste de regressão, CI, QA e PR
    /specman sync                   Atualiza Alma e Steering (product, tech, structure e módulos)
    /specman help                   Explica todos os agentes e os 3 modos em linguagem simples
  `);

  if (resumable.found) {
    const d = resumable.demand;
    console.log(chalk.hex('#facc15').bold(`  ▶ Sessão/demanda em andamento detectada: ${d.id} (modo: ${d.mode} · estágio: ${d.stage})`));
    console.log(chalk.gray(`    Próxima ação: ${d.nextAction}`));
    const resumeHint = d.mode === 'learn' ? '/speclearn' : '/specman';
    console.log(chalk.gray(`    Rode "npx @wester.toliveira/spec-man resume" ou abra "${resumeHint}" no chat para continuar automaticamente.\n`));
  }

  if (showIntro) {
    if (activeMode === 'learn') await animateLearnSplash(chalk);
    else await animateSplash(chalk);
  }
  process.exit(0);
}

if (command === '--version' || command === '-v') {
  console.log(pkg.version);
  process.exit(0);
}

if (!commands[command]) {
  if (args[0] === 'status') {
    const mod = await commands.status();
    await mod.default([command, ...args.slice(1)]);
    process.exit(0);
  }
  console.error(`\n  Comando desconhecido: "${command}"`);
  console.error('  Execute "npx @wester.toliveira/spec-man --help" para ver os comandos disponíveis.\n');
  process.exit(1);
}

const mod = await commands[command]();
await mod.default(args);
