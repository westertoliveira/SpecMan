import { createHash } from 'crypto';
import { existsSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';
import { hashFile } from '../installer/manifest.js';
import { resolveDemandDir, resolveDemandRelativePath } from '../utils/demand-paths.js';

export interface GateArtifactInfo {
  artifact_path: string;
  artifact_sha256: string;
}

function combineFileHashes(entries: Array<[string, string | null]>): string | null {
  const lines = entries
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([file, hash]) => `${file}:${hash}`)
    .sort();
  if (lines.length === 0) return null;
  return createHash('sha256').update(lines.join('|')).digest('hex');
}

function collectFiles(dir: string, acc: string[]): void {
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

function relativeFileHashes(projectRoot: string, files: string[]): Array<[string, string | null]> {
  return files.map((abs) => [
    relative(projectRoot, abs).replace(/\\/g, '/'),
    hashFile(abs),
  ]);
}

export function hashPlanArtifacts(
  projectRoot: string,
  outputFolder: string,
  demandId: string
): GateArtifactInfo | null {
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const rel = `${resolveDemandRelativePath(projectRoot, outputFolder, demandId)}/tasks.md`;
  const hTasks = hashFile(join(demandDir, 'tasks.md'));
  const hBacklog = hashFile(join(demandDir, 'backlog.json'));
  const hAddenda = hashFile(join(demandDir, 'addenda', 'index.json'));
  if (hTasks && hBacklog) {
    const combined = hAddenda ? `${hTasks}:${hBacklog}:${hAddenda}` : `${hTasks}:${hBacklog}`;
    return {
      artifact_path: rel,
      artifact_sha256: createHash('sha256').update(combined).digest('hex'),
    };
  }
  return hTasks ? { artifact_path: rel, artifact_sha256: hTasks } : null;
}

export function hashDesignArtifacts(
  projectRoot: string,
  outputFolder: string,
  demandId: string
): GateArtifactInfo | null {
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const relDir = resolveDemandRelativePath(projectRoot, outputFolder, demandId);
  const roots = [
    join(projectRoot, outputFolder, 'design-system'),
    join(demandDir, 'ux'),
    join(demandDir, 'ui'),
    join(demandDir, 'prototypes'),
  ];
  const files: string[] = [];
  for (const root of roots) collectFiles(root, files);
  const combined = combineFileHashes(relativeFileHashes(projectRoot, files));
  if (!combined) return null;
  return {
    artifact_path: `${outputFolder}/design-system, ${relDir}/{ux,ui,prototypes}`,
    artifact_sha256: combined,
  };
}

export function hashSingleArtifact(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  relativePath: string
): GateArtifactInfo | null {
  const abs = join(resolveDemandDir(projectRoot, outputFolder, demandId), relativePath);
  const hash = hashFile(abs);
  if (!hash) return null;
  return {
    artifact_path: `${resolveDemandRelativePath(projectRoot, outputFolder, demandId)}/${relativePath}`,
    artifact_sha256: hash,
  };
}

export function resolveArtifactForGate(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  gateName: string
): GateArtifactInfo | null {
  if (gateName === 'requirements') return hashSingleArtifact(projectRoot, outputFolder, demandId, 'requirements.md');
  if (gateName === 'plan') return hashPlanArtifacts(projectRoot, outputFolder, demandId);
  if (gateName === 'design') return hashDesignArtifacts(projectRoot, outputFolder, demandId);
  if (gateName === 'deploy') return hashSingleArtifact(projectRoot, outputFolder, demandId, 'release-report.md');
  return null;
}

export function currentArtifactShaForGate(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  gateName: string
): string | null {
  const info = resolveArtifactForGate(projectRoot, outputFolder, demandId, gateName);
  return info?.artifact_sha256 ?? null;
}
