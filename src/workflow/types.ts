import type { GateDecision } from '../types/specman.js';

export type WorkflowId =
  | 'new'
  | 'task'
  | 'feature'
  | 'refactor'
  | 'bugfix'
  | 'debug'
  | 'optimize'
  | 'migrate'
  | 'design'
  | 'beautify';

export type SdlcPhaseId =
  | 'requirements'
  | 'design'
  | 'planning'
  | 'implementation'
  | 'verification'
  | 'deployment'
  | 'operations';

export type PhaseId = 'discovery' | SdlcPhaseId;

export type TaskStage =
  | 'explore'
  | 'plan'
  | 'build'
  | 'verify'
  | 'commit'
  | 'test'
  | 'review'
  | 'done';

export type GateName =
  | 'intent'
  | 'requirements'
  | 'design_brief'
  | 'design'
  | 'spec'
  | 'plan'
  | 'task'
  | 'policy'
  | 'db_migration'
  | 'dependency_approval'
  | 'delete_test'
  | 'diff_budget'
  | 'risk_approval'
  | 'kb_update'
  | 'pr_merge'
  | 'deploy'
  | 'rollback'
  | 'discovery_brief'
  | 'discovery_review'
  | 'product_plan'
  | 'refine'
  | 'addendum';

export type GateArtifactKind =
  | 'intent'
  | 'requirements'
  | 'design_brief'
  | 'design'
  | 'spec'
  | 'plan'
  | 'policy'
  | 'deploy'
  | 'discovery_brief'
  | 'discovery_review'
  | 'product_plan'
  | null;

export type GateOutcome = 'continue' | 'pivot' | 'stop';

export type RoleCapability =
  | 'read'
  | 'write'
  | 'execute'
  | 'web'
  | 'ask_user'
  | 'delegate';

export type RunStatus = 'active' | 'waiting_gate' | 'blocked' | 'stopped' | 'done';

export interface PhaseDefinition {
  id: PhaseId;
  order: number;
  label: string;
  outputs: readonly string[];
}

export interface GateDefinition {
  name: GateName;
  label: string;
  description: string;
  artifact: GateArtifactKind;
  human: boolean;
  waivable: boolean;
  internal?: boolean;
  outcomes?: readonly GateOutcome[];
  advancesTo?: PhaseId;
}

export interface WorkflowDefinition {
  id: WorkflowId;
  command: `/${WorkflowId}`;
  label: string;
  summary: string;
  phases: readonly PhaseId[];
  agents: readonly string[];
  gates: readonly GateName[];
  requiredGates: readonly GateName[];
}

export interface RoleContract {
  id: string;
  capabilities: readonly RoleCapability[];
  kbPillars: readonly string[];
  writeScopes: readonly string[];
  canDelegate: boolean;
  canAskUser: boolean;
  stages: readonly TaskStage[];
}

export interface FlowHistoryEntry {
  stage: TaskStage;
  at: string;
  actor: string;
  evidence: string;
}

export interface FlowTaskState {
  stage: TaskStage;
  updated_at: string;
  role?: string;
  history: FlowHistoryEntry[];
}

export interface PhaseHistoryEntry {
  phase: PhaseId;
  at: string;
  reason: string;
}

export interface WorkflowRun {
  schema_version: string;
  demand_id: string;
  workflow: WorkflowId;
  workflow_version: number;
  phase: PhaseId;
  status: RunStatus;
  cycle: number | null;
  tasks: Record<string, FlowTaskState>;
  phase_history: PhaseHistoryEntry[];
  pending_gate?: GateName | null;
  revision: number;
  updated_at: string;
}

export type GateLogDecision = GateDecision;
