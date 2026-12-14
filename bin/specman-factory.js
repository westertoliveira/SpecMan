#!/usr/bin/env node

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import chalk from 'chalk';
import {
  animateFactorySplash,
  animateSquadEntrance,
  clearTerminalForLogo,
  renderFactoryHeader,
  renderFactoryLogo,
} from '../lib/utils/banner.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8'));

const args = process.argv.slice(2);
const first = args[0];

if (!first || first === '--help' || first === '-h') {
  clearTerminalForLogo();
  console.log(renderFactoryLogo(chalk) + `

  specman-factory v${pkg.version}  (Modo 2 — Idealização & Desenvolvimento de Produtos com IA)

  Uso:
    specman-factory "<ideia do produto>" [opções]
    specman-factory --from <pasta|repo> --stack <alvo> [--learn]

  Opções principais:
    --dir <pasta>             Cria o produto em uma pasta isolada (recomendado)
    --from <pasta|repo>       Adapta um projeto de referência (somente leitura)
    --stack <stack>           auto | nextjs-postgres | spring-react | node-react | python-react | ...
    --deploy <alvo>           docker | vercel | railway | fly | none
    --autonomy <nível>        supervised | checkpoint | autonomous
    --learn [--level <l>]     Combina SpecMan Factory com SpecLearn (você coda o MVP)
    --dry-run | --json        Simula sem alterar arquivos / saída em JSON

  Atalhos:
    specman-factory squad     Exibe splash e agentes da SpecMan Factory
    specman-factory mode      Ativa o modo factory no repositório atual

  No chat da IA:
    /specman-factory <ideia>  Abre a Mesa de Idealização (Market → PO → CTO → Handoff → SpecMan)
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
    console.log(renderFactoryHeader(chalk));
    console.log('');
    await animateFactorySplash(chalk);
    await animateSquadEntrance(chalk, process.stdout, { mode: 'factory' });
  } else {
    console.log(renderFactoryLogo(chalk));
  }
  console.log('');
  process.exit(0);
}

if (first === 'mode') {
  const mod = await import('../lib/commands/mode.js');
  await mod.default(['factory', ...args.slice(1)]);
  process.exit(0);
}

const factoryMod = await import('../lib/commands/factory.js');
await factoryMod.default(args);
