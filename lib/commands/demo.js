import {
  AGENT_GHOSTS,
  clearTerminalForLogo,
  renderAgentBadge,
  renderArcadeHeader,
  renderFactoryHeader,
  renderGhost,
  renderGhostSprite,
  renderPacManSprite,
  resolveGhostLook,
} from '../utils/banner.js';

const MAZE_BLUE = '#2563eb';
const PAC_YELLOW = '#facc15';
const PAC_ORANGE = '#f59e0b';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isInteractive(stream = process.stdout, fast = false) {
  return Boolean(
    !fast &&
      stream?.isTTY &&
      process.env.TERM !== 'dumb' &&
      !process.env.NO_COLOR &&
      !process.env.CI
  );
}

function renderMiniStage(chalk, { pacPos, pacOpen, ghosts, label, step }) {
  const trackWidth = 72;
  const blue = chalk.hex(MAZE_BLUE);
  const dot = chalk.hex(PAC_ORANGE)('·');
  const pellet = chalk.hex(PAC_YELLOW).bold('●');
  const grid = Array.from({ length: 3 }, () => Array(trackWidth).fill(' '));

  for (let x = pacPos + 8; x < trackWidth - 2; x += 3) {
    grid[1][x] = x % 12 === 0 ? pellet : dot;
  }

  const place = (x, rows) => {
    const start = Math.round(x);
    if (start < 0 || start + 7 > trackWidth) return;
    for (let r = 0; r < 3; r++) {
      grid[r][start] = rows[r];
      for (let k = 1; k < 7; k++) grid[r][start + k] = '';
    }
  };

  for (const g of ghosts) {
    const info = AGENT_GHOSTS[g.id];
    if (!info) continue;
    place(g.x, renderGhostSprite(chalk, info.color, { look: g.look ?? 'right', step }));
  }
  place(pacPos, renderPacManSprite(chalk, { open: pacOpen }));

  const names = ghosts
    .map((g) => {
      const info = AGENT_GHOSTS[g.id];
      return info ? chalk.hex(info.color).bold(info.persona) : '';
    })
    .filter(Boolean)
    .join(chalk.gray(' + '));

  return [
    `  ${blue('╔' + '═'.repeat(trackWidth) + '╗')}`,
    ...grid.map((row) => `  ${blue('║')}${row.join('')}${blue('║')}`),
    `  ${blue('╚' + '═'.repeat(trackWidth) + '╝')}`,
    `  ${names} ${chalk.gray('·')} ${chalk.white(label)}`,
  ];
}

async function playScene(chalk, { ghosts, label, startX = 2 }, { fast }) {
  const stream = process.stdout;
  if (!isInteractive(stream, fast) || (stream.columns ?? 100) < 78) return;

  const height = 6;
  let rendered = false;
  stream.write('\x1b[?25l');
  try {
    const prevPositions = new Map();
    for (let i = 0; i < 6; i++) {
      const pacPos = Math.min(58, startX + i * 4);
      const dynamicGhosts = ghosts.map((g, idx) => {
        const nextX = Math.min(63, Math.max(2, g.x + (idx % 2 === 0 ? i : -i)));
        const prevX = prevPositions.get(g.id);
        const look = resolveGhostLook({ ...g, x: nextX }, { prevX, pacPos });
        prevPositions.set(g.id, nextX);
        return { ...g, x: nextX, look };
      });
      const lines = renderMiniStage(chalk, {
        pacPos,
        pacOpen: i % 2 === 0,
        ghosts: dynamicGhosts,
        label,
        step: i,
      });

      if (rendered) stream.write(`\x1b[${height}A`);
      for (const line of lines) stream.write(`\r\x1b[2K${line}\n`);
      rendered = true;
      await sleep(95);
    }

    if (rendered) {
      stream.write(`\x1b[${height}A`);
      for (let r = 0; r < height; r++) stream.write('\r\x1b[2K\n');
      stream.write(`\x1b[${height}A`);
    }
  } finally {
    stream.write('\x1b[?25h');
  }
}

function agentTag(chalk, id) {
  const info = AGENT_GHOSTS[id];
  return `${renderGhost(chalk, id)} ${chalk.hex(info.color).bold(`${info.persona} · ${info.role}`)}`;
}

