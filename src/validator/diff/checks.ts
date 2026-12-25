import type { DiffCheckResult, GateLogEntry, TaskItem } from '../../types/specman.js';
import { isDemandSpecPath } from '../../utils/demand-paths.js';
import { hasGateApproval } from './gates-log.js';
import { matchesGlob, normalizePath } from './globs.js';

export interface ChangedFileEntry {
  status: string;
  file: string;
}

export function isTestFile(filePath: string): boolean {
  const f = normalizePath(filePath);
  return /(^|\/)(__tests__|tests?|spec)\//.test(f) || /\.(test|spec)\.[a-z0-9]+$/i.test(f);
}

export function checkLockedTests(
  changedFiles: ChangedFileEntry[],
  options: {
    tasks?: TaskItem[];
    lockedTestGlobs?: string[];
    gatesLog?: GateLogEntry[];
    blockLockedTestEdits?: boolean;
  } = {}
): DiffCheckResult & { lockedModified: string[] } {
  const {
    tasks = [],
    lockedTestGlobs = [],
    gatesLog = [],
    blockLockedTestEdits = true,
  } = options;
  const errors: string[] = [];
  const warnings: string[] = [];
  const lockedModified: string[] = [];
  const taskLocked = new Set<string>();

  for (const t of tasks) {
    for (const p of t.locked_tests ?? []) taskLocked.add(normalizePath(p));
  }
  if (taskLocked.size === 0 && lockedTestGlobs.length === 0) {
    return { ok: true, errors, warnings, lockedModified };
  }

  for (const item of changedFiles) {
    if (item.status === 'A') continue;
    const f = normalizePath(item.file);
    const isLocked = taskLocked.has(f) || lockedTestGlobs.some((g) => matchesGlob(f, g));
    if (!isLocked) continue;
    if (!hasGateApproval(gatesLog, 'risk_approval', f) && !hasGateApproval(gatesLog, 'policy', f)) {
      lockedModified.push(f);
      const msg = `Teste travado (locked_tests) alterado sem gate humano ("risk_approval" ou "policy"): ${f}`;
      if (blockLockedTestEdits) errors.push(msg);
      else warnings.push(msg);
    }
  }
  return { ok: errors.length === 0, errors, warnings, lockedModified };
}

export function checkSpecDrift(
  changedFiles: ChangedFileEntry[],
  options: {
    outputFolder?: string;
    warnSpecDrift?: boolean;
    blockSpecDrift?: boolean;
  } = {}
): DiffCheckResult & { drifted: boolean; files?: string[] } {
  const { outputFolder = '.specman', warnSpecDrift = true, blockSpecDrift = false } = options;
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!warnSpecDrift && !blockSpecDrift) {
    return { ok: true, errors, warnings, drifted: false };
  }

  const outPrefix = `${normalizePath(outputFolder).replace(/\/$/, '')}/`;
  const hasSpecChange = changedFiles.some((item) => {
    const f = normalizePath(item.file);
    return isDemandSpecPath(f, outputFolder) || f.startsWith(`${outPrefix}steering/`);
  });
  if (hasSpecChange) return { ok: true, errors, warnings, drifted: false };

  const prodChanges = changedFiles.filter((item) => {
    const f = normalizePath(item.file);
    if (f.startsWith(outPrefix) || f.startsWith('docs/') || f.startsWith('tests/') || f.startsWith('.github/')) {
      return false;
    }
    return !f.endsWith('.md') && !isTestFile(f);
  });

  if (prodChanges.length === 0) return { ok: true, errors, warnings, drifted: false };
  const msg = `Possível spec drift: ${prodChanges.length} arquivo(s) de código alterado(s) sem atualização em ${outPrefix}features/ (ou ${outPrefix}specs/ legado).`;
  if (blockSpecDrift) errors.push(msg);
  else warnings.push(msg);
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    drifted: true,
    files: prodChanges.map((i) => normalizePath(i.file)),
  };
}
