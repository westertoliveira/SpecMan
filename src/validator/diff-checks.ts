import { createHash } from 'crypto';
import { existsSync, readFileSync, statSync } from 'fs';
import { basename, join } from 'path';
import { execFileSync } from 'child_process';
import { validateAgainstSchema } from '../utils/schema-validator.js';
import { currentArtifactShaForGate } from './gate-artifacts.js';
import { checkArchitectureBoundaries } from './architecture-checks.js';
import type { GateLogEntry, TaskItem } from '../types/specman.js';
import type { EnforcementConfig } from '../utils/config-loader.js';
import { GATE_BY_NAME, GATE_DEFINITIONS } from '../workflow/definitions.js';
import type { GateName } from '../workflow/types.js';

export interface ChangedFileItem {
  file: string;
  status: string;
  added?: number;
  removed?: number;
  addedLines?: string[];
  removedLines?: string[];
}

export interface TaskWithConfigs extends Partial<TaskItem> {
  id: string;
  config_files?: string[];
  declared_configs?: string[];
}

export function normalizePath(p: unknown): string {
  return String(p ?? '').replace(/\\/g, '/').replace(/^\.\//, '');
}

export function matchesGlob(filePath: string, rawPattern: string): boolean {
  const file = normalizePath(filePath);
  const pattern = normalizePath(rawPattern);
  if (!pattern) return false;

  if (!pattern.includes('*') && !pattern.includes('?')) {
    if (pattern.endsWith('/')) return file.startsWith(pattern);
    return file === pattern || file.startsWith(`${pattern}/`);
  }

  let regexStr = '^';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '*') {
      if (pattern[i + 1] === '*') {
        if (pattern[i + 2] === '/') {
          regexStr += '(?:.*/)?';
          i += 2;
        } else {
          regexStr += '.*';
          i += 1;
        }
      } else {
        regexStr += '[^/]*';
      }
    } else if (ch === '?') {
      regexStr += '[^/]';
    } else if ('.+^$()|[]{}\\'.includes(ch)) {
      regexStr += `\\${ch}`;
    } else {
      regexStr += ch;
    }
  }
  regexStr += '$';

  return new RegExp(regexStr).test(file);
}

export function readGatesLog(gatesLogPath: string): { entries: GateLogEntry[]; errors: string[] } {
  if (!existsSync(gatesLogPath)) {
    return { entries: [], errors: [] };
  }
  const entries: GateLogEntry[] = [];
  const errors: string[] = [];
  const lines = readFileSync(gatesLogPath, 'utf8')
    .replace(/^\uFEFF/, '')
    .split('\n');

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    try {
      const entry = JSON.parse(trimmed) as GateLogEntry;
      const check = validateAgainstSchema(entry, 'gates-log');
      if (!check.valid) {
        errors.push(`gates-log.jsonl:${i + 1}: ${check.errors.join('; ')}`);
      } else {
        entries.push(entry);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`gates-log.jsonl:${i + 1}: JSON inválido (${msg})`);
    }
  }
  return { entries, errors };
}

export function hasGateApproval(
  gatesLog: GateLogEntry[],
  gateName: string,
  target: string | null = null
): boolean {
  for (let i = gatesLog.length - 1; i >= 0; i--) {
    const entry = gatesLog[i];
    if (entry.gate !== gateName) continue;
    if (entry.decision !== 'approved' && entry.decision !== 'waived') continue;
    if (!target || !Array.isArray(entry.scope) || entry.scope.length === 0) {
      return true;
    }
    const normalizedTarget = normalizePath(target);
    if (entry.scope.some((sc) => sc === target || matchesGlob(normalizedTarget, sc))) {
      return true;
    }
  }
  return false;
}