function printPhaseHeader(chalk, num, total, title, bgHex) {
  const badge = chalk.bgHex(bgHex).white.bold(` FASE ${num}/${total} `);
  console.log('');
  console.log(`  ${badge} ${chalk.bold(title)}`);
  console.log(chalk.hex(MAZE_BLUE)('  ────────────────────────────────────────────────────────────────────────'));
}

function printBox(chalk, title, lines, accent = '#38bdf8') {
  const border = chalk.hex(accent);
  console.log(`  ${border('┌─')} ${chalk.hex(accent).bold(title)}`);
  for (const line of lines) {
    console.log(`  ${border('│')}  ${line}`);
  }
  console.log(`  ${border('└──────────────────────────────────────────────────────────────────────')}`);
}

async function runFactoryDemo(chalk, { fast, pause }) {
  clearTerminalForLogo();
  console.log(renderFactoryHeader(chalk));
  console.log('');
  console.log(
    `  ${chalk.hex('#e879f9').bold('⚙ DEMO SPEC-FACTORY')} ${chalk.gray('·')} ${chalk.white.bold('Ideia F001: SaaS de Lembretes de Agenda via WhatsApp')}`
  );
  console.log(
    `  ${chalk.gray('  Fluxo completo: Camada Factory (Evidência + Gates Humanos) → Handoff → Camada SpecMan → PR')}`
  );

  // FASE 1/5 — FACTORY: EVIDÊNCIA & MARKET
  printPhaseHeader(chalk, 1, 5, 'Factory · Dor Real, Entrevistas & Evidência (evidence.md)', '#a21caf');
  await playScene(
    chalk,
    {
      startX: 2,
      ghosts: [
        { id: 'specman-market', x: 28 },
        { id: 'specman-po-product', x: 44 },
      ],
      label: 'coletando dor observada, 5 entrevistas, concorrentes e critério de matar...',
    },
    { fast }
  );
  console.log(`  ${agentTag(chalk, 'specman-market')} + ${agentTag(chalk, 'specman-po-product')}`);
  printBox(
    chalk,
    '_sdd/specs/F001-clinic-remind/evidence.md (validate --phase business)',
    [
      `${chalk.bold('Dor observada:')}      Clínicas perdem ~18% dos horários por esquecimento de pacientes`,
      `${chalk.bold('Entrevistas (5):')}    3 donas de clínica + 2 recepcionistas (custo atual: R$ 1.800/mês em faltas)`,
      `${chalk.bold('Primeiros 10:')}       Lista de 10 clínicas piloto com pré-disposição a pagar R$ 79/mês`,
      `${chalk.bold('Critério de matar:')}  < 3 clientes pagantes em 21 dias ou < 25% de redução de no-show`,
    ],
    '#ec4899'
  );
  console.log(`  ${chalk.green('✓')} ${chalk.bold('npx spec-man validate --phase business')} aprovado · Gate humano: ${chalk.cyan('APROVAR BUSINESS')} (SHA-256)`);
  await pause(400);

  // FASE 2/5 — FACTORY: NEGÓCIO & CTO → HANDOFF
  printPhaseHeader(chalk, 2, 5, 'Factory · Plano SaaS (PO) + Arquitetura (CTO) → Handoff', '#ea580c');
  await playScene(
    chalk,
    {
      startX: 10,
      ghosts: [
        { id: 'specman-po-product', x: 26 },
        { id: 'specman-cto', x: 44 },
      ],
      label: 'fechando pricing, multi-tenant, billing e handoff-factory.md...',
    },
    { fast }
  );
  console.log(`  ${agentTag(chalk, 'specman-po-product')} ⇄ ${agentTag(chalk, 'specman-cto')}`);
  printBox(
    chalk,
    '_sdd/specs/F001-clinic-remind/business-case.md + cto-blueprint.md',
    [
      `${chalk.bold('Monetização:')}   Starter R$ 79/mês (200 msgs) · Pro R$ 149/mês (1.000 msgs + webhook)`,
      `${chalk.bold('Arquitetura:')}   Multi-tenant por tenant_id, fila assíncrona idempotente e webhook WhatsApp`,
      `${chalk.bold('Gate CTO:')}      ${chalk.cyan('APROVAR CTO')} assinado em gates-log.jsonl (cadeia SHA-256)`,
      `${chalk.green('→ Handoff:')}     ${chalk.bold('handoff-factory.md')} gerado automaticamente para a esteira SpecMan!`,
    ],
    '#f97316'
  );
  await pause(400);

  // FASE 3/5 — SPECMAN CONTROL: SPECS, UX/UI & TASKS
  printPhaseHeader(chalk, 3, 5, 'SpecMan Control · Specs Rastreáveis, UX/UI & Tasks', '#0284c7');
  await playScene(
    chalk,
    {
      startX: 18,
      ghosts: [
        { id: 'specman-arquiteto', x: 34 },
        { id: 'specman-ux-design', x: 46 },
        { id: 'specman-planner', x: 58 },
      ],
      label: 'convertendo handoff-factory.md em REQ-xx (com Origem:), design e tasks...',
    },
    { fast }
  );
  console.log(`  ${agentTag(chalk, 'specman-arquiteto')} + ${agentTag(chalk, 'specman-ux-design')} + ${agentTag(chalk, 'specman-planner')}`);
  printBox(
    chalk,
    '_sdd/specs/F001-clinic-remind/{requirements,design,tasks}.md',
    [
      `${chalk.bold('REQ-01')} Envio automático de lembrete 24h antes  ${chalk.gray('(Origem: business-case.md#mvp)')}`,
      `${chalk.bold('REQ-02')} Confirmação/cancelamento via resposta    ${chalk.gray('(Origem: evidence.md#entrevista-2)')}`,
      `${chalk.bold('UX/UI:')} Painel de agenda com status Confirmado/Pendente/Falta + tokens acessíveis`,
      `${chalk.bold('Plano:')} 4 tasks em 2 ondas com files_scope travado e gate ${chalk.cyan('task')} aprovado`,
    ],
    '#38bdf8'
  );
  await pause(400);

  // FASE 4/5 — SPECMAN CONTROL: ONDAS DE ENGENHARIA
  printPhaseHeader(chalk, 4, 5, 'SpecMan Control · Execução Paralela em Ondas', '#16a34a');
  await playScene(
    chalk,
    {
      startX: 28,
      ghosts: [
        { id: 'specman-techlead', x: 14 },
        { id: 'specman-db-specialist', x: 46 },
        { id: 'specman-dev-senior-backend', x: 56 },
        { id: 'specman-dev-senior-frontend', x: 64 },
      ],
      label: 'Tech Lead coordenando DB, Backend e Frontend em paralelo...',
    },
    { fast }
  );
  console.log(`  ${agentTag(chalk, 'specman-techlead')}`);
  console.log(`  ${chalk.green('✓')} T01 (Schema tenants/appointments) · T02 (Scheduler + Webhook) · T03 (Painel Agenda) · T04 (Testes E2E)`);
  await pause(400);

  // FASE 5/5 — SPECMAN CONTROL: CI, QA, SECURITY, REVIEW & RELEASE
  printPhaseHeader(chalk, 5, 5, 'SpecMan Control · CI, QA, Security, Reviewer, PR & Release', '#059669');
  await playScene(
    chalk,
    {
      startX: 40,
      ghosts: [
        { id: 'specman-ci', x: 10 },
        { id: 'specman-qa', x: 20 },
        { id: 'specman-security', x: 30 },
        { id: 'specman-reviewer', x: 56 },
        { id: 'specman-release', x: 64 },
      ],
      label: 'validando diff, testes, segurança, matriz trace e readiness de release...',
    },
    { fast }
  );
  console.log(`  ${agentTag(chalk, 'specman-ci')} + ${agentTag(chalk, 'specman-qa')} + ${agentTag(chalk, 'specman-security')} + ${agentTag(chalk, 'specman-reviewer')} + ${agentTag(chalk, 'specman-release')}`);
  console.log('');
  console.log(chalk.hex('#9333ea')('  ╔════════════════════════════════════════════════════════════════════════╗'));
  console.log(`  ${chalk.hex('#9333ea')('║')}  ${chalk.hex('#e879f9').bold('⚙ FACTORY → SPECMAN CONCLUÍDO · PR #43')}                               ${chalk.hex('#9333ea')('║')}`);
  console.log(`  ${chalk.hex('#9333ea')('║')}  ${chalk.gray('Evidência: ✓  Gates SHA-256: ✓  Handoff: ✓  validate --diff: ✓')}       ${chalk.hex('#9333ea')('║')}`);
  console.log(`  ${chalk.hex('#9333ea')('║')}  ${chalk.green('✓ Trace REQ→AC→Task→Commit→Gate 100%')}  ${chalk.green('✓ Smoke /health OK')}             ${chalk.hex('#9333ea')('║')}`);
  console.log(`  ${chalk.hex('#9333ea')('║')}  ${chalk.gray('Pronto para revisão humana e deploy controlado.')}                        ${chalk.hex('#9333ea')('║')}`);
  console.log(chalk.hex('#9333ea')('  ╚════════════════════════════════════════════════════════════════════════╝'));
  console.log('');
}

