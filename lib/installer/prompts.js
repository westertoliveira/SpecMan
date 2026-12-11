import { basename } from 'path';

export const ALL_AGENTS = [
  { id: 'specman',                    name: 'Mark — Orquestrador (spec-man)', role: 'Ponto de entrada (/specman), gates e coordenação' },
  { id: 'sdd-escavador',            name: 'Alan — Escavador',                role: 'Extrai Alma do Projeto (project-soul.md), stack, libs e CI' },
  { id: 'sdd-arquiteto',            name: 'Martin — Arquiteto',              role: 'Transforma demanda em Spec (com modo grill-me)' },
  { id: 'sdd-planner',              name: 'Elon — Planner',                  role: 'Fatia Spec em tarefas <=30min incluindo UX/UI e files_scope' },
  { id: 'sdd-scribber',             name: 'Grace — Scribber',                role: 'Sincroniza Jira/Trello/GH/Linear (dono + agentes) após cada task' },
  { id: 'sdd-coordinator',          name: 'Linus — Coordenador',             role: 'Agrupa tarefas sem conflito em Ondas e dispara devs em paralelo' },
  { id: 'sdd-ux-design',            name: 'Steve — UX Designer',               role: 'Fluxos, estados, wireframes e inspeção de libs reais' },
  { id: 'sdd-ui-design',            name: 'Dieter — UI Designer',            role: 'Design System, tokens e integração impeccable/frontend-design' },
  { id: 'sdd-db-specialist',        name: 'Larry — DB Specialist',           role: 'Modelagem, migrations reversíveis, índices e queries seguras' },
  { id: 'sdd-dev-senior-backend',   name: 'Bob — Dev Senior Backend',        role: 'APIs, regras de negócio e testes backend (paralelizável)' },
  { id: 'sdd-dev-senior-frontend',  name: 'Dan — Dev Senior Frontend',       role: 'Telas, acessibilidade e canal direto com Steve (UX) e Dieter (UI)' },
  { id: 'sdd-qa',                   name: 'Margaret — QA Independente',      role: 'Testa entrega integrada, casos de borda e emite parecer' },
  { id: 'sdd-ci',                   name: 'James — CI Engineer',            role: 'Escreve e executa esteira automática de lint/build/testes' },
  { id: 'sdd-reviewer',             name: 'Guido — Reviewer Senior',         role: 'Audita Spec, Alma, Código, QA, CI e Rastreabilidade para revisão humana' },
  { id: 'specman-help',               name: 'Guia de Ajuda (/specman help)',     role: 'Explica os 14 agentes, personas e comandos em linguagem simples' },
];

export function listAllAgentIds() {
  return ALL_AGENTS.map((a) => a.id);
}

export function buildDefaultAnswers(projectRoot, detectedEngines) {
  const detectedIds = detectedEngines.filter((e) => e.detected).map((e) => e.id);
  const engines = detectedIds.length > 0 ? detectedIds : ['claude-code', 'antigravity', 'codex'];
  return {
    engines,
    agents: listAllAgentIds(),
    project_name: basename(projectRoot) || 'meu-projeto',
    user_name: process.env.USER || process.env.USERNAME || 'Dev',
    chat_language: 'pt-br',
    doc_language: 'pt-br',
    output_folder: '_sdd',
    gate_mode: 'task',
    git_strategy: 'story',
    tracker_provider: 'auto',
    git_artifacts: 'commit',
  };
}

export async function runInstallPrompts(projectRoot, detectedEngines) {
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
      validate: (list) => list.length > 0 || 'Selecione pelo menos um harness.',
    },
    {
      type: 'input',
      name: 'project_name',
      message: 'Nome do projeto:',
      default: defaults.project_name,
      validate: (v) => v.trim().length > 0 || 'Informe o nome do projeto.',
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
      name: 'git_strategy',
      message: 'Como o fluxo deve organizar branches Git?',
      default: 'story',
      choices: [
        { name: '1 branch por História (ex: feat/H01-slug) — recomendado', value: 'story' },
        { name: '1 branch por Épico (ex: feat/E01-slug)', value: 'epic' },
        { name: 'Usar a branch atual (sem criar branches automaticamente)', value: 'current' },
      ],
    },
    {
      type: 'list',
      name: 'tracker_provider',
      message: 'Onde o Scribber deve sincronizar o backlog (além do Board local)?',
      default: 'auto',
      choices: [
        { name: 'Automático (detecta MCP/CLI de Jira, Trello, GitHub, Linear + Board local)', value: 'auto' },
        { name: 'Jira + Board local', value: 'jira' },
        { name: 'Trello + Board local', value: 'trello' },
        { name: 'GitHub Issues/Projects + Board local', value: 'github' },
        { name: 'Linear + Board local', value: 'linear' },
        { name: 'Apenas Board local (_sdd/demands/.../board.md + exports CSV/JSON)', value: 'local' },
      ],
    },
    {
      type: 'list',
      name: 'git_artifacts',
      message: 'Como tratar a pasta de specs e planos (_sdd/) no Git?',
      default: 'commit',
      choices: [
        { name: 'Versionar no Git (recomendado para histórico da equipe)', value: 'commit' },
        { name: 'Ignorar no .gitignore (manter apenas local)', value: 'gitignore' },
      ],
    },
  ]);

  return {
    ...defaults,
    ...answers,
    doc_language: answers.chat_language,
    agents: listAllAgentIds(),
  };
}

export async function askMergeStrategy(entryFile) {
  const { default: inquirer } = await import('inquirer');
  const { strategy } = await inquirer.prompt([
    {
      type: 'list',
      name: 'strategy',
      message: `O arquivo "${entryFile}" já existe neste projeto. O que deseja fazer?`,
      choices: [
        { name: 'Anexar instruções do sdd-flow ao final (preserva seu conteúdo)', value: 'merge' },
        { name: 'Pular (não alterar o arquivo existente)', value: 'skip' },
      ],
      default: 'merge',
    },
  ]);
  return strategy;
}
