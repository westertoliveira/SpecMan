import {
  existsSync, mkdirSync, writeFileSync,
  readFileSync, cpSync, appendFileSync,
  readdirSync, statSync, chmodSync,
} from 'fs';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { askMergeStrategy, type InstallAnswers } from './prompts.js';
import type { EngineDefinition } from './detector.js';
import { readJsonSafe, writeJsonAtomic } from '../utils/json-safe.js';
import { renderPolicyBlock } from './policy.js';
import { CURRENT_SCHEMA_VERSION } from '../utils/schema-validator.js';
import { updateTomlKey } from '../utils/config-loader.js';
import { ensureKnowledgeBase } from '../commands/kb.js';
import { AGENT_REGISTRY } from '../agents/registry.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');
const AGENTS_DIR = join(REPO_ROOT, 'agents');
const TEMPLATES_DIR = join(REPO_ROOT, 'templates');

export const MARKER_START = '<!-- spec-man:start -->';
export const MARKER_END = '<!-- spec-man:end -->';
const LEGACY_MARKER = '<!-- spec-man -->';

export interface UpsertBlockResult {
  content: string;
  action: 'skip' | 'update-block' | 'merge';
  changed: boolean;
  hadUserContent: boolean;
}

export interface RemoveBlockResult {
  content: string;
  removed: boolean;
  isEmpty: boolean;
}

export interface WriterOperation {
  action: string;
  path: string;
  preview?: string;
}

export interface InstallEntryOptions {
  force?: boolean;
  nonInteractive?: boolean;
  outputFolder?: string;
  gateMode?: string;
  gitStrategy?: string;
}

export function wrapManagedBlock(content: string): string {
  const trimmed = String(content ?? '').replace(/\r\n/g, '\n').trim();
  if (trimmed.startsWith(MARKER_START) && trimmed.endsWith(MARKER_END)) {
    return trimmed + '\n';
  }
  return `${MARKER_START}\n${trimmed}\n${MARKER_END}\n`;
}

export function upsertManagedBlock(existingContent: string, renderedContent: string): UpsertBlockResult {
  const existing = String(existingContent ?? '').replace(/\r\n/g, '\n');
  const wrapped = wrapManagedBlock(renderedContent);

  const startIdx = existing.indexOf(MARKER_START);
  const endIdx = existing.indexOf(MARKER_END);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const before = existing.slice(0, startIdx);
    const after = existing.slice(endIdx + MARKER_END.length).replace(/^\n/, '');
    const next = `${before}${wrapped}${after}`;
    return {
      content: next,
      action: next === existing ? 'skip' : 'update-block',
      changed: next !== existing,
      hadUserContent: before.trim().length > 0 || after.trim().length > 0,
    };
  }

  const legacyIdx = existing.indexOf(LEGACY_MARKER);
  if (legacyIdx !== -1) {
    const sepBefore = existing.slice(0, legacyIdx);
    const trimmedBefore = sepBefore.replace(/\n*---\n*$/, '').trim();
    if (trimmedBefore.length === 0) {
      return {
        content: wrapped,
        action: wrapped === existing ? 'skip' : 'update-block',
        changed: wrapped !== existing,
        hadUserContent: false,
      };
    }
    const next = `${trimmedBefore}\n\n---\n\n${wrapped}`;
    return {
      content: next,
      action: next === existing ? 'skip' : 'update-block',
      changed: next !== existing,
      hadUserContent: true,
    };
  }

  const base = existing.trimEnd();
  const next = base.length > 0 ? `${base}\n\n---\n\n${wrapped}` : wrapped;
  return {
    content: next,
    action: 'merge',
    changed: true,
    hadUserContent: base.length > 0,
  };
}

