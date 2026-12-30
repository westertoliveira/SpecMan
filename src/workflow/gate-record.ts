import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { validateAgainstSchema } from '../utils/schema-validator.js';
import { hashFile } from '../installer/manifest.js';
import { hasGateApproval, readGatesLog } from '../validator/diff-checks.js';
import { resolveArtifactForGate as resolveBaseArtifactForGate } from '../validator/gate-artifacts.js';
import type { GateArtifactOptions } from '../validator/gate-artifacts.js';
import { validateAddenda } from '../validator/addenda-checks.js';
import { resolveDemandDir } from '../utils/demand-paths.js';
import { GATE_BY_NAME } from './definitions.js';
import { isGateName, lastApprovedDiscoveryReview, validateGateOutcome } from './gates.js';
import { assertDiscoveryEvidence } from './discovery.js';
import type { GateDecision, GateLogEntry } from '../types/specman.js';
import type { GateName, GateOutcome } from './types.js';

export function getGitUserIdentity(projectRoot: string): string {
  try {
    const name = execFileSync('git', ['config', 'user.name'], {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const email = execFileSync('git', ['config', 'user.email'], {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (name && email) return `${name} <${email}>`;
    if (name || email) return name || email;
  } catch { /* ignore */ }
  return process.env.USER || process.env.USERNAME || 'unknown';
}

export function computeGateEntryHash(entryWithoutHash: Record<string, unknown>): string {
  const canonical = JSON.stringify(entryWithoutHash, Object.keys(entryWithoutHash).sort());
  return createHash('sha256').update(canonical).digest('hex');
}

function resolveArtifactForGate(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  gateName: string,
  scope: string[] = [],
  cycle?: number
): { artifact_path?: string; artifact_sha256?: string } {
  if (gateName === 'policy' && scope.length > 0) {
    const hashes = scope
      .map((s) => `${s}:${hashFile(join(projectRoot, s)) || 'missing'}`)
      .sort()
      .join('|');
    return {
      artifact_path: scope.join(','),
      artifact_sha256: createHash('sha256').update(hashes).digest('hex'),
    };
  }
  return resolveBaseArtifactForGate(projectRoot, outputFolder, demandId, gateName, { cycle } as GateArtifactOptions) || {};
}

export interface RecordGateOptions {
  gateName: GateName | string;
  decision?: GateDecision;
  scope?: string[];
  note?: string;
  approvedBy?: string | null;
  interactiveConfirmed?: boolean;
  cycle?: number | null;
  outcome?: string | null;
}

export function recordGateDecision(
  projectRoot: string,
  state: Record<string, unknown>,
  {
    gateName,
    decision = 'approved',
    scope = [],
    note = '',
    approvedBy = null,
    interactiveConfirmed = false,
    cycle = null,
    outcome = null,
  }: RecordGateOptions
): { entry: GateLogEntry & Record<string, unknown>; path: string; handoffPath: string | null } {
  if (!isGateName(gateName)) {
    throw new Error(`Gate inválido: "${String(gateName)}".`);
  }
  const definition = GATE_BY_NAME[gateName];

  if (definition.human && (decision === 'approved' || decision === 'waived') && !interactiveConfirmed) {
    throw new Error(
      `Gate humano "${gateName}" exige confirmação humana interativa; decisões de agente ou script não são aceitas.`
    );
  }

  let normalizedOutcome: GateOutcome | null = null;
  if (definition.outcomes) {
    if (decision === 'rejected') {
      if (outcome) normalizedOutcome = validateGateOutcome(gateName, outcome);
    } else {
      normalizedOutcome = validateGateOutcome(gateName, outcome ?? null);
    }
  } else if (outcome) {
    throw new Error(`O gate "${gateName}" não aceita outcome.`);
  }

  if (gateName === 'discovery_review' && (decision === 'approved' || decision === 'waived') && cycle == null) {
    throw new Error('O gate "discovery_review" exige o número do ciclo (--cycle) para vincular a decisão ao ciclo correto.');
  }

  const demandId = typeof state.active_demand === 'string' ? state.active_demand : null;
  if (!demandId) {
    throw new Error('Nenhuma demanda ativa em .specman/state.json para registrar aprovação de gate.');
  }
  const outputFolder = String(state.output_folder || '.specman');
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);

  if (gateName === 'plan' && decision === 'approved') {
    const addendaCheck = validateAddenda(projectRoot, outputFolder, demandId, { phase: 'plan' });
    if (addendaCheck.blockingPending.length > 0 || addendaCheck.drifted.length > 0) {
      throw new Error(
        `Gate plan bloqueado pelos aditivos: ${addendaCheck.errors.join(' | ')}`
      );
    }
  }

  const gatesLogPath = join(demandDir, 'gates-log.jsonl');
  const existingLog = readGatesLog(gatesLogPath).entries;

  if (gateName === 'design' && decision === 'approved') {
    const uiDir = join(demandDir, 'ui');
    const hasBrief = existsSync(uiDir) && readdirSync(uiDir).some((f) => f.endsWith('-brief.md'));
    if (hasBrief && !hasGateApproval(existingLog, 'design_brief')) {
      throw new Error(
        'Gate "design" bloqueado: existe ui/*-brief.md, mas o gate "design_brief" ainda não foi aprovado. Execute "npx @wester.toliveira/spec-man gate approve design_brief" primeiro.'
      );
    }
  }

  if ((decision === 'approved' || decision === 'waived') && gateName === 'discovery_review' && !hasGateApproval(existingLog, 'discovery_brief')) {
    throw new Error('Gate "discovery_review" bloqueado: aprove primeiro "discovery_brief".');
  }
  if ((decision === 'approved' || decision === 'waived') && gateName === 'product_plan') {
    const review = lastApprovedDiscoveryReview(existingLog);
    if (!review) {
      throw new Error('Gate "product_plan" bloqueado: é necessário ao menos um ciclo revisado em "discovery_review".');
    }
    if (review.outcome === 'stop') {
      throw new Error('Gate "product_plan" bloqueado: o último ciclo de descoberta foi encerrado com "stop".');
    }
    assertDiscoveryEvidence(projectRoot, outputFolder, demandId, existingLog);
  }

  const lastEntry = existingLog.length > 0 ? existingLog[existingLog.length - 1] : null;
  const prevHash = lastEntry?.entry_hash || 'genesis';
  const gitUser = getGitUserIdentity(projectRoot);
  const artifactInfo = resolveArtifactForGate(projectRoot, outputFolder, demandId, gateName, scope, cycle ?? undefined);

  if (decision === 'approved' && definition.artifact !== null && !artifactInfo.artifact_sha256) {
    throw new Error(
      `Gate "${gateName}" bloqueado: o artefato obrigatório está ausente e não pode ser vinculado por SHA-256.`
    );
  }

  const payloadWithoutHash: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    demand_id: demandId,
    gate: gateName,
    decision,
    gate_policy_version: 1,
    ...(cycle != null ? { cycle } : {}),
    ...(normalizedOutcome ? { outcome: normalizedOutcome } : {}),
    approved_by: approvedBy || (typeof state.user_name === 'string' ? state.user_name : null) || gitUser,
    git_user: gitUser,
    interactive_confirmed: Boolean(interactiveConfirmed),
    prev_hash: prevHash,
    ...artifactInfo,
    ...(scope.length > 0 ? { scope } : {}),
    ...(note ? { note } : {}),
  };

  const entry = {
    ...payloadWithoutHash,
    entry_hash: computeGateEntryHash(payloadWithoutHash),
  } as GateLogEntry & Record<string, unknown>;

  const check = validateAgainstSchema(entry, 'gates-log');
  if (!check.valid) {
    throw new Error(`Registro de gate inválido: ${check.errors.join('; ')}`);
  }

  mkdirSync(dirname(gatesLogPath), { recursive: true });
  appendFileSync(gatesLogPath, JSON.stringify(entry) + '\n', 'utf8');

  return { entry, path: gatesLogPath, handoffPath: null };
}
