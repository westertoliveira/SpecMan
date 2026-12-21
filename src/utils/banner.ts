import type { ChalkInstance } from 'chalk';

export interface AgentGhostInfo {
  persona: string;
  role: string;
  color: string;
  tier: 'core' | 'learn';
}

export type GhostLook = 'left' | 'right' | 'up' | 'down' | 'center';

export interface StageGhost {
  id: string;
  x: number;
  look?: GhostLook;
  professor?: boolean;
}

export interface StagePacket {
  x: number;
  text: string;
  color?: string;
}

export interface StageTrackToken {
  x: number;
  text: string;
  color?: string;
}

interface StageSceneState {
  pacPos: number;
  pacOpen: boolean;
  ghosts: StageGhost[];
  packet?: StagePacket | null;
  trackTokens?: StageTrackToken[] | null;
}

interface StageScene {
  steps: number;
  badge: string;
  statusText: string;
  build: (stepIndex: number) => StageSceneState;
}

export const AGENT_GHOSTS: Record<string, AgentGhostInfo> = {
  specman: { persona: 'Orchestrator', role: 'Loops & Gates', color: '#00b4d8', tier: 'core' },
  'specman-product-manager': { persona: 'Product Mgr', role: 'Intent & Scope', color: '#06b6d4', tier: 'core' },
  'specman-business-analyst': { persona: 'Business An.', role: 'Reqs & ACs', color: '#0ea5e9', tier: 'core' },
  'specman-architect': { persona: 'Architect', role: 'Req & Design', color: '#a855f7', tier: 'core' },
  'specman-product-designer': { persona: 'Designer', role: 'UX & UI', color: '#14b8a6', tier: 'core' },
  'specman-planner': { persona: 'Planner', role: 'Plan & Scope', color: '#f59e0b', tier: 'core' },
  'specman-backend-engineer': { persona: 'Backend Dev', role: 'API & DB', color: '#22c55e', tier: 'core' },
  'specman-frontend-engineer': { persona: 'Frontend Dev', role: 'UI & State', color: '#3b82f6', tier: 'core' },
  'specman-qa-engineer': { persona: 'QA & CI', role: 'CI & Tests', color: '#fb923c', tier: 'core' },
  'specman-security-reviewer': { persona: 'Reviewer', role: 'KB & Sec', color: '#c084fc', tier: 'core' },
  'specman-release-ops': { persona: 'Ops & Release', role: 'Deploy & Ops', color: '#10b981', tier: 'core' },
  'specman-mentor': { persona: 'Mentor', role: 'Ensina rápido', color: '#34d399', tier: 'learn' },
};

const MAZE_BLUE = '#2563eb';
const MAZE_GLOW = '#38bdf8';
const LEARN_EMERALD = '#10b981';
const LEARN_CYAN = '#06b6d4';
const LEARN_MINT = '#34d399';
const PAC_YELLOW = '#facc15';
const PAC_ORANGE = '#f59e0b';
const EYE_WHITE = '#ffffff';
const PUPIL_DARK = '#0f172a';

// Quadro principal de instalação/squad: 11 agentes core + Mentor = 12.
// O recorte reduzido do modo learn continua em LEARN_ENTRIES, com o Mentor em destaque.
const SQUAD_ENTRIES: Array<[string, AgentGhostInfo]> = Object.entries(AGENT_GHOSTS);
const LEARN_AGENT_IDS = [
  'specman-mentor',
  'specman',
  'specman-architect',
  'specman-planner',
  'specman-qa-engineer',
  'specman-security-reviewer',
];
const LEARN_ENTRIES: Array<[string, AgentGhostInfo]> = LEARN_AGENT_IDS
  .filter((id) => Boolean(AGENT_GHOSTS[id]))
  .map((id) => [id, AGENT_GHOSTS[id]]);

export const MENTOR_DESCRIPTION =
  'Mentor: no learn, vira o dev da task sem escrever no projeto; transforma cada subtask pequena em tutorial .md passo a passo, com exemplos, sem desafios — aprendizado rápido.';

export function renderMentorDescription(chalk: ChalkInstance, columns = 100): string {
  const width = Math.max(24, columns - 2);
  const words = MENTOR_DESCRIPTION.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > width && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.map((line) => `  ${chalk.hex(LEARN_MINT)(line)}`).join('\n');
}

function isInteractiveTty(stream: NodeJS.WriteStream = process.stdout): boolean {
  return Boolean(
    stream?.isTTY &&
      process.env.TERM !== 'dumb' &&
      !process.env.NO_COLOR &&
      !process.env.CI
  );
}

