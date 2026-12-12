#!/usr/bin/env node

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import chalk from 'chalk';
import { clearTerminalForLogo, renderLogo, animateSplash } from '../lib/utils/banner.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8'));

const [, , command, ...args] = process.argv;

const commands = {
  install:      () => import('../lib/commands/install.js'),
  update:       () => import('../lib/commands/update.js'),
  status:       () => import('../lib/commands/status.js'),
  gate:         () => import('../lib/commands/gate.js'),
  validate:     () => import('../lib/commands/validate.js'),
  doctor:       () => import('../lib/commands/doctor.js'),
  mcp:          () => import('../lib/commands/mcp.js'),
  'add-engine': () => import('../lib/commands/add-engine.js'),
  uninstall:    () => import('../lib/commands/uninstall.js'),
  demo:         () => import('../lib/commands/demo.js'),
  squad:        async () => ({
    default: async () => {
      clearTerminalForLogo();
      console.log(renderLogo(chalk));
      console.log('');
      await animateSplash(chalk);
      console.log('');
    },
  }),
};

if (!command || command === '--help' || command === '-h') {
  clearTerminalForLogo();
  console.log(renderLogo(chalk) + `

  spec-man v${pkg.version}

  Uso: npx spec-man <comando>   (ou "specman <comando>")

  Comandos:
    install                       Instala o spec-man e os 14 agentes no projeto atual
                                  Opções: --yes (instalação rápida com padrões detectados)
    status [agente]               Mostra progresso (tasks/subtasks), retomada ou report de um agente
    <agente> status               Atalho: report direto do agente (ex: specman arquiteto status)
    gate [modo]                   Consulta ou altera o gate: task (padrão) | autopilot
    validate [--phase p] [--diff] Valida fases Kiro (requirements|design|tasks), cobertura e files_scope
    doctor                        Verifica saúde da instalação, harnesses, Git e Scribber
    mcp [list|add]                Conecta MCPs (Jira, Trello, Figma, Stitch, IntelliJ, Playwright...)
    update [--clean]              Atualiza agentes/templates, migra v1→v2 e limpa arquivos obsoletos
    add-engine                    Adiciona suporte a mais harnesses (Claude, Codex, Gemini, etc.)
    squad                         Exibe a splashscreen animada e a galeria neon dos 14 agentes
    demo [--fast]                 Simula uma demanda completa (spec → ondas → CI/QA/Review → PR)
    uninstall                     Remove o spec-man do projeto com segurança

  Comandos principais no chat da IA (após instalar):
    /specman                        Inicia ou retoma o fluxo (requirements → design → tasks)
    /specman status                 Mostra em que pé está, o que foi feito e o que falta
    /specman <agente> [status]      Report ou ação direta de um agente (ex: /specman arquiteto status)
    /specman gate task              Padrão: pausa após cada Task (resumo ✅, diff recolhível e DESFAZER)
    /specman gate autopilot         Contínuo: executa ondas, CI, QA e Review até precisar de autorização para publicar
    /specman investigate <fluxo>    Analisa fluxo em modo somente leitura (gera mapa e invariantes)
    /specman refactor <alvo>        Melhora código mantendo comportamento (baseline + CI + QA)
    /specman pr-status              Verifica checks do CI remoto e comentários de review no PR
    /specman design-system          Catálogo de componentes e showroom dev-only
    /specman hotfix <bug>           Correção rápida com teste de regressão, CI, QA e PR
    /specman rollback <Txx>         Reverte com segurança commits de uma tarefa/onda
    /specman pause | resume         Pausa a demanda atual ou retoma uma pausada
    /specman sync                   Atualiza Alma e Steering (product, tech, structure e módulos)
    /specman help                   Explica todos os 14 agentes e personas em linguagem simples
  `);
  await animateSplash(chalk);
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
