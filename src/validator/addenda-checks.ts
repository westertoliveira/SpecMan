import { createHash } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { readJsonSafe } from '../utils/json-safe.js';
import { resolveDemandRelativePath } from '../utils/demand-paths.js';
import { validateAgainstSchema } from '../utils/schema-validator.js';
import { getAddendaIndexPath, readAddendaIndex } from '../addenda/store.js';
import {
  computeAddendumHash,
  hasBlockingPendingDecision,
  hasMixedProposalInApprovedSection,
  parseAddendum,
} from '../addenda/parser.js';
import type { AddendaIndex } from '../addenda/types.js';

export interface AddendaCheckResult {
  present: boolean;
  count: number;
  approved: number;
  blockingPending: string[];
  drifted: string[];
  danglingTaskRefs: string[];
  staleWorkspace: boolean;
  errors: string[];
  warnings: string[];
}

export function computeAddendaSourceDigest(
  projectRoot: string,
  outputFolder: string,
  demandId: string
): string | null {
  const indexPath = getAddendaIndexPath(projectRoot, outputFolder, demandId);
  if (!existsSync(indexPath)) return null;
  const indexRaw = readFileSync(indexPath, 'utf8');
  const index = readAddendaIndex(projectRoot, outputFolder, demandId);
  const hash = createHash('sha256');
  hash.update(`index:${indexRaw}`);
  for (const item of [...index.items].sort((a, b) => a.id.localeCompare(b.id))) {
    const fp = join(projectRoot, outputFolder, 'specs', demandId, item.file);
    const md = existsSync(fp) ? readFileSync(fp, 'utf8') : 'MISSING';
    hash.update(`|${item.id}:${md}`);
  }
  return hash.digest('hex');
}

export function validateAddenda(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  options: {
    phase?: string | null;
    tasks?: Array<{ id?: string; addenda_refs?: string[] }>;
    strictWorkspace?: boolean;
  } = {}
): AddendaCheckResult {
  const result: AddendaCheckResult = {
    present: false,
    count: 0,
    approved: 0,
    blockingPending: [],
    drifted: [],
    danglingTaskRefs: [],
    staleWorkspace: false,
    errors: [],
    warnings: [],
  };

  const demandDir = join(projectRoot, outputFolder, 'specs', demandId);
  const indexPath = getAddendaIndexPath(projectRoot, outputFolder, demandId);
  const hasIndex = existsSync(indexPath);

  if (!hasIndex) {
    // Still check if backlog references nonexistent addenda
    for (const task of options.tasks ?? []) {
      for (const ref of task.addenda_refs ?? []) {
        const refId = String(ref).split(/[#:\s]/)[0]?.trim();
        if (refId) {
          const msg = `Task ${task.id ?? '?'} referencia aditivo inexistente "${refId}" (addenda/index.json ausente).`;
          result.danglingTaskRefs.push(refId);
          result.errors.push(msg);
        }
      }
    }
    return result;
  }

  result.present = true;
  let indexData: AddendaIndex;
  try {
    indexData = readJsonSafe<AddendaIndex>(indexPath);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    result.errors.push(`addenda/index.json inválido: ${msg}`);
    return result;
  }

  const schemaCheck = validateAgainstSchema(indexData, 'addenda-index');
  if (!schemaCheck.valid) {
    for (const err of schemaCheck.errors) {
      result.errors.push(`addenda/index.json inválido: ${err}`);
    }
    return result;
  }

  result.count = indexData.items.length;
  const knownIds = new Set(indexData.items.map((i) => i.id));
  const advancingToPlan = options.phase === 'tasks' || options.phase === 'plan';

  for (const item of indexData.items) {
    if (item.status === 'aprovado') result.approved += 1;

    const filePath = join(demandDir, item.file);
    if (!existsSync(filePath)) {
      result.errors.push(`Aditivo ${item.id} aponta para arquivo inexistente: ${item.file}`);
      continue;
    }

    const content = readFileSync(filePath, 'utf8');
    const parsed = parseAddendum(content);

    // 1) Aditivo aprovado alterado sem nova aprovação
    if (item.status === 'aprovado' && item.approved_sha256) {
      const currentSha = computeAddendumHash(content);
      if (currentSha !== item.approved_sha256) {
        result.drifted.push(item.id);
        result.errors.push(
          `Aditivo ${item.id} (${item.title}) foi alterado após aprovação (SHA-256 divergente). Reaprove com "specman refine approve ${item.id}".`
        );
      }
    }

    // 2) Mistura de proposta na seção Decisões aprovadas
    const approvedSection = parsed.sections.get('Decisões aprovadas');
    if (hasMixedProposalInApprovedSection(approvedSection)) {
      result.errors.push(
        `Aditivo ${item.id} mistura texto de proposta/sugestão/pendente dentro da seção "## Decisões aprovadas".`
      );
    }

    // 3) Aditivo bloqueante pendente antes de tasks/plan
    const settled = item.status === 'aprovado' || item.status === 'dispensado' || item.status === 'pos_gate' || item.status === 'rejeitado';
    if (item.blocking && !settled) {
      result.blockingPending.push(item.id);
      if (advancingToPlan) {
        result.errors.push(
          `Aditivo bloqueante ${item.id} (${item.title}) está com status "${item.status}". Aprove ou dispense antes de avançar para tasks/código.`
        );
      } else {
        result.warnings.push(
          `Aditivo bloqueante ${item.id} (${item.title}) ainda pendente ("${item.status}").`
        );
      }
    }

    // 4) Decisão pendente bloqueante dentro do documento
    const pendingSection = parsed.sections.get('Decisões pendentes');
    if (hasBlockingPendingDecision(pendingSection) && !settled) {
      if (advancingToPlan) {
        result.errors.push(
          `Aditivo ${item.id} possui decisão pendente marcada como bloqueante. Resolva antes de avançar para tasks/código.`
        );
      } else {
        result.warnings.push(`Aditivo ${item.id} possui decisão pendente marcada como bloqueante.`);
      }
    }
  }

  // 5) Task referencia aditivo inexistente
  for (const task of options.tasks ?? []) {
    for (const ref of task.addenda_refs ?? []) {
      const refId = String(ref).split(/[#:\s]/)[0]?.trim();
      if (refId && !knownIds.has(refId)) {
        result.danglingTaskRefs.push(refId);
        result.errors.push(
          `Task ${task.id ?? '?'} referencia aditivo inexistente "${refId}".`
        );
      }
    }
  }

  // 6) Workspace visual desatualizado em relação aos aditivos
  const workspaceJsonPath = join(demandDir, 'workspace', 'data', 'spec-workspace.json');
  if (existsSync(workspaceJsonPath)) {
    try {
      const ws = readJsonSafe<{ source_sha256?: string }>(workspaceJsonPath);
      const currentDigest = computeAddendaSourceDigest(projectRoot, outputFolder, demandId);
      if (ws.source_sha256 && currentDigest && ws.source_sha256 !== currentDigest) {
        result.staleWorkspace = true;
        const demandRel = resolveDemandRelativePath(projectRoot, outputFolder, demandId);
        const msg = `Workspace visual em ${demandRel}/workspace/ está desatualizado. Regenere com "specman spec workspace".`;
        if (options.strictWorkspace) result.errors.push(msg);
        else result.warnings.push(msg);
      }
    } catch {
      result.warnings.push('Não foi possível ler workspace/data/spec-workspace.json para checar sincronia.');
    }
  }

  return result;
}
