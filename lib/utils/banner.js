export const AGENT_GHOSTS = {
  specman: { persona: 'Mark', role: 'Orquestrador', color: '#00b4d8', tier: 'core' },
  'specman-escavador': { persona: 'Alan', role: 'Escavador', color: '#38bdf8', tier: 'core' },
  'specman-arquiteto': { persona: 'Martin', role: 'Arquiteto', color: '#a855f7', tier: 'core' },
  'specman-planner': { persona: 'Elon', role: 'Planner', color: '#f59e0b', tier: 'core' },
  'specman-scribber': { persona: 'Grace', role: 'Scribber', color: '#ec4899', tier: 'core' },
  'specman-techlead': { persona: 'Linus', role: 'Tech Lead', color: '#ef4444', tier: 'core' },
  'specman-ux-design': { persona: 'Steve', role: 'UX Design', color: '#14b8a6', tier: 'core' },
  'specman-ui-design': { persona: 'Dieter', role: 'UI Design', color: '#f43f5e', tier: 'core' },
  'specman-db-specialist': { persona: 'Larry', role: 'DB Specialist', color: '#eab308', tier: 'core' },
  'specman-dev-senior-backend': { persona: 'Bob', role: 'Backend', color: '#22c55e', tier: 'core' },
  'specman-dev-senior-frontend': { persona: 'Dan', role: 'Frontend', color: '#3b82f6', tier: 'core' },
  'specman-security': { persona: 'Security', role: 'AppSec/LGPD', color: '#dc2626', tier: 'core' },
  'specman-debugger': { persona: 'Debugger', role: 'Causa Raiz', color: '#06b6d4', tier: 'core' },
  'specman-qa': { persona: 'Margaret', role: 'QA', color: '#fb923c', tier: 'core' },
  'specman-ci': { persona: 'James', role: 'CI / Esteira', color: '#84cc16', tier: 'core' },
  'specman-reviewer': { persona: 'Guido', role: 'Reviewer', color: '#c084fc', tier: 'core' },
  'specman-market': { persona: 'Market', role: 'Challenger', color: '#ec4899', tier: 'factory' },
  'specman-po-product': { persona: 'PO', role: 'Produto/SaaS', color: '#e879f9', tier: 'factory' },
  'specman-cto': { persona: 'CTO', role: 'Tech/Infra', color: '#f97316', tier: 'factory' },
  'specman-release': { persona: 'Release', role: 'DevOps/MVP', color: '#10b981', tier: 'factory' },
  'specman-help': { persona: 'Help', role: 'Guia', color: '#94a3b8', tier: 'core' },
};

const MAZE_BLUE = '#2563eb';
const MAZE_GLOW = '#38bdf8';
const FACTORY_PURPLE = '#9333ea';
const FACTORY_PINK = '#e879f9';
const FACTORY_ORANGE = '#f97316';
const PAC_YELLOW = '#facc15';
const PAC_ORANGE = '#f59e0b';
const EYE_WHITE = '#ffffff';
const PUPIL_DARK = '#0f172a';

const SQUAD_ENTRIES = Object.entries(AGENT_GHOSTS).filter(
  ([id, info]) => id !== 'specman-help' && info.tier !== 'factory'
);
const FACTORY_HIGHLIGHT_IDS = [
  'specman-market',
  'specman-po-product',
  'specman-cto',
  'specman-arquiteto',
  'specman-techlead',
  'specman-security',
  'specman-release',
];
const FACTORY_ENTRIES = FACTORY_HIGHLIGHT_IDS
  .filter((id) => AGENT_GHOSTS[id])
  .map((id) => [id, AGENT_GHOSTS[id]]);

function isInteractiveTty(stream = process.stdout) {
  return Boolean(
    stream?.isTTY &&
      process.env.TERM !== 'dumb' &&
      !process.env.NO_COLOR &&
      !process.env.CI
  );
}

