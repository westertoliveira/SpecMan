import { createHash } from 'crypto';
import { readFileSync, existsSync, statSync } from 'fs';
import { join } from 'path';
import { readJsonSafe, writeJsonAtomic } from '../utils/json-safe.js';

export type FilesManifest = Record<string, string>;
export type ManifestFileStatus = 'missing' | 'intact' | 'modified';

export function hashFile(filePath: string): string | null {
  if (!existsSync(filePath)) return null;
  if (statSync(filePath).isDirectory()) return null;
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

export function buildManifest(projectRoot: string, relPaths: string[]): FilesManifest {
  const manifest: FilesManifest = {};
  for (const relPath of relPaths) {
    const normalized = relPath.replace(/\\/g, '/');
    const absPath = join(projectRoot, normalized);
    const hash = hashFile(absPath);
    if (hash) manifest[normalized] = hash;
  }
  return manifest;
}

export function saveManifest(projectRoot: string, manifest: FilesManifest): void {
  const manifestPath = join(projectRoot, '.specman', '_config', 'files-manifest.json');
  writeJsonAtomic(manifestPath, manifest);
}

export function loadManifest(projectRoot: string): FilesManifest {
  const manifestPath = join(projectRoot, '.specman', '_config', 'files-manifest.json');
  if (!existsSync(manifestPath)) return {};
  try {
    return readJsonSafe<FilesManifest>(manifestPath);
  } catch {
    return {};
  }
}

export function fileStatus(projectRoot: string, relPath: string, originalHash: string): ManifestFileStatus {
  const absPath = join(projectRoot, relPath);
  const current = hashFile(absPath);
  if (!current) return 'missing';
  return current === originalHash ? 'intact' : 'modified';
}
