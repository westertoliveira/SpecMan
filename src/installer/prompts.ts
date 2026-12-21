import { basename } from 'path';
import { AGENT_REGISTRY } from '../agents/registry.js';
import type { DetectedEngine } from './detector.js';

export interface AgentSummaryItem {
  id: string;
  tier: 'core' | 'learn';
  name: string;
  role: string;
}

export interface InstallAnswers {
  engines: string[];
  agents: string[];
  project_name: string;
  user_name: string;
  chat_language: string;
  doc_language: string;
  output_folder: string;
  mode: string;
  gate_mode: string;
  git_strategy: string;
  tracker_provider: string;
  git_artifacts: string;
  show_intro: boolean;
  with_superboard: boolean;
  repo_profile?: string;
}

export const ALL_AGENTS: AgentSummaryItem[] = AGENT_REGISTRY.map(({ id, tier, name, role }) => ({
  id,
  tier,
  name,
  role,
}));

export function listAllAgentIds(): string[] {
  return ALL_AGENTS.map((a) => a.id);
}

export function buildDefaultAnswers(projectRoot: string, detectedEngines: DetectedEngine[]): InstallAnswers {
  const detectedIds = detectedEngines.filter((e) => e.detected).map((e) => e.id);
  const engines = detectedIds.length > 0 ? detectedIds : ['claude-code', 'antigravity', 'codex'];
  return {
    engines,
    agents: listAllAgentIds(),
    project_name: basename(projectRoot) || 'meu-projeto',
    user_name: process.env.USER || process.env.USERNAME || 'Dev',
    chat_language: 'pt-br',
    doc_language: 'pt-br',
    output_folder: '.specman',
    mode: 'control',
    gate_mode: 'task',
    git_strategy: 'story',
    tracker_provider: 'auto',
    git_artifacts: 'commit',
    show_intro: true,
    with_superboard: false,
  };
}

export async function runInstallPrompts(
  projectRoot: string,
  detectedEngines: DetectedEngine[]
): Promise<InstallAnswers> {
  const { default: inquirer } = await import('inquirer');
  const defaults = buildDefaultAnswers(projectRoot, detectedEngines);

  const engineChoices = detectedEngines.map((e) => ({
    name: `${e.name}${e.detected ? ' (detectado)' : ''}`,
    value: e.id,
    checked: defaults.engines.includes(e.id),
  }));

  const answers = await inquirer.prompt([
    {
      type: 'checkbox',
      name: 'engines',
      message: 'Quais harnesses de IA você usa neste projeto?',
      choices: engineChoices,
      validate: (list: string[]) => list.length > 0 || 'Selecione pelo menos um harness.',
    },
    {
      type: 'input',
      name: 'project_name',
      message: 'Nome do projeto:',
      default: defaults.project_name,
      validate: (v: string) => v.trim().length > 0 || 'Informe o nome do projeto.',
    },
    {
      type: 'input',
      name: 'user_name',
      message: 'Como o orquestrador deve te chamar?',
      default: defaults.user_name,
    },
    {
      type: 'list',
      name: 'chat_language',
      message: 'Idioma principal de comunicação e documentos:',
      default: 'pt-br',
      choices: [
        { name: 'Português (pt-BR) — padrão', value: 'pt-br' },
        { name: 'English (en)', value: 'en' },
        { name: 'Español (es)', value: 'es' },
      ],
    },
    {
      type: 'list',
      name: 'repo_profile',
      message: 'Modo padrão do repositório:',
      default: 'control',
      choices: [
        { name: 'control (padrão) — Desenvolvimento guiado por specs (lite p/ 1 task)', value: 'control' },
        { name: 'control + gate autopilot — Contínuo após plano aprovado até gates obrigatórios', value: 'control-autopilot' },
        { name: 'learn               — Escreve toda a implementação passo a passo + código-fonte + motivos/decisões em Markdown', value: 'learn' },
      ],
    },
    {
      type: 'list',
      name: 'gate_mode',
      message: 'Ritmo padrão dos gates humanos (alterável a qualquer momento com "gate"):',
      default: 'task',
      choices: [
        { name: 'task      — Padrão: pausa para aprovação após cada Task', value: 'task' },
        { name: 'autopilot — Contínuo após aprovação do plano, com autorização antes de publicar', value: 'autopilot' },
      ],
    },
    {
      type: 'list',
      name: 'tracker_provider',
      message: 'Onde o Spec-Man deve sincronizar o backlog (além do Board local)?',
      default: 'auto',
      choices: [
        { name: 'Automático (detecta MCP/CLI de Jira, Trello, GitHub, Linear, Super-Board + Board local)', value: 'auto' },
        { name: 'Super-Board (EricTechPro/super-board) + Board local', value: 'superboard' },
        { name: 'Jira + Board local', value: 'jira' },
        { name: 'Trello + Board local', value: 'trello' },
        { name: 'GitHub Issues/Projects + Board local', value: 'github' },
        { name: 'Linear + Board local', value: 'linear' },
        { name: 'Apenas Board local (.specman/specs/.../board.md + exports CSV/JSON)', value: 'local' },
      ],
    },
    {
      type: 'list',
      name: 'git_artifacts',
      message: 'Como tratar a pasta de specs e planos (.specman/) no Git?',
      default: 'commit',
      choices: [
        { name: 'Versionar no Git (recomendado para histórico da equipe)', value: 'commit' },
        { name: 'Ignorar no .gitignore (manter apenas local)', value: 'gitignore' },
      ],
    },
    {
      type: 'confirm',
      name: 'with_superboard',
      message: 'Configurar integração automática com o quadro Kanban EricTechPro/super-board?',
      default: false,
    },
    {
      type: 'confirm',
      name: 'show_intro',
      message: 'Exibir a intro animada arcade ao iniciar o Spec-Man no terminal?',
      default: true,
    },
  ]);

  const mode =
    answers.repo_profile === 'learn'
      ? 'learn'
      : 'control';

  return {
    ...defaults,
    ...answers,
    mode,
    gate_mode: answers.repo_profile === 'control-autopilot' ? 'autopilot' : String(answers.gate_mode || 'task'),
    doc_language: String(answers.chat_language),
    agents: listAllAgentIds(),
  };
}

export async function askMergeStrategy(entryFile: string): Promise<'merge' | 'skip'> {
  const { default: inquirer } = await import('inquirer');
  const { strategy } = await inquirer.prompt([
    {
      type: 'list',
      name: 'strategy',
      message: `O arquivo "${entryFile}" já existe neste projeto. O que deseja fazer?`,
      choices: [
        { name: 'Anexar instruções do Spec-Man ao final (preserva seu conteúdo)', value: 'merge' },
        { name: 'Pular (não alterar o arquivo existente)', value: 'skip' },
      ],
      default: 'merge',
    },
  ]);
  return strategy as 'merge' | 'skip';
}
