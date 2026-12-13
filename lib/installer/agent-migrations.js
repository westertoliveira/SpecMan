import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'fs';
import { dirname, join } from 'path';
import { fileStatus } from './manifest.js';

export const LEGACY_AGENT_ID_MAP = {
  'sdd-escavador': 'specman-escavador',
  'sdd-arquiteto': 'specman-arquiteto',
  'sdd-planner': 'specman-planner',
  'sdd-scribber': 'specman-scribber',
  'sdd-coordinator': 'specman-techlead',
  'specman-coordinator': 'specman-techlead',
  'sdd-ux-design': 'specman-ux-design',
  'sdd-ui-design': 'specman-ui-design',
  'sdd-db-specialist': 'specman-db-specialist',
  'sdd-dev-senior-backend': 'specman-dev-senior-backend',
  'sdd-dev-senior-frontend': 'specman-dev-senior-frontend',
  'sdd-qa': 'specman-qa',
  'sdd-ci': 'specman-ci',
  'sdd-reviewer': 'specman-reviewer',
};

export function migrateLegacyAgentIds(agentIds = []) {
  const renamed = [];
  const next = [];
  const seen = new Set();
  for (const id of agentIds) {
    const mapped = LEGACY_AGENT_ID_MAP[id] ?? id;
    if (mapped !== id) renamed.push({ from: id, to: mapped });
    if (!seen.has(mapped)) {
      seen.add(mapped);
      next.push(mapped);
    }
  }
  return { agents: next, renamed };
}

function listFilesRecursive(dirPath, prefix = '') {
  if (!existsSync(dirPath)) return [];
  const results = [];
  for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(full, rel));
    } else {
      results.push(rel);
    }
  }
  return results;
}

function rewriteLegacySkillFrontmatter(content, oldId, newId) {
  return content
    .replace(new RegExp(`^name:\\s*${oldId}\\s*$`, 'm'), `name: ${newId}`)
    .replace(new RegExp(`\\b${oldId}\\b`, 'g'), newId);
}

/**
 * Migra diretórios legados `sdd-*` -> `specman-*` em todos os harnesses instalados.
 * - Arquivos intactos: a pasta legada é removida para o Writer instalar a nova `specman-*`.
 * - Arquivos modificados pelo usuário (via manifesto SHA-256): copiados/migrados para
 *   `<skillsDir>/<newId>/` preservando as customizações, e a pasta legada é removida para
 *   evitar skills duplicadas no harness.
 */
export function migrateLegacyAgentSkills(projectRoot, engines = [], manifest = {}, { dryRun = false } = {}) {
  const migratedDirs = [];
  const migratedCustomFiles = [];
  const skippedManifestKeys = new Set();
  const seenSkillDirs = new Set();

  for (const engine of engines) {
    const dirs = [engine.skillsDir];
    if (engine.universalSkillsDir && engine.universalSkillsDir !== engine.skillsDir) {
      dirs.push(engine.universalSkillsDir);
    }

    for (const dir of dirs) {
      if (!dir || seenSkillDirs.has(dir)) continue;
      seenSkillDirs.add(dir);

      for (const [oldId, newId] of Object.entries(LEGACY_AGENT_ID_MAP)) {
        const oldAbs = join(projectRoot, dir, oldId);
        if (!existsSync(oldAbs)) continue;

        const newAbs = join(projectRoot, dir, newId);
        const relFiles = listFilesRecursive(oldAbs);
        const customFiles = [];

        for (const subRel of relFiles) {
          const manifestKey = `${dir}/${oldId}/${subRel}`.replace(/\\/g, '/');
          skippedManifestKeys.add(manifestKey);
          const originalHash = manifest[manifestKey];
          if (originalHash) {
            const st = fileStatus(projectRoot, manifestKey, originalHash);
            if (st === 'modified') customFiles.push(subRel);
          }
        }

        migratedDirs.push({
          from: `${dir}/${oldId}`.replace(/\\/g, '/'),
          to: `${dir}/${newId}`.replace(/\\/g, '/'),
          hadCustomizations: customFiles.length > 0,
        });

        for (const subRel of customFiles) {
          const fromRel = `${dir}/${oldId}/${subRel}`.replace(/\\/g, '/');
          const toRel = `${dir}/${newId}/${subRel}`.replace(/\\/g, '/');
          migratedCustomFiles.push({ from: fromRel, to: toRel });

          if (!dryRun) {
            const srcFile = join(oldAbs, subRel);
            const destFile = join(newAbs, subRel);
            mkdirSync(dirname(destFile), { recursive: true });
            if (subRel === 'SKILL.md') {
              const raw = readFileSync(srcFile, 'utf8');
              writeFileSync(destFile, rewriteLegacySkillFrontmatter(raw, oldId, newId), 'utf8');
            } else {
              cpSync(srcFile, destFile);
            }
          }
        }

        if (!dryRun) {
          rmSync(oldAbs, { recursive: true, force: true });
        }
      }
    }
  }

  return {
    migratedDirs,
    migratedCustomFiles,
    removedLegacyManifestKeys: [...skippedManifestKeys],
  };
}
