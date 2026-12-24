import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { validateAgainstSchema } from './schema-validator.js';

export type TomlScalar = string | number | boolean;
export type TomlValue = TomlScalar | TomlScalar[];
export type TomlSection = Record<string, TomlValue>;
export type TomlDocument = Record<string, TomlValue | TomlSection>;

export interface EnforcementConfig {
  strict_scope: boolean;
  block_secrets: boolean;
  require_migration_gate: boolean;
  require_dependency_approval: boolean;
  block_deleted_tests: boolean;
  block_locked_test_edits: boolean;
  warn_spec_drift: boolean;
  block_spec_drift: boolean;
  locked_test_globs: string[];
  max_diff_files: number;
  max_diff_lines: number;
  migration_globs: string[];
  dependency_files: string[];
  ignored_diff_globs: string[];
  architecture?: {
    enabled?: boolean;
    strict?: boolean;
    rules?: Array<{
      name: string;
      from: string;
      deny_import: string[];
      message?: string;
    }>;
  };
}

export interface ProjectConfigResult {
  config: Record<string, Record<string, unknown>> & { enforcement: EnforcementConfig };
  raw: TomlDocument;
  valid: boolean;
  errors: string[];
}

export const DEFAULT_ENFORCEMENT_CONFIG: EnforcementConfig = {
  strict_scope: true,
  block_secrets: true,
  require_migration_gate: true,
  require_dependency_approval: true,
  block_deleted_tests: true,
  block_locked_test_edits: true,
  warn_spec_drift: true,
  block_spec_drift: false,
  locked_test_globs: [],
  max_diff_files: 25,
  max_diff_lines: 1200,
  migration_globs: [
    '**/migrations/**',
    '**/db/migration/**',
    '**/db/changelog/**',
    '**/prisma/migrations/**',
    '**/alembic/versions/**',
    '**/flyway/**',
    '**/liquibase/**',
  ],
  dependency_files: [
    'package.json',
    'pom.xml',
    'build.gradle',
    'build.gradle.kts',
    'pyproject.toml',
    'requirements.txt',
    'go.mod',
    'Cargo.toml',
  ],
  ignored_diff_globs: [
    'package-lock.json',
    'pnpm-lock.yaml',
    'yarn.lock',
    'Cargo.lock',
    'poetry.lock',
    'go.sum',
    '.specman/**',
  ],
};

function stripInlineComment(line: string): string {
  let inDouble = false;
  let inSingle = false;
  let escaped = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && inDouble) {
      escaped = true;
      continue;
    }
    if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '#' && !inDouble && !inSingle) {
      return line.slice(0, i);
    }
  }
  return line;
}

function parseScalar(raw: string, lineNumber: number): TomlScalar {
  const s = raw.trim();
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^[+-]?\d+$/.test(s)) return Number.parseInt(s, 10);
  if (/^[+-]?\d+\.\d+$/.test(s)) return Number.parseFloat(s);
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    if (s.startsWith('"')) {
      try {
        return JSON.parse(s) as string;
      } catch {
        throw new Error(`Linha ${lineNumber}: string TOML malformada: ${s}`);
      }
    }
    return s.slice(1, -1);
  }
  throw new Error(`Linha ${lineNumber}: valor TOML inválido: ${s}`);
}

function splitArrayItems(inner: string): string[] {
  const items: string[] = [];
  let current = '';
  let inDouble = false;
  let inSingle = false;
  let escaped = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\' && inDouble) {
      current += ch;
      escaped = true;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
    } else if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      current += ch;
    } else if (ch === ',' && !inDouble && !inSingle) {
      if (current.trim()) items.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) items.push(current.trim());
  return items;
}

function hasUnclosedBracket(valueStr: string): boolean {
  let depth = 0;
  let inDouble = false;
  let inSingle = false;
  let escaped = false;
  for (let i = 0; i < valueStr.length; i++) {
    const ch = valueStr[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && inDouble) {
      escaped = true;
      continue;
    }
    if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (!inDouble && !inSingle) {
      if (ch === '[') depth++;
      else if (ch === ']') depth--;
    }
  }
  return depth > 0;
}