export default async function demo(args = []) {
  const { default: chalk } = await import('chalk');
  const fast = args.includes('--fast') || args.includes('--no-anim');
  const pause = (ms) => (isInteractive(process.stdout, fast) ? sleep(ms) : Promise.resolve());

  if (args.includes('--factory')) {
    await runFactoryDemo(chalk, { fast, pause });
    return;
  }

  clearTerminalForLogo();
  console.log(renderArcadeHeader(chalk));
  console.log('');
  console.log(
    `  ${chalk.hex(PAC_YELLOW).bold('◐ DEMO COMPLETA')} ${chalk.gray('·')} ${chalk.white.bold('Demanda D001: Checkout PIX com confirmação via Webhook')}`
  );
  console.log(
    `  ${chalk.gray('  Projeto fictício: loja-arcade  |  Gate: task  |  Git: story (feat/H01-checkout-pix)')}`
  );

  // ============================================================================
  // FASE 1 — DESCOBERTA
  // ============================================================================
  printPhaseHeader(chalk, 1, 6, 'Descoberta do Projeto (Alma + Steering)', '#0284c7');
  await playScene(
    chalk,
    {
      startX: 2,
      ghosts: [
        { id: 'specman', x: 28 },
        { id: 'specman-escavador', x: 42 },
      ],
      label: 'mapeando stack, testes, invariantes e estrutura do repositório...',
    },
    { fast }
  );

  console.log(renderAgentBadge(chalk, 'specman'));
  console.log(chalk.gray('  Usuário digitou: "/specman adicionar pagamento via PIX com webhook no checkout".'));
  console.log(chalk.gray('  Projeto ainda não escavado — delegando descoberta para Detective (somente leitura).'));
  console.log('');
  console.log(renderAgentBadge(chalk, 'specman-escavador'));
  printBox(
    chalk,
    '_sdd/context/project-soul.md + _sdd/steering/{product,tech,structure}.md',
    [
      `${chalk.green('🟢')} ${chalk.bold('Stack:')} Node.js 22 · TypeScript · Express · PostgreSQL (Prisma) · React 19`,
      `${chalk.green('🟢')} ${chalk.bold('Qualidade:')} Vitest (unit/int) · Playwright (E2E) · ESLint + tsc --noEmit`,
      `${chalk.yellow('🟡')} ${chalk.bold('Invariante crítico:')} Pedidos só mudam para PAID via serviço transacional de pagamento.`,
      `${chalk.cyan('→')} ${chalk.bold('Handoff p/ Architect:')} Módulo src/checkout já usa idempotency_key; reaproveitar padrão.`,
    ],
    '#38bdf8'
  );
  await pause(450);

  // ============================================================================
  // FASE 2 — ESPECIFICAÇÃO
  // ============================================================================
  printPhaseHeader(chalk, 2, 6, 'Especificação (Requirements → Design)', '#7c3aed');
  await playScene(
    chalk,
    {
      startX: 8,
      ghosts: [
        { id: 'specman-arquiteto', x: 34 },
        { id: 'specman-ux-design', x: 48 },
      ],
      label: 'redigindo critérios verificáveis (EARS) e arquitetura técnica...',
    },
    { fast }
  );

  console.log(renderAgentBadge(chalk, 'specman-arquiteto'));
  printBox(
    chalk,
    '_sdd/specs/D001/requirements.md (Critérios verificáveis)',
    [
      `${chalk.bold('REQ-01')} ${chalk.white('Geração de cobrança PIX')} ${chalk.gray('— Quando o cliente escolher PIX, gerar QR Code + copia-e-cola em < 2s.')}`,
      `       ${chalk.gray('AC-01: Retorna txid, qr_code, payload_emv e expires_at (15 min).')}`,
      `${chalk.bold('REQ-02')} ${chalk.white('Webhook idempotente')} ${chalk.gray('— Ao receber confirmação assinada (HMAC-SHA256), marcar pedido como PAID.')}`,
      `       ${chalk.gray('AC-02: Reenvio duplicado do mesmo txid retorna HTTP 200 sem duplicar eventos.')}`,
      `${chalk.bold('REQ-03')} ${chalk.white('Expiração segura')} ${chalk.gray('— Após 15 min sem pagamento, expirar cobrança e oferecer botão "Gerar novo PIX".')}`,
      `       ${chalk.gray('AC-03: Webhook tardio para cobrança expirada registra auditoria e não altera pedido.')}`,
    ],
    '#a855f7'
  );
  console.log('');
  printBox(
    chalk,
    '_sdd/specs/D001/design.md (Arquitetura & Contratos)',
    [
      `${chalk.bold('Banco (DB Specialist):')} Tabela ${chalk.cyan('pix_charges')} (id, order_id, txid UNIQUE, status, expires_at, paid_at)`,
      `${chalk.bold('API (Backend Dev):')}     ${chalk.cyan('POST /api/pix/charges')} · ${chalk.cyan('GET /api/pix/charges/:id')} · ${chalk.cyan('POST /api/pix/webhook')}`,
      `${chalk.bold('UI (UX/Frontend):')}      Modal PIX com QR Code, botão "Copiar código", contador 15:00 e polling 3s`,
      `${chalk.bold('Segurança:')}     Validação timing-safe de header ${chalk.cyan('X-Pix-Signature')} + segredo em env`,
    ],
    '#a855f7'
  );
  await pause(450);

  // ============================================================================
  // FASE 3 — PLANEJAMENTO + GATE HUMANO
  // ============================================================================
  printPhaseHeader(chalk, 3, 6, 'Planejamento & Aprovação do Plano (Gate)', '#d97706');
  await playScene(
    chalk,
    {
      startX: 14,
      ghosts: [
        { id: 'specman-planner', x: 36 },
        { id: 'specman-scribber', x: 50 },
      ],
      label: 'fatiando tasks <= 30min com files_scope, dependências e ondas...',
    },
    { fast }
  );

  console.log(renderAgentBadge(chalk, 'specman-planner'));
  printBox(
    chalk,
    '_sdd/specs/D001/tasks.md + backlog.json (Épico E01 → História H01)',
    [
      `${chalk.yellow('Onda 1 (paralela — sem conflito de arquivos):')}`,
      `  [ ] ${chalk.bold('T01')} UX/UI do Modal PIX + estados (loading/pago/expirado)   ${chalk.gray('UX + UI Design · src/styles/*')}`,
      `      ${chalk.gray('└─ Subtasks: S01.1 wireframe de estados · S01.2 tokens + acessibilidade')}`,
      `  [ ] ${chalk.bold('T02')} Migration reversível pix_charges + índice UNIQUE txid    ${chalk.gray('DB Specialist · prisma/migrations/*')}`,
      `      ${chalk.gray('└─ Subtasks: S02.1 schema + migration up/down · S02.2 teste de constraint')}`,
      `${chalk.yellow('Onda 2 (após T01 e T02):')}`,
      `  [ ] ${chalk.bold('T03')} Serviço PIX + webhook HMAC idempotente + testes          ${chalk.gray('Backend Dev · src/pix/*')}`,
      `      ${chalk.gray('└─ Subtasks: S03.1 charge service · S03.2 webhook HMAC · S03.3 testes unit/int')}`,
      `  [ ] ${chalk.bold('T04')} Componente PixModal + countdown 15m + polling + E2E      ${chalk.gray('Frontend Dev · src/components/PixModal*')}`,
      `      ${chalk.gray('└─ Subtasks: S04.1 modal + copy · S04.2 polling/expiração · S04.3 teste E2E')}`,
    ],
    '#f59e0b'
  );
  console.log(`  ${agentTag(chalk, 'specman-scribber')}`);
  console.log(`  ${chalk.cyan('📋')} Board local gerado em ${chalk.underline('_sdd/specs/D001/board.md')} (4 tasks em backlog).`);
  console.log(`  ${chalk.bgHex('#16a34a').white.bold(' GATE HUMANO · PLANO ')} ${chalk.green.bold('Aprovado pelo usuário!')} ${chalk.gray('Ritmo: task (pausa após cada task).')}`);
  await pause(500);

  // ============================================================================
  // FASE 4 — EXECUÇÃO EM ONDAS + GATES POR TASK
  // ============================================================================
  printPhaseHeader(chalk, 4, 6, 'Execução em Ondas Paralelas (Especialistas)', '#16a34a');
  await playScene(
    chalk,
    {
      startX: 20,
      ghosts: [
        { id: 'specman-techlead', x: 6 },
        { id: 'specman-db-specialist', x: 40 },
        { id: 'specman-dev-senior-backend', x: 50 },
        { id: 'specman-dev-senior-frontend', x: 60 },
      ],
      label: 'Onda 1 (UX/UI + DB) e Onda 2 (Backend + Frontend) executando...',
    },
    { fast }
  );

  console.log(`  ${agentTag(chalk, 'specman-techlead')}`);
  console.log(`  ${chalk.gray('Branch criada:')} ${chalk.cyan('feat/H01-checkout-pix')} ${chalk.gray('· Isolamento de files_scope verificado.')}`);
  console.log('');
  printBox(
    chalk,
    'Entregas concluídas nas Ondas 1 e 2 (com checkpoint por task)',
    [
      `${chalk.green('✓ T01')} ${agentTag(chalk, 'specman-ux-design')} + ${agentTag(chalk, 'specman-ui-design')}`,
      `      ${chalk.gray('Entregue: fluxo de 4 estados (gerando, aguardando, pago, expirado) + tokens.')}`,
      `      ${chalk.gray('Diff: docs/ux-pix.md (+52) · src/styles/pix-tokens.css (+42/-8)')}`,
      `${chalk.green('✓ T02')} ${agentTag(chalk, 'specman-db-specialist')}`,
      `      ${chalk.gray('Entregue: tabela pix_charges com índice único em txid e rollback testado.')}`,
      `      ${chalk.gray('Diff: prisma/schema.prisma (+18) · prisma/migrations/014_pix_charges.sql (+24)')}`,
      `${chalk.green('✓ T03')} ${agentTag(chalk, 'specman-dev-senior-backend')}`,
      `      ${chalk.gray('Entregue: criação de cobrança, validação HMAC timing-safe e webhook idempotente.')}`,
      `      ${chalk.gray('Diff: src/pix/service.ts (+112) · src/pix/webhook.ts (+64) · src/pix/pix.test.ts (+42)')}`,
      `${chalk.green('✓ T04')} ${agentTag(chalk, 'specman-dev-senior-frontend')}`,
      `      ${chalk.gray('Entregue: PixModal com QR acessível, botão copiar, timer 15m e polling 3s.')}`,
      `      ${chalk.gray('Diff: src/components/PixModal.tsx (+126/-5) · e2e/pix-checkout.spec.ts (+38)')}`,
    ],
    '#22c55e'
  );
  console.log(`  ${chalk.bgHex('#16a34a').white.bold(' GATE TASK ')} ${chalk.green('4/4 tasks implementadas e aprovadas')} ${chalk.gray('(opção DESFAZER disponível por task).')}`);
  await pause(500);

  // ============================================================================
  // FASE 5 — CI, QA & CODE REVIEW INDEPENDENTES
  // ============================================================================
  printPhaseHeader(chalk, 5, 6, 'Verificação Independente (CI · QA · Review)', '#ea580c');
  await playScene(
    chalk,
    {
      startX: 34,
      ghosts: [
        { id: 'specman-ci', x: 10 },
        { id: 'specman-qa', x: 22 },
        { id: 'specman-reviewer', x: 54 },
      ],
      label: 'validando build, testes E2E, bordas e segurança do diff...',
    },
    { fast }
  );

  console.log(renderAgentBadge(chalk, 'specman-ci'));
  printBox(
    chalk,
    '_sdd/specs/D001/ci-report.md',
    [
      `${chalk.green('🟢')} ${chalk.bold('npm run lint')}         0 erros, 0 warnings (0.8s)`,
      `${chalk.green('🟢')} ${chalk.bold('npm run typecheck')}    tsc --noEmit limpo (1.1s)`,
      `${chalk.green('🟢')} ${chalk.bold('npm test')}             48/48 testes unitários e integração passando (2.4s)`,
      `${chalk.green('🟢')} ${chalk.bold('npm run test:e2e')}     3/3 fluxos PIX no Playwright (gerar, pagar, expirar)`,
    ],
    '#84cc16'
  );
  console.log('');
  console.log(renderAgentBadge(chalk, 'specman-qa'));
  printBox(
    chalk,
    '_sdd/specs/D001/qa-report.md (Matriz REQ → Evidência)',
    [
      `${chalk.green('🟢')} ${chalk.bold('REQ-01 / AC-01')} QR Code + EMV gerados em 340ms com expires_at = +15min`,
      `${chalk.green('🟢')} ${chalk.bold('REQ-02 / AC-02')} Webhook duplicado retornou 200 idempotente sem evento extra`,
      `${chalk.green('🟢')} ${chalk.bold('REQ-03 / AC-03')} Cobrança expirada bloqueou pagamento tardio e exibiu "Gerar novo PIX"`,
      `${chalk.green('🟢')} ${chalk.bold('Borda extra')}    Assinatura HMAC inválida rejeitada com HTTP 401`,
    ],
    '#fb923c'
  );
  console.log('');
  console.log(renderAgentBadge(chalk, 'specman-reviewer'));
  printBox(
    chalk,
    '_sdd/specs/D001/reviews/H01-review.md (Parecer Técnico)',
    [
      `${chalk.green('🟢')} ${chalk.bold('Aderência à Spec & Alma:')} 100% dos requisitos cobertos; respeita invariante transacional.`,
      `${chalk.green('🟢')} ${chalk.bold('Segurança:')} crypto.timingSafeEqual no HMAC; nenhum segredo hardcoded.`,
      `${chalk.green('🟢')} ${chalk.bold('Qualidade do Diff:')} 7 arquivos tocados (+494/-13), escopo enxuto, migration reversível.`,
      `${chalk.cyan('→')} ${chalk.bold('Veredito:')} Apto para abertura de PR e revisão humana.`,
    ],
    '#c084fc'
  );
  await pause(500);

  // ============================================================================
  // FASE 6 — ENTREGA & PULL REQUEST
  // ============================================================================
  printPhaseHeader(chalk, 6, 6, 'Entrega & Pull Request (Autorização Humana)', '#9333ea');
  await playScene(
    chalk,
    {
      startX: 46,
      ghosts: [
        { id: 'specman-scribber', x: 12 },
        { id: 'specman', x: 26 },
      ],
      label: 'atualizando board e preparando PR para revisão humana...',
    },
    { fast }
  );

  console.log(renderAgentBadge(chalk, 'specman-scribber'));
  console.log(`  ${chalk.green('🟢')} Board atualizado em ${chalk.underline('_sdd/specs/D001/board.md')}: 4/4 tasks em ${chalk.cyan('pr_open')} · Release notes prontas.`);
  console.log(renderAgentBadge(chalk, 'specman'));
  console.log(`  ${chalk.bgHex('#0284c7').white.bold(' AUTORIZAÇÃO HUMANA ')} ${chalk.white('Usuário autorizou git push e abertura do Pull Request.')}`);
  console.log('');
  console.log(chalk.hex(MAZE_BLUE)('  ╔════════════════════════════════════════════════════════════════════════╗'));
  console.log(`  ${chalk.hex(MAZE_BLUE)('║')}  ${chalk.hex(PAC_YELLOW).bold('◐ PR #42 ABERTO')} ${chalk.gray('·')} ${chalk.white.bold('feat(checkout): pagamento PIX com webhook')}           ${chalk.hex(MAZE_BLUE)('║')}`);
  console.log(`  ${chalk.hex(MAZE_BLUE)('║')}  ${chalk.gray('Branch: feat/H01-checkout-pix → main  |  7 arquivos (+494/-13)')}        ${chalk.hex(MAZE_BLUE)('║')}`);
  console.log(`  ${chalk.hex(MAZE_BLUE)('║')}  ${chalk.green('✓ Spec 100% coberta')}  ${chalk.green('✓ CI verde')}  ${chalk.green('✓ QA aprovado')}  ${chalk.green('✓ Review OK')}         ${chalk.hex(MAZE_BLUE)('║')}`);
  console.log(`  ${chalk.hex(MAZE_BLUE)('║')}  ${chalk.gray('Squad não aprova nem faz merge — revisão final com o time humano.')}     ${chalk.hex(MAZE_BLUE)('║')}`);
  console.log(chalk.hex(MAZE_BLUE)('  ╚════════════════════════════════════════════════════════════════════════╝'));
  console.log('');
}
