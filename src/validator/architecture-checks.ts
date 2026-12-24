import { matchesGlob, normalizePath, type ChangedFileItem } from './diff-checks.js';

export interface ArchitectureRule {
  name: string;
  from: string;
  deny_import: string[];
  message?: string;
}

export interface ArchitectureConfig {
  enabled?: boolean;
  strict?: boolean;
  rules?: ArchitectureRule[];
}

export interface ArchitectureViolation {
  file: string;
  rule: string;
  imported: string;
  message: string;
}

const IMPORT_PATTERNS: RegExp[] = [
  /import\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g,
  /export\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)['"]([^'"]+)['"]/g,
  /require\(\s*['"]([^'"]+)['"]\s*\)/g,
  /^\s*from\s+([A-Za-z0-9_.-]+)\s+import\b/gm,
  /^\s*import\s+([A-Za-z0-9_.-]+)\s*$/gm,
];

export function extractImportsFromLines(lines: string[] = []): string[] {
  const found = new Set<string>();
  const text = lines.join('\n');
  for (const baseRegex of IMPORT_PATTERNS) {
    const regex = new RegExp(baseRegex.source, baseRegex.flags);
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      if (m[1]) found.add(m[1].trim());
    }
  }
  return [...found];
}

export function checkArchitectureBoundaries(
  changedFiles: ChangedFileItem[],
  config: ArchitectureConfig = {}
): {
  ok: boolean;
  errors: string[];
  warnings: string[];
  violations: ArchitectureViolation[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const violations: ArchitectureViolation[] = [];

  const rules = Array.isArray(config.rules) ? config.rules : [];
  if (config.enabled === false || rules.length === 0) {
    return { ok: true, errors, warnings, violations };
  }

  const strict = config.strict !== false;

  for (const item of changedFiles) {
    if (item.status === 'D') continue;
    const file = normalizePath(item.file);
    const imports = extractImportsFromLines(item.addedLines ?? []);
    if (imports.length === 0) continue;

    for (const rule of rules) {
      if (!rule.from || !matchesGlob(file, rule.from)) continue;
      for (const imp of imports) {
        const denied = (rule.deny_import ?? []).some((pattern) => {
          const p = String(pattern || '').trim();
          if (!p) return false;
          if (p.includes('*') || p.includes('?')) return matchesGlob(imp, p);
          return imp === p || imp.includes(p);
        });
        if (!denied) continue;

        const message =
          rule.message ||
          `Violação de arquitetura (${rule.name}): ${file} não deve importar "${imp}".`;
        violations.push({ file, rule: rule.name, imported: imp, message });
        if (strict) errors.push(message);
        else warnings.push(message);
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings, violations };
}
