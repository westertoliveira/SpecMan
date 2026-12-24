import { matchesGlob, normalizePath } from './diff-checks.js';

export interface ParallelTaskInput {
  id: string;
  title?: string;
  status?: string;
  depends_on?: string[];
  files_scope?: string[];
}

export interface ParallelScopeConflict {
  task_a: string;
  task_b: string;
  scope_a: string;
  scope_b: string;
  message: string;
}

function isDone(status?: string): boolean {
  const s = String(status || '').toLowerCase();
  return s === 'done' || s === 'completed';
}

function buildReachability(tasks: ParallelTaskInput[]): Map<string, Set<string>> {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const deps = new Map<string, Set<string>>();

  const collect = (id: string, visited = new Set<string>()): Set<string> => {
    if (deps.has(id)) return deps.get(id)!;
    if (visited.has(id)) return new Set();
    visited.add(id);
    const out = new Set<string>();
    const task = byId.get(id);
    for (const d of task?.depends_on ?? []) {
      out.add(d);
      for (const nested of collect(d, visited)) out.add(nested);
    }
    deps.set(id, out);
    return out;
  };

  for (const t of tasks) collect(t.id);
  return deps;
}

export function scopesOverlap(rawA: string, rawB: string): boolean {
  const a = normalizePath(rawA);
  const b = normalizePath(rawB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (matchesGlob(a, b) || matchesGlob(b, a)) return true;

  const cleanA = a.replace(/\/\*\*.*$/, '').replace(/\/\*$/, '').replace(/\/$/, '');
  const cleanB = b.replace(/\/\*\*.*$/, '').replace(/\/\*$/, '').replace(/\/$/, '');
  if (!cleanA || !cleanB) return false;
  if (a.includes('*') && b.includes('*')) {
    return (
      cleanA === cleanB ||
      cleanA.startsWith(`${cleanB}/`) ||
      cleanB.startsWith(`${cleanA}/`)
    );
  }
  return false;
}

/**
 * Detecta pares de tasks elegíveis para execução paralela (sem dependência direta/indireta)
 * cujos `files_scope` se sobrepõem, gerando risco de conflito de merge.
 */
export function checkParallelScopeConflicts(
  tasks: ParallelTaskInput[],
  { strict = false }: { strict?: boolean } = {}
): {
  ok: boolean;
  errors: string[];
  warnings: string[];
  conflicts: ParallelScopeConflict[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const conflicts: ParallelScopeConflict[] = [];

  const active = (tasks || []).filter((t) => !isDone(t.status) && (t.files_scope ?? []).length > 0);
  const reachability = buildReachability(tasks || []);

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      const aDependsOnB = reachability.get(a.id)?.has(b.id) ?? false;
      const bDependsOnA = reachability.get(b.id)?.has(a.id) ?? false;
      if (aDependsOnB || bDependsOnA) continue;

      let found: ParallelScopeConflict | null = null;
      for (const sa of a.files_scope ?? []) {
        for (const sb of b.files_scope ?? []) {
          if (scopesOverlap(sa, sb)) {
            found = {
              task_a: a.id,
              task_b: b.id,
              scope_a: normalizePath(sa),
              scope_b: normalizePath(sb),
              message: `Conflito potencial em paralelo: ${a.id} (${normalizePath(sa)}) e ${b.id} (${normalizePath(sb)}) não têm dependência em depends_on. Serialize via depends_on, divida files_scope ou use worktree isolado.`,
            };
            break;
          }
        }
        if (found) break;
      }

      if (found) {
        conflicts.push(found);
        if (strict) errors.push(found.message);
        else warnings.push(found.message);
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings, conflicts };
}