export function renderGhostSprite(chalk, hexColor, { look = 'right', step = 0 } = {}) {
  const c = chalk.hex(hexColor);
  const w = chalk.hex(EYE_WHITE);
  const eyeRight = chalk.hex(EYE_WHITE).bgHex(PUPIL_DARK)('▀');
  const eyeSolid = w('█');
  const pupilLeft = chalk.hex(PUPIL_DARK).bgHex(EYE_WHITE)('▄');

  let leftEye;
  let rightEye;
  if (look === 'left') {
    leftEye = pupilLeft + eyeSolid;
    rightEye = pupilLeft + eyeSolid;
  } else if (look === 'center') {
    leftEye = eyeRight + eyeSolid;
    rightEye = eyeSolid + eyeRight;
  } else {
    leftEye = eyeSolid + eyeRight;
    rightEye = eyeSolid + eyeRight;
  }

  const row0 = ` ${c('▄███▄')} `;
  const row1 = `${c('█')}${leftEye}${c('█')}${rightEye}${c('█')}`;
  const row2 = step % 2 === 0 ? c('█▀█▀█▀█') : c('▀█▀█▀█▀');

  return [row0, row1, row2];
}

export function renderPacManSprite(chalk, { open = true, color = PAC_YELLOW } = {}) {
  const y = chalk.hex(color);
  const eye = chalk.hex(PUPIL_DARK).bgHex(color)('▄');
  if (open) {
    return [
      ` ${y('▄███▄')} `,
      `${y('███')}${eye}${y('▀')}  `,
      ` ${y('▀███▀')} `,
    ];
  }
  return [
    ` ${y('▄███▄')} `,
    `${y('████')}${eye}${y('██')}`,
    ` ${y('▀███▀')} `,
  ];
}

export function renderGhost(chalk, agentId) {
  return chalk.hex(AGENT_GHOSTS[agentId]?.color ?? '#00b4d8').bold('ᗣ');
}

export function renderGhostSquadLine(chalk) {
  const ghosts = SQUAD_ENTRIES.map(([id]) => renderGhost(chalk, id)).join(' ');
  return `  ${chalk.hex(PAC_YELLOW).bold('ᗧ')} ${chalk.hex(PAC_ORANGE)('· · ● ·')} ${ghosts}`;
}

export function clearTerminalForLogo() {}

function centerText(text, width) {
  const pad = Math.max(0, width - text.length);
  const left = Math.floor(pad / 2);
  return ' '.repeat(left) + text + ' '.repeat(pad - left);
}

export function renderArcadeHeader(chalk) {
  const blue = chalk.hex(MAZE_BLUE);
  const glow = chalk.hex(MAZE_GLOW);
  const yellow = chalk.hex(PAC_YELLOW).bold;
  const cyan = chalk.hex('#00b4d8').bold;

  const specLines = [
    '███████╗██████╗ ███████╗ ██████╗',
    '██╔════╝██╔══██╗██╔════╝██╔════╝',
    '███████╗██████╔╝█████╗  ██║     ',
    '╚════██║██╔═══╝ ██╔══╝  ██║     ',
    '███████║██║     ███████╗╚██████╗',
    '╚══════╝╚═╝     ╚══════╝ ╚═════╝',
  ];
  const dashLines = ['     ', '     ', '████╗', '╚═══╝', '     ', '     '];
  const manLines = [
    '███╗   ███╗ █████╗ ███╗   ██╗',
    '████╗ ████║██╔══██╗████╗  ██║',
    '██╔████╔██║███████║██╔██╗ ██║',
    '██║╚██╔╝██║██╔══██║██║╚██╗██║',
    '██║ ╚═╝ ██║██║  ██║██║ ╚████║',
    '╚═╝     ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝',
  ];

  const innerWidth = 72;
  const topBorder = `  ${blue('╔' + '═'.repeat(innerWidth) + '╗')}`;
  const bottomBorder = `  ${blue('╚' + '═'.repeat(innerWidth) + '╝')}`;
  const divider = `  ${blue('╠' + '─'.repeat(innerWidth) + '╣')}`;

  const lines = ['', topBorder];
  for (let i = 0; i < specLines.length; i++) {
    const content = `  ${yellow(specLines[i])} ${glow(dashLines[i])} ${cyan(manLines[i])}  `;
    lines.push(`  ${blue('║')}${content}${blue('║')}`);
  }
  lines.push(divider);

  const tagline = 'ᗧ · ·  SPEC-MAN  ·  Controle · Especificação · Prova  ·  14 Agentes';
  const paddedTag = centerText(tagline, innerWidth);
  lines.push(
    `  ${blue('║')}${chalk.hex(PAC_YELLOW).bold(paddedTag.slice(0, 10))}${chalk.white.bold(paddedTag.slice(10, 20))}${chalk.gray(paddedTag.slice(20))}${blue('║')}`
  );
  lines.push(bottomBorder);

  return lines.join('\n');
}

