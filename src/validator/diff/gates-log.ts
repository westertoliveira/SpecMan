import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import type { GateLogEntry } from '../../types/specman.js';
import { matchesGlob, normalizePath } from './globs.js';

export function readGatesLogEntries(gatesLogPath: string): { entries: GateLogEntry[]; errors: string[] } {
  if (!existsSync(gatesLogPath)) {
    return { entries: [], errors: [] };
  }
  const entries: GateLogEntry[] = [];
  const errors: string[] = [];
  const lines = readFileSync(gatesLogPath, 'utf8')
    .replace(/^\uFEFF/, '')
    .split('\n');

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    try {
      const entry = JSON.parse(trimmed) as GateLogEntry;
      if (!entry.gate || !entry.decision) {
        errors.push(`gates-log.jsonl:${i + 1}: campos obrigatórios "gate" e "decision" ausentes.`);
      } else {
        entries.push(entry);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`gates-log.jsonl:${i + 1}: JSON inválido (${msg})`);
    }
  }
  return { entries, errors };
}

export function hasGateApproval(
  gatesLog: GateLogEntry[],
  gateName: string,
  target: string | null = null
): boolean {
  for (let i = gatesLog.length - 1; i >= 0; i--) {
    const entry = gatesLog[i];
    if (entry.gate !== gateName) continue;
    if (entry.decision !== 'approved' && entry.decision !== 'waived') continue;
    if (!target || !Array.isArray(entry.scope) || entry.scope.length === 0) {
      return true;
    }
    const normalizedTarget = normalizePath(target);
    if (entry.scope.some((sc) => sc === target || matchesGlob(normalizedTarget, sc))) {
      return true;
    }
  }
  return false;
}

export function verifyHashChain(gatesLog: GateLogEntry[]): string[] {
  const errors: string[] = [];
  for (let i = 0; i < gatesLog.length; i++) {
    const entry = gatesLog[i];
    if (!entry.entry_hash) continue;
    const expectedPrev = i === 0 ? 'genesis' : (gatesLog[i - 1].entry_hash || 'genesis');
    if (entry.prev_hash && entry.prev_hash !== expectedPrev) {
      errors.push(`gates-log.jsonl:${i + 1}: cadeia de hash quebrada (prev_hash divergente no gate "${entry.gate}").`);
    }
    const { entry_hash: givenHash, ...withoutHash } = entry;
    const keys = Object.keys(withoutHash).sort();
    const canonical = JSON.stringify(withoutHash, keys);
    const expectedHash = createHash('sha256').update(canonical).digest('hex');
    if (givenHash !== expectedHash) {
      errors.push(`gates-log.jsonl:${i + 1}: entry_hash inválido no gate "${entry.gate}" (possível adulteração manual).`);
    }
  }
  return errors;
}
