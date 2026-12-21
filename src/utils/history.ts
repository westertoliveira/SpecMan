import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';

const HISTORY_HEADER = `# Histórico de Demandas — SpecMan

| # | Data | ID | Trilha | Tipo | Demanda | Branch / PR | Card | Status |
| :---: | :--- | :--- | :---: | :---: | :--- | :--- | :--- | :---: |
`;

export interface HistoryEntryInput {
  seq?: number;
  date?: string;
  demandId?: string;
  track?: string;
  demandType?: string;
  title?: string;
  branch?: string;
  pr?: string;
  card?: string;
  status?: string;
}

export function ensureHistoryFile(historyPath: string): void {
  if (!existsSync(historyPath)) {
    mkdirSync(dirname(historyPath), { recursive: true });
    writeFileSync(historyPath, HISTORY_HEADER, 'utf8');
  }
}

export function getNextHistorySeq(
  projectRoot: string,
  outputFolder = '.specman',
  currentStateSeq = 0
): number {
  let maxSeq = Number(currentStateSeq) || 0;

  const specsDir = join(projectRoot, outputFolder, 'specs');
  if (existsSync(specsDir)) {
    for (const entry of readdirSync(specsDir)) {
      const m = entry.match(/^(\d{3,})-/);
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
  }

  const historyPath = join(projectRoot, outputFolder, 'HISTORY.md');
  if (existsSync(historyPath)) {
    const content = readFileSync(historyPath, 'utf8');
    const matches = content.matchAll(/\|\s*\*\*#(\d{3,})\*\*\s*\|/g);
    for (const m of matches) {
      maxSeq = Math.max(maxSeq, Number(m[1]));
    }
  }

  return maxSeq + 1;
}

export function formatSeq(seq: number | string): string {
  return String(seq).padStart(3, '0');
}

export function appendHistoryEntry(
  projectRoot: string,
  outputFolder = '.specman',
  entry: HistoryEntryInput = {}
): string {
  const historyPath = join(projectRoot, outputFolder, 'HISTORY.md');
  ensureHistoryFile(historyPath);

  const seqLabel = `**#${formatSeq(entry.seq || 1)}**`;
  const dateStr = entry.date || new Date().toISOString().slice(0, 10);
  const safeTitle = String(entry.title || entry.demandId || '')
    .replace(/\|/g, '/')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);
  const branchCell = entry.pr ? `\`${entry.branch}\` · ${entry.pr}` : `\`${entry.branch || '-'}\``;
  const cardCell = entry.card ? `\`${entry.card}\`` : '—';
  const statusCell = entry.status || '🔄 `em andamento`';

  const row = `| ${seqLabel} | ${dateStr} | \`${entry.demandId}\` | \`${entry.track}\` | \`${entry.demandType}\` | ${safeTitle} | ${branchCell} | ${cardCell} | ${statusCell} |\n`;
  const existing = readFileSync(historyPath, 'utf8');
  writeFileSync(historyPath, `${existing}${row}`, 'utf8');
  return historyPath;
}