export function verifyGatesLogIntegrity(
  gatesLog: GateLogEntry[],
  projectRoot: string,
  outputFolder = '.specman',
  demandId: string | null = null
): { ok: boolean; errors: string[]; invalidatedGates: string[] } {
  const errors: string[] = [];
  const invalidatedGates: string[] = [];

  for (let i = 0; i < gatesLog.length; i++) {
    const entry = gatesLog[i];
    if (entry.entry_hash) {
      const expectedPrev = i === 0 ? 'genesis' : (gatesLog[i - 1].entry_hash || 'genesis');
      if (entry.prev_hash && entry.prev_hash !== expectedPrev) {
        errors.push(`gates-log.jsonl:${i + 1}: cadeia de hash quebrada (prev_hash divergente no gate "${entry.gate}").`);
      }
      const { entry_hash: givenHash, ...withoutHash } = entry;
      const canonical = JSON.stringify(withoutHash, Object.keys(withoutHash).sort());
      const expectedHash = createHash('sha256').update(canonical).digest('hex');
      if (givenHash !== expectedHash) {
        errors.push(`gates-log.jsonl:${i + 1}: entry_hash inválido no gate "${entry.gate}" (possível adulteração manual).`);
      }
    }
    const definition = entry.gate in GATE_BY_NAME ? GATE_BY_NAME[entry.gate as GateName] : undefined;
    if (
      definition?.human &&
      entry.gate_policy_version != null &&
      entry.gate_policy_version >= 1 &&
      (entry.decision === 'approved' || entry.decision === 'waived') &&
      entry.interactive_confirmed !== true
    ) {
      errors.push(
        `gates-log.jsonl:${i + 1}: gate humano "${entry.gate}" sem confirmação humana registrada (interactive_confirmed).`
      );
    }
  }

  if (demandId) {
    const artifactGates = GATE_DEFINITIONS
      .filter((gate) => gate.artifact !== null && gate.name !== 'policy')
      .map((gate) => gate.name);
    const latestByContext = new Map<string, GateLogEntry>();
    for (const entry of gatesLog) {
      if (!artifactGates.includes(entry.gate as GateName)) continue;
      if (entry.decision !== 'approved' && entry.decision !== 'waived') continue;
      if (!entry.artifact_sha256) continue;
      const key = `${entry.gate}:${entry.cycle ?? ''}`;
      latestByContext.set(key, entry);
    }
    for (const latest of latestByContext.values()) {
      const currentSha = currentArtifactShaForGate(
        projectRoot,
        outputFolder,
        demandId,
        latest.gate,
        { cycle: latest.cycle }
      );
      if (!currentSha || currentSha !== latest.artifact_sha256) {
        if (!invalidatedGates.includes(latest.gate)) invalidatedGates.push(latest.gate);
        const cycleLabel = latest.cycle != null ? ` (ciclo ${latest.cycle})` : '';
        errors.push(
          `Gate "${latest.gate}"${cycleLabel} invalidado: o artefato foi modificado após a aprovação humana (SHA-256 divergente). Aprove novamente com "npx @wester.toliveira/spec-man gate approve ${latest.gate}".`
        );
      }
    }
  }

  return { ok: errors.length === 0, errors, invalidatedGates };
}

export const PROTECTED_POLICY_GLOBS = [
  '.specman/config.toml',
  'action.yml',
  'schemas/**',
  '.github/workflows/**',
  'CODEOWNERS',
  '.github/CODEOWNERS',
];

const CONFIG_RUNTIME_WHITELIST = [
  /^active\s*=\s*"(control|learn|supervised|autopilot)"$/,
  /^execution_level\s*=\s*"(task|autopilot)"$/,
  /^autonomy\s*=\s*"(supervised|checkpoint|autopilot)"$/,
  /^default_stack\s*=\s*"[^"]*"$/,
  /^deploy_target\s*=\s*"[^"]*"$/,
  /^provider\s*=\s*"[^"]*"$/,
  /^show_intro\s*=\s*(true|false)$/,
];

export function isAllowedConfigRuntimeChange(item: ChangedFileItem): boolean {
  const lines = [
    ...(item.addedLines ?? []),
    ...(item.removedLines ?? []),
  ]
    .map((line) => String(line).trim())
    .filter(Boolean);
  if (lines.length === 0) return false;
  return lines.every((line) => CONFIG_RUNTIME_WHITELIST.some((re) => re.test(line)));
}

export function checkProtectedPolicyFiles(
  changedFiles: ChangedFileItem[],
  { gatesLog = [], outputFolder = '.specman' }: { gatesLog?: GateLogEntry[]; outputFolder?: string } = {}
): { ok: boolean; errors: string[]; protectedTouched: string[] } {
  const errors: string[] = [];
  const protectedTouched: string[] = [];
  const kbPrefix = `${normalizePath(outputFolder).replace(/\/$/, '')}/knowledge/`;
  const kbProposalsPrefix = `${kbPrefix}proposals/`;

  for (const item of changedFiles) {
    const f = normalizePath(item.file);

    if (f.startsWith(kbPrefix) && !f.startsWith(kbProposalsPrefix) && f.endsWith('.md') && item.status !== 'A') {
      if (!hasGateApproval(gatesLog, 'kb_update', f)) {
        protectedTouched.push(f);
        errors.push(
          `Pilar da Base de Conhecimento alterado diretamente sem aprovação humana ("kb_update"): ${f} — use "npx @wester.toliveira/spec-man kb propose" + "npx @wester.toliveira/spec-man kb approve".`
        );
      }
      continue;
    }

    const isProtected = PROTECTED_POLICY_GLOBS.some((g) => matchesGlob(f, g));
    if (!isProtected) continue;

    if (f === '.specman/config.toml' && isAllowedConfigRuntimeChange(item)) {
      continue;
    }

    if (!hasGateApproval(gatesLog, 'policy', f)) {
      protectedTouched.push(f);
      errors.push(
        `Arquivo de política/trava corporativa alterado sem gate "policy" aprovado: ${f}`
      );
    }
  }

  return { ok: errors.length === 0, errors, protectedTouched };
}

