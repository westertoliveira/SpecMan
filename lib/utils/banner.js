export const AGENT_GHOSTS = {
  specman: { persona: 'Mark', role: 'Orquestrador', color: '#00b4d8' },
  'sdd-escavador': { persona: 'Alan', role: 'Escavador', color: '#38bdf8' },
  'sdd-arquiteto': { persona: 'Martin', role: 'Arquiteto', color: '#a855f7' },
  'sdd-planner': { persona: 'Elon', role: 'Planner', color: '#f59e0b' },
  'sdd-scribber': { persona: 'Grace', role: 'Scribber', color: '#ec4899' },
  'sdd-coordinator': { persona: 'Linus', role: 'Coordenador', color: '#ef4444' },
  'sdd-ux-design': { persona: 'Steve', role: 'UX Design', color: '#14b8a6' },
  'sdd-ui-design': { persona: 'Dieter', role: 'UI Design', color: '#f43f5e' },
  'sdd-db-specialist': { persona: 'Larry', role: 'DB Specialist', color: '#eab308' },
  'sdd-dev-senior-backend': { persona: 'Bob', role: 'Backend', color: '#22c55e' },
  'sdd-dev-senior-frontend': { persona: 'Dan', role: 'Frontend', color: '#3b82f6' },
  'sdd-qa': { persona: 'Margaret', role: 'QA', color: '#fb923c' },
  'sdd-ci': { persona: 'James', role: 'CI / Jenkins', color: '#84cc16' },
  'sdd-reviewer': { persona: 'Guido', role: 'Reviewer', color: '#c084fc' },
  'specman-help': { persona: 'Help', role: 'Guia', color: '#94a3b8' },
};

const MAZE_BLUE = '#2563eb';
const MAZE_GLOW = '#38bdf8';
const PAC_YELLOW = '#facc15';
const PAC_ORANGE = '#f59e0b';
const EYE_WHITE = '#ffffff';
const PUPIL_DARK = '#0f172a';

const SQUAD_ENTRIES = Object.entries(AGENT_GHOSTS).filter(([id]) => id !== 'specman-help');

function isInteractiveTty(stream = process.stdout) {
  return Boolean(
    stream?.isTTY &&
      process.env.TERM !== 'dumb' &&
      !process.env.NO_COLOR &&
      !process.env.CI
  );
}

/**
 * Renderiza um fantasminha pixel-art 7x3 usando half-blocks Unicode + TrueColor.
 * @param {object} chalk
 * @param {string} hexColor
 * @param {{ look?: 'right'|'left'|'center', step?: 0|1 }} [opts]
 * @returns {string[]} 3 linhas de 7 colunas visuais
 */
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

/**
 * Renderiza o Spec-Man (Pac-Man amarelo) pixel-art 7x3 com boca abrindo/fechando.
 * @param {object} chalk
 * @param {{ open?: boolean }} [opts]
 * @returns {string[]} 3 linhas de 7 colunas visuais
 */
export function renderPacManSprite(chalk, { open = true } = {}) {
  const y = chalk.hex(PAC_YELLOW);
  const eye = chalk.hex(PUPIL_DARK).bgHex(PAC_YELLOW)('▄');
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

// Não limpa o terminal: o histórico de comandos continua visível.
export function clearTerminalForLogo() {}

function centerText(text, width) {
  const pad = Math.max(0, width - text.length);
  const left = Math.floor(pad / 2);
  return ' '.repeat(left) + text + ' '.repeat(pad - left);
}

/**
 * Renderiza o banner grande SPEC-MAN em estilo arcade Pac-Man.
 */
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

  const tagline = 'ᗧ · ·  SPEC-MAN  ·  Explorar · Especificar · Evoluir  ·  14 Agentes';
  const paddedTag = centerText(tagline, innerWidth);
  lines.push(
    `  ${blue('║')}${chalk.hex(PAC_YELLOW).bold(paddedTag.slice(0, 10))}${chalk.white.bold(paddedTag.slice(10, 20))}${chalk.gray(paddedTag.slice(20))}${blue('║')}`
  );
  lines.push(bottomBorder);

  return lines.join('\n');
}

