import { readFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { normalizeGateMode } from '../installer/validator.js';
import { AGENT_REGISTRY } from '../agents/registry.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SCHEMAS_DIR = resolve(__dirname, '..', '..', 'schemas');

export const CURRENT_SCHEMA_VERSION = '2.4';

const schemaCache = new Map();

export function loadSchema(name) {
  if (schemaCache.has(name)) return schemaCache.get(name);
  const fileName = name.endsWith('.schema.json') ? name : `${name}.schema.json`;
  const raw = readFileSync(join(SCHEMAS_DIR, fileName), 'utf8');
  const parsed = JSON.parse(raw);
  schemaCache.set(name, parsed);
  return parsed;
}

function getJsonType(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
}

function matchesType(value, expected) {
  const actual = getJsonType(value);
  if (Array.isArray(expected)) {
    return expected.some((t) => matchesType(value, t));
  }
  if (expected === 'number') return actual === 'number' || actual === 'integer';
  return actual === expected;
}

function validateNode(value, schema, path, errors) {
  if (!schema || typeof schema !== 'object') return;

  if (schema.type !== undefined && !matchesType(value, schema.type)) {
    const expected = Array.isArray(schema.type) ? schema.type.join(' | ') : schema.type;
    errors.push(`${path}: tipo inválido (recebido ${getJsonType(value)}, esperado ${expected})`);
    return;
  }

  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${path}: valor inválido "${value}" (permitidos: ${schema.enum.join(', ')})`);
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
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) {
        if (!(key in value) || value[key] === undefined) {
          errors.push(`${path}.${key}: campo obrigatório ausente`);
        }
      }
    }
    if (schema.properties) {
      for (const [key, propSchema] of Object.entries(schema.properties)) {
        if (key in value && value[key] !== undefined) {
          validateNode(value[key], propSchema, `${path}.${key}`, errors);
        }
      }
    }
    if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
      const known = new Set(Object.keys(schema.properties ?? {}));
      for (const [key, val] of Object.entries(value)) {
        if (known.has(key) || val === undefined) continue;
        validateNode(val, schema.additionalProperties, `${path}.${key}`, errors);
      }
    }
  }
}

export function validateAgainstSchema(data, schemaNameOrObj) {
  const schema = typeof schemaNameOrObj === 'string' ? loadSchema(schemaNameOrObj) : schemaNameOrObj;
  const errors = [];
  validateNode(data, schema, '$', errors);
  return { valid: errors.length === 0, errors };
}

export function migrateState(rawState, targetPackageVersion = null) {
  if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
    throw new Error('state.json inválido: esperado um objeto JSON.');
  }

  const migrated = structuredClone(rawState);
  const migrationsApplied = [];

  if (!migrated.schema_version) {
    migrated.schema_version = CURRENT_SCHEMA_VERSION;
    migrationsApplied.push(`schema_version -> ${CURRENT_SCHEMA_VERSION}`);
  }

  if (migrated.gate_mode && !['task', 'autopilot'].includes(migrated.gate_mode)) {
    const normalized = normalizeGateMode(migrated.gate_mode) ?? 'task';
    migrationsApplied.push(`gate_mode "${migrated.gate_mode}" -> "${normalized}"`);
    migrated.gate_mode = normalized;
  }
  if (!migrated.gate_mode) {
    migrated.gate_mode = 'task';
    migrationsApplied.push('gate_mode default -> "task"');
  }

  if (!migrated.git_strategy || !['story', 'epic', 'current'].includes(migrated.git_strategy)) {
    const prev = migrated.git_strategy;
    migrated.git_strategy = 'story';
    if (prev) migrationsApplied.push(`git_strategy "${prev}" -> "story"`);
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
  if (!migrated.mode || !['control', 'learn'].includes(migrated.mode)) {
    const prevMode = migrated.mode;
    migrated.mode = 'control';
    if (prevMode) migrationsApplied.push(`mode "${prevMode}" -> "control"`);
    else migrationsApplied.push('mode default -> "control"');
  }

  if (!Array.isArray(migrated.agents)) {
    migrated.agents = [];
  } else {
    const currentAgentIds = new Set(AGENT_REGISTRY.map((a) => a.id));
    const kept = [];
    const seenAgents = new Set();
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
    migrationsApplied.push(`schema_version "${migrated.schema_version}" -> "${CURRENT_SCHEMA_VERSION}"`);
    migrated.schema_version = CURRENT_SCHEMA_VERSION;
  }

  return { state: migrated, migrationsApplied };
}