export function parseUnifiedDiffAddedLines(diffText: string): Map<string, string[]> {
  const byFile = new Map<string, string[]>();
  let currentFile: string | null = null;
  const lines = String(diffText ?? '').replace(/\r\n/g, '\n').split('\n');

  for (const line of lines) {
    if (line.startsWith('+++ b/')) {
      currentFile = normalizePath(line.slice(6).trim());
      if (!byFile.has(currentFile)) byFile.set(currentFile, []);
      continue;
    }
    if (line.startsWith('+++ /dev/null')) {
      currentFile = null;
      continue;
    }
    if (!currentFile) continue;
    if (line.startsWith('+') && !line.startsWith('+++')) {
      byFile.get(currentFile)!.push(line.slice(1));
    }
  }
  return byFile;
}

export function parseUnifiedDiffRemovedLines(diffText: string): Map<string, string[]> {
  const byFile = new Map<string, string[]>();
  let oldFile: string | null = null;
  let currentFile: string | null = null;
  const lines = String(diffText ?? '').replace(/\r\n/g, '\n').split('\n');

  for (const line of lines) {
    if (line.startsWith('--- a/')) {
      oldFile = normalizePath(line.slice(6).trim());
      continue;
    }
    if (line.startsWith('--- /dev/null')) {
      oldFile = null;
      continue;
    }
    if (line.startsWith('+++ b/')) {
      currentFile = normalizePath(line.slice(6).trim());
      if (!byFile.has(currentFile)) byFile.set(currentFile, []);
      continue;
    }
    if (line.startsWith('+++ /dev/null')) {
      currentFile = oldFile;
      if (currentFile && !byFile.has(currentFile)) byFile.set(currentFile, []);
      continue;
    }
    if (!currentFile) continue;
    if (line.startsWith('-') && !line.startsWith('---')) {
      byFile.get(currentFile)!.push(line.slice(1));
    }
  }
  return byFile;
}

function runGit(projectRoot: string, gitArgs: string[]): string {
  return execFileSync('git', gitArgs, {
    cwd: projectRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 20 * 1024 * 1024,
  });
}

function hasHeadCommit(projectRoot: string): boolean {
  try {
    runGit(projectRoot, ['rev-parse', '--verify', 'HEAD']);
    return true;
  } catch {
    return false;
  }
}

export function collectChangedFiles(
  projectRoot: string,
  { base = null }: { base?: string | null } = {}
): { files: ChangedFileItem[]; error: string | null } {
  try {
    let rangeArgs: string[];
    let includeUntracked = false;

    if (base) {
      try {
        runGit(projectRoot, ['merge-base', base, 'HEAD']);
        rangeArgs = [`${base}...HEAD`];
      } catch {
        rangeArgs = [`${base}..HEAD`];
      }
    } else if (hasHeadCommit(projectRoot)) {
      rangeArgs = ['HEAD'];
      includeUntracked = true;
    } else {
      rangeArgs = ['--cached'];
      includeUntracked = true;
    }

    const nameStatusOut = runGit(projectRoot, ['diff', '--name-status', ...rangeArgs]);
    const numstatOut = runGit(projectRoot, ['diff', '--numstat', ...rangeArgs]);
    const diffOut = runGit(projectRoot, ['diff', '-U0', ...rangeArgs]);

    const addedLinesMap = parseUnifiedDiffAddedLines(diffOut);
    const removedLinesMap = parseUnifiedDiffRemovedLines(diffOut);
    const numstatMap = new Map<string, { added: number; removed: number }>();
    for (const line of numstatOut.split('\n').filter(Boolean)) {
      const parts = line.split('\t');
      if (parts.length < 3) continue;
      const added = parts[0] === '-' ? 0 : Number.parseInt(parts[0], 10) || 0;
      const removed = parts[1] === '-' ? 0 : Number.parseInt(parts[1], 10) || 0;
      const file = normalizePath(parts[parts.length - 1]);
      numstatMap.set(file, { added, removed });
    }

    const filesMap = new Map<string, ChangedFileItem>();
    for (const line of nameStatusOut.split('\n').filter(Boolean)) {
      const parts = line.split('\t');
      if (parts.length < 2) continue;
      const rawStatus = parts[0].trim();
      const status = rawStatus[0];
      const file = normalizePath(parts[parts.length - 1]);
      const stats = numstatMap.get(file) ?? { added: 0, removed: 0 };
      filesMap.set(file, {
        file,
        status,
        added: stats.added,
        removed: stats.removed,
        addedLines: addedLinesMap.get(file) ?? [],
        removedLines: removedLinesMap.get(file) ?? [],
      });
    }

    if (includeUntracked) {
      const untrackedOut = runGit(projectRoot, ['ls-files', '--others', '--exclude-standard']);
      for (const rawFile of untrackedOut.split('\n').filter(Boolean)) {
        const file = normalizePath(rawFile);
        if (filesMap.has(file)) continue;
        const abs = join(projectRoot, file);
        let addedLines: string[] = [];
        try {
          const st = statSync(abs);
          if (st.isFile() && st.size <= 512 * 1024) {
            const buf = readFileSync(abs);
            if (!buf.includes(0)) {
              addedLines = buf.toString('utf8').replace(/\r\n/g, '\n').split('\n');
            }
          }
        } catch { /* ignore */ }
        filesMap.set(file, {
          file,
          status: 'A',
          added: addedLines.length,
          removed: 0,
          addedLines,
        });
      }
    }

    return { files: [...filesMap.values()], error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message.split('\n')[0] : 'erro git';
    return {
      files: [],
      error: `Não foi possível coletar git diff neste diretório (${msg || 'erro git'}).`,
    };
  }
}

export function isMetaPath(filePath: string, outputFolder = '.specman'): boolean {
  const f = normalizePath(filePath);
  const outPrefix = `${normalizePath(outputFolder).replace(/\/$/, '')}/`;
  return (
    f.startsWith(outPrefix) ||
    f.startsWith('.specman/') ||
    f.startsWith('.agents/skills/') ||
    f.startsWith('.claude/skills/') ||
    f.startsWith('.gemini/skills/') ||
    f.startsWith('.opencode/skills/') ||
    f.startsWith('.kiro/skills/')
  );
}

const LOCKFILE_BASENAMES = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'Cargo.lock',
  'poetry.lock',
  'go.sum',
  'composer.lock',
  'Gemfile.lock',
]);

