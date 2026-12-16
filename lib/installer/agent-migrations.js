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

// Mapeia agentes aposentados (v2 -> v3: 24 -> 10 agentes, sem Factory/business/cto)
export const RETIRED_AGENT_ID_MAP = {
  'specman-escavador': 'specman-arquiteto',
  'specman-techlead': 'specman',
  'specman-scribber': 'specman',
  'specman-help': 'specman',
  'specman-ux-design': 'specman-designer',
  'specman-ui-design': 'specman-designer',
  'specman-db-specialist': 'specman-dev-senior-backend',
  'specman-debugger': 'specman-dev-senior-backend',
  'specman-release': 'specman-ops',
  'specman-ci': 'specman-qa',
  'specman-security': 'specman-reviewer',
  'specman-factory': 'specman-arquiteto',
  'specman-market': 'specman-arquiteto',
  'specman-po-product': 'specman-arquiteto',
  'specman-cto': 'specman-arquiteto',
  speclearn: 'specman-mentor',
};

export const LEGACY_AGENT_ID_MAP = {
  'sdd-escavador': 'specman-arquiteto',
  'sdd-arquiteto': 'specman-arquiteto',
  'sdd-planner': 'specman-planner',
  'sdd-scribber': 'specman',
  'sdd-coordinator': 'specman',
  'specman-coordinator': 'specman',
  'sdd-ux-design': 'specman-designer',
  'sdd-ui-design': 'specman-designer',
  'sdd-db-specialist': 'specman-dev-senior-backend',
  'sdd-dev-senior-backend': 'specman-dev-senior-backend',
  'sdd-dev-senior-frontend': 'specman-dev-senior-frontend',
  'sdd-qa': 'specman-qa',
  'sdd-ci': 'specman-qa',
  'sdd-reviewer': 'specman-reviewer',
  ...RETIRED_AGENT_ID_MAP,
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
          const destSubRel =
            subRel === 'SKILL.md' && existsSync(join(newAbs, 'SKILL.md'))
              ? `references/migrated-${oldId}.md`
              : subRel;
          const toRel = `${dir}/${newId}/${destSubRel}`.replace(/\\/g, '/');
          migratedCustomFiles.push({ from: fromRel, to: toRel });

          if (!dryRun) {
            const srcFile = join(oldAbs, subRel);
            const destFile = join(newAbs, destSubRel);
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
