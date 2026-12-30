import { hasGateApproval } from '../validator/diff/gates-log.js';
import { GATE_BY_NAME, WORKFLOW_BY_ID } from './definitions.js';
import type { GateLogEntry } from '../types/specman.js';
import type { GateName, GateOutcome, WorkflowRun } from './types.js';

export function isGateName(value: string): value is GateName {
  return value in GATE_BY_NAME;
}

export function gateAllowedInWorkflow(run: WorkflowRun, gateName: GateName): boolean {
  return WORKFLOW_BY_ID[run.workflow].gates.includes(gateName);
}

export function requiredGatesBefore(run: WorkflowRun, gateName: GateName): GateName[] {
  const workflow = WORKFLOW_BY_ID[run.workflow];
  const index = workflow.requiredGates.indexOf(gateName);
  if (index <= 0) return [];
  return workflow.requiredGates.slice(0, index) as GateName[];
}

export function missingRequiredGates(
  run: WorkflowRun,
  gateName: GateName,
  gatesLog: readonly GateLogEntry[]
): GateName[] {
  return requiredGatesBefore(run, gateName).filter(
    (required) => !hasGateApproval([...gatesLog], required)
  );
}

export function validateGateOutcome(
  gateName: GateName,
  outcome: string | null | undefined
): GateOutcome | null {
  const definition = GATE_BY_NAME[gateName];
  if (!definition.outcomes) {
    if (outcome) {
      throw new Error(`O gate "${gateName}" não aceita outcome.`);
    }
    return null;
  }
  if (!outcome || !definition.outcomes.includes(outcome as GateOutcome)) {
    throw new Error(
      `O gate "${gateName}" exige outcome: ${definition.outcomes.join(' | ')}.`
    );
  }
  return outcome as GateOutcome;
}

export function assertGateAllowedForRun(
  run: WorkflowRun,
  gateName: GateName
): void {
  if (!gateAllowedInWorkflow(run, gateName)) {
    throw new Error(
      `O gate "${gateName}" não faz parte do workflow "${run.workflow}".`
    );
  }
}

export function assertGatePrerequisites(
  run: WorkflowRun,
  gateName: GateName,
  gatesLog: readonly GateLogEntry[]
): void {
  assertGateAllowedForRun(run, gateName);
  const missing = missingRequiredGates(run, gateName, gatesLog);
  if (missing.length > 0) {
    throw new Error(
      `Gate "${gateName}" bloqueado: falta aprovação de ${missing.join(', ')}.`
    );
  }
  if (gateName === 'discovery_review' && !hasGateApproval([...gatesLog], 'discovery_brief')) {
    throw new Error('Gate "discovery_review" bloqueado: aprove primeiro "discovery_brief".');
  }
  if (gateName === 'product_plan') {
    const review = lastApprovedDiscoveryReview(gatesLog);
    if (!review) {
      throw new Error('Gate "product_plan" bloqueado: é necessário ao menos um ciclo revisado em "discovery_review".');
    }
    if (review.outcome === 'stop') {
      throw new Error('Gate "product_plan" bloqueado: o último ciclo de descoberta foi encerrado com "stop".');
    }
  }
}

export function lastApprovedDiscoveryReview(
  gatesLog: readonly GateLogEntry[]
): GateLogEntry | null {
  for (let i = gatesLog.length - 1; i >= 0; i--) {
    const entry = gatesLog[i]!;
    if (entry.gate !== 'discovery_review') continue;
    if (entry.decision === 'approved' || entry.decision === 'waived') return entry;
  }
  return null;
}