function isLockfile(filePath: string): boolean {
  const norm = normalizePath(filePath);
  const base = norm.split('/').pop() || '';
  return LOCKFILE_BASENAMES.has(base);
}

function extractCodeStem(filePath: string): string {
  const norm = normalizePath(filePath);
  const base = norm.split('/').pop() || '';
  return base
    .replace(/\.(?:test|spec)\.[^.]+$/i, '')
    .replace(/(?:Test|Spec)\.[^.]+$/i, '')
    .replace(/\.[^.]+$/, '')
    .toLowerCase();
}

function isTestFilePath(filePath: string): boolean {
  const norm = normalizePath(filePath);
  return (
    /(?:^|\/)(?:tests?|__tests__|spec)\//i.test(norm) ||
    /\.(?:test|spec)\.[^.]+$/i.test(norm) ||
    /(?:Test|Spec)\.[^.]+$/i.test(norm)
  );
}

function isTestForScope(filePath: string, scopes: string[]): boolean {
  if (!isTestFilePath(filePath)) return false;
  const testStem = extractCodeStem(filePath);
  if (testStem.length < 2) return false;

  for (const sc of scopes) {
    const clean = normalizePath(sc).replace(/\/\*+$/, '');
    const scStem = extractCodeStem(clean);
    if (scStem.length >= 2 && !scStem.includes('*') && scStem === testStem) {
      return true;
    }
    const parts = clean.split('/').filter((p) => p && !p.includes('*'));
    const dirHint = parts.length > 0 ? parts[parts.length - 1].toLowerCase() : '';
    if (clean.includes('*') && dirHint.length >= 3 && normalizePath(filePath).toLowerCase().includes(`/${dirHint}/`)) {
      return true;
    }
  }
  return false;
}

