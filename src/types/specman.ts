// Tipos centrais do Spec-Man (Onda 1 da migração incremental JS -> TS)
// Espelham schemas/*.schema.json e lib/agents/registry.js

export type AutonomyLevelNumber = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type AutonomySlug =
  | 'autocomplete'
  | 'guided-example'
  | 'pair-programming'
  | 'reviewed-task'
  | 'spec-driven'
  | 'supervised-autopilot'
  | 'dark-factory';

export type IntentSlug =
  | 'task'
  | 'feature'
  | 'refactor'
  | 'bugfix'
  | 'optimize'
  | 'migrate'
  | 'design'
  | 'beautify'
  | 'debug';

export interface AutonomyLevelDef {
  level: AutonomyLevelNumber;
  slug: AutonomySlug;
  label: string;
  legacyAlias: string | null;
  summary: string;
}

export interface IntentCommandDef {
  command: `/${IntentSlug}`;
  slug: IntentSlug;
  summary: string;
  agents: string[];
  gates: string[];
}

export interface AgentDefinition {
  id: string;
  tier: 'core' | 'learn';
  name: string;
  aliases?: string[];
  color: string;
  ghost: string;
  allowedTools: string[];
  nextAgents: string[];
  role: string;
  modes: string[];
  phases: string[];
  knowledgePillars: string[];
  triggers: string[];
  prereqs: string[];
  inputs: string[];
  writeScope: string[];
  deliverables: string[];
  exitGate: string[];
  next: string;
}

export type GateDecision = 'approved' | 'rejected' | 'waived';

export interface GateLogEntry {
  timestamp: string;
  gate: string;
  decision: GateDecision;
  approved_by?: string;
  note?: string;
  scope?: string[];
  artifact_sha256?: string;
  prev_hash?: string;
  entry_hash?: string;
}

export interface TaskItem {
  id: string;
  title: string;
  description?: string;
  acceptance_criteria?: string[];
  specialty?: string;
  status: string;
  depends_on?: string[];
  files_scope?: string[];
  locked_tests?: string[];
  spec_refs?: string[];
  assigned_agents?: string[];
}

export interface DiffCheckResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

export interface SpecManState {
  schema_version: string;
  version: string;
  project: string;
  user_name?: string;
  output_folder: string;
  mode: 'control' | 'learn';
  track?: 'lite' | 'control';
  autonomy_level?: AutonomyLevelNumber;
  gate_mode: 'task' | 'autopilot';
  git_strategy: 'story' | 'epic' | 'current';
  active_demand?: string | null;
  paused_demands?: string[];
  engines: string[];
  agents: string[];
}