export function renderGhostSprite(
  chalk: ChalkInstance,
  hexColor: string,
  { look = 'right', step = 0 }: { look?: GhostLook; step?: number } = {}
): string[] {
  const c = chalk.hex(hexColor);
  const w = chalk.hex(EYE_WHITE);
  const eyePupilBottom = chalk.hex(EYE_WHITE).bgHex(PUPIL_DARK)('▀');
  const eyePupilTop = chalk.hex(PUPIL_DARK).bgHex(EYE_WHITE)('▀');
  const eyeSolid = w('█');

  let leftEye: string;
  let rightEye: string;
  if (look === 'left') {
    leftEye = eyePupilBottom + eyeSolid;
    rightEye = eyePupilBottom + eyeSolid;
  } else if (look === 'up') {
    leftEye = eyePupilTop + eyeSolid;
    rightEye = eyePupilTop + eyeSolid;
  } else if (look === 'down') {
    leftEye = eyePupilBottom + eyePupilBottom;
    rightEye = eyePupilBottom + eyePupilBottom;
  } else if (look === 'center') {
    leftEye = eyePupilBottom + eyeSolid;
    rightEye = eyeSolid + eyePupilBottom;
  } else {
    leftEye = eyeSolid + eyePupilBottom;
    rightEye = eyeSolid + eyePupilBottom;
  }

  const row0 = ` ${c('▄███▄')} `;
  const row1 = `${c('█')}${leftEye}${c('█')}${rightEye}${c('█')}`;
  const row2 = step % 2 === 0 ? c('█▀█▀█▀█') : c('▀█▀█▀█▀');

  return [row0, row1, row2];
}

export function renderProfessorGhostSprite(
  chalk: ChalkInstance,
  hexColor = LEARN_MINT,
  { look = 'right', step = 0 }: { look?: GhostLook; step?: number } = {}
): string[] {
  const c = chalk.hex(hexColor);
  const cap = chalk.hex(PAC_YELLOW).bold;
  const w = chalk.hex(EYE_WHITE);
  const eyePupilBottom = chalk.hex(EYE_WHITE).bgHex(PUPIL_DARK)('▀');
  const eyePupilTop = chalk.hex(PUPIL_DARK).bgHex(EYE_WHITE)('▀');
  const eyeSolid = w('█');

  let leftEye: string;
  let rightEye: string;
  if (look === 'left') {
    leftEye = eyePupilBottom + eyeSolid;
    rightEye = eyePupilBottom + eyeSolid;
  } else if (look === 'up') {
    leftEye = eyePupilTop + eyeSolid;
    rightEye = eyePupilTop + eyeSolid;
  } else if (look === 'down') {
    leftEye = eyePupilBottom + eyePupilBottom;
    rightEye = eyePupilBottom + eyePupilBottom;
  } else if (look === 'center') {
    leftEye = eyePupilBottom + eyeSolid;
    rightEye = eyeSolid + eyePupilBottom;
  } else {
    leftEye = eyeSolid + eyePupilBottom;
    rightEye = eyeSolid + eyePupilBottom;
  }

  const row0 = `${cap('▀')}${c('▄███▄')}${cap('▀')}`;
  const row1 = `${c('█')}${leftEye}${c('█')}${rightEye}${c('█')}`;
  const row2 = step % 2 === 0 ? c('█▀█▀█▀█') : c('▀█▀█▀█▀');

  return [row0, row1, row2];
}

export function resolveGhostLook(
  ghost: StageGhost,
  { prevX, packet, pacPos }: { prevX?: number; packet?: StagePacket | null; pacPos?: number } = {}
): GhostLook {
  if (typeof prevX === 'number') {
    const dx = ghost.x - prevX;
    if (dx > 0.25) return 'right';
    if (dx < -0.25) return 'left';
  }
  if (packet && typeof packet.x === 'number') {
    const dist = packet.x - ghost.x;
    if (Math.abs(dist) <= 5) return 'up';
    return dist > 0 ? 'right' : 'left';
  }
  if (typeof pacPos === 'number') {
    const dist = pacPos - ghost.x;
    if (Math.abs(dist) <= 5) return 'center';
    return dist > 0 ? 'right' : 'left';
  }
  return ghost.look ?? 'right';
}

export function renderMiniGhostSprite(
  chalk: ChalkInstance,
  hexColor: string,
  { look = 'right', step = 0, dimmed = false }: { look?: GhostLook; step?: number; dimmed?: boolean } = {}
): string[] {
  const c = dimmed ? chalk.gray : chalk.hex(hexColor);
  const bg = dimmed ? '#475569' : hexColor;

  const px = (top: string, bot: string): string => {
    if (top === 'C' && bot === 'C') return c('█');
    if (top === '.' && bot === 'C') return c('▄');
    if (top === 'C' && bot === '.') return c('▀');
    if (top === 'C' && bot === 'W') return dimmed ? c('▀') : chalk.hex(bg).bgHex(EYE_WHITE)('▀');
    if (top === 'C' && bot === 'P') return dimmed ? c('▀') : chalk.hex(bg).bgHex(PUPIL_DARK)('▀');
    return ' ';
  };

  const eL = look === 'left' ? ['P', 'W'] : ['W', 'P'];
  const row0 =
    px('.', 'C') +
    px('C', eL[0]) +
    px('C', eL[1]) +
    px('C', 'C') +
    px('C', eL[0]) +
    px('C', eL[1]) +
    px('.', 'C');
  const row1 = step % 2 === 0
    ? px('C', 'C') + px('C', '.') + px('C', 'C') + px('C', '.') + px('C', 'C') + px('C', '.') + px('C', 'C')
    : px('C', '.') + px('C', 'C') + px('C', '.') + px('C', 'C') + px('C', '.') + px('C', 'C') + px('C', '.');
  return [row0, row1];
}