export function renderFactoryHeader(chalk) {
  const purple = chalk.hex(FACTORY_PURPLE);
  const pink = chalk.hex(FACTORY_PINK).bold;
  const orange = chalk.hex(FACTORY_ORANGE).bold;
  const emerald = chalk.hex('#10b981').bold;

  const artLines = [
    '  ███████╗██████╗ ███████╗ ██████╗   ███████╗ █████╗  ██████╗████████╗ ██████╗ ██████╗ ██╗   ██╗',
    '  ██╔════╝██╔══██╗██╔════╝██╔════╝   ██╔════╝██╔══██╗██╔════╝╚══██╔══╝██╔═══██╗██╔══██╗╚██╗ ██╔╝',
    '  ███████╗██████╔╝█████╗  ██║        █████╗  ███████║██║        ██║   ██║   ██║██████╔╝ ╚████╔╝ ',
    '  ╚════██║██╔═══╝ ██╔══╝  ██║        ██╔══╝  ██╔══██║██║        ██║   ██║   ██║██╔══██╗  ╚██╔╝  ',
    '  ███████║██║     ███████╗╚██████╗   ██║     ██║  ██║╚██████╗   ██║   ╚██████╔╝██║  ██║   ██║   ',
    '  ╚══════╝╚═╝     ╚══════╝ ╚═════╝   ╚═╝     ╚═╝  ╚═╝ ╚═════╝   ╚═╝    ╚═════╝ ╚═╝  ╚═╝   ╚═╝   ',
  ];

  const innerWidth = 98;
  const topBorder = `  ${purple('╔' + '═'.repeat(innerWidth) + '╗')}`;
  const bottomBorder = `  ${purple('╚' + '═'.repeat(innerWidth) + '╝')}`;
  const divider = `  ${purple('╠' + '─'.repeat(innerWidth) + '╣')}`;

  const lines = ['', topBorder];
  for (const row of artLines) {
    const left = pink(row.slice(0, 37));
    const right = orange(row.slice(37));
    const pad = ' '.repeat(Math.max(0, innerWidth - row.length));
    lines.push(`  ${purple('║')}${left}${right}${pad}${purple('║')}`);
  }
  lines.push(divider);
  const tagline = '⚙  SPEC-FACTORY  ·  Ideia → PO/SaaS → CTO → Engenharia → Smoke Test → Produção';
  const paddedTag = centerText(tagline, innerWidth);
  lines.push(`  ${purple('║')}${emerald(paddedTag)}${purple('║')}`);
  lines.push(bottomBorder);

  return lines.join('\n');
}

function renderEntriesGallery(chalk, entries, { columns } = {}) {
  const termCols = columns ?? process.stdout.columns ?? 100;
  const perRow = termCols >= 100 ? 7 : termCols >= 60 ? 4 : 2;
  const cellWidth = 14;

  const lines = [];
  for (let i = 0; i < entries.length; i += perRow) {
    const rowAgents = entries.slice(i, i + perRow);
    const sprites = rowAgents.map(([, agent], idx) =>
      renderGhostSprite(chalk, agent.color, {
        look: idx % 2 === 0 ? 'right' : 'left',
        step: idx % 2,
      })
    );

    for (let r = 0; r < 3; r++) {
      const spriteRow = sprites.map((sp) => `   ${sp[r]}    `).join('');
      lines.push(`  ${spriteRow}`);
    }

    const nameRow = rowAgents
      .map(([, agent]) => chalk.hex(agent.color).bold(centerText(agent.persona, cellWidth)))
      .join('');
    const roleRow = rowAgents
      .map(([, agent]) => chalk.gray(centerText(agent.role.slice(0, cellWidth), cellWidth)))
      .join('');

    lines.push(`  ${nameRow}`);
    lines.push(`  ${roleRow}`);
    if (i + perRow < entries.length) lines.push('');
  }

  return lines.join('\n');
}

