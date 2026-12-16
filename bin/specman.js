#!/usr/bin/env node

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join, resolve } from 'path';
import chalk from 'chalk';
import {
  clearTerminalForLogo,
  renderArcadeHeader,
  renderFactoryHeader,
  renderLearnHeader,
  renderLogo,
  renderFactoryLogo,
  renderLearnLogo,
  animateSplash,
  animateSquadEntrance,
  animateFactorySplash,
  animateLearnSplash,
} from '../lib/utils/banner.js';
import { detectResumableDemand } from '../lib/commands/resume.js';
import { shouldShowIntro } from '../lib/commands/intro.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8'));

const [, , command, ...args] = process.argv;

const commands = {
  start:        () => import('../lib/commands/start.js'),
  install:      () => import('../lib/commands/install.js'),
  update:       () => import('../lib/commands/update.js'),
  status:       () => import('../lib/commands/status.js'),
  gate:         () => import('../lib/commands/gate.js'),
  mode:         () => import('../lib/commands/mode.js'),
  kb:           () => import('../lib/commands/kb.js'),
  resume:       () => import('../lib/commands/resume.js'),
  connect:      () => import('../lib/commands/connect.js'),
  modules:      () => import('../lib/commands/modules.js'),
  trace:        () => import('../lib/commands/trace.js'),
  hooks:        () => import('../lib/commands/hooks.js'),
  intro:        () => import('../lib/commands/intro.js'),
  learn:        () => import('../lib/commands/learn.js'),
  validate:     () => import('../lib/commands/validate.js'),
  doctor:       () => import('../lib/commands/doctor.js'),
  mcp:          () => import('../lib/commands/mcp.js'),
  openbot:      () => import('../lib/commands/openbot.js'),
  superboard:   () => import('../lib/commands/superboard.js'),
  'add-engine': () => import('../lib/commands/add-engine.js'),
  uninstall:    () => import('../lib/commands/uninstall.js'),
  demo:         () => import('../lib/commands/demo.js'),
  squad:        async () => ({
    default: async (cmdArgs = []) => {
      const isFactory = cmdArgs.includes('--factory');
      const isLearn = cmdArgs.includes('--learn');
      const targetMode = isLearn ? 'learn' : (isFactory ? 'factory' : 'control');
      const noAnim = cmdArgs.includes('--no-anim');
      clearTerminalForLogo();
      const canAnimate = !noAnim && process.stdout.isTTY && !process.env.CI && !process.env.NO_COLOR;
      if (canAnimate) {
        const header = targetMode === 'learn'
          ? renderLearnHeader(chalk)
          : (targetMode === 'factory' ? renderFactoryHeader(chalk) : renderArcadeHeader(chalk));
        console.log(header);
        console.log('');
        if (targetMode === 'learn') await animateLearnSplash(chalk);
        else if (targetMode === 'factory') await animateFactorySplash(chalk);
        else await animateSplash(chalk);
        await animateSquadEntrance(chalk, process.stdout, { mode: targetMode });
      } else {
        const logo = targetMode === 'learn'
          ? renderLearnLogo(chalk)
          : (targetMode === 'factory' ? renderFactoryLogo(chalk) : renderLogo(chalk));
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
  const activeLogo = activeMode === 'learn'
    ? renderLearnLogo(chalk)
    : (activeMode === 'factory' ? renderFactoryLogo(chalk) : renderLogo(chalk));
  console.log(activeLogo + `

  spec-man v${pkg.version}  ·  10 Agentes · 7 Fases SDLC · 3 Mecanismos (KB + Revisão + Escalonamento Humano)

  Uso:
    npx spec-man <comando>           (ou "specman <comando>")
    npx speclearn "<tema|projeto>"   (ou "specman --learn \"<tema|projeto>\"")

  Comandos:
    start "<demanda>"             Triagem automática (lite|control|upgrade), GitFlow e criação da demanda
                                  Opções: --track lite|control | --learn | --stack <s1> | --level <l> | --from <pasta|repo> | --yes | --json
    kb [status|init|propose|approve|reject]  Base de Conhecimento viva (.specman/knowledge/) com aprovação humana
    --learn "<assunto>"           Atalho direto para o Modo SpecLearn: passe projeto, tema, tecnologia ou demanda
    learn [assunto|phase|status|level|generate|error|hint|checkpoint|complete|review|solution]  Modo SpecLearn progressivo por fases
    install                       Instala o spec-man, os 10 agentes e os 7 pilares da Base de Conhecimento
                                  Opções: --full | --with-openbot | --with-superboard | --openbot-dir <dir> | --mode=control|learn | --yes | --dry-run | --offline | --rollback [id] | --json
    mode [control|learn]          Alterna entre SpecMan (control) e SpecLearn (learn) com splash
    resume [--json]               Detecta e mostra o estágio físico da demanda/sessão em andamento para retomada automática
    connect <provider> [--json]   Conecta Jira/Trello/Linear/GitHub ou Penpot/Pen.dev/FigCraft/Stitch/Figma em 1 passo
    modules [--json]              Lista módulos escavados progressivamente (.specman/steering/modules/) e alertas de atualização
    trace [--strict] [--json]     Gera matriz auditável REQ → AC → Task → Commit → Gate (traceability.json/.md)
    hooks [install|uninstall|status] Instala/remove git hook pre-push local rodando validate --diff
    intro [on|off|status] [--control|--factory|--learn] Exibe a intro animada ou ativa/desativa ao iniciar
    status [agente] [--json]      Mostra progresso (tasks/subtasks), retomada ou report de um agente
    <agente> status               Atalho: report direto do agente (ex: specman arquiteto status)
    gate [modo] [--json]          Altera gate (task|autopilot) ou registra aprovação (gate approve <gate>)
    validate [opções]             Valida schemas, fases (business|cto|requirements|design|tasks|release) e --diff
    doctor [--json]               Verifica saúde da instalação, schemas, modo, módulos, harnesses, Git e conectores
    mcp [list|add]                Conecta MCPs (Jira, Trello, Figma, Stitch, IntelliJ, Playwright...)
    openbot [sync|pull|status]    Espelha os 10 agentes, pilares KB e workflow de 7 fases entre SpecMan e openbot.run
    superboard [setup|push|pull|status]  Integra backlog.json ao GitHub Project Kanban do EricTechPro/super-board
    update [--dry-run] [--clean]  Atualiza agentes, migra sdd-* e aposentados → 9 agentes preservando customizações
    add-engine                    Adiciona suporte a mais harnesses (Claude, Codex, Gemini, etc.)
    squad [--factory|--learn]     Exibe a splashscreen animada e a galeria neon (SpecMan, SpecFactory ou SpecLearn)
    demo [--factory] [--fast]     Simula uma demanda (Control ou Factory → SpecMan → PR)
    uninstall [--dry-run] [--json] Remove o spec-man preservando conteúdo pré-existente e customizações

  Comandos principais no chat da IA (após instalar):
    /specman                        Modo 1 (SpecMan): retoma demanda ou inicia desenvolvimento guiado por specs
    /specman-factory <ideia>        Modo 2 (SpecMan Factory): Market → PO → CTO → Engenharia → Release
    /speclearn <assunto>            Modo 3 (SpecLearn / /specman --learn): aprendizado guiado progressivo por fases
    /specman mode control|factory|learn  Alterna entre os 3 modos a qualquer momento
    /specman connect <provider>     Conecta Jira/Trello/Linear/GitHub ao fechar o plano
    /specman status [agente]        Mostra em que pé está, o que foi feito e o que falta
    /specman gate task|autopilot    Alterna ritmo dos gates humanos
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
    const resumeHint = d.mode === 'learn' ? '/speclearn' : (d.mode === 'factory' ? '/specman-factory' : '/specman');
    console.log(chalk.gray(`    Rode "npx spec-man resume" ou abra "${resumeHint}" no chat para continuar automaticamente.\n`));
  }

  if (showIntro) {
    if (activeMode === 'learn') await animateLearnSplash(chalk);
    else if (activeMode === 'factory') await animateFactorySplash(chalk);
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
  console.error('  Execute "npx spec-man --help" para ver os comandos disponíveis.\n');
  process.exit(1);
}

const mod = await commands[command]();
await mod.default(args);