export function checkFilesScope(
  changedFiles: ChangedFileItem[],
  {
    tasks = [],
    taskId = null,
    outputFolder = '.specman',
    strictScope = true,
    gatesLog = [],
    approvedDeps = [],
    declaredConfigs = [],
  }: {
    tasks?: TaskWithConfigs[];
    taskId?: string | null;
    outputFolder?: string;
    strictScope?: boolean;
    gatesLog?: GateLogEntry[];
    approvedDeps?: string[];
    declaredConfigs?: string[];
  } = {}
): {
  ok: boolean;
  errors: string[];
  warnings: string[];
  outOfScope: string[];
  valveAllowed: Array<{ file: string; reason: string }>;
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const targetTasks = taskId
    ? tasks.filter((t) => String(t.id).toLowerCase() === String(taskId).toLowerCase())
    : tasks;

  if (taskId && targetTasks.length === 0) {
    errors.push(`Task "${taskId}" não encontrada no backlog.json.`);
    return { ok: false, errors, warnings, outOfScope: [], valveAllowed: [] };
  }

  const scopes = targetTasks
    .flatMap((t) => t.files_scope ?? [])
    .map((s) => normalizePath(s))
    .filter(Boolean);

  if (scopes.length === 0) {
    return { ok: true, errors, warnings, outOfScope: [], valveAllowed: [] };
  }

  const configGlobs = [
    ...declaredConfigs,
    ...targetTasks.flatMap((t) => t.config_files ?? t.declared_configs ?? []),
  ]
    .map((s) => normalizePath(s))
    .filter(Boolean);

  const hasDependencyApproval =
    approvedDeps.length > 0 ||
    gatesLog.some(
      (e) => e.gate === 'dependency_approval' && (e.decision === 'approved' || e.decision === 'waived')
    );

  const outOfScope: string[] = [];
  const valveAllowed: Array<{ file: string; reason: string }> = [];
  for (const item of changedFiles) {
    if (isMetaPath(item.file, outputFolder)) continue;
    const inScope = scopes.some((sc) => matchesGlob(item.file, sc));
    if (inScope) continue;

    if (isTestForScope(item.file, scopes)) {
      valveAllowed.push({ file: item.file, reason: 'test_for_scope' });
      continue;
    }
    if (hasDependencyApproval && isLockfile(item.file)) {
      valveAllowed.push({ file: item.file, reason: 'approved_dependency_lockfile' });
      continue;
    }
    if (configGlobs.some((cfg) => matchesGlob(item.file, cfg))) {
      valveAllowed.push({ file: item.file, reason: 'declared_plan_config' });
      continue;
    }

    outOfScope.push(item.file);
    const msg = taskId
      ? `Arquivo alterado fora do files_scope da task ${taskId}: ${item.file}`
      : `Arquivo alterado fora do files_scope planejado: ${item.file}`;
    if (strictScope) errors.push(msg);
    else warnings.push(msg);
  }

  return { ok: errors.length === 0, errors, warnings, outOfScope, valveAllowed };
}

const SENSITIVE_FILE_PATTERNS = [
  /(^|\/)\.env(\.[^/]+)?$/i,
  /\.(pem|key|p12|pfx|jks|keystore)$/i,
  /(^|\/)(id_rsa|id_ed25519|id_dsa|\.npmrc|\.pypirc)$/i,
];

const ALLOWED_ENV_SUFFIX = /\.(example|sample|template|dist|test)$/i;

const SECRET_LINE_RULES: Array<{ name: string; regex: RegExp; checkPlaceholder?: boolean }> = [
  { name: 'AWS Access Key', regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { name: 'GitHub Token', regex: /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|gho_[A-Za-z0-9]{20,})\b/ },
  { name: 'Slack Token', regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/ },
  { name: 'Stripe Live Key', regex: /\b(?:sk|rk)_live_[0-9A-Za-z]{16,}\b/ },
  { name: 'Google API Key', regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'Private Key Block', regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/ },
  {
    name: 'Hardcoded Credential',
    regex: /\b(?:password|passwd|secret|api_?key|access_?token|private_?key|client_?secret)\b\s*[:=]\s*["']([^"'\s]{10,})["']/i,
    checkPlaceholder: true,
  },
];

const PLACEHOLDER_REGEX = /(example|changeme|your[_-]|dummy|fake|placeholder|replace[_-]?me|xxxx|\*{4,}|\$\{[^}]+\}|<[^>]+>|test[-_]?secret)/i;