export function renderSquadGallery(chalk, options = {}) {
  return renderEntriesGallery(chalk, SQUAD_ENTRIES, options);
}

export function renderFactoryGallery(chalk, options = {}) {
  return renderEntriesGallery(chalk, FACTORY_ENTRIES, options);
}

export function renderLogo(chalk, options = {}) {
  const termCols = options.columns ?? process.stdout.columns ?? 100;
  if (termCols < 78) {
    const lines = [
      '',
      chalk.hex(PAC_YELLOW).bold('  SPEC-MAN') + chalk.gray('  ·  modo control (controle determinístico)'),
      renderGhostSquadLine(chalk),
      chalk.gray('  Explorar  ·  Especificar  ·  Evoluir'),
      '',
      renderSquadGallery(chalk, { columns: termCols }),
    ];
    return lines.join('\n');
  }

  return [
    renderArcadeHeader(chalk),
    '',
    renderSquadGallery(chalk, { columns: termCols }),
  ].join('\n');
}

export function renderFactoryLogo(chalk, options = {}) {
  const termCols = options.columns ?? process.stdout.columns ?? 104;
  if (termCols < 102) {
    const ghosts = FACTORY_ENTRIES.map(([id]) => renderGhost(chalk, id)).join(' ');
    return [
      '',
      chalk.hex(FACTORY_PINK).bold('  ⚙ SPEC-FACTORY') + chalk.hex(FACTORY_ORANGE)('  ·  Fábrica de Software Agêntica'),
      `  ${chalk.hex(FACTORY_PINK)('PO → CTO → Eng → CI/QA → Release')}  ${ghosts}`,
      chalk.gray('  Ideia  ·  Negócio & SaaS  ·  Código  ·  Produção'),
      '',
      renderFactoryGallery(chalk, { columns: termCols }),
    ].join('\n');
  }

  return [
    renderFactoryHeader(chalk),
    '',
    renderFactoryGallery(chalk, { columns: termCols }),
  ].join('\n');
}

function buildStageFrame(chalk, { pacPos, pacOpen, ghosts, statusText, badge, step, borderColor = MAZE_BLUE, pacColor = PAC_YELLOW }) {
  const trackWidth = 72;
  const border = chalk.hex(borderColor);
  const dot = chalk.hex(PAC_ORANGE)('·');
  const pellet = chalk.hex(pacColor).bold('●');

  const grid = Array.from({ length: 3 }, () => Array(trackWidth).fill(' '));

  for (let x = pacPos + 8; x < trackWidth - 2; x += 3) {
    grid[1][x] = x % 12 === 0 ? pellet : dot;
  }

  const placeSprite = (x, spriteRows) => {
    const start = Math.round(x);
    if (start < 0 || start + 7 > trackWidth) return;
    for (let r = 0; r < 3; r++) {
      grid[r][start] = spriteRows[r];
      for (let k = 1; k < 7; k++) grid[r][start + k] = '';
    }
  };

  for (const g of ghosts) {
    const info = AGENT_GHOSTS[g.id];
    if (!info) continue;
    const sp = renderGhostSprite(chalk, info.color, { look: g.look ?? 'right', step });
    placeSprite(g.x, sp);
  }
  placeSprite(pacPos, renderPacManSprite(chalk, { open: pacOpen, color: pacColor }));

  const topWall = `  ${border('╔' + '═'.repeat(trackWidth) + '╗')}`;
  const botWall = `  ${border('╚' + '═'.repeat(trackWidth) + '╝')}`;
  const stageRows = grid.map((row) => `  ${border('║')}${row.join('')}${border('║')}`);

  const activeNames = ghosts
    .map((g) => {
      const info = AGENT_GHOSTS[g.id];
      return info ? chalk.hex(info.color).bold(info.persona) : '';
    })
    .filter(Boolean)
    .join(chalk.gray(' + '));

  const footer = `  ${badge}  ${activeNames} ${chalk.gray('→')} ${chalk.white(statusText)}`;

  return [topWall, ...stageRows, botWall, footer];
}