export function renderMiniPacManSprite(
  chalk: ChalkInstance,
  { open = true, color = PAC_YELLOW }: { open?: boolean; color?: string } = {}
): string[] {
  const y = chalk.hex(color);
  const eyeTop = chalk.hex(color).bgHex(PUPIL_DARK)('▀');
  if (open) {
    return [
      `${y('▄█')}${eyeTop}${y('▀')} `,
      `${y('▀██▄')} `,
    ];
  }
  return [
    `${y('▄')}${eyeTop}${y('██▄')}`,
    `${y('▀███▀')}`,
  ];
}

export function renderPacManSprite(
  chalk: ChalkInstance,
  { open = true, color = PAC_YELLOW }: { open?: boolean; color?: string } = {}
): string[] {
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

export function renderGhost(chalk: ChalkInstance, agentId: string): string {
  return chalk.hex(AGENT_GHOSTS[agentId]?.color ?? '#00b4d8').bold('●');
}

export function renderAgentBadge(chalk: ChalkInstance, agentId: string, subtitle = ''): string {
  const info = AGENT_GHOSTS[agentId] ?? { persona: agentId, role: '', color: '#00b4d8' };
  const sp = renderMiniGhostSprite(chalk, info.color, { look: 'right', step: 0 });
  const title = chalk.hex(info.color).bold(info.persona) + (info.role ? chalk.gray(` · ${info.role}`) : '');
  const sub = subtitle ? `  ${chalk.gray(subtitle)}` : '';
  return `  ${sp[0]}  ${title}\n  ${sp[1]}${sub}`;
}

export function renderGhostSquadLine(chalk: ChalkInstance): string {
  const ghosts = SQUAD_ENTRIES.map(([id]) => renderGhost(chalk, id)).join(' ');
  return `  ${chalk.hex(PAC_YELLOW).bold('◐')} ${chalk.hex(PAC_ORANGE)('· · ● ·')} ${ghosts}`;
}

export function clearTerminalForLogo(): void {}

function centerText(text: string, width: number): string {
  const pad = Math.max(0, width - text.length);
  const left = Math.floor(pad / 2);
  return ' '.repeat(left) + text + ' '.repeat(pad - left);
}

export function renderCompactArcadeHeader(chalk: ChalkInstance): string {
  const blue = chalk.hex(MAZE_BLUE);
  const glow = chalk.hex(MAZE_GLOW);
  const yellow = chalk.hex(PAC_YELLOW).bold;
  const cyan = chalk.hex('#00b4d8').bold;

  const specLines = [
    '█▀▀ █▀█ █▀▀ █▀▀',
    '▄▄█ █▀▀ █▄▄ █▄▄',
  ];
  const dashLines = ['──', '  '];
  const manLines = [
    '█▀▄▀█ ▄▀█ █▄ █',
    '█ ▀ █ █▀█ █ ▀█',
  ];
  const rightMeta = [
    `  ${chalk.hex(PAC_YELLOW).bold('◐ · ·')} ${chalk.white.bold('SPEC-MAN')}`,
    `  ${chalk.gray('Supervised · Autopilot · Learn')}`,
  ];
  const rightPlain = [
    '  ◐ · · SPEC-MAN',
    '  Supervised · Autopilot · Learn',
  ];

  const innerWidth = 66;
  const topBorder = `  ${blue('╔' + '═'.repeat(innerWidth) + '╗')}`;
  const bottomBorder = `  ${blue('╚' + '═'.repeat(innerWidth) + '╝')}`;

  const lines = ['', topBorder];
  for (let i = 0; i < 2; i++) {
    const leftPlainLen = 2 + specLines[i].length + 1 + dashLines[i].length + 1 + manLines[i].length;
    const pad = ' '.repeat(Math.max(1, innerWidth - leftPlainLen - rightPlain[i].length - 1));
    const content = `  ${yellow(specLines[i])} ${glow(dashLines[i])} ${cyan(manLines[i])}${rightMeta[i]}${pad} `;
    lines.push(`  ${blue('║')}${content}${blue('║')}`);
  }
  lines.push(bottomBorder);
  return lines.join('\n');
}

export function renderArcadeHeader(chalk: ChalkInstance): string {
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

  const tagline = `◐ · ·  SPEC-MAN  ·  Controle · Especificação · Prova  ·  ${SQUAD_ENTRIES.length} Agentes`;
  const paddedTag = centerText(tagline, innerWidth);
  lines.push(
    `  ${blue('║')}${chalk.hex(PAC_YELLOW).bold(paddedTag.slice(0, 10))}${chalk.white.bold(paddedTag.slice(10, 20))}${chalk.gray(paddedTag.slice(20))}${blue('║')}`
  );
  lines.push(bottomBorder);

  return lines.join('\n');
}

export function renderLearnHeader(chalk: ChalkInstance): string {
  const emerald = chalk.hex(LEARN_EMERALD);
  const mint = chalk.hex(LEARN_MINT).bold;
  const cyan = chalk.hex(LEARN_CYAN).bold;
  const yellow = chalk.hex(PAC_YELLOW).bold;

  const artLines = [
    '  ███████╗██████╗ ███████╗ ██████╗   ██╗     ███████╗ █████╗ ██████╗ ███╗   ██╗',
    '  ██╔════╝██╔══██╗██╔════╝██╔════╝   ██║     ██╔════╝██╔══██╗██╔══██╗████╗  ██║',
    '  ███████╗██████╔╝█████╗  ██║        ██║     █████╗  ███████║██████╔╝██╔██╗ ██║',
    '  ╚════██║██╔═══╝ ██╔══╝  ██║        ██║     ██╔══╝  ██╔══██║██╔══██╗██║╚██╗██║',
    '  ███████║██║     ███████╗╚██████╗   ███████╗███████╗██║  ██║██║  ██║██║ ╚████║',
    '  ╚══════╝╚═╝     ╚══════╝ ╚═════╝   ╚══════╝╚══════╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝',
  ];

  const innerWidth = 84;
  const topBorder = `  ${emerald('╔' + '═'.repeat(innerWidth) + '╗')}`;
  const bottomBorder = `  ${emerald('╚' + '═'.repeat(innerWidth) + '╝')}`;
  const divider = `  ${emerald('╠' + '─'.repeat(innerWidth) + '╣')}`;

  const lines = ['', topBorder];
  for (const row of artLines) {
    const left = mint(row.slice(0, 37));
    const right = cyan(row.slice(37));
    const pad = ' '.repeat(Math.max(0, innerWidth - row.length));
    lines.push(`  ${emerald('║')}${left}${right}${pad}${emerald('║')}`);
  }
  lines.push(divider);
  const tagline = `🎓 SPEC-LEARN  ·  Mentor (Professor) → Fases → Prática → Fixação  ·  ${LEARN_ENTRIES.length} Agentes`;
  const paddedTag = centerText(tagline, innerWidth);
  lines.push(`  ${emerald('║')}${yellow(paddedTag)}${emerald('║')}`);
  lines.push(bottomBorder);

  return lines.join('\n');
}

function resolvePerRow(entriesCount: number, termCols: number): number {
  if (entriesCount <= 8 && termCols >= 64) return 4;
  if (termCols >= 100) return entriesCount === 21 ? 7 : 6;
  if (termCols >= 74) return 5;
  return 2;
}

function renderCompactLayer(
  chalk: ChalkInstance,
  entries: Array<[string, AgentGhostInfo]>,
  {
    columns,
    dimmed = false,
    step = 0,
    rowLooks = null,
    rowOffsets = null,
    showLabels = true,
  }: {
    columns?: number;
    dimmed?: boolean;
    step?: number;
    rowLooks?: GhostLook[] | null;
    rowOffsets?: number[] | null;
    showLabels?: boolean;
  } = {}
): string {
  const termCols = columns ?? process.stdout.columns ?? 100;
  const perRow = resolvePerRow(entries.length, termCols);
  const cellWidth = perRow === 7 ? 13 : 14;

  const shiftLine = (styledParts: string[], offset: number): string => {
    if (!offset) return styledParts.join(' ');
    const cells = Math.min(perRow, Math.abs(offset));
    const blankCell = ' '.repeat(cellWidth);
    if (offset < 0) {
      const visible = styledParts.slice(cells);
      const pad = Array<string>(cells).fill(blankCell);
      return [...visible, ...pad].join(' ');
    }
    const visible = styledParts.slice(0, perRow - cells);
    const pad = Array<string>(cells).fill(blankCell);
    return [...pad, ...visible].join(' ');
  };

  const lines: string[] = [];
  let rowIndex = 0;
  for (let i = 0; i < entries.length; i += perRow) {
    const rowAgents = entries.slice(i, i + perRow);
    const look: GhostLook = Array.isArray(rowLooks) ? (rowLooks[rowIndex] ?? 'right') : 'right';
    const offset = Array.isArray(rowOffsets) ? (rowOffsets[rowIndex] ?? 0) : 0;
    const sprites = rowAgents.map(([id, agent]) =>
      id === 'specman-mentor' && !dimmed
        ? renderProfessorGhostSprite(chalk, agent.color, { look, step })
        : renderGhostSprite(chalk, dimmed ? '#64748b' : agent.color, { look, step })
    );

    const padLeft = Math.floor((cellWidth - 7) / 2);
    const padRight = cellWidth - 7 - padLeft;
    for (let r = 0; r < 3; r++) {
      const cells = sprites.map((sp) => `${' '.repeat(padLeft)}${sp[r]}${' '.repeat(padRight)}`);
      lines.push(`  ${shiftLine(cells, offset)}`);
    }

    const nameCells = rowAgents.map(([, agent]) =>
      showLabels
        ? (dimmed
          ? chalk.gray(centerText(agent.persona, cellWidth))
          : chalk.hex(agent.color).bold(centerText(agent.persona, cellWidth)))
        : ' '.repeat(cellWidth)
    );
    const roleCells = rowAgents.map(([, agent]) =>
      showLabels
        ? chalk.gray(centerText(agent.role.slice(0, cellWidth), cellWidth))
        : ' '.repeat(cellWidth)
    );

    lines.push(`  ${shiftLine(nameCells, offset)}`);
    lines.push(`  ${shiftLine(roleCells, offset)}`);
    if (i + perRow < entries.length) lines.push('');
    rowIndex++;
  }

  return lines.join('\n');
}

export function renderUnifiedSquadGallery(
  chalk: ChalkInstance,
  { columns, mode = null }: { columns?: number; mode?: string | null } = {}
): string {
  const entries = mode === 'learn' ? LEARN_ENTRIES : SQUAD_ENTRIES;
  return renderCompactLayer(chalk, entries, { columns, dimmed: false });
}

export function renderSquadGallery(chalk: ChalkInstance, options: { columns?: number } = {}): string {
  return renderCompactLayer(chalk, SQUAD_ENTRIES, { columns: options.columns, dimmed: false });
}

export function renderLearnGallery(chalk: ChalkInstance, options: { columns?: number } = {}): string {
  return renderCompactLayer(chalk, LEARN_ENTRIES, { columns: options.columns, dimmed: false });
}

export function renderLogo(chalk: ChalkInstance, options: { columns?: number } = {}): string {
  const termCols = options.columns ?? process.stdout.columns ?? 100;
  if (termCols < 78) {
    const lines = [
      '',
      chalk.hex(PAC_YELLOW).bold('  SPEC-MAN') + chalk.gray('  ·  controle determinístico'),
      renderGhostSquadLine(chalk),
      chalk.gray('  Explorar  ·  Especificar  ·  Evoluir'),
      '',
      renderSquadGallery(chalk, { columns: termCols }),
      '',
      renderMentorDescription(chalk, termCols),
    ];
    return lines.join('\n');
  }

  return [
    renderArcadeHeader(chalk),
    '',
    renderSquadGallery(chalk, { columns: termCols }),
    '',
    renderMentorDescription(chalk, termCols),
  ].join('\n');
}

export function renderLearnLogo(chalk: ChalkInstance, options: { columns?: number } = {}): string {
  const termCols = options.columns ?? process.stdout.columns ?? 92;
  if (termCols < 88) {
    const ghosts = LEARN_ENTRIES.map(([id]) => renderGhost(chalk, id)).join(' ');
    return [
      '',
      chalk.hex(LEARN_MINT).bold('  🎓 SPEC-LEARN') + chalk.hex(LEARN_CYAN)('  ·  Aprendizado Guiado com IA'),
      `  ${chalk.hex(LEARN_MINT)('Mentor → Fases → Código → Checkpoint → Fixação')}  ${ghosts}`,
      chalk.gray('  Base Sólida  ·  Sem Overengineering  ·  Evolução Gradual'),
      '',
      renderLearnGallery(chalk, { columns: termCols }),
    ].join('\n');
  }

  return [
    renderLearnHeader(chalk),
    '',
    renderLearnGallery(chalk, { columns: termCols }),
  ].join('\n');
}

function buildStageFrame(
  chalk: ChalkInstance,
  {
    pacPos,
    pacOpen,
    ghosts,
    statusText,
    badge,
    step,
    borderColor = MAZE_BLUE,
    pacColor = PAC_YELLOW,
    trackTokens = null,
    packet = null,
    compact = false,
  }: {
    pacPos: number;
    pacOpen: boolean;
    ghosts: StageGhost[];
    statusText: string;
    badge: string;
    step: number;
    borderColor?: string;
    pacColor?: string;
    trackTokens?: StageTrackToken[] | null;
    packet?: StagePacket | null;
    compact?: boolean;
  }
): string[] {
  const stripAnsi = (s: string): string => String(s ?? '').replace(/\x1b\[[0-9;]*m/g, '');
  const trackWidth = compact ? 66 : 72;
  const rowsCount = compact ? 2 : 3;
  const spriteWidth = 7;
  const pelletRow = compact ? 0 : 1;
  const border = chalk.hex(borderColor);
  const dot = chalk.hex(PAC_ORANGE)('·');
  const pellet = chalk.hex(pacColor).bold('●');

  const grid = Array.from({ length: rowsCount }, () => Array<string>(trackWidth).fill(' '));

  if (Array.isArray(trackTokens) && trackTokens.length > 0) {
    const belt = chalk.hex(borderColor)('═');
    for (let x = 2; x < trackWidth - 2; x++) {
      grid[rowsCount - 1][x] = x % 4 === 0 ? chalk.gray('▸') : belt;
    }
    for (const tok of trackTokens) {
      const start = Math.max(1, Math.min(trackWidth - tok.text.length - 1, tok.x));
      for (let k = 0; k < tok.text.length; k++) {
        grid[pelletRow][start + k] = chalk.hex(tok.color || '#94a3b8').bold(tok.text[k]);
      }
    }
  } else {
    for (let x = Math.round(pacPos) + spriteWidth + 1; x < trackWidth - 2; x += 3) {
      grid[pelletRow][x] = x % 12 === 0 ? pellet : dot;
    }
  }

  if (packet && packet.text) {
    const pStart = Math.max(1, Math.min(trackWidth - packet.text.length - 1, Math.round(packet.x)));
    for (let k = 0; k < packet.text.length; k++) {
      grid[pelletRow][pStart + k] = chalk.hex(packet.color || '#10b981').bold(packet.text[k]);
    }
  }

  const placeSprite = (x: number, spriteRows: string[]): void => {
    const scaledX = compact ? Math.round((x / 72) * (trackWidth - spriteWidth)) : Math.round(x);
    const start = Math.max(0, Math.min(trackWidth - spriteWidth, scaledX));
    if (start < 0 || start + spriteWidth > trackWidth) return;
    for (let r = 0; r < rowsCount; r++) {
      for (let idx = Math.max(0, start - spriteWidth + 1); idx < start + spriteWidth; idx++) {
        if (grid[r][idx] && stripAnsi(grid[r][idx]).length > 1) {
          for (let k = 0; k < spriteWidth && idx + k < trackWidth; k++) {
            grid[r][idx + k] = ' ';
          }
        }
      }
      grid[r][start] = spriteRows[r];
      for (let k = 1; k < spriteWidth; k++) grid[r][start + k] = '';
    }
  };

  for (const g of ghosts) {
    const info = AGENT_GHOSTS[g.id];
    if (!info) continue;
    const sp = compact
      ? renderMiniGhostSprite(chalk, info.color, { look: g.look ?? 'right', step })
      : (g.professor || g.id === 'specman-mentor'
        ? renderProfessorGhostSprite(chalk, info.color, { look: g.look ?? 'right', step })
        : renderGhostSprite(chalk, info.color, { look: g.look ?? 'right', step }));
    placeSprite(g.x, sp);
  }
  placeSprite(
    pacPos,
    compact
      ? renderMiniPacManSprite(chalk, { open: pacOpen, color: pacColor })
      : renderPacManSprite(chalk, { open: pacOpen, color: pacColor })
  );

  const topWall = `  ${border('╔' + '═'.repeat(trackWidth) + '╗')}`;
  const botWall = `  ${border('╚' + '═'.repeat(trackWidth) + '╝')}`;
  const stageRows = grid.map((row) => `  ${border('║')}${row.join('')}${border('║')}`);

  const maxFooterCols = trackWidth + 4;
  const badgePlainLen = stripAnsi(badge).length;
  const availForStatus = Math.max(12, maxFooterCols - 4 - badgePlainLen);
  const plainStatus = String(statusText ?? '');
  const shortStatus =
    plainStatus.length > availForStatus
      ? `${plainStatus.slice(0, availForStatus - 1)}…`
      : plainStatus;

  const footer = `  ${badge}  ${chalk.white(shortStatus)}`;

  return [topWall, ...stageRows, botWall, footer];
}

async function runStageScenes(
  chalk: ChalkInstance,
  scenes: StageScene[],
  stream: NodeJS.WriteStream = process.stdout,
  opts: { compact?: boolean; frameMs?: number; borderColor?: string; pacColor?: string } = {}
): Promise<void> {
  if (!isInteractiveTty(stream)) return;
  const compact = Boolean(opts.compact);
  if ((stream.columns ?? 100) < (compact ? 70 : 78)) return;

  const frameHeight = compact ? 5 : 6;
  const frameMs = opts.frameMs ?? 90;
  let rendered = false;
  let tick = 0;

  stream.write('\x1b[?25l');
  try {
    for (const scene of scenes) {
      const prevPositions = new Map<string, number>();
      for (let i = 0; i < scene.steps; i++) {
        const state = scene.build(i);
        const dynamicGhosts = (state.ghosts ?? []).map((g) => {
          const prevX = prevPositions.get(g.id);
          const look = resolveGhostLook(g, {
            prevX,
            packet: state.packet,
            pacPos: state.pacPos,
          });
          prevPositions.set(g.id, g.x);
          return { ...g, look };
        });
        const lines = buildStageFrame(chalk, {
          ...state,
          ghosts: dynamicGhosts,
          statusText: scene.statusText,
          badge: scene.badge,
          step: tick++,
          borderColor: opts.borderColor ?? MAZE_BLUE,
          pacColor: opts.pacColor ?? PAC_YELLOW,
          compact,
        });

        if (rendered) {
          stream.write(`\x1b[${frameHeight}A\r\x1b[J`);
        }
        stream.write(`${lines.map((line) => `\r\x1b[2K${line}`).join('\n')}\n`);
        rendered = true;
        await new Promise<void>((resolve) => setTimeout(resolve, frameMs));
      }
    }

    if (rendered) {
      stream.write(`\x1b[${frameHeight}A\r\x1b[J`);
    }
  } finally {
    stream.write('\x1b[?25h');
  }
}

export async function animateSquadEntrance(
  chalk: ChalkInstance,
  stream: NodeJS.WriteStream = process.stdout,
  { columns, frameMs = 75, mode = null }: { columns?: number; frameMs?: number; mode?: string | null } = {}
): Promise<void> {
  const termCols = columns ?? stream?.columns ?? 100;
  const resolvedMode = mode || 'control';
  const entries = resolvedMode === 'learn' ? LEARN_ENTRIES : SQUAD_ENTRIES;
  if (!isInteractiveTty(stream) || termCols < 74) {
    stream.write(`${renderCompactLayer(chalk, entries, { columns: termCols, dimmed: false })}\n`);
    if (resolvedMode !== 'learn') stream.write(`\n${renderMentorDescription(chalk, termCols)}\n`);
    return;
  }

  const perRow = resolvePerRow(entries.length, termCols);
  const totalRows = Math.ceil(entries.length / perRow);
  let prevLineCount = 0;

  stream.write('\x1b[?25l');
  try {
    for (let dist = perRow - 1; dist >= 0; dist--) {
      const isFinal = dist === 0;
      const rowOffsets: number[] = [];
      const rowLooks: GhostLook[] = [];
      for (let r = 0; r < totalRows; r++) {
        if (isFinal) {
          rowOffsets.push(0);
          rowLooks.push('right');
        } else {
          const fromRight = r % 2 === 1;
          rowOffsets.push(fromRight ? dist : -dist);
          rowLooks.push(fromRight ? 'left' : 'right');
        }
      }
      const frame = renderCompactLayer(chalk, entries, {
        columns: termCols,
        step: isFinal ? 0 : dist,
        rowOffsets,
        rowLooks,
        showLabels: isFinal,
      });
      const frameLines = frame.split('\n');
      if (prevLineCount > 0) {
        stream.write(`\x1b[${prevLineCount}A\r\x1b[J`);
      }
      stream.write(`${frameLines.map((l) => `\r\x1b[2K${l}`).join('\n')}\n`);
      prevLineCount = frameLines.length;
      if (!isFinal) {
        await new Promise<void>((resolve) => setTimeout(resolve, frameMs));
      }
    }
    stream.write('\n');
    if (resolvedMode !== 'learn') stream.write(`${renderMentorDescription(chalk, termCols)}\n`);
  } finally {
    stream.write('\x1b[?25h');
  }
}

export async function animateSplash(
  chalk: ChalkInstance,
  stream: NodeJS.WriteStream = process.stdout,
  opts: { compact?: boolean } = {}
): Promise<void> {
  const scenes: StageScene[] = [
    {
      steps: 7,
      badge: chalk.bgHex('#0284c7').white.bold(' ESTEIRA 1/3 · REQ, DESIGN & PLAN '),
      statusText: 'Orchestrator → Architect → Designer fecham requirements, design e tasks',
      build: (i) => ({
        pacPos: 2 + i * 2,
        pacOpen: i % 2 === 0,
        packet: { x: 24 + i * 4, text: '[spec.md→]', color: '#38bdf8' },
        ghosts: [
          { id: 'specman', x: 18, look: 'right' },
          { id: 'specman-architect', x: 40, look: 'right' },
          { id: 'specman-product-designer', x: 60, look: 'left' },
        ],
      }),
    },
    {
      steps: 7,
      badge: chalk.bgHex('#16a34a').white.bold(' ESTEIRA 2/3 · BUILD EM ONDAS '),
      statusText: 'Orchestrator despacha Backend Dev (+DB/Debug) e Frontend Dev em paralelo',
      build: (i) => ({
        pacPos: 16 + i * 2,
        pacOpen: i % 2 === 0,
        packet: { x: 18 + i * 4, text: '[tasks→]', color: '#22c55e' },
        ghosts: [
          { id: 'specman', x: 8, look: 'right' },
          { id: 'specman-backend-engineer', x: 48, look: 'left' },
          { id: 'specman-frontend-engineer', x: 60, look: 'left' },
        ],
      }),
    },
    {
      steps: 6,
      badge: chalk.bgHex('#9333ea').white.bold(' ESTEIRA 3/3 · QA · REVIEW · DEPLOY '),
      statusText: 'QA & CI e Reviewer (+Security) validam diff e testes → Human Review & PR ✓',
      build: (i) => ({
        pacPos: 30 + i * 4,
        pacOpen: i % 2 === 0,
        packet: { x: 38 + i * 3, text: '[PR ✓]', color: '#c084fc' },
        ghosts: [
          { id: 'specman-qa-engineer', x: 14 + i * 2, look: 'right' },
          { id: 'specman-security-reviewer', x: 58, look: 'left' },
        ],
      }),
    },
  ];
  await runStageScenes(chalk, scenes, stream, { borderColor: MAZE_BLUE, pacColor: PAC_YELLOW, compact: Boolean(opts.compact) });
}

export async function animateLearnSplash(
  chalk: ChalkInstance,
  stream: NodeJS.WriteStream = process.stdout
): Promise<void> {
  const scenes: StageScene[] = [
    {
      steps: 7,
      badge: chalk.bgHex('#059669').white.bold(' LEARN 1/3 · PROFESSOR & LOUSA '),
      statusText: 'Mentor (Professor) explica a Fase 1 na lousa para o Pac-Man (sem overengineering)',
      build: (i) => ({
        pacPos: 54 - i * 3,
        pacOpen: i % 2 === 0,
        trackTokens: [
          { x: 14, text: '[LOUSA: FASE 1]', color: '#34d399' },
        ],
        packet: { x: 24 + i * 2, text: '[💡 conceito→]', color: '#facc15' },
        ghosts: [
          { id: 'specman-mentor', x: 4, look: 'right', professor: true },
          { id: 'specman-architect', x: 63, look: 'left' },
        ],
      }),
    },
    {
      steps: 7,
      badge: chalk.bgHex('#0891b2').white.bold(' LEARN 2/3 · MÃO NA MASSA '),
      statusText: 'Pac-Man coda passo a passo; Mentor + Debugger transformam erro em aula real',
      build: (i) => ({
        pacPos: 22 + i * 3,
        pacOpen: i % 2 === 0,
        trackTokens: [
          { x: 4, text: '[PROF]', color: '#34d399' },
        ],
        packet: i < 3
          ? { x: 36 + i * 2, text: '[ERR!→analise]', color: '#f59e0b' }
          : { x: 38 + (i - 3) * 3, text: '[aula ✓ code→]', color: '#34d399' },
        ghosts: [
          { id: 'specman-mentor', x: 11, look: 'right', professor: true },
          { id: 'specman-qa-engineer', x: 56, look: 'left' },
        ],
      }),
    },
    {
      steps: 6,
      badge: chalk.bgHex('#10b981').white.bold(' LEARN 3/3 · CHECKPOINT & LEVEL UP '),
      statusText: 'Pac-Man passa no checkpoint com QA e Reviewer → Mentor libera Fase 2 🎓',
      build: (i) => ({
        pacPos: 16 + i * 3,
        pacOpen: i % 2 === 0,
        packet: { x: 26 + i * 2, text: i < 3 ? '[PASS ✓]' : '[🎓 FASE 2→]', color: '#facc15' },
        ghosts: [
          { id: 'specman-mentor', x: 5, look: 'right', professor: true },
          { id: 'specman-qa-engineer', x: 53, look: 'left' },
          { id: 'specman-security-reviewer', x: 63, look: 'left' },
        ],
      }),
    },
  ];
  await runStageScenes(chalk, scenes, stream, { borderColor: LEARN_EMERALD, pacColor: PAC_YELLOW });
}

export async function animateModeSwitch(
  chalk: ChalkInstance,
  targetMode: string,
  stream: NodeJS.WriteStream = process.stdout
): Promise<void> {
  const toLearn = targetMode === 'learn';
  const scenes: StageScene[] = [
    {
      steps: 7,
      badge: toLearn
        ? chalk.bgHex('#059669').white.bold(' MODE SWITCH → SPEC-LEARN ')
        : chalk.bgHex('#2563eb').white.bold(` MODE SWITCH → SPEC-MAN ${String(targetMode || '').toUpperCase()} `),
      statusText: toLearn
        ? 'abrindo a sala de aula → Mentor (Professor) pronto para ensinar o Pac-Man'
        : 'entrando na esteira de engenharia SpecMan (7 Fases, KB e gates)',
      build: (i) => ({
        pacPos: 4 + i * 6,
        pacOpen: i % 2 === 0,
        ghosts: toLearn
          ? [
              { id: 'specman-mentor', x: 30, look: 'left', professor: true },
              { id: 'specman-architect', x: 46, look: 'left' },
              { id: 'specman-qa-engineer', x: 60, look: 'left' },
            ]
          : [
              { id: 'specman', x: 26, look: 'left' },
              { id: 'specman-architect', x: 42, look: 'left' },
              { id: 'specman-security-reviewer', x: 58, look: 'left' },
            ],
      }),
    },
  ];
  await runStageScenes(chalk, scenes, stream, {
    frameMs: 75,
    borderColor: toLearn ? LEARN_EMERALD : MAZE_BLUE,
    pacColor: PAC_YELLOW,
  });
  if (toLearn) await animateLearnSplash(chalk, stream);
  else await animateSplash(chalk, stream);
}

export async function animateHandoff(
  chalk: ChalkInstance,
  stream: NodeJS.WriteStream = process.stdout
): Promise<void> {
  await animateSplash(chalk, stream);
}
