import type {
  GateDefinition,
  GateName,
  PhaseDefinition,
  PhaseId,
  TaskStage,
  WorkflowDefinition,
  WorkflowId,
} from './types.js';

export const TASK_STAGES: readonly TaskStage[] = [
  'explore',
  'plan',
  'build',
  'verify',
  'commit',
  'test',
  'review',
  'done',
];

export const PHASES: readonly PhaseDefinition[] = [
  { id: 'discovery', order: 0, label: '0. Product Discovery', outputs: ['discovery/brief.md', 'discovery/validation-plan.md', 'discovery/product-plan.md'] },
  { id: 'requirements', order: 1, label: '1. Requirements & Analysis', outputs: ['requirements.md', 'intent.md'] },
  { id: 'design', order: 2, label: '2. Design & Architecture', outputs: ['design.md', 'ui/', 'spec.md'] },
  { id: 'planning', order: 3, label: '3. Planning & Decomposition', outputs: ['tasks.md', 'backlog.json'] },
  { id: 'implementation', order: 4, label: '4. Implementation & Build', outputs: ['source changes', 'tasks/<Txx>-summary.md'] },
  { id: 'verification', order: 5, label: '5. Test & Verification', outputs: ['verify.md', 'review.md', 'review-cycles.json'] },
  { id: 'deployment', order: 6, label: '6. Deployment & Release', outputs: ['delivery-summary.md', 'release-report.md'] },
  { id: 'operations', order: 7, label: '7. Operations & Maintenance', outputs: ['runbook', 'incident path', 'kb proposal'] },
];

export const SDLC_PHASES = PHASES.filter((phase) => phase.id !== 'discovery');
export const SDLC_PHASE_LABELS = SDLC_PHASES.map((phase) => phase.label);

export const PHASE_BY_ID: Readonly<Record<PhaseId, PhaseDefinition>> = Object.fromEntries(
  PHASES.map((phase) => [phase.id, phase])
) as Record<PhaseId, PhaseDefinition>;

