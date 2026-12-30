import { AGENT_REGISTRY } from '../agents/registry.js';
import { STAGE_OWNERS } from './definitions.js';
import type { RoleCapability, RoleContract, TaskStage } from './types.js';

const CAPABILITIES: Readonly<Record<string, readonly RoleCapability[]>> = {
  specman: ['read', 'write'],
  'specman-product-manager': ['read', 'write', 'web', 'ask_user', 'delegate'],
  'specman-business-analyst': ['read', 'write', 'web'],
  'specman-architect': ['read', 'write'],
  'specman-product-designer': ['read', 'write', 'web'],
  'specman-planner': ['read', 'write'],
  'specman-backend-engineer': ['read', 'write', 'execute'],
  'specman-frontend-engineer': ['read', 'write', 'execute'],
  'specman-qa-engineer': ['read', 'write', 'execute'],
  'specman-security-reviewer': ['read', 'write', 'execute'],
  'specman-release-ops': ['read', 'write', 'execute'],
  'specman-mentor': ['read', 'write'],
};

const STAGES_BY_ROLE: Readonly<Record<string, readonly TaskStage[]>> = (() => {
  const stages: Record<string, TaskStage[]> = {};
  for (const [stage, roles] of Object.entries(STAGE_OWNERS) as Array<[TaskStage, readonly string[]]>) {
    for (const role of roles) {
      const current = stages[role] ?? [];
      current.push(stage);
      stages[role] = current;
    }
  }
  return stages;
})();

export const ROLE_CONTRACTS: Readonly<Record<string, RoleContract>> = Object.fromEntries(
  AGENT_REGISTRY.map((agent) => {
    const capabilities = CAPABILITIES[agent.id] ?? ['read'];
    return [
      agent.id,
      {
        id: agent.id,
        capabilities,
        kbPillars: [...agent.knowledgePillars],
        writeScopes: [...agent.writeScope],
        canDelegate: capabilities.includes('delegate'),
        canAskUser: capabilities.includes('ask_user'),
        stages: STAGES_BY_ROLE[agent.id] ?? [],
      } satisfies RoleContract,
    ];
  })
);

export function getRoleContract(roleId: string): RoleContract | undefined {
  return ROLE_CONTRACTS[roleId];
}

export function roleCanDelegate(roleId: string): boolean {
  return ROLE_CONTRACTS[roleId]?.canDelegate === true;
}

export function roleCanAskUser(roleId: string): boolean {
  return ROLE_CONTRACTS[roleId]?.canAskUser === true;
}