export function removeManagedBlock(existingContent: string): RemoveBlockResult {
  const existing = String(existingContent ?? '').replace(/\r\n/g, '\n');
  const startIdx = existing.indexOf(MARKER_START);
  const endIdx = existing.indexOf(MARKER_END);

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    let before = existing.slice(0, startIdx);
    const after = existing.slice(endIdx + MARKER_END.length);
    before = before.replace(/\n*---\n*$/, '');
    const combined = `${before.trimEnd()}${after.trim().length > 0 ? '\n\n' + after.trimStart() : ''}`.trim();
    return {
      content: combined ? combined + '\n' : '',
      removed: true,
      isEmpty: combined.length === 0,
    };
  }

  const legacyIdx = existing.indexOf(LEGACY_MARKER);
  if (legacyIdx !== -1) {
    const before = existing.slice(0, legacyIdx).replace(/\n*---\n*$/, '').trim();
    return {
      content: before ? before + '\n' : '',
      removed: true,
      isEmpty: before.length === 0,
    };
  }

  return { content: existing, removed: false, isEmpty: existing.trim().length === 0 };
}

function buildDiffPreview(relPath: string, before: string, after: string, maxLines = 18): string {
  const bLines = before ? before.replace(/\r\n/g, '\n').split('\n') : [];
  const aLines = after ? after.replace(/\r\n/g, '\n').split('\n') : [];
  const out = [`--- a/${relPath}`, `+++ b/${relPath}`];

  if (!before) {
    const sample = aLines.slice(0, maxLines);
    for (const l of sample) out.push(`+ ${l}`);
    if (aLines.length > maxLines) out.push(`... (+${aLines.length - maxLines} linhas)`);
    return out.join('\n');
  }

  const bSet = new Set(bLines);
  const added = aLines.filter((l) => !bSet.has(l));
  const aSet = new Set(aLines);
  const removed = bLines.filter((l) => !aSet.has(l));
  for (const l of removed.slice(0, Math.floor(maxLines / 2))) out.push(`- ${l}`);
  for (const l of added.slice(0, maxLines)) out.push(`+ ${l}`);
  if (added.length > maxLines) out.push(`... (+${added.length - maxLines} linhas adicionadas)`);
  return out.join('\n');
}

export class Writer {
  projectRoot: string;
  dryRun: boolean;
  createdFiles: string[];
  mergedFiles: string[];
  manifestPaths: string[];
  operations: WriterOperation[];

  constructor(projectRoot: string, { dryRun = false }: { dryRun?: boolean } = {}) {
    this.projectRoot = projectRoot;
    this.dryRun = dryRun;
    this.createdFiles = [];
    this.mergedFiles = [];
    this.manifestPaths = [];
    this.operations = [];
  }

  _rel(absPath: string): string {
    return absPath
      .replace(this.projectRoot + '\\', '')
      .replace(this.projectRoot + '/', '')
      .replace(/\\/g, '/');
  }

  _recordOp(action: string, relPath: string, preview: string | null = null): void {
    this.operations.push({ action, path: relPath, ...(preview ? { preview } : {}) });
  }

  _register(absPath: string): void {
    const rel = this._rel(absPath);
    if (!this.createdFiles.includes(rel)) this.createdFiles.push(rel);
    if (this.dryRun) {
      if (!this.manifestPaths.includes(rel)) this.manifestPaths.push(rel);
      return;
    }
    try {
      if (!statSync(absPath).isDirectory()) {
        if (!this.manifestPaths.includes(rel)) this.manifestPaths.push(rel);
      }
    } catch { /* ignore */ }
  }

