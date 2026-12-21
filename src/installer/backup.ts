import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
} from 'fs';
import { dirname, join } from 'path';
import { randomBytes } from 'crypto';
import { readJsonSafe, writeJsonAtomic } from '../utils/json-safe.js';

const BACKUPS_REL_DIR = join('.specman', '.backups');

export interface BackupManifest {
  id: string;
  reason: string;
  version: string;
  created_at: string;
  had_specman_before: boolean;
  snapshotted_files: string[];
  created_paths: string[];
}

export interface BackupSummary {
  id: string;
  reason: string;
  version: string;
  created_at: string;
  snapshotted_count: number;
  created_count: number;
}

export interface CreateBackupResult {
  id: string;
  dir: string;
  manifestPath: string;
  snapshotted: string[];
}

export interface RestoreBackupResult {
  ok: true;
  id: string;
  reason: string;
  restoredFiles: string[];
  removedFiles: string[];
}

function normalizeRel(p: string): string {
  return String(p ?? '').replace(/\\/g, '/').replace(/^\.\//, '');
}

function makeBackupId(reason = 'install'): string {
  const iso = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z').replace('T', '-');
  const suffix = randomBytes(2).toString('hex');
  return `${iso}-${reason}-${suffix}`;
}

export function createBackup(
  projectRoot: string,
  candidatePaths: string[] = [],
  { reason = 'install', version = '' }: { reason?: string; version?: string } = {}
): CreateBackupResult {
  const id = makeBackupId(reason);
  const backupsRoot = join(projectRoot, BACKUPS_REL_DIR);
  const backupDir = join(backupsRoot, id);
  const filesDir = join(backupDir, 'files');

  mkdirSync(filesDir, { recursive: true });

  const uniquePaths = [...new Set(candidatePaths.map(normalizeRel).filter(Boolean))];
  const snapshotted: string[] = [];
  const hadSpecmanBefore = existsSync(join(projectRoot, '.specman', 'state.json'));

  for (const relPath of uniquePaths) {
    const absPath = join(projectRoot, relPath);
    if (!existsSync(absPath)) continue;
    try {
      const st = statSync(absPath);
      if (!st.isFile()) continue;
      const dest = join(filesDir, relPath);
      mkdirSync(dirname(dest), { recursive: true });
      cpSync(absPath, dest);
      snapshotted.push(relPath);
    } catch { /* ignore unreadable */ }
  }

  const manifest: BackupManifest = {
    id,
    reason,
    version,
    created_at: new Date().toISOString(),
    had_specman_before: hadSpecmanBefore,
    snapshotted_files: snapshotted,
    created_paths: [],
  };

  const manifestPath = join(backupDir, 'backup-manifest.json');
  writeJsonAtomic(manifestPath, manifest);

  return { id, dir: backupDir, manifestPath, snapshotted };
}

export function finalizeBackup(manifestPath: string, createdPaths: string[] = []): void {
  if (!existsSync(manifestPath)) return;
  const manifest = readJsonSafe<BackupManifest>(manifestPath);
  const snapSet = new Set(manifest.snapshotted_files ?? []);
  manifest.created_paths = [
    ...new Set(
      createdPaths
        .map(normalizeRel)
        .filter((p) => p && !snapSet.has(p) && !p.startsWith('.specman/.backups/'))
    ),
  ];
  writeJsonAtomic(manifestPath, manifest);
}

export function listBackups(projectRoot: string): BackupSummary[] {
  const backupsRoot = join(projectRoot, BACKUPS_REL_DIR);
  if (!existsSync(backupsRoot)) return [];
  const items: BackupSummary[] = [];
  for (const entry of readdirSync(backupsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const manifestPath = join(backupsRoot, entry.name, 'backup-manifest.json');
    if (!existsSync(manifestPath)) continue;
    try {
      const m = readJsonSafe<BackupManifest>(manifestPath);
      items.push({
        id: m.id ?? entry.name,
        reason: m.reason ?? 'install',
        version: m.version ?? '',
        created_at: m.created_at ?? '',
        snapshotted_count: (m.snapshotted_files ?? []).length,
        created_count: (m.created_paths ?? []).length,
      });
    } catch { /* ignore broken */ }
  }
  return items.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

function removeEmptyParents(absFile: string, stopAt: string): void {
  let parent = dirname(absFile);
  while (parent !== stopAt && parent.startsWith(stopAt) && existsSync(parent)) {
    try {
      if (readdirSync(parent).length > 0) break;
      rmSync(parent, { recursive: true, force: true });
      parent = dirname(parent);
    } catch {
      break;
    }
  }
}

export function restoreBackup(projectRoot: string, backupId: string | null = null): RestoreBackupResult {
  const backups = listBackups(projectRoot);
  if (backups.length === 0) {
    throw new Error('Nenhum backup encontrado em .specman/.backups/.');
  }
  const chosen = backupId
    ? backups.find((b) => b.id === backupId)
    : backups[0];

  if (!chosen) {
    throw new Error(`Backup "${backupId}" não encontrado. Disponíveis: ${backups.map((b) => b.id).join(', ')}`);
  }

  const backupDir = join(projectRoot, BACKUPS_REL_DIR, chosen.id);
  const manifest = readJsonSafe<BackupManifest>(join(backupDir, 'backup-manifest.json'));
  const filesDir = join(backupDir, 'files');

  const restoredFiles: string[] = [];
  const removedFiles: string[] = [];

  const createdPaths = [...(manifest.created_paths ?? [])].sort((a, b) => b.length - a.length);
  for (const relPath of createdPaths) {
    if (relPath.startsWith('.specman/.backups')) continue;
    const absPath = join(projectRoot, relPath);
    if (!existsSync(absPath)) continue;
    try {
      rmSync(absPath, { recursive: true, force: true });
      removedFiles.push(relPath);
      removeEmptyParents(absPath, projectRoot);
    } catch { /* ignore */ }
  }

  for (const relPath of manifest.snapshotted_files ?? []) {
    const src = join(filesDir, relPath);
    const dest = join(projectRoot, relPath);
    if (!existsSync(src)) continue;
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(src, dest);
    restoredFiles.push(relPath);
  }

  if (!manifest.had_specman_before) {
    const sddDir = join(projectRoot, '.specman');
    if (existsSync(sddDir)) {
      rmSync(sddDir, { recursive: true, force: true });
    }
  }

  return {
    ok: true,
    id: chosen.id,
    reason: manifest.reason,
    restoredFiles,
    removedFiles,
  };
}