/**
 * Renderiza a galeria colorida com os 14 fantasminhas pixel-art grandes (7x3).
 * Adapta o número de colunas à largura do terminal (7 colunas em telas largas, 4 em médias, 2 em estreitas).
 */
export function renderSquadGallery(chalk, { columns } = {}) {
  const termCols = columns ?? process.stdout.columns ?? 100;
  const perRow = termCols >= 100 ? 7 : termCols >= 60 ? 4 : 2;
  const cellWidth = 14;

  const lines = [];
  for (let i = 0; i < SQUAD_ENTRIES.length; i += perRow) {
    const rowAgents = SQUAD_ENTRIES.slice(i, i + perRow);
    const sprites = rowAgents.map(([, agent], idx) =>
      renderGhostSprite(chalk, agent.color, {
        look: idx % 2 === 0 ? 'right' : 'left',
        step: idx % 2,
      })
    );

    for (let r = 0; r < 3; r++) {
      const spriteRow = sprites
        .map((sp) => `   ${sp[r]}    `)
        .join('');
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
    if (i + perRow < SQUAD_ENTRIES.length) lines.push('');
  }

  return lines.join('\n');
}

/**
 * Renderiza o logo completo (cabeçalho arcade + galeria grande dos 14 agentes).
 */
export function renderLogo(chalk, options = {}) {
  const termCols = options.columns ?? process.stdout.columns ?? 100;
  if (termCols < 78) {
    // Fallback limpo para terminais muito estreitos
    const lines = [
      '',
      chalk.hex(PAC_YELLOW).bold('  SPEC-MAN') + chalk.gray('  ·  seu squad de desenvolvimento'),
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

function buildStageFrame(chalk, { pacPos, pacOpen, ghosts, statusText, badge, step }) {
  const trackWidth = 72;
  const blue = chalk.hex(MAZE_BLUE);
  const dot = chalk.hex(PAC_ORANGE)('·');
  const pellet = chalk.hex(PAC_YELLOW).bold('●');

  // Prepara canvas de 3 linhas x trackWidth células (cada célula é string colorida de 1 coluna)
  const grid = Array.from({ length: 3 }, () => Array(trackWidth).fill(' '));

  // Desenha bolinhas no corredor central (linha 1) à frente do Pac-Man
  for (let x = pacPos + 8; x < trackWidth - 2; x += 3) {
    grid[1][x] = x % 12 === 0 ? pellet : dot;
  }

  // Função auxiliar para desenhar sprite 7x3 na posição x
  const placeSprite = (x, spriteRows) => {
    const start = Math.round(x);
    if (start < 0 || start + 7 > trackWidth) return;
    // Sprite tem ANSI, então substituímos os 7 slots de uma vez usando marcador
    for (let r = 0; r < 3; r++) {
      grid[r][start] = spriteRows[r];
      for (let k = 1; k < 7; k++) grid[r][start + k] = '';
    }
  };

  // Desenha os fantasmas primeiro e o Spec-Man por cima
  for (const g of ghosts) {
    const info = AGENT_GHOSTS[g.id];
    if (!info) continue;
    const sp = renderGhostSprite(chalk, info.color, { look: g.look ?? 'right', step });
    placeSprite(g.x, sp);
  }
  placeSprite(pacPos, renderPacManSprite(chalk, { open: pacOpen }));

  const topWall = `  ${blue('╔' + '═'.repeat(trackWidth) + '╗')}`;
  const botWall = `  ${blue('╚' + '═'.repeat(trackWidth) + '╝')}`;
  const stageRows = grid.map((row) => `  ${blue('║')}${row.join('')}${blue('║')}`);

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

/**
 * Animação arcade interativa: Spec-Man + os agentes trabalhando e interagindo em 3 cenas.
 * Em ambientes não-TTY, CI ou NO_COLOR retorna imediatamente sem bloquear.
 */
export async function animateSplash(chalk, stream = process.stdout) {
  if (!isInteractiveTty(stream)) return;
  if ((stream.columns ?? 100) < 78) return;

  const scenes = [
    // Cena 1: Explorar & Especificar (Alan, Martin, Elon)
    {
      steps: 7,
      badge: chalk.bgHex('#0284c7').white.bold(' FASE 1 · EXPLORAR '),
      statusText: 'escavando contexto e montando requirements → design → tasks',
      build: (i) => ({
        pacPos: 2 + i * 3,
        pacOpen: i % 2 === 0,
        ghosts: [
          { id: 'sdd-escavador', x: 30 + (i % 3), look: 'left' },
          { id: 'sdd-arquiteto', x: 42 - (i % 2), look: 'left' },
          { id: 'sdd-planner', x: 54 + (i % 2), look: 'left' },
        ],
      }),
    },
    // Cena 2: Construir em Onda (Linus + especialistas)
    {
      steps: 7,
      badge: chalk.bgHex('#16a34a').white.bold(' FASE 2 · ONDA PARALELA '),
      statusText: 'construindo UX, UI, banco, backend e frontend em paralelo',
      build: (i) => ({
        pacPos: 22 + i * 3,
        pacOpen: i % 2 === 0,
        ghosts: [
          { id: 'sdd-coordinator', x: 4 + i * 2, look: 'right' },
          { id: 'sdd-ux-design', x: 46 + (i % 2), look: i % 2 === 0 ? 'left' : 'right' },
          { id: 'sdd-dev-senior-backend', x: 55 - (i % 2), look: 'left' },
          { id: 'sdd-dev-senior-frontend', x: 63, look: 'left' },
        ],
      }),
    },
    // Cena 3: Verificar & Entregar (Margaret, James, Guido, Grace, Mark)
    {
      steps: 6,
      badge: chalk.bgHex('#9333ea').white.bold(' FASE 3 · QA · CI · REVIEW '),
      statusText: 'validando testes, pipeline e revisão para entrega segura ✓',
      build: (i) => ({
        pacPos: 42 + i * 4,
        pacOpen: i % 2 === 0,
        ghosts: [
          { id: 'specman', x: 4 + i * 2, look: 'right' },
          { id: 'sdd-qa', x: 14 + i * 2, look: 'right' },
          { id: 'sdd-ci', x: 24 + i * 2, look: 'right' },
          { id: 'sdd-reviewer', x: 34 + i * 2, look: 'right' },
        ],
      }),
    },
  ];

  const frameHeight = 6;
  let rendered = false;
  let tick = 0;

  stream.write('\x1b[?25l'); // esconde cursor
  try {
    for (const scene of scenes) {
      for (let i = 0; i < scene.steps; i++) {
        const state = scene.build(i);
        const lines = buildStageFrame(chalk, {
          ...state,
          statusText: scene.statusText,
          badge: scene.badge,
          step: tick++,
        });

        if (rendered) {
          stream.write(`\x1b[${frameHeight}A`);
        }
        for (const line of lines) {
          stream.write(`\r\x1b[2K${line}\n`);
        }
        rendered = true;
        await new Promise((resolve) => setTimeout(resolve, 95));
      }
    }

    // Limpa o palco animado suavemente para deixar o terminal limpo para o wizard/comando
    if (rendered) {
      stream.write(`\x1b[${frameHeight}A`);
      for (let r = 0; r < frameHeight; r++) {
        stream.write('\r\x1b[2K\n');
      }
      stream.write(`\x1b[${frameHeight}A`);
    }
  } finally {
    stream.write('\x1b[?25h'); // restaura cursor sempre
  }
}

export async function animateHandoff(chalk, stream = process.stdout) {
  await animateSplash(chalk, stream);
}