  _registerFilesInDir(dirPath: string): void {
    try {
      for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
        const full = join(dirPath, entry.name);
        if (entry.isDirectory()) {
          this._registerFilesInDir(full);
        } else {
          const rel = this._rel(full);
          if (!this.manifestPaths.includes(rel)) this.manifestPaths.push(rel);
        }
      }
    } catch { /* ignore */ }
  }

  _mkdir(dir: string): void {
    if (this.dryRun) return;
    mkdirSync(dir, { recursive: true });
  }

  _writeNew(filePath: string, content: string, { withPreview = false }: { withPreview?: boolean } = {}): boolean {
    const rel = this._rel(filePath);
    if (existsSync(filePath)) {
      this._recordOp('skip', rel);
      return false;
    }
    this._recordOp('create', rel, withPreview ? buildDiffPreview(rel, '', content) : null);
    if (!this.dryRun) {
      this._mkdir(dirname(filePath));
      writeFileSync(filePath, content, 'utf8');
    }
    this._register(filePath);
    return true;
  }

  async installSkill(agentId: string, skillsDir: string, { forceSubagent = false }: { forceSubagent?: boolean } = {}): Promise<void> {
    const src = join(AGENTS_DIR, agentId);
    const dest = join(this.projectRoot, skillsDir, agentId);
    const relDest = this._rel(dest);

    if (!existsSync(src)) {
      if (!this.dryRun) console.warn(`  Agente não encontrado no pacote: ${agentId}`);
      return;
    }
    if (existsSync(dest)) {
      this._recordOp('skip', relDest);
      this._installNativeSubagent(agentId, skillsDir, { force: forceSubagent });
      return;
    }

    this._recordOp('create', relDest);
    if (!this.dryRun) {
      this._mkdir(dirname(dest));
      cpSync(src, dest, { recursive: true });
      this._restoreExecutables(join(dest, 'scripts'));
      this._register(dest);
      this._registerFilesInDir(dest);
    } else {
      if (!this.createdFiles.includes(relDest)) this.createdFiles.push(relDest);
    }
    this._installNativeSubagent(agentId, skillsDir, { force: forceSubagent });
  }

  _installNativeSubagent(agentId: string, skillsDir: string, { force = false }: { force?: boolean } = {}): void {
    const meta = AGENT_REGISTRY.find((a) => a.id === agentId);
    if (!meta) return;
    const normalized = String(skillsDir).replace(/\\/g, '/');
    let subagentsDir: string | null = null;
    if (normalized === '.claude/skills') subagentsDir = '.claude/agents';
    else if (normalized === '.agents/skills') subagentsDir = '.agents/agents';
    else if (normalized === '.gemini/skills') subagentsDir = '.gemini/agents';
    if (!subagentsDir) return;

    const dest = join(this.projectRoot, subagentsDir, `${agentId}.md`);
    const rel = this._rel(dest);
    const existed = existsSync(dest);
    if (existed && !force) return;

    const tools = (meta.allowedTools || ['Read', 'Glob', 'Grep']).join(', ');
    const nextList = (meta.nextAgents || []).map((id) => `\`${id}\``).join(', ') || '—';
    const pillars = (meta.knowledgePillars || []).map((p) => `\`.specman/knowledge/${p}.md\``).join(', ') || '—';
    const delegationRule = meta.id === 'specman-product-manager'
      ? `4. **Único despachante:** você é o único papel que pode invocar subagentes nomeados. Use a tool nativa do harness para chamar o próximo papel oficial, escolhendo entre: ${nextList}. Nunca use agente genérico.`
      : `4. **Sem delegação direta:** não invoque outros subagentes. Devolva artefatos + \`HANDOFF_PACKET\` ao \`specman-product-manager\`, indicando o próximo papel sugerido: ${nextList}. O PM é o único que delega.`;
    const content = [
      '---',
      `name: ${meta.id}`,
      `description: "${meta.role.replace(/"/g, '\\"')}"`,
      `tools: ${tools}`,
      '---',
      '',
      `Você é **${meta.name}** (\`${meta.id}\`) no fluxo **Spec-Man**.`,
      '',
      `1. Leia e siga integralmente \`${normalized}/${meta.id}/SKILL.md\`.`,
      `2. Carregue somente os pilares da KB do seu papel: ${pillars}.`,
      `3. Limite de escrita: ${(meta.writeScope || []).join('; ')}.`,
      delegationRule,
      '',
    ].join('\n');

    this._recordOp(existed ? 'overwrite' : 'create', rel);
    if (!this.dryRun) {
      this._mkdir(dirname(dest));
      writeFileSync(dest, content, 'utf8');
      this._register(dest);
    } else if (!this.createdFiles.includes(rel)) {
      this.createdFiles.push(rel);
    }
  }

  _restoreExecutables(scriptsDir: string): void {
    if (this.dryRun || process.platform === 'win32' || !existsSync(scriptsDir)) return;
    for (const entry of readdirSync(scriptsDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (entry.name.endsWith('.sh') || !entry.name.includes('.')) {
        try { chmodSync(join(scriptsDir, entry.name), 0o755); } catch { /* ignore */ }
      }
    }
  }

  async installEntryFile(
    engine: EngineDefinition,
    { force = false, nonInteractive = false, outputFolder = '.specman', gateMode = 'task', gitStrategy = 'story' }: InstallEntryOptions = {}
  ): Promise<void> {
    if (!engine.entryFile || !engine.entryTemplate) return;

    const templatePath = join(TEMPLATES_DIR, 'engines', engine.entryTemplate);
    const destPath = join(this.projectRoot, engine.entryFile);
    if (!existsSync(templatePath)) return;

    const rendered = readFileSync(templatePath, 'utf8')
      .replace('{{SDD_FLOW_POLICY}}', renderPolicyBlock({ outputFolder, gateMode, gitStrategy }));
    const wrapped = wrapManagedBlock(rendered);
    const rel = this._rel(destPath);

    if (!existsSync(destPath)) {
      this._recordOp('create', rel, buildDiffPreview(rel, '', wrapped));
      if (!this.dryRun) {
        this._mkdir(dirname(destPath));
        writeFileSync(destPath, wrapped, 'utf8');
      }
      this._register(destPath);
      return;
    }

    const existing = readFileSync(destPath, 'utf8');
    const hasMarkers = existing.includes(MARKER_START) && existing.includes(MARKER_END);
    const hasLegacy = existing.includes(LEGACY_MARKER);

    if (hasMarkers || hasLegacy) {
      if (!force) {
        this._recordOp('skip', rel);
        return;
      }
      const res = upsertManagedBlock(existing, rendered);
      if (!res.changed) {
        this._recordOp('skip', rel);
        return;
      }
      this._recordOp(res.action, rel, buildDiffPreview(rel, existing, res.content));
      if (!this.dryRun) {
        writeFileSync(destPath, res.content, 'utf8');
      }
      if (res.hadUserContent) {
        if (!this.mergedFiles.includes(rel)) this.mergedFiles.push(rel);
      } else {
        this._register(destPath);
      }
      return;
    }

    const strategy = nonInteractive || this.dryRun ? 'merge' : await askMergeStrategy(engine.entryFile);
    if (strategy === 'merge') {
      const res = upsertManagedBlock(existing, rendered);
      this._recordOp('merge', rel, buildDiffPreview(rel, existing, res.content));
      if (!this.dryRun) {
        writeFileSync(destPath, res.content, 'utf8');
      }
      if (!this.mergedFiles.includes(rel)) this.mergedFiles.push(rel);
    } else {
      this._recordOp('skip', rel);
    }
  }

  createStateAndConfig(answers: InstallAnswers, version: string): void {
    const sddDir = join(this.projectRoot, '.specman');
    const configDir = join(sddDir, '_config');
    const templatesDest = join(sddDir, 'templates');

    this._mkdir(sddDir);
    this._mkdir(configDir);
    this._mkdir(templatesDest);

    this._copyArtifactTemplates(templatesDest);

    const outRoot = join(this.projectRoot, answers.output_folder || '.specman');
    this._mkdir(join(outRoot, 'context'));
    this._mkdir(join(outRoot, 'features'));
    this._mkdir(join(outRoot, 'specs'));
    this._mkdir(join(outRoot, 'design-system'));
    this._mkdir(join(outRoot, 'references'));
    this._mkdir(join(outRoot, 'ops'));
    ensureKnowledgeBase(this.projectRoot, answers.output_folder || '.specman', { dryRun: this.dryRun });

    const constitutionDest = join(outRoot, 'constitution.md');
    const constitutionTpl = join(TEMPLATES_DIR, 'artifacts', 'constitution-template.md');
    if (!existsSync(constitutionDest) && existsSync(constitutionTpl)) {
      this._writeNew(constitutionDest, readFileSync(constitutionTpl, 'utf8'));
    }

    const stateTemplate = readFileSync(join(TEMPLATES_DIR, 'state.json'), 'utf8');
    const state = JSON.parse(stateTemplate.replace('{{VERSION}}', version)) as Record<string, unknown>;
    state.schema_version = CURRENT_SCHEMA_VERSION;
    state.project = answers.project_name;
    state.user_name = answers.user_name;
    state.chat_language = answers.chat_language;
    state.doc_language = answers.doc_language;
    state.output_folder = answers.output_folder;
    state.mode = answers.mode === 'learn' ? 'learn' : 'control';
    state.track = state.track || 'control';
    if (state.mode === 'learn') {
      state.learn_mode = true;
      state.learn_level = state.learn_level || 'beginner';
    }
    state.gate_mode = answers.gate_mode;
    state.git_strategy = answers.git_strategy;
    const tracker = (state.tracker && typeof state.tracker === 'object'
      ? state.tracker
      : { provider: 'auto', board_id: '', project_key: '' }) as Record<string, unknown>;
    tracker.provider = answers.tracker_provider;
    state.tracker = tracker;
    state.engines = answers.engines;
    state.agents = answers.agents;
    state.merged_files = [...this.mergedFiles];

    this._writeNew(join(sddDir, 'state.json'), JSON.stringify(state, null, 2) + '\n', { withPreview: true });

    const configTemplate = readFileSync(join(TEMPLATES_DIR, 'config.toml'), 'utf8');
    const agentsList = answers.agents.map((a) => `  "${a}"`).join(',\n');
    const enginesList = answers.engines.map((e) => `  "${e}"`).join(',\n');
    let renderedConfig = configTemplate
      .replace('{{PROJECT_NAME}}', answers.project_name)
      .replace('{{USER_NAME}}', answers.user_name)
      .replace('{{CHAT_LANGUAGE}}', answers.chat_language)
      .replace('{{DOC_LANGUAGE}}', answers.doc_language)
      .replace('{{OUTPUT_FOLDER}}', answers.output_folder)
      .replace('{{GATE_MODE}}', answers.gate_mode)
      .replace('{{GIT_STRATEGY}}', answers.git_strategy)
      .replace('{{TRACKER_PROVIDER}}', answers.tracker_provider)
      .replace('{{AGENTS_LIST}}', agentsList)
      .replace('{{ENGINES_LIST}}', enginesList);

    if (answers.mode && answers.mode !== 'control') {
      renderedConfig = updateTomlKey(renderedConfig, 'mode', 'active', answers.mode);
    }

    this._writeNew(join(sddDir, 'config.toml'), renderedConfig, { withPreview: true });

    let renderedUserCfg = readFileSync(join(TEMPLATES_DIR, 'config.user.toml'), 'utf8');
    if (answers.show_intro === false) {
      renderedUserCfg = updateTomlKey(renderedUserCfg, 'ui', 'show_intro', false);
    }
    this._writeNew(join(sddDir, 'config.user.toml'), renderedUserCfg);

    this._writeNew(join(sddDir, 'version'), version + '\n');
    const subagentsManifest = {
      schema_version: CURRENT_SCHEMA_VERSION,
      protocol: 'named-subagents-handoff-v6',
      entry_agent: 'specman-product-manager',
      closing_agent: 'specman-product-manager',
      router_agent: 'specman',
      fallback_protocol: 'inline-persona-handoff',
      agents: AGENT_REGISTRY
        .filter((a) => answers.agents.includes(a.id))
        .map((a) => ({
          id: a.id,
          name: a.name,
          aliases: a.aliases || [],
          allowed_tools: a.allowedTools || [],
          next_agents: a.nextAgents || [],
          knowledge_pillars: a.knowledgePillars || [],
          write_scope: a.writeScope || [],
          phases: a.phases || [],
        })),
    };
    this._writeNew(join(configDir, 'subagents.json'), JSON.stringify(subagentsManifest, null, 2) + '\n');
    this._writeNew(
      join(configDir, 'manifest.yaml'),
      [
        'installation:',
        `  version: ${version}`,
        `  schemaVersion: ${CURRENT_SCHEMA_VERSION}`,
        `  installDate: ${new Date().toISOString()}`,
        `  lastUpdated: ${new Date().toISOString()}`,
        '',
        'engines:',
        ...answers.engines.map((e) => `  - ${e}`),
        '',
        'agents:',
        ...answers.agents.map((a) => `  - ${a}`),
        '',
      ].join('\n')
    );
  }

  _copyArtifactTemplates(destDir: string): void {
    const srcDir = join(TEMPLATES_DIR, 'artifacts');
    if (existsSync(srcDir)) {
      this._mkdir(destDir);
      for (const file of readdirSync(srcDir)) {
        const srcFile = join(srcDir, file);
        const destFile = join(destDir, file);
        if (statSync(srcFile).isFile()) {
          this._writeNew(destFile, readFileSync(srcFile, 'utf8'));
        }
      }
    }
    const learnSrcDir = join(TEMPLATES_DIR, 'learn');
    if (existsSync(learnSrcDir)) {
      const learnDestDir = join(destDir, 'learn');
      this._mkdir(learnDestDir);
      for (const file of readdirSync(learnSrcDir)) {
        const srcFile = join(learnSrcDir, file);
        const destFile = join(learnDestDir, file);
        if (statSync(srcFile).isFile()) {
          this._writeNew(destFile, readFileSync(srcFile, 'utf8'));
        }
      }
    }
    const phasesSrcDir = join(TEMPLATES_DIR, 'phases');
    if (existsSync(phasesSrcDir)) {
      const phasesDestDir = join(destDir, 'phases');
      this._mkdir(phasesDestDir);
      for (const file of readdirSync(phasesSrcDir)) {
        const srcFile = join(phasesSrcDir, file);
        const destFile = join(phasesDestDir, file);
        if (statSync(srcFile).isFile()) {
          this._writeNew(destFile, readFileSync(srcFile, 'utf8'));
        }
      }
    }
    const sddDir = dirname(destDir);
    const checklistsSrcDir = join(TEMPLATES_DIR, 'checklists');
    if (existsSync(checklistsSrcDir)) {
      const checklistsDestDir = join(sddDir, 'checklists');
      this._mkdir(checklistsDestDir);
      for (const file of readdirSync(checklistsSrcDir)) {
        const srcFile = join(checklistsSrcDir, file);
        const destFile = join(checklistsDestDir, file);
        if (statSync(srcFile).isFile()) {
          this._writeNew(destFile, readFileSync(srcFile, 'utf8'));
        }
      }
    }
    for (const sub of ['branches', 'features']) {
      const wsSrc = join(TEMPLATES_DIR, 'workspace', sub);
      if (!existsSync(wsSrc)) continue;
      const wsDest = join(sddDir, sub);
      this._mkdir(wsDest);
      for (const file of readdirSync(wsSrc)) {
        const srcFile = join(wsSrc, file);
        const destFile = join(wsDest, file);
        if (statSync(srcFile).isFile()) {
          this._writeNew(destFile, readFileSync(srcFile, 'utf8'));
        }
      }
    }
    this._mkdir(join(sddDir, 'adrs'));
    this._copyGhostAssets();
  }

  _copyGhostAssets(modifiedSet: Set<string> | null = null): void {
    const ghostsSrc = join(REPO_ROOT, 'assets', 'ghosts');
    const ghostsDest = join(this.projectRoot, '.specman', 'assets', 'ghosts');
    if (!existsSync(ghostsSrc)) return;

    const copyDir = (srcDir: string, destDir: string): void => {
      this._mkdir(destDir);
      for (const file of readdirSync(srcDir)) {
        const srcFile = join(srcDir, file);
        const st = statSync(srcFile);
        const destFile = join(destDir, file);
        if (st.isDirectory()) {
          copyDir(srcFile, destFile);
          continue;
        }
        if (!st.isFile()) continue;
        const rel = this._rel(destFile);
        if (modifiedSet) {
          if (modifiedSet.has(rel)) {
            this._recordOp('skip', rel);
            continue;
          }
          this._recordOp(existsSync(destFile) ? 'overwrite' : 'create', rel);
          if (!this.dryRun) {
            cpSync(srcFile, destFile);
          }
          this._register(destFile);
        } else {
          if (existsSync(destFile)) {
            this._recordOp('skip', rel);
          } else {
            this._recordOp('create', rel);
            if (!this.dryRun) {
              cpSync(srcFile, destFile);
            }
            this._register(destFile);
          }
        }
      }
    };

    copyDir(ghostsSrc, ghostsDest);
  }

  refreshArtifactTemplates(modifiedSet: Set<string>): void {
    const srcDir = join(TEMPLATES_DIR, 'artifacts');
    const destDir = join(this.projectRoot, '.specman', 'templates');
    if (existsSync(srcDir)) {
      this._mkdir(destDir);
      for (const file of readdirSync(srcDir)) {
        const srcFile = join(srcDir, file);
        if (!statSync(srcFile).isFile()) continue;
        const destFile = join(destDir, file);
        const rel = this._rel(destFile);
        if (modifiedSet.has(rel)) {
          this._recordOp('skip', rel);
          continue;
        }
        this._recordOp(existsSync(destFile) ? 'overwrite' : 'create', rel);
        if (!this.dryRun) {
          writeFileSync(destFile, readFileSync(srcFile, 'utf8'), 'utf8');
        }
        this._register(destFile);
      }
    }
    const learnSrcDir = join(TEMPLATES_DIR, 'learn');
    if (existsSync(learnSrcDir)) {
      const learnDestDir = join(destDir, 'learn');
      this._mkdir(learnDestDir);
      for (const file of readdirSync(learnSrcDir)) {
        const srcFile = join(learnSrcDir, file);
        if (!statSync(srcFile).isFile()) continue;
        const destFile = join(learnDestDir, file);
        const rel = this._rel(destFile);
        if (modifiedSet.has(rel)) {
          this._recordOp('skip', rel);
          continue;
        }
        this._recordOp(existsSync(destFile) ? 'overwrite' : 'create', rel);
        if (!this.dryRun) {
          writeFileSync(destFile, readFileSync(srcFile, 'utf8'), 'utf8');
        }
        this._register(destFile);
      }
    }
    this._copyGhostAssets(modifiedSet);
  }

  updateGitignore(outputFolder: string, ignoreArtifacts: boolean): void {
    const gitignorePath = join(this.projectRoot, '.gitignore');
    const entries = ['# spec-man', '.specman/config.user.toml', '.specman/.backups/'];
    if (ignoreArtifacts) entries.push(`${outputFolder}/`);
    const block = '\n' + entries.join('\n') + '\n';
    const rel = '.gitignore';

    if (existsSync(gitignorePath)) {
      const existing = readFileSync(gitignorePath, 'utf8');
      if (!existing.includes('# spec-man')) {
        this._recordOp('merge', rel, buildDiffPreview(rel, existing, existing + block));
        if (!this.dryRun) {
          appendFileSync(gitignorePath, block, 'utf8');
        }
      } else {
        this._recordOp('skip', rel);
      }
    } else {
      const content = block.trimStart();
      this._recordOp('create', rel, buildDiffPreview(rel, '', content));
      if (!this.dryRun) {
        writeFileSync(gitignorePath, content, 'utf8');
      }
      this._register(gitignorePath);
    }
  }

  saveCreatedFiles(): void {
    if (this.dryRun) return;
    const statePath = join(this.projectRoot, '.specman', 'state.json');
    if (!existsSync(statePath)) return;
    const state = readJsonSafe<Record<string, unknown>>(statePath);
    const prevCreated = Array.isArray(state.created_files) ? (state.created_files as string[]) : [];
    const prevMerged = Array.isArray(state.merged_files) ? (state.merged_files as string[]) : [];
    state.created_files = [...new Set([...prevCreated, ...this.createdFiles])];
    state.merged_files = [...new Set([...prevMerged, ...this.mergedFiles])];
    writeJsonAtomic(statePath, state);
  }
}