export function checkSecretsInDiff(
  changedFiles: ChangedFileItem[],
  { blockSecrets = true }: { blockSecrets?: boolean } = {}
): { ok: boolean; errors: string[]; warnings: string[]; findings: Array<{ file: string; rule: string }> } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const findings: Array<{ file: string; rule: string }> = [];

  for (const item of changedFiles) {
    if (item.status === 'D') continue;
    const f = normalizePath(item.file);

    const isSensitiveFile =
      SENSITIVE_FILE_PATTERNS.some((re) => re.test(f)) &&
      !ALLOWED_ENV_SUFFIX.test(f);

    if (isSensitiveFile) {
      const finding = { file: f, rule: 'Sensitive File' };
      findings.push(finding);
      const msg = `Arquivo sensível detectado no diff (não deve ser versionado): ${f}`;
      if (blockSecrets) errors.push(msg);
      else warnings.push(msg);
      continue;
    }

    for (const line of item.addedLines ?? []) {
      for (const rule of SECRET_LINE_RULES) {
        const match = line.match(rule.regex);
        if (!match) continue;
        if (rule.checkPlaceholder) {
          const val = match[1] ?? match[0];
          if (PLACEHOLDER_REGEX.test(val) || /process\.env|System\.getenv|os\.environ/i.test(line)) {
            continue;
          }
        }
        findings.push({ file: f, rule: rule.name });
        const msg = `Possível segredo detectado no diff (${rule.name}) em ${f}`;
        if (blockSecrets) errors.push(msg);
        else warnings.push(msg);
        break;
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings, findings };
}

export function checkMigrationsWithoutGate(
  changedFiles: ChangedFileItem[],
  {
    migrationGlobs = [],
    gatesLog = [],
    requireMigrationGate = true,
  }: { migrationGlobs?: string[]; gatesLog?: GateLogEntry[]; requireMigrationGate?: boolean } = {}
): { ok: boolean; errors: string[]; warnings: string[]; unapproved: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const unapproved: string[] = [];

  for (const item of changedFiles) {
    const f = normalizePath(item.file);
    const isMigration = migrationGlobs.some((g) => matchesGlob(f, g));
    if (!isMigration) continue;
    if (!hasGateApproval(gatesLog, 'db_migration', f)) {
      unapproved.push(f);
      const msg = `Migration alterada sem gate "db_migration" aprovado em gates-log.jsonl: ${f}`;
      if (requireMigrationGate) errors.push(msg);
      else warnings.push(msg);
    }
  }

  return { ok: errors.length === 0, errors, warnings, unapproved };
}

function extractAddedDependencies(filePath: string, addedLines: string[] = []): string[] {
  const base = basename(normalizePath(filePath)).toLowerCase();
  const deps = new Set<string>();

  if (base === 'package.json') {
    for (const line of addedLines) {
      const m = line.match(/^\s*"([@a-zA-Z0-9._/-]+)"\s*:\s*"[\^~>=<*0-9a-zA-Z.-]+"/);
      if (m && !['version', 'node', 'npm', 'license', 'type', 'main', 'name'].includes(m[1])) {
        deps.add(m[1]);
      }
    }
  } else if (base === 'pom.xml') {
    for (const line of addedLines) {
      const m = line.match(/<artifactId>([^<]+)<\/artifactId>/);
      if (m) deps.add(m[1].trim());
    }
  } else if (base === 'build.gradle' || base === 'build.gradle.kts') {
    for (const line of addedLines) {
      const m = line.match(/(?:implementation|api|compileOnly|runtimeOnly|testImplementation|annotationProcessor)\s*\(?\s*["']([^"']+)["']/);
      if (m) deps.add(m[1].trim());
    }
  } else if (base === 'requirements.txt') {
    for (const line of addedLines) {
      const clean = line.trim();
      if (!clean || clean.startsWith('#') || clean.startsWith('-')) continue;
      const m = clean.match(/^([a-zA-Z0-9._-]+)/);
      if (m) deps.add(m[1]);
    }
  } else if (base === 'go.mod') {
    for (const line of addedLines) {
      const m = line.trim().match(/^(?:require\s+)?([a-zA-Z0-9.-]+\/[^\s]+)\s+v[0-9]/);
      if (m) deps.add(m[1]);
    }
  } else if (base === 'cargo.toml' || base === 'pyproject.toml') {
    for (const line of addedLines) {
      const m = line.trim().match(/^([a-zA-Z0-9._-]+)\s*=\s*(?:"|\{)/);
      if (m && !['name', 'version', 'edition', 'description', 'license', 'requires-python'].includes(m[1])) {
        deps.add(m[1]);
      }
    }
  }

  return [...deps];
}

export function checkDependencyChanges(
  changedFiles: ChangedFileItem[],
  {
    dependencyFiles = [],
    gatesLog = [],
    approvedDeps = [],
    requireDependencyApproval = true,
  }: {
    dependencyFiles?: string[];
    gatesLog?: GateLogEntry[];
    approvedDeps?: string[];
    requireDependencyApproval?: boolean;
  } = {}
): { ok: boolean; errors: string[]; warnings: string[]; unapproved: Array<{ file: string; dependency: string }> } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const unapproved: Array<{ file: string; dependency: string }> = [];
  const approvedSet = new Set(approvedDeps.map((d) => String(d).trim().toLowerCase()));

  for (const item of changedFiles) {
    if (item.status === 'D') continue;
    const f = normalizePath(item.file);
    const base = basename(f);
    const isDepFile = dependencyFiles.some(
      (pattern) => base === pattern || matchesGlob(f, pattern) || f.endsWith(`/${pattern}`)
    );
    if (!isDepFile) continue;

    const addedDeps = extractAddedDependencies(f, item.addedLines);
    for (const dep of addedDeps) {
      const depLower = dep.toLowerCase();
      const isApproved =
        approvedSet.has(depLower) ||
        hasGateApproval(gatesLog, 'dependency_approval', dep) ||
        hasGateApproval(gatesLog, 'dependency_approval', f);

      if (!isApproved) {
        unapproved.push({ file: f, dependency: dep });
        const msg = `Nova dependência sem aprovação ("dependency_approval"): ${dep} em ${f}`;
        if (requireDependencyApproval) errors.push(msg);
        else warnings.push(msg);
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings, unapproved };
}

export function checkDiffBudget(
  changedFiles: ChangedFileItem[],
  {
    maxFiles = 25,
    maxLines = 1200,
    ignoredGlobs = [],
    outputFolder = '.specman',
    gatesLog = [],
  }: {
    maxFiles?: number;
    maxLines?: number;
    ignoredGlobs?: string[];
    outputFolder?: string;
    gatesLog?: GateLogEntry[];
  } = {}
): {
  ok: boolean;
  errors: string[];
  warnings: string[];
  stats: { totalFiles: number; totalLines: number; maxFiles: number; maxLines: number };
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  const eligible = changedFiles.filter(
    (item) => !isMetaPath(item.file, outputFolder) && !ignoredGlobs.some((g) => matchesGlob(item.file, g))
  );

  const totalFiles = eligible.length;
  const totalLines = eligible.reduce((acc, item) => acc + (item.added || 0) + (item.removed || 0), 0);
  const waived = hasGateApproval(gatesLog, 'diff_budget');

  if (!waived) {
    if (totalFiles > maxFiles) {
      errors.push(`Diff excede o limite de arquivos (${totalFiles} > ${maxFiles}). Divida a tarefa ou registre aprovação "diff_budget".`);
    }
    if (totalLines > maxLines) {
      errors.push(`Diff excede o limite de linhas alteradas (${totalLines} > ${maxLines}). Divida a tarefa ou registre aprovação "diff_budget".`);
    }
  }

  return { ok: errors.length === 0, errors, warnings, stats: { totalFiles, totalLines, maxFiles, maxLines } };
}

export function isTestFile(filePath: string): boolean {
  const f = normalizePath(filePath);
  const base = basename(f);
  return (
    /(^|\/)(__tests__|tests?|spec|src\/test)\//i.test(f) ||
    /\.(test|spec)\.[a-z0-9]+$/i.test(base) ||
    /(Test|Tests|IT|Spec)\.(java|kt|groovy|cs|go|py|rb)$/i.test(base) ||
    /^test_.*\.py$/i.test(base)
  );
}

export function checkDeletedTests(
  changedFiles: ChangedFileItem[],
  { gatesLog = [], blockDeletedTests = true }: { gatesLog?: GateLogEntry[]; blockDeletedTests?: boolean } = {}
): { ok: boolean; errors: string[]; warnings: string[]; deletedTests: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const deletedTests: string[] = [];

  for (const item of changedFiles) {
    if (item.status !== 'D') continue;
    const f = normalizePath(item.file);
    if (!isTestFile(f)) continue;
    if (!hasGateApproval(gatesLog, 'delete_test', f)) {
      deletedTests.push(f);
      const msg = `Arquivo de teste apagado sem aprovação ("delete_test" em gates-log.jsonl): ${f}`;
      if (blockDeletedTests) errors.push(msg);
      else warnings.push(msg);
    }
  }

  return { ok: errors.length === 0, errors, warnings, deletedTests };
}

export function checkLockedTests(
  changedFiles: ChangedFileItem[],
  {
    tasks = [],
    lockedTestGlobs = [],
    gatesLog = [],
    blockLockedTestEdits = true,
  }: {
    tasks?: TaskWithConfigs[];
    lockedTestGlobs?: string[];
    gatesLog?: GateLogEntry[];
    blockLockedTestEdits?: boolean;
  } = {}
): { ok: boolean; errors: string[]; warnings: string[]; lockedModified: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const lockedModified: string[] = [];
  const taskLocked = new Set<string>();
  for (const t of tasks || []) {
    for (const p of t?.locked_tests || []) taskLocked.add(normalizePath(p));
  }
  const hasAnyLockRule = taskLocked.size > 0 || (lockedTestGlobs && lockedTestGlobs.length > 0);
  if (!hasAnyLockRule) return { ok: true, errors, warnings, lockedModified };

  for (const item of changedFiles) {
    if (item.status === 'A') continue;
    const f = normalizePath(item.file);
    const isLocked = taskLocked.has(f) || (lockedTestGlobs || []).some((g) => matchesGlob(f, g));
    if (!isLocked) continue;
    if (!hasGateApproval(gatesLog, 'risk_approval', f) && !hasGateApproval(gatesLog, 'policy', f)) {
      lockedModified.push(f);
      const msg = `Teste travado (locked_tests) alterado sem gate humano ("risk_approval" ou "policy"): ${f}`;
      if (blockLockedTestEdits) errors.push(msg);
      else warnings.push(msg);
    }
  }
  return { ok: errors.length === 0, errors, warnings, lockedModified };
}

export function checkSpecDrift(
  changedFiles: ChangedFileItem[],
  {
    outputFolder = '.specman',
    warnSpecDrift = true,
    blockSpecDrift = false,
  }: { outputFolder?: string; warnSpecDrift?: boolean; blockSpecDrift?: boolean } = {}
): { ok: boolean; errors: string[]; warnings: string[]; drifted: boolean; files?: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!warnSpecDrift && !blockSpecDrift) return { ok: true, errors, warnings, drifted: false };

  const outPrefix = `${normalizePath(outputFolder).replace(/\/$/, '')}/`;
  const hasSpecChange = changedFiles.some((item) => {
    const f = normalizePath(item.file);
    return (
      f.startsWith(`${outPrefix}features/`) ||
      f.startsWith(`${outPrefix}specs/`) ||
      f.startsWith(`${outPrefix}steering/`)
    );
  });
  if (hasSpecChange) return { ok: true, errors, warnings, drifted: false };

  const prodChanges = changedFiles.filter((item) => {
    const f = normalizePath(item.file);
    if (f.startsWith(outPrefix) || f.startsWith('docs/') || f.startsWith('tests/') || f.startsWith('.github/')) return false;
    if (f.endsWith('.md') || isTestFile(f)) return false;
    return true;
  });

  if (prodChanges.length === 0) return { ok: true, errors, warnings, drifted: false };
  const msg = `Possível spec drift: ${prodChanges.length} arquivo(s) de código alterado(s) sem atualização em ${outPrefix}features/ (ou ${outPrefix}specs/ legado — atualize spec/contrato ou justifique no PR).`;
  if (blockSpecDrift) errors.push(msg);
  else warnings.push(msg);
  return { ok: errors.length === 0, errors, warnings, drifted: true, files: prodChanges.map((i) => normalizePath(i.file)) };
}

export function runAllDiffChecks(
  changedFiles: ChangedFileItem[],
  {
    tasks = [],
    taskId = null,
    outputFolder = '.specman',
    enforcement = {},
    gatesLog = [],
    approvedDeps = [],
    declaredConfigs = [],
    strict = false,
  }: {
    tasks?: TaskWithConfigs[];
    taskId?: string | null;
    outputFolder?: string;
    enforcement?: Partial<EnforcementConfig>;
    gatesLog?: GateLogEntry[];
    approvedDeps?: string[];
    declaredConfigs?: string[];
    strict?: boolean;
  } = {}
) {
  const scope = checkFilesScope(changedFiles, {
    tasks,
    taskId,
    outputFolder,
    strictScope: strict || enforcement.strict_scope !== false,
    gatesLog,
    approvedDeps,
    declaredConfigs,
  });
  const secrets = checkSecretsInDiff(changedFiles, {
    blockSecrets: strict || enforcement.block_secrets !== false,
  });
  const migrations = checkMigrationsWithoutGate(changedFiles, {
    migrationGlobs: enforcement.migration_globs ?? [],
    gatesLog,
    requireMigrationGate: strict || enforcement.require_migration_gate !== false,
  });
  const dependencies = checkDependencyChanges(changedFiles, {
    dependencyFiles: enforcement.dependency_files ?? [],
    gatesLog,
    approvedDeps,
    requireDependencyApproval: strict || enforcement.require_dependency_approval !== false,
  });
  const budget = checkDiffBudget(changedFiles, {
    maxFiles: enforcement.max_diff_files ?? 25,
    maxLines: enforcement.max_diff_lines ?? 1200,
    ignoredGlobs: enforcement.ignored_diff_globs ?? [],
    outputFolder,
    gatesLog,
  });
  const deletedTests = checkDeletedTests(changedFiles, {
    gatesLog,
    blockDeletedTests: strict || enforcement.block_deleted_tests !== false,
  });
  const lockedTests = checkLockedTests(changedFiles, {
    tasks,
    lockedTestGlobs: enforcement.locked_test_globs ?? [],
    gatesLog,
    blockLockedTestEdits: strict || enforcement.block_locked_test_edits !== false,
  });
  const specDrift = checkSpecDrift(changedFiles, {
    outputFolder,
    warnSpecDrift: enforcement.warn_spec_drift !== false,
    blockSpecDrift: enforcement.block_spec_drift === true,
  });
  const policyFiles = checkProtectedPolicyFiles(changedFiles, { gatesLog, outputFolder });
  const architecture = checkArchitectureBoundaries(changedFiles, enforcement.architecture ?? {});

  const errors = [
    ...scope.errors,
    ...secrets.errors,
    ...migrations.errors,
    ...dependencies.errors,
    ...budget.errors,
    ...deletedTests.errors,
    ...lockedTests.errors,
    ...specDrift.errors,
    ...policyFiles.errors,
    ...architecture.errors,
  ];
  const warnings = [
    ...scope.warnings,
    ...secrets.warnings,
    ...migrations.warnings,
    ...dependencies.warnings,
    ...budget.warnings,
    ...deletedTests.warnings,
    ...lockedTests.warnings,
    ...specDrift.warnings,
    ...architecture.warnings,
  ];

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    checks: {
      scope,
      secrets,
      migrations,
      dependencies,
      budget,
      deletedTests,
      lockedTests,
      specDrift,
      policyFiles,
      architecture,
    },
  };
}