export const GATE_DEFINITIONS: readonly GateDefinition[] = [
  {
    name: 'intent',
    label: 'Intent',
    description: 'Aprova o enquadramento da demanda e o escopo inicial.',
    artifact: 'intent',
    human: true,
    waivable: true,
  },
  {
    name: 'requirements',
    label: 'Requirements',
    description: 'Aprova requisitos e critérios de aceite da fase de requisitos.',
    artifact: 'requirements',
    human: true,
    waivable: true,
    advancesTo: 'design',
  },
  {
    name: 'design_brief',
    label: 'Design brief',
    description: 'Aprova referências, direção visual e limites antes do protótipo.',
    artifact: 'design_brief',
    human: true,
    waivable: true,
  },
  {
    name: 'design',
    label: 'Design',
    description: 'Aprova protótipo, tokens e especificação visual.',
    artifact: 'design',
    human: true,
    waivable: true,
  },
  {
    name: 'spec',
    label: 'Spec',
    description: 'Aprova o pacote de especificação: requisitos, design e decisões técnicas.',
    artifact: 'spec',
    human: true,
    waivable: true,
    advancesTo: 'planning',
  },
  {
    name: 'plan',
    label: 'Plan',
    description: 'Aprova o plano de tasks, dependências e escopos de escrita.',
    artifact: 'plan',
    human: true,
    waivable: true,
    advancesTo: 'implementation',
  },
  {
    name: 'task',
    label: 'Task checkpoint',
    description: 'Aprova a conclusão de uma task no ritmo checkpoint.',
    artifact: null,
    human: true,
    waivable: true,
  },
  {
    name: 'policy',
    label: 'Policy',
    description: 'Aprova uma exceção de política para os arquivos em escopo.',
    artifact: 'policy',
    human: true,
    waivable: true,
  },
  {
    name: 'db_migration',
    label: 'Database migration',
    description: 'Autoriza migração de banco de dados não trivial.',
    artifact: null,
    human: true,
    waivable: true,
  },
  {
    name: 'dependency_approval',
    label: 'Dependency approval',
    description: 'Autoriza nova dependência ou mudança de versão.',
    artifact: null,
    human: true,
    waivable: true,
  },
  {
    name: 'delete_test',
    label: 'Test deletion',
    description: 'Autoriza remoção ou desativação de teste protegido.',
    artifact: null,
    human: true,
    waivable: true,
  },
  {
    name: 'diff_budget',
    label: 'Diff budget',
    description: 'Autoriza diff acima do orçamento configurado.',
    artifact: null,
    human: true,
    waivable: true,
  },
  {
    name: 'risk_approval',
    label: 'Risk approval',
    description: 'Aprova mudança em domínio de risco.',
    artifact: null,
    human: true,
    waivable: true,
  },
  {
    name: 'kb_update',
    label: 'Knowledge base update',
    description: 'Aprova a incorporação de uma decisão à base de conhecimento.',
    artifact: null,
    human: true,
    waivable: true,
  },
  {
    name: 'pr_merge',
    label: 'PR / merge',
    description: 'Autoriza push, abertura de PR ou merge.',
    artifact: null,
    human: true,
    waivable: true,
    advancesTo: 'deployment',
  },
  {
    name: 'deploy',
    label: 'Deploy',
    description: 'Autoriza publicação em ambiente alvo.',
    artifact: 'deploy',
    human: true,
    waivable: true,
    advancesTo: 'operations',
  },
  {
    name: 'rollback',
    label: 'Rollback',
    description: 'Autoriza rollback de release ou mudança.',
    artifact: null,
    human: true,
    waivable: true,
  },
  {
    name: 'discovery_brief',
    label: 'Discovery brief',
    description: 'Aprova o enquadramento do produto e o plano do primeiro ciclo de validação.',
    artifact: 'discovery_brief',
    human: true,
    waivable: true,
  },
  {
    name: 'discovery_review',
    label: 'Discovery review',
    description: 'Revisa um ciclo de descoberta e decide continuar, pivotar ou parar.',
    artifact: 'discovery_review',
    human: true,
    waivable: true,
    outcomes: ['continue', 'pivot', 'stop'],
  },
  {
    name: 'product_plan',
    label: 'Product plan',
    description: 'Aprova o plano de produto que libera a geração da spec.',
    artifact: 'product_plan',
    human: true,
    waivable: true,
    advancesTo: 'requirements',
  },
  {
    name: 'refine',
    label: 'Refine',
    description: 'Registro interno de aprovação, rejeição ou dispensa de refinamento de especificação.',
    artifact: null,
    human: false,
    waivable: true,
    internal: true,
  },
  {
    name: 'addendum',
    label: 'Addendum (legado)',
    description: 'Alias legado de refinamento de especificação.',
    artifact: null,
    human: false,
    waivable: true,
    internal: true,
  },
];

export const GATE_BY_NAME: Readonly<Record<GateName, GateDefinition>> = Object.fromEntries(
  GATE_DEFINITIONS.map((gate) => [gate.name, gate])
) as Record<GateName, GateDefinition>;

const ALL_GATES: readonly GateName[] = GATE_DEFINITIONS
  .filter((gate) => !gate.internal)
  .map((gate) => gate.name);