async function runStageScenes(chalk, scenes, stream = process.stdout, opts = {}) {
  if (!isInteractiveTty(stream)) return;
  if ((stream.columns ?? 100) < 78) return;

  const frameHeight = 6;
  const frameMs = opts.frameMs ?? 90;
  let rendered = false;
  let tick = 0;

  stream.write('\x1b[?25l');
  try {
    for (const scene of scenes) {
      for (let i = 0; i < scene.steps; i++) {
        const state = scene.build(i);
        const lines = buildStageFrame(chalk, {
          ...state,
          statusText: scene.statusText,
          badge: scene.badge,
          step: tick++,
          borderColor: opts.borderColor ?? MAZE_BLUE,
          pacColor: opts.pacColor ?? PAC_YELLOW,
        });

        if (rendered) {
          stream.write(`\x1b[${frameHeight}A`);
        }
        for (const line of lines) {
          stream.write(`\r\x1b[2K${line}\n`);
        }
        rendered = true;
        await new Promise((resolve) => setTimeout(resolve, frameMs));
      }
    }

    if (rendered) {
      stream.write(`\x1b[${frameHeight}A`);
      for (let r = 0; r < frameHeight; r++) {
        stream.write('\r\x1b[2K\n');
      }
      stream.write(`\x1b[${frameHeight}A`);
    }
  } finally {
    stream.write('\x1b[?25h');
  }
}

export async function animateSplash(chalk, stream = process.stdout) {
  const scenes = [
    {
      steps: 7,
      badge: chalk.bgHex('#0284c7').white.bold(' FASE 1 · EXPLORAR '),
      statusText: 'escavando contexto/módulos e montando requirements → design → tasks',
      build: (i) => ({
        pacPos: 2 + i * 3,
        pacOpen: i % 2 === 0,
        ghosts: [
          { id: 'specman-escavador', x: 30 + (i % 3), look: 'left' },
          { id: 'specman-arquiteto', x: 42 - (i % 2), look: 'left' },
          { id: 'specman-planner', x: 54 + (i % 2), look: 'left' },
        ],
      }),
    },
    {
      steps: 7,
      badge: chalk.bgHex('#16a34a').white.bold(' FASE 2 · ONDA PARALELA '),
      statusText: 'construindo UX, UI, banco, backend e frontend dentro do escopo',
      build: (i) => ({
        pacPos: 22 + i * 3,
        pacOpen: i % 2 === 0,
        ghosts: [
          { id: 'specman-techlead', x: 4 + i * 2, look: 'right' },
          { id: 'specman-ux-design', x: 46 + (i % 2), look: i % 2 === 0 ? 'left' : 'right' },
          { id: 'specman-dev-senior-backend', x: 55 - (i % 2), look: 'left' },
          { id: 'specman-dev-senior-frontend', x: 63, look: 'left' },
        ],
      }),
    },
    {
      steps: 6,
      badge: chalk.bgHex('#9333ea').white.bold(' FASE 3 · PROVA & REVIEW '),
      statusText: 'validando diff, testes, CI e revisão para entrega segura ✓',
      build: (i) => ({
        pacPos: 42 + i * 4,
        pacOpen: i % 2 === 0,
        ghosts: [
          { id: 'specman', x: 4 + i * 2, look: 'right' },
          { id: 'specman-qa', x: 14 + i * 2, look: 'right' },
          { id: 'specman-ci', x: 24 + i * 2, look: 'right' },
          { id: 'specman-reviewer', x: 34 + i * 2, look: 'right' },
        ],
      }),
    },
  ];
  await runStageScenes(chalk, scenes, stream, { borderColor: MAZE_BLUE, pacColor: PAC_YELLOW });
}

