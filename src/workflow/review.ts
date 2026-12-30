import { loadProjectConfig } from '../utils/config-loader.js';
import { recordReviewCycle, type RecordReviewCycleResult } from '../utils/review-cycles.js';

export function getReviewCycleLimit(projectRoot: string): number {
  try {
    const config = loadProjectConfig(projectRoot);
    const raw = Number(config?.config?.review?.max_review_cycles);
    return Number.isInteger(raw) && raw > 0 ? raw : 2;
  } catch {
    return 2;
  }
}

export interface RecordReviewInput {
  artifact: string;
  verdict: string;
  findings?: string[];
}

export function recordWorkflowReview(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  input: RecordReviewInput
): RecordReviewCycleResult {
  const artifact = String(input.artifact || '').trim();
  const verdict = String(input.verdict || '').trim().toUpperCase();
  if (!artifact) throw new Error('Informe o artefato revisado (ex.: review.md ou design.md).');
  if (!verdict) throw new Error('Informe o veredito da revisão: APPROVED ou REJECTED.');
  return recordReviewCycle(projectRoot, demandId, {
    artifact,
    verdict,
    findings: input.findings ?? [],
    maxCycles: getReviewCycleLimit(projectRoot),
    outputFolder,
  });
}