export const WORKFLOW_DEFINITIONS: readonly WorkflowDefinition[] = [
  {
    id: 'new',
    command: '/new',
    label: 'Novo produto',
    summary: 'Projeto novo: descoberta e validação de produto em ciclos → plano aprovado → spec → 7 fases SDLC.',
    phases: ['discovery', 'requirements', 'design', 'planning', 'implementation', 'verification', 'deployment', 'operations'],
    agents: ['specman-product-manager', 'specman-business-analyst', 'specman-product-designer', 'specman-architect', 'specman-planner', 'specman-backend-engineer', 'specman-frontend-engineer', 'specman-qa-engineer', 'specman-security-reviewer', 'specman-release-ops'],
    gates: ALL_GATES,
    requiredGates: ['discovery_brief', 'discovery_review', 'product_plan', 'spec', 'plan', 'pr_merge', 'deploy'],
  },
  {
    id: 'task',
    command: '/task',
    label: 'Task',
    summary: 'Tarefa pequena e clara: intent curto → Explore → Plan → Build → Verify → Commit',
    phases: ['planning', 'implementation', 'verification', 'deployment'],
    agents: ['specman', 'specman-backend-engineer', 'specman-frontend-engineer', 'specman-qa-engineer'],
    gates: ['intent', 'plan', 'task', 'policy', 'db_migration', 'dependency_approval', 'delete_test', 'diff_budget', 'risk_approval', 'pr_merge', 'deploy'],
    requiredGates: ['plan', 'pr_merge'],
  },
  {
    id: 'feature',
    command: '/feature',
    label: 'Feature',
    summary: 'Feature completa: 7 fases + Task Loop',
    phases: ['requirements', 'design', 'planning', 'implementation', 'verification', 'deployment', 'operations'],
    agents: ['specman-product-manager', 'specman-business-analyst', 'specman-architect', 'specman-product-designer', 'specman-planner', 'specman-backend-engineer', 'specman-frontend-engineer', 'specman-qa-engineer', 'specman-security-reviewer', 'specman-release-ops'],
    gates: ['intent', 'requirements', 'design_brief', 'design', 'spec', 'plan', 'task', 'policy', 'db_migration', 'dependency_approval', 'delete_test', 'diff_budget', 'risk_approval', 'kb_update', 'pr_merge', 'deploy', 'rollback'],
    requiredGates: ['intent', 'spec', 'plan', 'pr_merge', 'deploy'],
  },
  {
    id: 'refactor',
    command: '/refactor',
    label: 'Refactor',
    summary: 'Melhoria sem alterar comportamento: baseline QA → invariantes → refactor → re-baseline',
    phases: ['design', 'planning', 'implementation', 'verification', 'deployment'],
    agents: ['specman-architect', 'specman-qa-engineer', 'specman-backend-engineer', 'specman-frontend-engineer', 'specman-security-reviewer'],
    gates: ['plan', 'task', 'policy', 'db_migration', 'dependency_approval', 'delete_test', 'diff_budget', 'risk_approval', 'pr_merge', 'deploy'],
    requiredGates: ['plan', 'pr_merge'],
  },
  {
    id: 'bugfix',
    command: '/bugfix',
    label: 'Bugfix',
    summary: 'Correção com evidência + locked test (vermelho→verde) → fix mínimo → fresh verify',
    phases: ['requirements', 'implementation', 'verification', 'deployment'],
    agents: ['specman-business-analyst', 'specman-qa-engineer', 'specman-backend-engineer', 'specman-frontend-engineer', 'specman-security-reviewer'],
    gates: ['plan', 'task', 'policy', 'dependency_approval', 'delete_test', 'diff_budget', 'risk_approval', 'pr_merge', 'deploy'],
    requiredGates: ['pr_merge'],
  },
  {
    id: 'debug',
    command: '/debug',
    label: 'Debug',
    summary: 'Investigação / RCA somente leitura (sem alterar código de produção)',
    phases: ['requirements', 'design'],
    agents: ['specman-architect', 'specman-backend-engineer', 'specman-frontend-engineer'],
    gates: [],
    requiredGates: [],
  },
  {
    id: 'optimize',
    command: '/optimize',
    label: 'Optimize',
    summary: 'Performance/custo: benchmark baseline → hipótese → otimização → re-benchmark',
    phases: ['design', 'planning', 'implementation', 'verification', 'deployment'],
    agents: ['specman-architect', 'specman-qa-engineer', 'specman-backend-engineer', 'specman-frontend-engineer', 'specman-security-reviewer'],
    gates: ['plan', 'task', 'policy', 'db_migration', 'dependency_approval', 'delete_test', 'diff_budget', 'risk_approval', 'pr_merge', 'deploy'],
    requiredGates: ['plan', 'pr_merge'],
  },
  {
    id: 'migrate',
    command: '/migrate',
    label: 'Migrate',
    summary: 'Upgrade de stack/schema/lib: breaking changes + rollback → execução incremental',
    phases: ['design', 'planning', 'implementation', 'verification', 'deployment', 'operations'],
    agents: ['specman-architect', 'specman-backend-engineer', 'specman-frontend-engineer', 'specman-qa-engineer', 'specman-release-ops'],
    gates: ['plan', 'task', 'policy', 'db_migration', 'dependency_approval', 'delete_test', 'diff_budget', 'risk_approval', 'pr_merge', 'deploy', 'rollback'],
    requiredGates: ['plan', 'pr_merge'],
  },
  {
    id: 'design',
    command: '/design',
    label: 'Design',
    summary: 'Telas/fluxos novos ou Design System: entrevista UX/UI (ui-brief.md) → protótipo',
    phases: ['requirements', 'design'],
    agents: ['specman-product-manager', 'specman-product-designer'],
    gates: ['design_brief', 'design'],
    requiredGates: ['design_brief', 'design'],
  },
  {
    id: 'beautify',
    command: '/beautify',
    label: 'Beautify',
    summary: 'Refino visual sem alterar lógica: entrevista rápida → tokens/a11y → screenshot antes/depois',
    phases: ['design', 'implementation', 'verification'],
    agents: ['specman-product-designer', 'specman-frontend-engineer', 'specman-qa-engineer'],
    gates: ['design', 'pr_merge'],
    requiredGates: ['design', 'pr_merge'],
  },
];

