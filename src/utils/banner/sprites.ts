export interface AgentGhostMeta {
  persona: string;
  role: string;
  color: string;
  tier: 'core' | 'learn';
}

export const AGENT_GHOSTS: Record<string, AgentGhostMeta> = {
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
  'specman-mentor': { persona: 'Mentor', role: 'SpecLearn', color: '#34d399', tier: 'learn' },
};

export const BANNER_PALETTE = {
  mazeBlue: '#2563eb',
  mazeGlow: '#38bdf8',
  pacYellow: '#facc15',
  learnMint: '#10b981',
  learnCyan: '#22d3ee',
} as const;
