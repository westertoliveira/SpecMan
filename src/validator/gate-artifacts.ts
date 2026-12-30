import { createHash } from 'crypto';
import { existsSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';
import { hashFile } from '../installer/manifest.js';
import { resolveDemandDir, resolveDemandRelativePath } from '../utils/demand-paths.js';

export interface GateArtifactInfo {
  artifact_path: string;
  artifact_sha256: string;
}

export interface GateArtifactOptions {
  cycle?: number;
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
  gateName: string,
  options: GateArtifactOptions = {}
): GateArtifactInfo | null {
  if (gateName === 'intent') {
    return (
      hashSingleArtifact(projectRoot, outputFolder, demandId, 'intent.md') ??
      hashSingleArtifact(projectRoot, outputFolder, demandId, 'PRD.md')
    );
  }
  if (gateName === 'requirements') return hashSingleArtifact(projectRoot, outputFolder, demandId, 'requirements.md');
  if (gateName === 'design_brief') {
    const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
    const relDir = resolveDemandRelativePath(projectRoot, outputFolder, demandId);
    const uiDir = join(demandDir, 'ui');
    if (!existsSync(uiDir)) return null;
    const briefs = readdirSync(uiDir)
      .filter((f) => f.endsWith('-brief.md'))
      .map((f) => join(uiDir, f));
    const combined = combineFileHashes(relativeFileHashes(projectRoot, briefs));
    if (!combined) return null;
    return {
      artifact_path: `${relDir}/ui/*-brief.md`,
      artifact_sha256: combined,
    };
  }
  if (gateName === 'plan') return hashPlanArtifacts(projectRoot, outputFolder, demandId);
  if (gateName === 'design') return hashDesignArtifacts(projectRoot, outputFolder, demandId);
  if (gateName === 'spec') {
    const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
    const relDir = resolveDemandRelativePath(projectRoot, outputFolder, demandId);
    const requirements = join(demandDir, 'requirements.md');
    const design = join(demandDir, 'design.md');
    if (!existsSync(requirements) || !existsSync(design)) return null;
    const files: string[] = [requirements, design];
    for (const dir of [join(demandDir, 'ui'), join(demandDir, 'security')]) {
      if (existsSync(dir)) collectFiles(dir, files);
    }
    const combined = combineFileHashes(relativeFileHashes(projectRoot, files));
    return combined
      ? { artifact_path: `${relDir}/{requirements,design}.md`, artifact_sha256: combined }
      : null;
  }
  if (gateName === 'discovery_brief') {
    const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
    const relDir = resolveDemandRelativePath(projectRoot, outputFolder, demandId);
    const brief = join(demandDir, 'discovery', 'brief.md');
    const plan = join(demandDir, 'discovery', 'validation-plan.md');
    if (!existsSync(brief) || !existsSync(plan)) return null;
    const combined = combineFileHashes(relativeFileHashes(projectRoot, [brief, plan]));
    return combined
      ? { artifact_path: `${relDir}/discovery/{brief,validation-plan}.md`, artifact_sha256: combined }
      : null;
  }
  if (gateName === 'discovery_review') {
    const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
    const relDir = resolveDemandRelativePath(projectRoot, outputFolder, demandId);
    const cyclesRoot = join(demandDir, 'discovery', 'cycles');
    if (!existsSync(cyclesRoot)) return null;
    const cycles = readdirSync(cyclesRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && /^\d+$/.test(entry.name))
      .map((entry) => ({ name: entry.name, number: Number(entry.name) }))
      .sort((a, b) => a.number - b.number);
    const selected = options.cycle != null
      ? cycles.find((cycle) => cycle.number === options.cycle)
      : cycles[cycles.length - 1];
    if (!selected) return null;
    const files: string[] = [];
    collectFiles(join(cyclesRoot, selected.name), files);
    const combined = combineFileHashes(relativeFileHashes(projectRoot, files));
    return combined
      ? {
          artifact_path: `${relDir}/discovery/cycles/${selected.name}`,
          artifact_sha256: combined,
        }
      : null;
  }
  if (gateName === 'product_plan') {
    return hashSingleArtifact(projectRoot, outputFolder, demandId, 'discovery/product-plan.md');
  }
  if (gateName === 'deploy') {
    const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
    const relDir = resolveDemandRelativePath(projectRoot, outputFolder, demandId);
    const files = [join(demandDir, 'release-report.md'), join(demandDir, 'delivery-summary.md')].filter((f) =>
      existsSync(f)
    );
    if (files.length === 0) return null;
    if (files.length === 1 && files[0].endsWith('release-report.md')) {
      return hashSingleArtifact(projectRoot, outputFolder, demandId, 'release-report.md');
    }
    const combined = combineFileHashes(relativeFileHashes(projectRoot, files));
    return combined
      ? { artifact_path: `${relDir}/{release-report,delivery-summary}.md`, artifact_sha256: combined }
      : null;
  }
  return null;
}

export function currentArtifactShaForGate(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  gateName: string,
  options: GateArtifactOptions = {}
): string | null {
  const info = resolveArtifactForGate(projectRoot, outputFolder, demandId, gateName, options);
  return info?.artifact_sha256 ?? null;
}