export const WORKFLOW_BY_ID: Readonly<Record<WorkflowId, WorkflowDefinition>> = Object.fromEntries(
  WORKFLOW_DEFINITIONS.map((workflow) => [workflow.id, workflow])
) as Record<WorkflowId, WorkflowDefinition>;

export function getWorkflow(id: WorkflowId): WorkflowDefinition {
  return WORKFLOW_BY_ID[id];
}

export function workflowIdForDemandType(demandType: string): WorkflowId {
  const normalized = String(demandType || '').trim().toLowerCase();
  if (normalized === 'bugfix' || normalized === 'hotfix') return 'bugfix';
  if (normalized === 'refactor') return 'refactor';
  if (normalized === 'upgrade') return 'migrate';
  if (normalized === 'ui_tweak') return 'feature';
  return 'feature';
}

export function phaseOrder(id: PhaseId): number {
  return PHASE_BY_ID[id].order;
}

export function nextWorkflowPhase(workflow: WorkflowDefinition, current: PhaseId): PhaseId | null {
  const index = workflow.phases.indexOf(current);
  if (index === -1 || index === workflow.phases.length - 1) return null;
  return workflow.phases[index + 1];
}

export function workflowPhaseAfter(workflow: WorkflowDefinition, target: PhaseId): PhaseId | null {
  const index = workflow.phases.indexOf(target);
  if (index !== -1) return target;
  const current = workflow.phases.find((phase) => phaseOrder(phase) > phaseOrder(target));
  return current ?? null;
}

export const STAGE_OWNERS: Readonly<Record<TaskStage, readonly string[]>> = {
  explore: ['specman-backend-engineer', 'specman-frontend-engineer'],
  plan: ['specman-backend-engineer', 'specman-frontend-engineer'],
  build: ['specman-backend-engineer', 'specman-frontend-engineer'],
  verify: ['specman-backend-engineer', 'specman-frontend-engineer'],
  commit: ['specman-backend-engineer', 'specman-frontend-engineer'],
  test: ['specman-qa-engineer'],
  review: ['specman-security-reviewer'],
  done: ['specman-product-manager'],
};

export function nextTaskStage(stage: TaskStage): TaskStage | null {
  const index = TASK_STAGES.indexOf(stage);
  return index >= 0 && index < TASK_STAGES.length - 1 ? TASK_STAGES[index + 1]! : null;
}

export const REQUIRED_STAGES_FOR_DONE: readonly TaskStage[] = ['commit', 'test', 'review'];