export async function animateFactorySplash(chalk, stream = process.stdout) {
  const scenes = [
    {
      steps: 6,
      badge: chalk.bgHex('#a21caf').white.bold(' FACTORY 1/3 · PO & CTO '),
      statusText: 'analisando dor, ICP, monetização SaaS e definindo stack pragmática',
      build: (i) => ({
        pacPos: 2 + i * 3,
        pacOpen: i % 2 === 0,
        ghosts: [
          { id: 'specman-po-product', x: 32 + (i % 2), look: 'left' },
          { id: 'specman-cto', x: 45 - (i % 2), look: 'left' },
          { id: 'specman-arquiteto', x: 58, look: 'left' },
        ],
      }),
    },
    {
      steps: 6,
      badge: chalk.bgHex('#ea580c').white.bold(' FACTORY 2/3 · CONSTRUÇÃO '),
      statusText: 'gerando SaaS completo em ondas paralelas com enforcement determinístico',
      build: (i) => ({
        pacPos: 20 + i * 4,
        pacOpen: i % 2 === 0,
        ghosts: [
          { id: 'specman-techlead', x: 4 + i * 2, look: 'right' },
          { id: 'specman-dev-senior-backend', x: 48, look: 'left' },
          { id: 'specman-dev-senior-frontend', x: 59, look: 'left' },
        ],
      }),
    },
    {
      steps: 6,
      badge: chalk.bgHex('#059669').white.bold(' FACTORY 3/3 · RELEASE '),
      statusText: 'empacotando Docker, validando /health + smoke test pronto para produção ✓',
      build: (i) => ({
        pacPos: 42 + i * 4,
        pacOpen: i % 2 === 0,
        ghosts: [
          { id: 'specman-ci', x: 8 + i * 2, look: 'right' },
          { id: 'specman-qa', x: 20 + i * 2, look: 'right' },
          { id: 'specman-release', x: 32 + i * 2, look: 'right' },
        ],
      }),
    },
  ];
  await runStageScenes(chalk, scenes, stream, { borderColor: FACTORY_PURPLE, pacColor: FACTORY_PINK });
}

export async function animateModeSwitch(chalk, targetMode, stream = process.stdout) {
  const toFactory = targetMode === 'factory';
  const scenes = [
    {
      steps: 8,
      badge: toFactory
        ? chalk.bgHex('#9333ea').white.bold(' MODE SWITCH → SPEC-FACTORY ')
        : chalk.bgHex('#2563eb').white.bold(' MODE SWITCH → SPEC-MAN CONTROL '),
      statusText: toFactory
        ? 'ativando PO, CTO, autonomia e pipeline ideia → produção'
        : 'ativando controle máximo, gates humanos e manutenção segura',
      build: (i) => ({
        pacPos: 4 + i * 7,
        pacOpen: i % 2 === 0,
        ghosts: toFactory
          ? [
              { id: 'specman-po-product', x: 26, look: 'right' },
              { id: 'specman-cto', x: 42, look: 'right' },
              { id: 'specman-release', x: 58, look: 'right' },
            ]
          : [
              { id: 'specman-arquiteto', x: 26, look: 'left' },
              { id: 'specman-qa', x: 42, look: 'left' },
              { id: 'specman-reviewer', x: 58, look: 'left' },
            ],
      }),
    },
  ];
  await runStageScenes(chalk, scenes, stream, {
    frameMs: 75,
    borderColor: toFactory ? FACTORY_PURPLE : MAZE_BLUE,
    pacColor: toFactory ? FACTORY_PINK : PAC_YELLOW,
  });
}

export async function animateHandoff(chalk, stream = process.stdout) {
  await animateSplash(chalk, stream);
}
