import { createHash } from 'crypto';

export interface ParsedAddendum {
  frontmatter: Record<string, string | number | boolean | null | string[]>;
  body: string;
  sections: Map<string, string>;
  raw: string;
}

export function normalizeMarkdownForHash(content: string): string {
  return String(content || '')
    .replace(/\r\n/g, '\n')
    .replace(/^approved_sha256:.*$/m, 'approved_sha256: null')
    .replace(/[ \t]+$/gm, '')
    .trim();
}

export function computeAddendumHash(content: string): string {
  return createHash('sha256')
    .update(normalizeMarkdownForHash(content))
    .digest('hex');
}

function parseScalar(raw: string): string | number | boolean | null | string[] {
  const val = raw.trim();
  if (val === 'null' || val === '~' || val === '') return null;
  if (val === 'true') return true;
  if (val === 'false') return false;
  if (/^-?\d+$/.test(val)) return Number(val);
  if (val.startsWith('[') && val.endsWith(']')) {
    const inner = val.slice(1, -1).trim();
    if (!inner) return [];
    return inner
      .split(',')
      .map((item) => item.trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean);
  }
  return val.replace(/^["']|["']$/g, '');
}

function formatScalar(val: string | number | boolean | null | string[] | undefined): string {
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'boolean' || typeof val === 'number') return String(val);
  if (Array.isArray(val)) {
    if (val.length === 0) return '[]';
    return `[${val.map((v) => JSON.stringify(String(v))).join(', ')}]`;
  }
  return JSON.stringify(String(val));
}

export function parseFrontmatter(content: string): {
  frontmatter: Record<string, string | number | boolean | null | string[]>;
  body: string;
} {
  const normalized = String(content || '').replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    return { frontmatter: {}, body: normalized };
  }
  const frontmatter: Record<string, string | number | boolean | null | string[]> = {};
  for (const line of match[1].split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;
    const key = trimmed.slice(0, colonIdx).trim();
    const rawVal = trimmed.slice(colonIdx + 1);
    frontmatter[key] = parseScalar(rawVal);
  }
  return { frontmatter, body: match[2] };
}

export function serializeFrontmatter(
  frontmatter: Record<string, string | number | boolean | null | string[] | undefined>,
  body: string
): string {
  const lines = Object.entries(frontmatter).map(([k, v]) => `${k}: ${formatScalar(v)}`);
  return `---\n${lines.join('\n')}\n---\n${body.replace(/^\n+/, '\n')}`;
}

export function parseSections(body: string): Map<string, string> {
  const sections = new Map<string, string>();
  const lines = String(body || '').replace(/\r\n/g, '\n').split('\n');
  let currentTitle: string | null = null;
  let buffer: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^##\s+(.+?)\s*$/);
    if (headingMatch) {
      if (currentTitle !== null) {
        sections.set(currentTitle, buffer.join('\n').trim());
      }
      currentTitle = headingMatch[1].trim();
      buffer = [];
    } else if (currentTitle !== null) {
      buffer.push(line);
    }
  }
  if (currentTitle !== null) {
    sections.set(currentTitle, buffer.join('\n').trim());
  }
  return sections;
}

export function parseAddendum(content: string): ParsedAddendum {
  const { frontmatter, body } = parseFrontmatter(content);
  const sections = parseSections(body);
  return { frontmatter, body, sections, raw: content };
}

export function countSectionBullets(sectionContent: string | undefined): string[] {
  if (!sectionContent) return [];
  const cleaned = sectionContent.replace(/<!--[\s\S]*?-->/g, '');
  const bullets: string[] = [];
  for (const line of cleaned.split('\n')) {
    const m = line.match(/^\s*-\s+(.+)$/);
    if (!m) continue;
    const text = m[1].trim();
    if (!text) continue;
    // Ignore template placeholder bullets
    if (/^\*\(.*\)\*$/.test(text)) continue;
    if (/^N\/A\b/i.test(text)) continue;
    bullets.push(text);
  }
  return bullets;
}

export function replaceSectionContent(body: string, sectionTitle: string, newContent: string): string {
  const normalized = body.replace(/\r\n/g, '\n');
  const escaped = sectionTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(##\\s+${escaped}\\s*\\n)([\\s\\S]*?)(?=\\n##\\s+|$)`);
  if (!regex.test(normalized)) {
    return `${normalized.trimEnd()}\n\n## ${sectionTitle}\n${newContent.trim()}\n`;
  }
  return normalized.replace(regex, `$1${newContent.trim()}\n`);
}

export function appendBulletToSection(body: string, sectionTitle: string, bulletLine: string): string {
  const sections = parseSections(body);
  const current = sections.get(sectionTitle) ?? '';
  const cleanedLines = current
    .split('\n')
    .filter((line) => {
      const m = line.match(/^\s*-\s+\*\(.*\)\*\s*$/);
      return !m;
    });
  const next = [...cleanedLines.filter((l) => l.trim().length > 0 || cleanedLines.length > 1), `- ${bulletLine}`].join('\n');
  return replaceSectionContent(body, sectionTitle, next);
}

export function hasMixedProposalInApprovedSection(approvedSection: string | undefined): boolean {
  if (!approvedSection) return false;
  const bullets = countSectionBullets(approvedSection);
  return bullets.some((b) => /\b(proposta|sugest[aã]o|talvez|a confirmar|pendente|rascunho|\[proposta\])\b/i.test(b));
}

export function hasBlockingPendingDecision(pendingSection: string | undefined): boolean {
  if (!pendingSection) return false;
  const bullets = countSectionBullets(pendingSection);
  return bullets.some((b) => /\b(bloqueante|blocking|\[bloqueante\])\b/i.test(b));
}
