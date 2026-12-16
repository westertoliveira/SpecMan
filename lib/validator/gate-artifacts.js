import { createHash } from 'crypto';
import { existsSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';
import { hashFile } from '../installer/manifest.js';

function combineFileHashes(entries) {
  const lines = entries
    .filter(([, hash]) => Boolean(hash))
    .map(([file, hash]) => `${file}:${hash}`)
    .sort();
  if (lines.length === 0) return null;
  return createHash('sha256').update(lines.join('|')).digest('hex');
}

function collectFiles(dir, acc) {
  if (!existsSync(dir)) return;
  const stat = statSync(dir);
  if (stat.isFile()) {
    acc.push(dir);
    return;
  }
  if (!stat.isDirectory()) return;
  for (const entry of readdirSync(dir)) {
    collectFiles(join(dir, entry), acc);
  }
}

function relativeFileHashes(projectRoot, files) {
  return files.map((abs) => [
    relative(projectRoot, abs).replace(/\\/g, '/'),
    hashFile(abs),
  ]);
}

export function hashBusinessArtifacts(projectRoot, outputFolder, demandId) {
  const demandDir = join(projectRoot, outputFolder, 'specs', demandId);
  const rel = `${outputFolder}/specs/${demandId}/business-case.md`;
  const h1 = hashFile(join(demandDir, 'business-case.md'));
  const h2 = hashFile(join(demandDir, 'evidence.md'));
  if (h1 && h2) {
    return {
      artifact_path: rel,
      artifact_sha256: createHash('sha256').update(`${h1}:${h2}`).digest('hex'),
    };
  }
  return h1 ? { artifact_path: rel, artifact_sha256: h1 } : null;
}

export function hashPlanArtifacts(projectRoot, outputFolder, demandId) {
  const demandDir = join(projectRoot, outputFolder, 'specs', demandId);
  const rel = `${outputFolder}/specs/${demandId}/tasks.md`;
  const hTasks = hashFile(join(demandDir, 'tasks.md'));
  const hBacklog = hashFile(join(demandDir, 'backlog.json'));
  if (hTasks && hBacklog) {
    return {
      artifact_path: rel,
      artifact_sha256: createHash('sha256').update(`${hTasks}:${hBacklog}`).digest('hex'),
    };
  }
  return hTasks ? { artifact_path: rel, artifact_sha256: hTasks } : null;
}

export function hashDesignArtifacts(projectRoot, outputFolder, demandId) {
  const roots = [
    join(projectRoot, outputFolder, 'design-system'),
    join(projectRoot, outputFolder, 'specs', demandId, 'ux'),
    join(projectRoot, outputFolder, 'specs', demandId, 'ui'),
    join(projectRoot, outputFolder, 'specs', demandId, 'prototypes'),
  ];
  const files = [];
  for (const root of roots) collectFiles(root, files);
  const combined = combineFileHashes(relativeFileHashes(projectRoot, files));
  if (!combined) return null;
  return {
    artifact_path: `${outputFolder}/design-system, ${outputFolder}/specs/${demandId}/{ux,ui,prototypes}`,
    artifact_sha256: combined,
  };
}

export function hashSingleArtifact(projectRoot, outputFolder, demandId, relativePath) {
  const abs = join(projectRoot, outputFolder, 'specs', demandId, relativePath);
  const hash = hashFile(abs);
  if (!hash) return null;
  return {
    artifact_path: `${outputFolder}/specs/${demandId}/${relativePath}`,
    artifact_sha256: hash,
  };
}

export function resolveArtifactForGate(projectRoot, outputFolder, demandId, gateName) {
  if (gateName === 'business') return hashBusinessArtifacts(projectRoot, outputFolder, demandId);
  if (gateName === 'cto') return hashSingleArtifact(projectRoot, outputFolder, demandId, 'cto-blueprint.md');
  if (gateName === 'requirements') return hashSingleArtifact(projectRoot, outputFolder, demandId, 'requirements.md');
  if (gateName === 'plan') return hashPlanArtifacts(projectRoot, outputFolder, demandId);
  if (gateName === 'design') return hashDesignArtifacts(projectRoot, outputFolder, demandId);
  if (gateName === 'deploy') return hashSingleArtifact(projectRoot, outputFolder, demandId, 'release-report.md');
  return null;
}

export function currentArtifactShaForGate(projectRoot, outputFolder, demandId, gateName) {
  const info = resolveArtifactForGate(projectRoot, outputFolder, demandId, gateName);
  return info?.artifact_sha256 ?? null;
}
