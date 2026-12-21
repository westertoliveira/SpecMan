export type AddendumStatus =
  | 'sugerido'
  | 'rascunho'
  | 'em_revisao'
  | 'aprovado'
  | 'rejeitado'
  | 'pos_gate'
  | 'dispensado';

export type AddendumRisk = 'low' | 'medium' | 'high' | 'critical';

export type AddendumReviewCost = 'low' | 'medium' | 'high';

export type AddendumSource = 'user_request' | 'agent_inference' | 'existing_doc' | 'codebase';

export type AddendumAspectId =
  | 'produto-escopo'
  | 'ux-ui-fluxos'
  | 'dominio-regras'
  | 'arquitetura-fronteiras'
  | 'dados-migrations'
  | 'apis-contratos'
  | 'seguranca-privacidade'
  | 'erros-idempotencia'
  | 'performance-escala'
  | 'observabilidade-auditoria'
  | 'testes-aceite'
  | 'deploy-operacao'
  | 'acessibilidade-i18n'
  | 'migracao-compatibilidade'
  | 'riscos-tradeoffs';

export type ApplicationArchetypeId =
  | 'saas-web'
  | 'api-backend'
  | 'mobile'
  | 'desktop-cli-sdk'
  | 'ecommerce-erp'
  | 'dados-ia'
  | 'infra-devops'
  | 'legado-migracao'
  | 'jogo';

export interface AspectDefinition {
  id: AddendumAspectId;
  label: string;
  description: string;
  defaultOwnerAgent: string;
  defaultRisk: AddendumRisk;
  defaultReviewCost: AddendumReviewCost;
  defaultBlocking: boolean;
  keywords: string[];
  visualizations: string[];
  exampleTitle: string;
}

export interface ArchetypeTriggerOverlay {
  id: ApplicationArchetypeId;
  label: string;
  description: string;
  keywords: string[];
  focusAspects: AddendumAspectId[];
  triggers: Array<{
    aspect: AddendumAspectId;
    title: string;
    keywords: string[];
    risk: AddendumRisk;
    blocking: boolean;
    reasonTemplate: string;
  }>;
}

export interface AddendumHistoryEntry {
  version: number;
  date: string;
  action: string;
  summary: string;
  actor?: string;
}

export interface AddendumIndexItem {
  id: string;
  slug: string;
  title: string;
  aspect: AddendumAspectId;
  status: AddendumStatus;
  owner_agent: string;
  risk: AddendumRisk;
  review_cost?: AddendumReviewCost;
  blocking: boolean;
  version: number;
  file: string;
  source: AddendumSource;
  trigger_reason?: string;
  created_at: string;
  updated_at: string;
  approved_at?: string | null;
  approved_by?: string | null;
  approved_version?: number | null;
  approved_sha256?: string | null;
  waived_reason?: string | null;
  waived_by?: string | null;
  waived_at?: string | null;
  depends_on: string[];
  requirements_refs: string[];
  design_refs: string[];
  task_refs: string[];
  test_refs: string[];
  gate_refs: string[];
  approved_decisions_count?: number;
  pending_decisions_count?: number;
  blocking_pending_decisions?: boolean;
  history: AddendumHistoryEntry[];
}

export interface AddendaIndex {
  schema_version: string;
  demand_id: string;
  archetypes?: ApplicationArchetypeId[];
  updated_at?: string;
  items: AddendumIndexItem[];
}

export interface AddendumSuggestion {
  aspect: AddendumAspectId;
  aspect_label: string;
  title: string;
  owner_agent: string;
  risk: AddendumRisk;
  review_cost: AddendumReviewCost;
  blocking: boolean;
  reason: string;
  matched_keywords: string[];
  archetype?: ApplicationArchetypeId;
  visualizations: string[];
}
