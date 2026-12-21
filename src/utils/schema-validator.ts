import { readFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { normalizeGateMode } from '../installer/validator.js';
import { AGENT_REGISTRY } from '../agents/registry.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SCHEMAS_DIR = resolve(__dirname, '..', '..', 'schemas');

export const CURRENT_SCHEMA_VERSION = '2.4';

export interface JsonSchemaNode {
  type?: string | string[];
  enum?: unknown[];
  minLength?: number;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  items?: JsonSchemaNode;
  required?: string[];
  properties?: Record<string, JsonSchemaNode>;
  additionalProperties?: boolean | JsonSchemaNode;
}

export interface SchemaValidationResult {
  valid: boolean;
  errors: string[];
}

export interface MigrateStateResult {
  state: Record<string, unknown>;
  migrationsApplied: string[];
}

const schemaCache = new Map<string, JsonSchemaNode>();

export function loadSchema(name: string): JsonSchemaNode {
  if (schemaCache.has(name)) return schemaCache.get(name)!;
  const fileName = name.endsWith('.schema.json') ? name : `${name}.schema.json`;
  const raw = readFileSync(join(SCHEMAS_DIR, fileName), 'utf8');
  const parsed = JSON.parse(raw) as JsonSchemaNode;
  schemaCache.set(name, parsed);
  return parsed;
}

function getJsonType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
}

function matchesType(value: unknown, expected: string | string[]): boolean {
  const actual = getJsonType(value);
  if (Array.isArray(expected)) {
    return expected.some((t) => matchesType(value, t));
  }
  if (expected === 'number') return actual === 'number' || actual === 'integer';
  return actual === expected;
}

