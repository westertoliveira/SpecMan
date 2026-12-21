import { existsSync } from 'fs';
import { join } from 'path';
import { readJsonSafe } from '../utils/json-safe.js';

export interface WorkspaceTheme {
  source: string;
  name: string;
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentSoft: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  fontBody: string;
  fontMono: string;
  radius: string;
}

const DEFAULT_THEME: WorkspaceTheme = {
  source: 'specman-default',
  name: 'SpecMan Adaptive',
  bg: '#0b1020',
  surface: '#121931',
  surfaceAlt: '#182242',
  border: '#25325b',
  text: '#edf2ff',
  muted: '#9aa8cf',
  accent: '#6c8cff',
  accentSoft: 'rgba(108, 140, 255, 0.16)',
  success: '#34d399',
  warning: '#fbbf24',
  danger: '#f87171',
  info: '#38bdf8',
  fontBody: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  fontMono: 'ui-monospace, "Cascadia Code", "Fira Code", Consolas, monospace',
  radius: '12px',
};

function str(val: unknown, fallback: string): string {
  return typeof val === 'string' && val.trim() ? val.trim() : fallback;
}

export function resolveWorkspaceTheme(
  projectRoot: string,
  outputFolder: string,
  demandId: string
): WorkspaceTheme {
  const candidates = [
    join(projectRoot, outputFolder, 'specs', demandId, 'ui', 'tokens.json'),
    join(projectRoot, outputFolder, 'design-system', 'tokens.json'),
  ];

  for (const fp of candidates) {
    if (!existsSync(fp)) continue;
    try {
      const raw = readJsonSafe<Record<string, unknown>>(fp);
      const colors = (raw.colors ?? raw.color ?? raw) as Record<string, unknown>;
      const fonts = (raw.typography ?? raw.fonts ?? {}) as Record<string, unknown>;
      return {
        ...DEFAULT_THEME,
        source: fp.replace(projectRoot, '').replace(/^[\\/]/, '').replace(/\\/g, '/'),
        name: str(raw.name, DEFAULT_THEME.name),
        bg: str(colors.bg ?? colors.background, DEFAULT_THEME.bg),
        surface: str(colors.surface ?? colors.card, DEFAULT_THEME.surface),
        surfaceAlt: str(colors.surfaceAlt ?? colors.surface_alt, DEFAULT_THEME.surfaceAlt),
        border: str(colors.border, DEFAULT_THEME.border),
        text: str(colors.text ?? colors.foreground, DEFAULT_THEME.text),
        muted: str(colors.muted ?? colors.textMuted, DEFAULT_THEME.muted),
        accent: str(colors.accent ?? colors.primary, DEFAULT_THEME.accent),
        accentSoft: str(colors.accentSoft, DEFAULT_THEME.accentSoft),
        success: str(colors.success, DEFAULT_THEME.success),
        warning: str(colors.warning, DEFAULT_THEME.warning),
        danger: str(colors.danger ?? colors.error, DEFAULT_THEME.danger),
        info: str(colors.info, DEFAULT_THEME.info),
        fontBody: str(fonts.body ?? fonts.sans, DEFAULT_THEME.fontBody),
        fontMono: str(fonts.mono, DEFAULT_THEME.fontMono),
        radius: str(raw.radius, DEFAULT_THEME.radius),
      };
    } catch {
      // Fallback safely to default theme
    }
  }

  return DEFAULT_THEME;
}
