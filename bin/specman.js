#!/usr/bin/env node

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join, resolve } from 'path';
import chalk from 'chalk';
import {
  clearTerminalForLogo,
  renderArcadeHeader,
  renderFactoryHeader,
  renderLogo,
  renderFactoryLogo,
  animateSplash,
  animateSquadEntrance,
  animateFactorySplash,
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
  factory:      () => import('../lib/commands/factory.js'),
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
  'add-engine': () => import('../lib/commands/add-engine.js'),
  uninstall:    () => import('../lib/commands/uninstall.js'),
  demo:         () => import('../lib/commands/demo.js'),
  squad:        async () => ({
    default: async (cmdArgs = []) => {
      const isFactory = cmdArgs.includes('--factory');
      const noAnim = cmdArgs.includes('--no-anim');
      clearTerminalForLogo();
      const canAnimate = !noAnim && process.stdout.isTTY && !process.env.CI && !process.env.NO_COLOR;
      if (canAnimate) {
        console.log(isFactory ? renderFactoryHeader(chalk) : renderArcadeHeader(chalk));
        console.log('');
        if (isFactory) await animateFactorySplash(chalk);
        else await animateSplash(chalk);
        await animateSquadEntrance(chalk, process.stdout, { factory: isFactory });
      } else {
        console.log(isFactory ? renderFactoryLogo(chalk) : renderLogo(chalk));
      }
      console.log('');
    },
  }),
};

if (!command || command === '--help' || command === '-h') {
  const noAnim = args.includes('--no-anim');
  const cwd = resolve(process.cwd());
  const resumable = detectResumableDemand(cwd);
  const isFactoryActive = resumable.installed && resumable.mode === 'factory';
  const showIntro = !noAnim && shouldShowIntro(cwd);

  clearTerminalForLogo();
  console.log((isFactoryActive ? renderFactoryLogo(chalk) : renderLogo(chalk)) + `

  spec-man v${pkg.version}

  Uso: npx spec-man <comando>   (ou "specman <comando>")

  Comandos:
    start "<demanda>"             Triagem automática (lite|control), GitFlow e criação da demanda
                                  Opções: --track lite|control|factory | --learn | --stack <s1> | --level <l> | --from <pasta|repo> | --yes | --json
    learn [status|level|generate|error|hint|checkpoint|complete|review|solution]  Modo Learn: lessons detalhadas, caderno de erros e fixação
    install                       Instala o spec-man e os agentes specman-* no projeto atual
                                  Opções: --yes | --dry-run | --offline | --rollback [id] | --list-backups | --json
    mode [control|factory]        Alterna entre SpecMan (control) e SpecFactory (factory) com splash de transição
    factory "<ideia>" [opções]    Inicia a SpecFactory (Market → PO → CTO → Engenharia → Smoke Test → Produção)
                                  Opções: --dir <pasta> | --from <pasta|repo> | --learn | --level <l> | --stack | --deploy
    resume [--json]               Detecta e mostra o estágio físico da demanda em andamento para retomada automática
    connect <provider> [--json]   Conecta Jira/Trello/Linear/GitHub ou Penpot/Pen.dev/FigCraft/Stitch/Figma em 1 passo
    modules [--json]              Lista módulos escavados progressivamente (_sdd/steering/modules/) e alertas de atualização
    trace [--strict] [--json]     Gera matriz auditável REQ → AC → Task → Commit → Gate (traceability.json/.md)
    hooks [install|uninstall|status] Instala/remove git hook pre-push local rodando validate --diff
    intro [on|off|status]         Exibe a intro animada (esteira vs idealização) ou ativa/desativa ao iniciar
    status [agente] [--json]      Mostra progresso (tasks/subtasks), retomada ou report de um agente
    <agente> status               Atalho: report direto do agente (ex: specman arquiteto status)
    gate [modo] [--json]          Altera gate (task|autopilot) ou registra aprovação (gate approve <gate>)
    validate [opções]             Valida schemas, fases (business|cto|requirements|design|tasks|release) e --diff
    doctor [--json]               Verifica saúde da instalação, schemas, modo, módulos, harnesses, Git e conectores
    mcp [list|add]                Conecta MCPs (Jira, Trello, Figma, Stitch, IntelliJ, Playwright...)
    update [--dry-run] [--clean]  Atualiza agentes, migra sdd-* → specman-* e schema preservando customizações
    add-engine                    Adiciona suporte a mais harnesses (Claude, Codex, Gemini, etc.)
    squad [--factory]             Exibe a splashscreen animada e a galeria neon (SpecMan ou SpecFactory)
    demo [--factory] [--fast]     Simula uma demanda (Control ou Factory → SpecMan → PR)
    uninstall [--dry-run] [--json] Remove o spec-man preservando conteúdo pré-existente e customizações

  Comandos principais no chat da IA (após instalar):
    /specman                        Retoma automaticamente demanda em andamento ou inicia uma nova
    /specman factory <ideia>        Modo SpecFactory: PO/SaaS → CTO → Engenharia → Release
    /specman mode control|factory   Alterna entre controle rigoroso (SpecMan) e fábrica autônoma (SpecFactory)
    /specman connect <provider>     Conecta Jira/Trello/Linear/GitHub ao fechar o plano
    /specman status [agente]        Mostra em que pé está, o que foi feito e o que falta
    /specman gate task|autopilot    Alterna ritmo dos gates humanos
    /specman investigate <fluxo>    Analisa fluxo em modo somente leitura (gera mapa e invariantes)
    /specman refactor <alvo>        Melhora código mantendo comportamento (baseline + CI + QA)
    /specman pr-status              Verifica checks do CI remoto e comentários de review no PR
    /specman hotfix <bug>           Correção rápida com teste de regressão, CI, QA e PR
    /specman sync                   Atualiza Alma e Steering (product, tech, structure e módulos)
    /specman help                   Explica todos os agentes e modos em linguagem simples
  `);

  if (resumable.found) {
    const d = resumable.demand;
    console.log(chalk.hex('#facc15').bold(`  ▶ Demanda em andamento detectada: ${d.id} (modo: ${d.mode} · estágio: ${d.stage})`));
    console.log(chalk.gray(`    Próxima ação: ${d.nextAction}`));
    console.log(chalk.gray('    Rode "npx spec-man resume" ou abra "/specman" no chat para continuar automaticamente.\n'));
  }

  if (showIntro) {
    if (isFactoryActive) await animateFactorySplash(chalk);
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
