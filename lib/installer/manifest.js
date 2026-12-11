import { createHash } from 'crypto';
import { readFileSync, existsSync, statSync } from 'fs';
import { join } from 'path';
import { readJsonSafe, writeJsonAtomic } from '../utils/json-safe.js';

export function hashFile(filePath) {
  if (!existsSync(filePath)) return null;
  if (statSync(filePath).isDirectory()) return null;
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

export function buildManifest(projectRoot, relPaths) {
  const manifest = {};
  for (const relPath of relPaths) {
    const normalized = relPath.replace(/\\/g, '/');
    const absPath = join(projectRoot, normalized);
    const hash = hashFile(absPath);
    if (hash) manifest[normalized] = hash;
  }
  return manifest;
}

export function saveManifest(projectRoot, manifest) {
  const manifestPath = join(projectRoot, '.sdd-flow', '_config', 'files-manifest.json');
  writeJsonAtomic(manifestPath, manifest);
}

export function loadManifest(projectRoot) {
  const manifestPath = join(projectRoot, '.sdd-flow', '_config', 'files-manifest.json');
  if (!existsSync(manifestPath)) return {};
  try {
    return readJsonSafe(manifestPath);
  } catch {
    return {};
  }
}

export function fileStatus(projectRoot, relPath, originalHash) {
  const absPath = join(projectRoot, relPath);
  const current = hashFile(absPath);
  if (!current) return 'missing';
  return current === originalHash ? 'intact' : 'modified';
}
