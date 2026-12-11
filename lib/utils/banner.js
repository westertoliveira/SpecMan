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

export function renderGhost(chalk, agentId) {
  return chalk.hex(AGENT_GHOSTS[agentId]?.color ?? '#00b4d8').bold('ᗣ');
}

export function renderGhostSquadLine(chalk) {
  const ghosts = Object.keys(AGENT_GHOSTS).filter((id) => id !== 'specman-help');
  return `  ${chalk.yellow('ᗧ')} ${chalk.gray('· ·')} ${ghosts.map((id) => renderGhost(chalk, id)).join(' ')}`;
}

// Não limpa o terminal: o histórico de comandos continua visível.
export function clearTerminalForLogo() {}

export async function animateHandoff(chalk, stream = process.stdout) {
  if (!stream.isTTY || process.env.TERM === 'dumb' || process.env.NO_COLOR) return;
  const frames = ['ᗣ  < />       ᗣ', '  ᗣ  < />     ᗣ', '    ᗣ  < />   ᗣ', '      ᗣ < /> ᗣ', '    ᗣ < /> ᗣ', '  ᗣ < /> ᗣ'];
  for (const frame of frames) {
    stream.write(`\r  ${chalk.cyan(frame)}  ${chalk.gray('compartilhando contexto')}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  stream.write('\r\x1b[2K');
}

export function renderLogo(chalk) {
  const agents = Object.entries(AGENT_GHOSTS).filter(([id]) => id !== 'specman-help');
  const lines = [
    '',
    chalk.cyan.bold('  SPEC-MAN') + chalk.gray('  ·  seu squad de desenvolvimento'),
    renderGhostSquadLine(chalk),
    chalk.gray('  Explorar  ·  Especificar  ·  Evoluir'),
    '',
  ];
  // Colunas estreitas para funcionar também em terminais e chats compactos.
  for (let i = 0; i < agents.length; i += 2) {
    const cell = ([id, agent]) => `${renderGhost(chalk, id)} ${chalk.bold(agent.persona.padEnd(8))} ${chalk.gray(agent.role.padEnd(14))}`;
    lines.push(`  ${cell(agents[i])}  ${cell(agents[i + 1])}`);
  }
  return lines.join('\n');
}