function validateNode(value: unknown, schema: JsonSchemaNode | undefined, path: string, errors: string[]): void {
  if (!schema || typeof schema !== 'object') return;

  if (schema.type !== undefined && !matchesType(value, schema.type)) {
    const expected = Array.isArray(schema.type) ? schema.type.join(' | ') : schema.type;
    errors.push(`${path}: tipo inválido (recebido ${getJsonType(value)}, esperado ${expected})`);
    return;
  }

  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${path}: valor inválido "${String(value)}" (permitidos: ${schema.enum.join(', ')})`);
  }

  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push(`${path}: string muito curta (mínimo ${schema.minLength} caractere(s))`);
    }
    if (schema.pattern !== undefined) {
      const re = new RegExp(schema.pattern);
      if (!re.test(value)) {
        errors.push(`${path}: valor "${value}" não corresponde ao padrão ${schema.pattern}`);
      }
    }
  }

  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push(`${path}: valor ${value} menor que o mínimo permitido (${schema.minimum})`);
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      errors.push(`${path}: valor ${value} maior que o máximo permitido (${schema.maximum})`);
    }
  }

  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`${path}: array deve conter ao menos ${schema.minItems} item(ns)`);
    }
    if (schema.items) {
      for (let i = 0; i < value.length; i++) {
        validateNode(value[i], schema.items, `${path}[${i}]`, errors);
      }
    }
  }

  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) {
        if (!(key in obj) || obj[key] === undefined) {
          errors.push(`${path}.${key}: campo obrigatório ausente`);
        }
      }
    }
    if (schema.properties) {
      for (const [key, propSchema] of Object.entries(schema.properties)) {
        if (key in obj && obj[key] !== undefined) {
          validateNode(obj[key], propSchema, `${path}.${key}`, errors);
        }
      }
    }
    if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
      const known = new Set(Object.keys(schema.properties ?? {}));
      for (const [key, val] of Object.entries(obj)) {
        if (known.has(key) || val === undefined) continue;
        validateNode(val, schema.additionalProperties, `${path}.${key}`, errors);
      }
    }
  }
}

export function validateAgainstSchema(
  data: unknown,
  schemaNameOrObj: string | JsonSchemaNode
): SchemaValidationResult {
  const schema = typeof schemaNameOrObj === 'string' ? loadSchema(schemaNameOrObj) : schemaNameOrObj;
  const errors: string[] = [];
  validateNode(data, schema, '$', errors);
  return { valid: errors.length === 0, errors };
}

export function migrateState(
  rawState: unknown,
  targetPackageVersion: string | null = null
): MigrateStateResult {
  if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
    throw new Error('state.json inválido: esperado um objeto JSON.');
  }

  const migrated = structuredClone(rawState) as Record<string, unknown>;
  const migrationsApplied: string[] = [];

  if (!migrated.schema_version) {
    migrated.schema_version = CURRENT_SCHEMA_VERSION;
    migrationsApplied.push(`schema_version -> ${CURRENT_SCHEMA_VERSION}`);
  }

  if (migrated.gate_mode && !['task', 'autopilot'].includes(String(migrated.gate_mode))) {
    const normalized = normalizeGateMode(String(migrated.gate_mode)) ?? 'task';
    migrationsApplied.push(`gate_mode "${String(migrated.gate_mode)}" -> "${normalized}"`);
    migrated.gate_mode = normalized;
  }
  if (!migrated.gate_mode) {
    migrated.gate_mode = 'task';
    migrationsApplied.push('gate_mode default -> "task"');
  }

  if (!migrated.git_strategy || !['story', 'epic', 'current'].includes(String(migrated.git_strategy))) {
    const prev = migrated.git_strategy;
    migrated.git_strategy = 'story';
    if (prev) migrationsApplied.push(`git_strategy "${String(prev)}" -> "story"`);
  }

  if (!migrated.output_folder) {
    migrated.output_folder = '.specman';
    migrationsApplied.push('output_folder default -> ".specman"');
  }

  if (!migrated.tracker || typeof migrated.tracker !== 'object') {
    migrated.tracker = { provider: 'auto', board_id: '', project_key: '' };
  }
  if (!Array.isArray(migrated.mcps)) migrated.mcps = [];
  if (!Array.isArray(migrated.paused_demands)) migrated.paused_demands = [];
  if (!Array.isArray(migrated.engines)) migrated.engines = [];
  if (!migrated.mode || !['control', 'learn'].includes(String(migrated.mode))) {
    const prevMode = migrated.mode;
    const rawStr = String(prevMode ?? '').trim().toLowerCase();
    const nextMode = rawStr === 'learn' ? 'learn' : 'control';
    if (rawStr === 'autopilot') migrated.gate_mode = 'autopilot';
    if (rawStr === 'lite') migrated.track = 'lite';
    migrated.mode = nextMode;
    if (prevMode) migrationsApplied.push(`mode "${String(prevMode)}" -> "${nextMode}"`);
    else migrationsApplied.push('mode default -> "control"');
  }

  if (!Array.isArray(migrated.agents)) {
    migrated.agents = [];
  } else {
    const currentAgentIds = new Set(AGENT_REGISTRY.map((a) => a.id));
    const kept: string[] = [];
    const seenAgents = new Set<string>();
    for (const agentId of migrated.agents) {
      if (typeof agentId === 'string' && currentAgentIds.has(agentId) && !seenAgents.has(agentId)) {
        seenAgents.add(agentId);
        kept.push(agentId);
      }
    }
    const removedAgents = migrated.agents.length - kept.length;
    migrated.agents = kept;
    if (removedAgents > 0) {
      migrationsApplied.push(`agentes legados/desconhecidos removidos: ${removedAgents}`);
    }
  }
  if (!Array.isArray(migrated.created_files)) migrated.created_files = [];
  if (!Array.isArray(migrated.merged_files)) migrated.merged_files = [];
  if (!migrated.checkpoints || typeof migrated.checkpoints !== 'object') migrated.checkpoints = {};
  if (!('active_demand' in migrated)) migrated.active_demand = null;
  if (typeof migrated.project_excavated !== 'boolean') migrated.project_excavated = false;

  if (targetPackageVersion) {
    migrated.version = targetPackageVersion;
  } else if (!migrated.version) {
    migrated.version = '0.0.0';
  }

  if (migrated.schema_version !== CURRENT_SCHEMA_VERSION) {
    migrationsApplied.push(`schema_version "${String(migrated.schema_version)}" -> "${CURRENT_SCHEMA_VERSION}"`);
    migrated.schema_version = CURRENT_SCHEMA_VERSION;
  }

  return { state: migrated, migrationsApplied };
}
