import { existsSync } from 'fs';
import { join } from 'path';
import { execFileSync } from 'child_process';

export interface EngineDefinition {
  id: string;
  name: string;
  star: boolean;
  slashCommands: boolean;
  entryFile: string | null;
  entryTemplate: string | null;
  skillsDir: string;
  universalSkillsDir: string;
}

export interface DetectedEngine extends EngineDefinition {
  detected: boolean;
}

export const ENGINES: EngineDefinition[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    star: true,
    slashCommands: true,
    entryFile: 'CLAUDE.md',
    entryTemplate: 'CLAUDE.md',
    skillsDir: '.claude/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    star: true,
    slashCommands: true,
    entryFile: 'AGENTS.md',
    entryTemplate: 'AGENTS.md',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'codex',
    name: 'Codex',
    star: true,
    slashCommands: false,
    entryFile: 'AGENTS.md',
    entryTemplate: 'AGENTS.md',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    star: true,
    slashCommands: true,
    entryFile: 'AGENTS.md',
    entryTemplate: 'AGENTS.md',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'gemini-cli',
    name: 'Gemini CLI',
    star: true,
    slashCommands: true,
    entryFile: 'GEMINI.md',
    entryTemplate: 'GEMINI.md',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'cursor',
    name: 'Cursor',
    star: false,
    slashCommands: true,
    entryFile: '.cursorrules',
    entryTemplate: 'cursorrules',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'windsurf',
    name: 'Windsurf',
    star: false,
    slashCommands: true,
    entryFile: '.windsurfrules',
    entryTemplate: 'windsurf',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'github-copilot',
    name: 'GitHub Copilot',
    star: false,
    slashCommands: true,
    entryFile: '.github/copilot-instructions.md',
    entryTemplate: 'copilot-instructions',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'cline',
    name: 'Cline',
    star: false,
    slashCommands: true,
    entryFile: '.clinerules',
    entryTemplate: 'clinerules',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'roo-code',
    name: 'Roo Code',
    star: false,
    slashCommands: true,
    entryFile: '.roorules',
    entryTemplate: 'roorules',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'kiro',
    name: 'Kiro',
    star: false,
    slashCommands: true,
    entryFile: null,
    entryTemplate: null,
    skillsDir: '.kiro/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'aider',
    name: 'Aider',
    star: false,
    slashCommands: false,
    entryFile: 'CONVENTIONS.md',
    entryTemplate: 'CONVENTIONS.md',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'amazon-q',
    name: 'Amazon Q Developer',
    star: false,
    slashCommands: true,
    entryFile: '.amazonq/rules/spec-man.md',
    entryTemplate: 'amazonq',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
  {
    id: 'hermes',
    name: 'Hermes',
    star: false,
    slashCommands: false,
    entryFile: 'AGENTS.md',
    entryTemplate: 'AGENTS.md',
    skillsDir: '.agents/skills',
    universalSkillsDir: '.agents/skills',
  },
];

export function commandExists(cmd: string): boolean {
  if (!/^[a-zA-Z0-9_-]+$/.test(cmd)) return false;
  try {
    const finder = process.platform === 'win32' ? 'where' : 'which';
    execFileSync(finder, [cmd], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

export function detectEngines(projectRoot: string): DetectedEngine[] {
  const detectors: Record<string, (r: string) => boolean> = {
    'claude-code':    (r) => existsSync(join(r, '.claude')) || existsSync(join(r, 'CLAUDE.md')) || commandExists('claude'),
    'antigravity':    (r) => existsSync(join(r, '.antigravity')) || existsSync(join(r, '.agents')) || commandExists('agy'),
    'codex':          (r) => existsSync(join(r, 'AGENTS.md')) || commandExists('codex'),
    'opencode':       (r) => existsSync(join(r, '.opencode')) || commandExists('opencode'),
    'gemini-cli':     (r) => existsSync(join(r, 'GEMINI.md')) || commandExists('gemini'),
    'cursor':         (r) => existsSync(join(r, '.cursor')) || existsSync(join(r, '.cursorrules')),
    'windsurf':       (r) => existsSync(join(r, '.windsurf')) || existsSync(join(r, '.windsurfrules')),
    'github-copilot': (r) => existsSync(join(r, '.github', 'copilot-instructions.md')),
    'cline':          (r) => existsSync(join(r, '.clinerules')) || existsSync(join(r, '.cline')),
    'roo-code':       (r) => existsSync(join(r, '.roorules')) || existsSync(join(r, '.roo')),
    'kiro':           (r) => existsSync(join(r, '.kiro')) || commandExists('kiro'),
    'aider':          (r) => existsSync(join(r, '.aider.conf.yml')) || commandExists('aider'),
    'amazon-q':       (r) => existsSync(join(r, '.amazonq')) || commandExists('q'),
    'hermes':         (r) => existsSync(join(r, '.hermes')) || commandExists('hermes'),
  };

  return ENGINES.map((engine) => ({
    ...engine,
    detected: detectors[engine.id]?.(projectRoot) ?? false,
  }));
}