export function parseToml(text: string): TomlDocument {
  const result: TomlDocument = {};
  let currentSection: TomlSection | null = null;
  const lines = String(text ?? '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');

  for (let i = 0; i < lines.length; i++) {
    const lineNumber = i + 1;
    const cleaned = stripInlineComment(lines[i]).trim();
    if (!cleaned) continue;

    if (cleaned.startsWith('[') && cleaned.endsWith(']')) {
      const sectionName = cleaned.slice(1, -1).trim();
      if (!/^[a-zA-Z0-9_.-]+$/.test(sectionName)) {
        throw new Error(`Linha ${lineNumber}: nome de seção TOML inválido "${sectionName}"`);
      }
      if (!result[sectionName]) result[sectionName] = {};
      currentSection = result[sectionName] as TomlSection;
      continue;
    }

    const eqIdx = cleaned.indexOf('=');
    if (eqIdx === -1) {
      throw new Error(`Linha ${lineNumber}: esperado "chave = valor", recebido "${cleaned}"`);
    }

    const key = cleaned.slice(0, eqIdx).trim();
    if (!/^[a-zA-Z0-9_-]+$/.test(key)) {
      throw new Error(`Linha ${lineNumber}: chave TOML inválida "${key}"`);
    }

    let rawVal = cleaned.slice(eqIdx + 1).trim();
    if (rawVal.startsWith('[')) {
      while (hasUnclosedBracket(rawVal) && i + 1 < lines.length) {
        i++;
        const nextLine = stripInlineComment(lines[i]).trim();
        if (nextLine) rawVal += ' ' + nextLine;
      }
      if (hasUnclosedBracket(rawVal) || !rawVal.endsWith(']')) {
        throw new Error(`Linha ${lineNumber}: array TOML não fechado para a chave "${key}"`);
      }
      const inner = rawVal.slice(1, -1).trim();
      const parsedItems = inner
        ? splitArrayItems(inner).map((item) => parseScalar(item, lineNumber))
        : [];
      const target = currentSection ?? result;
      target[key] = parsedItems;
    } else {
      const target = currentSection ?? result;
      target[key] = parseScalar(rawVal, lineNumber);
    }
  }

  return result;
}

function deepMerge<T extends Record<string, unknown>>(base: T, override: Record<string, unknown> | null | undefined): T {
  const out = structuredClone(base) as Record<string, unknown>;
  for (const [k, v] of Object.entries(override ?? {})) {
    if (
      v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      out[k] &&
      typeof out[k] === 'object' &&
      !Array.isArray(out[k])
    ) {
      out[k] = deepMerge(out[k] as Record<string, unknown>, v as Record<string, unknown>);
    } else {
      out[k] = structuredClone(v);
    }
  }
  return out as T;
}

export function loadProjectConfig(projectRoot: string): ProjectConfigResult {
  const configPath = join(projectRoot, '.specman', 'config.toml');
  const userConfigPath = join(projectRoot, '.specman', 'config.user.toml');

  let parsed: TomlDocument = {};
  const parseErrors: string[] = [];

  if (existsSync(configPath)) {
    try {
      parsed = parseToml(readFileSync(configPath, 'utf8'));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      parseErrors.push(`config.toml: ${msg}`);
    }
  }

  if (existsSync(userConfigPath)) {
    try {
      const userParsed = parseToml(readFileSync(userConfigPath, 'utf8'));
      parsed = deepMerge(parsed as Record<string, unknown>, userParsed as Record<string, unknown>) as TomlDocument;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      parseErrors.push(`config.user.toml: ${msg}`);
    }
  }

  const schemaCheck = parseErrors.length === 0
    ? validateAgainstSchema(parsed, 'config')
    : { valid: false, errors: parseErrors };

  const config = deepMerge(
    { enforcement: DEFAULT_ENFORCEMENT_CONFIG } as Record<string, unknown>,
    parsed as Record<string, unknown>
  ) as ProjectConfigResult['config'];

  return {
    config,
    raw: parsed,
    valid: parseErrors.length === 0 && schemaCheck.valid,
    errors: [...parseErrors, ...(parseErrors.length === 0 ? schemaCheck.errors : [])],
  };
}

function formatTomlScalar(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) {
    return `[${value.map((v) => formatTomlScalar(v)).join(', ')}]`;
  }
  throw new Error(`Tipo TOML não suportado para serialização: ${typeof value}`);
}

export function updateTomlKey(tomlText: string, section: string, key: string, value: unknown): string {
  const lines = String(tomlText ?? '').replace(/\r\n/g, '\n').split('\n');
  const formatted = formatTomlScalar(value);
  let inSection = false;
  let sectionFound = false;
  let sectionEndIdx = lines.length;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (/^\[[^\]]+\]$/.test(trimmed)) {
      if (inSection) {
        sectionEndIdx = i;
        inSection = false;
      }
      if (trimmed === `[${section}]`) {
        inSection = true;
        sectionFound = true;
      }
      continue;
    }
    if (inSection) {
      const match = lines[i].match(new RegExp(`^(\\s*${key}\\s*=\\s*)([^#\\n]*)(.*)$`));
      if (match) {
        const trailingComment = match[3] ? ` ${match[3].trim()}` : '';
        lines[i] = `${match[1]}${formatted}${trailingComment}`;
        return lines.join('\n');
      }
    }
  }

  if (sectionFound) {
    lines.splice(sectionEndIdx, 0, `${key} = ${formatted}`);
    return lines.join('\n');
  }

  const suffix = lines.length > 0 && lines[lines.length - 1] !== '' ? '\n' : '';
  return `${lines.join('\n')}${suffix}[${section}]\n${key} = ${formatted}\n`;
}
