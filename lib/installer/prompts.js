import { basename } from 'path';

export const ALL_AGENTS = [
  { id: 'specman',                        tier: 'core',    name: 'Orchestrator (spec-man)',          role: 'Ponto de entrada (/specman), modos control/factory, gates e coordenação' },
  { id: 'specman-escavador',              tier: 'core',    name: 'Detective (Discovery)',            role: 'Extrai Alma do Projeto (project-soul.md), steering e escavação progressiva de módulos' },
  { id: 'specman-arquiteto',              tier: 'core',    name: 'Architect',                        role: 'Transforma demanda em Spec (requirements.md + design.md)' },
  { id: 'specman-planner',                tier: 'core',    name: 'Planner',                          role: 'Fatia Spec em tarefas <=30min com subtasks, files_scope e conexão de tracker' },
  { id: 'specman-scribber',               tier: 'core',    name: 'Scribber',                         role: 'Sincroniza Jira/Trello/GH/Linear (dono + agentes) nos checkpoints' },
  { id: 'specman-techlead',               tier: 'core',    name: 'Tech Lead',                        role: 'Agrupa tarefas sem conflito em Ondas, destrava devs e integra entregas' },
  { id: 'specman-ux-design',              tier: 'core',    name: 'UX Design',                        role: 'Fluxos, jornadas, estados, wireframes e inspeção de telas reais' },
  { id: 'specman-ui-design',              tier: 'core',    name: 'UI Design',                        role: 'Design System, tokens reais, protótipo HTML multi-tela e MCPs (Penpot/Pen.dev/FigCraft/Stitch)' },
  { id: 'specman-db-specialist',          tier: 'core',    name: 'DB Specialist',                    role: 'Modelagem, migrations reversíveis, índices e queries seguras' },
  { id: 'specman-dev-senior-backend',     tier: 'core',    name: 'Backend Developer',                role: 'APIs, regras de negócio e testes backend (paralelizável)' },
  { id: 'specman-dev-senior-frontend',    tier: 'core',    name: 'Frontend Developer',               role: 'Telas, acessibilidade e canal direto com UX e UI' },
  { id: 'specman-security',               tier: 'core',    name: 'Security / AppSec',                role: 'Threat Model leve (STRIDE), auditoria OWASP/IDOR e LGPD sob gatilho de risco' },
  { id: 'specman-debugger',               tier: 'core',    name: 'Debugger / RCA',                   role: 'Depuração científica de causa raiz e teste de regressão obrigatório antes do fix' },
  { id: 'specman-qa',                     tier: 'core',    name: 'QA Engineer',                      role: 'Testa entrega integrada, casos de borda e emite parecer' },
  { id: 'specman-ci',                     tier: 'core',    name: 'CI / Pipeline',                    role: 'Escreve e executa esteira automática de lint/build/testes' },
  { id: 'specman-reviewer',               tier: 'core',    name: 'Reviewer',                         role: 'Audita Spec, Alma, Código, QA, CI e Rastreabilidade para revisão humana' },
  { id: 'specman-mentor',                 tier: 'learn',   name: 'Mentor (SpecLearn)',               role: 'Modo SpecLearn: fases progressivas, aulas didáticas, dicas (1-3) e revisão sem editar código' },
  { id: 'speclearn',                      tier: 'learn',   name: 'SpecLearn (/speclearn)',           role: 'Ponto de entrada do Modo 3 (SpecLearn / --learn): aprendizado guiado progressivo por fases' },
  { id: 'specman-help',                   tier: 'core',    name: 'Help Guide (/specman help)',       role: 'Explica todos os agentes, modos control/factory/learn e comandos' },
  { id: 'specman-factory',                tier: 'factory', name: 'SpecMan Factory (/specman-factory)', role: 'Ponto de entrada do Modo 2 (SpecMan Factory): idealização e desenvolvimento de produtos com IA' },
  { id: 'specman-market',                 tier: 'factory', name: 'Market / Challenger',              role: 'SpecFactory: evidência obrigatória, concorrência real, pre-mortem e primeiros 10 clientes' },
  { id: 'specman-po-product',             tier: 'factory', name: 'Product Owner (PO)',               role: 'SpecFactory: entrevista de dor, ICP, monetização, modelo SaaS e recorte MVP' },
  { id: 'specman-cto',                    tier: 'factory', name: 'CTO / Tech Strategist',            role: 'SpecFactory: discussão de stack, multi-tenant, auth/billing, infra e custo' },
  { id: 'specman-release',                tier: 'factory', name: 'Release / DevOps',                 role: 'SpecFactory: Dockerfile, CI/CD, smoke test real (/health) e runbook' },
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
    mode: 'control',
    allow_factory_mode: true,
    gate_mode: 'task',
    git_strategy: 'story',
    tracker_provider: 'auto',
    git_artifacts: 'commit',
    show_intro: true,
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
      name: 'repo_profile',
      message: 'Modo padrão do repositório:',
      default: 'control_open',
      choices: [
        { name: 'SpecMan (control — padrão) — Desenvolvimento com IA (permite alternar para factory/learn)', value: 'control_open' },
        { name: 'SpecMan (factory bloqueado) — Apenas engenharia corporativa (allow_factory_mode = false)', value: 'control_locked' },
        { name: 'SpecMan Factory (factory)  — Idealização e desenvolvimento de produtos com IA (Market + PO + CTO → control)', value: 'factory' },
        { name: 'SpecLearn (learn)          — Aprendizado guiado progressivo com IA (projeto, tema, tecnologia ou demanda)', value: 'learn' },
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
      message: 'Onde o Scribber deve sincronizar o backlog (além do Board local)?',
      default: 'auto',
      choices: [
        { name: 'Automático (detecta MCP/CLI de Jira, Trello, GitHub, Linear + Board local)', value: 'auto' },
        { name: 'Jira + Board local', value: 'jira' },
        { name: 'Trello + Board local', value: 'trello' },
        { name: 'GitHub Issues/Projects + Board local', value: 'github' },
        { name: 'Linear + Board local', value: 'linear' },
        { name: 'Apenas Board local (_sdd/specs/.../board.md + exports CSV/JSON)', value: 'local' },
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
    {
      type: 'confirm',
      name: 'show_intro',
      message: 'Exibir a intro animada arcade ao iniciar o Spec-Man no terminal?',
      default: true,
    },
  ]);

  const mode = answers.repo_profile === 'factory'
    ? 'factory'
    : (answers.repo_profile === 'learn' ? 'learn' : 'control');
  const allow_factory_mode = answers.repo_profile !== 'control_locked';

  return {
    ...defaults,
    ...answers,
    mode,
    allow_factory_mode,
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
        { name: 'Anexar instruções do Spec-Man ao final (preserva seu conteúdo)', value: 'merge' },
        { name: 'Pular (não alterar o arquivo existente)', value: 'skip' },
      ],
      default: 'merge',
    },
  ]);
  return strategy;
}
