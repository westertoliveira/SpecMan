#!/usr/bin/env node

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import chalk from 'chalk';
import {
  animateLearnSplash,
  animateSquadEntrance,
  clearTerminalForLogo,
  renderLearnHeader,
  renderLearnLogo,
} from '../dist/utils/banner.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8'));

const args = process.argv.slice(2);
const first = args[0];

if (!first || first === '--help' || first === '-h') {
  clearTerminalForLogo();
  console.log(renderLearnLogo(chalk) + `

  speclearn v${pkg.version}  (Modo 3 — Aprendizado Guiado Progressivo com IA)

  Uso:
    speclearn "<projeto, tema, tecnologia ou demanda>" [opções]
    speclearn --from <pasta|repo> --stack <alvo> [--dir <pasta>]

  Opções de início:
    --stack <stack>           Stack alvo (ex.: java-spring, quarkus, node-ts, python, rust, go)
    --level <nível>           beginner (padrão detalhado por fases) | guided | practice
    --dir <pasta>             Cria pasta de estudo isolada e instala automaticamente
    --from <pasta|repo>       Estuda adaptando um projeto real (somente leitura na origem)
    --dry-run | --json        Simula sem escrever arquivos / saída em JSON

  Comandos de acompanhamento:
    speclearn status          Mostra fase atual, lição, nível e progresso
    speclearn phase [next]    Lista fases evolutivas ou avança Fase 1 → Fase 2 → Fase 3
    speclearn level [nível]   Consulta ou troca nível (beginner | guided | practice)
    speclearn checkpoint      Registra evidência real (--cmd "mvn test" ou "npm test")
    speclearn error "<erro>"  Registra erro no Caderno de Erros (erro vira aula!)
    speclearn hint [--level]  Revela dica progressiva (níveis 1–3)
    speclearn complete        Fecha a lição após checkpoint + 3 perguntas de fixação
    speclearn review          Abre/prepara review pedagógico do seu código
    speclearn squad           Exibe splash do Mentor (Professor) ensinando o Pac-Man
    speclearn mode            Ativa o modo learn (SpecLearn) no repositório atual

  No chat da IA:
    /speclearn <assunto>      ou /specman --learn <assunto>
  `);
  process.exit(0);
}

if (first === '--version' || first === '-v') {
  console.log(pkg.version);
  process.exit(0);
}

if (first === 'squad') {
  const noAnim = args.includes('--no-anim');
  clearTerminalForLogo();
  const canAnimate = !noAnim && process.stdout.isTTY && !process.env.CI && !process.env.NO_COLOR;
  if (canAnimate) {
    console.log(renderLearnHeader(chalk));
    console.log('');
    await animateLearnSplash(chalk);
    await animateSquadEntrance(chalk, process.stdout, { mode: 'learn' });
  } else {
    console.log(renderLearnLogo(chalk));
  }
  console.log('');
  process.exit(0);
}

if (first === 'mode') {
  const mod = await import('../dist/commands/mode.js');
  await mod.default(['learn', ...args.slice(1)]);
  process.exit(0);
}

const learnMod = await import('../dist/commands/learn.js');
await learnMod.default(args);
