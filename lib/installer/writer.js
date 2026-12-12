import {
  existsSync, mkdirSync, writeFileSync,
  readFileSync, cpSync, appendFileSync,
  readdirSync, statSync, chmodSync,
} from 'fs';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { askMergeStrategy } from './prompts.js';
import { readJsonSafe, writeJsonAtomic } from '../utils/json-safe.js';
import { renderPolicyBlock } from './policy.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');
const AGENTS_DIR = join(REPO_ROOT, 'agents');
const TEMPLATES_DIR = join(REPO_ROOT, 'templates');

export class Writer {
  constructor(projectRoot) {
    this.projectRoot = projectRoot;
    this.createdFiles = [];
    this.manifestPaths = [];
  }

  _rel(absPath) {
    return absPath
      .replace(this.projectRoot + '\\', '')
      .replace(this.projectRoot + '/', '')
      .replace(/\\/g, '/');
  }

  _register(absPath) {
    const rel = this._rel(absPath);
    if (!this.createdFiles.includes(rel)) this.createdFiles.push(rel);
    try {
      if (!statSync(absPath).isDirectory()) {
        if (!this.manifestPaths.includes(rel)) this.manifestPaths.push(rel);
      }
    } catch { /* ignore */ }
  }

  _registerFilesInDir(dirPath) {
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

  _mkdir(dir) {
    mkdirSync(dir, { recursive: true });
  }

  _writeNew(filePath, content) {
    if (existsSync(filePath)) return false;
    this._mkdir(dirname(filePath));
    writeFileSync(filePath, content, 'utf8');
    this._register(filePath);
    return true;
  }

  async installSkill(agentId, skillsDir) {
    const src = join(AGENTS_DIR, agentId);
    const dest = join(this.projectRoot, skillsDir, agentId);

    if (!existsSync(src)) {
      console.warn(`  Agente não encontrado no pacote: ${agentId}`);
      return;
    }
    if (existsSync(dest)) return;

    this._mkdir(dirname(dest));
    cpSync(src, dest, { recursive: true });
    this._restoreExecutables(join(dest, 'scripts'));
    this._register(dest);
    this._registerFilesInDir(dest);
  }

  _restoreExecutables(scriptsDir) {
    if (process.platform === 'win32' || !existsSync(scriptsDir)) return;
    for (const entry of readdirSync(scriptsDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (entry.name.endsWith('.sh') || !entry.name.includes('.')) {
        try { chmodSync(join(scriptsDir, entry.name), 0o755); } catch { /* ignore */ }
      }
    }
  }

  async installEntryFile(engine, { force = false, nonInteractive = false, outputFolder = '_sdd', gateMode = 'history', gitStrategy = 'story' } = {}) {
    if (!engine.entryFile || !engine.entryTemplate) return;

    const templatePath = join(TEMPLATES_DIR, 'engines', engine.entryTemplate);
    const destPath = join(this.projectRoot, engine.entryFile);
    if (!existsSync(templatePath)) return;

    const content = readFileSync(templatePath, 'utf8')
      .replace('{{SDD_FLOW_POLICY}}', renderPolicyBlock({ outputFolder, gateMode, gitStrategy }));

    if (!existsSync(destPath) || force) {
      this._mkdir(dirname(destPath));
      writeFileSync(destPath, content, 'utf8');
      this._register(destPath);
      return;
    }

    const existing = readFileSync(destPath, 'utf8');
    if (existing.includes('<!-- spec-man -->')) {
      return;
    }

    const strategy = nonInteractive ? 'merge' : await askMergeStrategy(engine.entryFile);
    if (strategy === 'merge') {
      appendFileSync(destPath, '\n\n---\n\n' + content, 'utf8');
    }
  }

  createStateAndConfig(answers, version) {
    const sddDir = join(this.projectRoot, '.specman');
    const configDir = join(sddDir, '_config');
    const templatesDest = join(sddDir, 'templates');

    this._mkdir(sddDir);
    this._mkdir(configDir);
    this._mkdir(templatesDest);

    // Copy artifact templates
    this._copyArtifactTemplates(templatesDest);

    // Create output folders (_sdd/context, _sdd/specs, _sdd/design-system, _sdd/references)
    const outRoot = join(this.projectRoot, answers.output_folder || '_sdd');
    this._mkdir(join(outRoot, 'context'));
    this._mkdir(join(outRoot, 'specs'));
    this._mkdir(join(outRoot, 'design-system'));
    this._mkdir(join(outRoot, 'references'));

    // state.json
    const stateTemplate = readFileSync(join(TEMPLATES_DIR, 'state.json'), 'utf8');
    const state = JSON.parse(stateTemplate.replace('{{VERSION}}', version));
    state.project = answers.project_name;
    state.user_name = answers.user_name;
    state.chat_language = answers.chat_language;
    state.doc_language = answers.doc_language;
    state.output_folder = answers.output_folder;
    state.gate_mode = answers.gate_mode;
    state.git_strategy = answers.git_strategy;
    state.tracker.provider = answers.tracker_provider;
    state.engines = answers.engines;
    state.agents = answers.agents;

    this._writeNew(join(sddDir, 'state.json'), JSON.stringify(state, null, 2) + '\n');

    // config.toml
    const configTemplate = readFileSync(join(TEMPLATES_DIR, 'config.toml'), 'utf8');
    const agentsList = answers.agents.map((a) => `  "${a}"`).join(',\n');
    const enginesList = answers.engines.map((e) => `  "${e}"`).join(',\n');
    const renderedConfig = configTemplate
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

    this._writeNew(join(sddDir, 'config.toml'), renderedConfig);
    this._writeNew(
      join(sddDir, 'config.user.toml'),
      readFileSync(join(TEMPLATES_DIR, 'config.user.toml'), 'utf8')
    );

    this._writeNew(join(sddDir, 'version'), version + '\n');
    this._writeNew(
      join(configDir, 'manifest.yaml'),
      [
        'installation:',
        `  version: ${version}`,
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

  _copyArtifactTemplates(destDir) {
    const srcDir = join(TEMPLATES_DIR, 'artifacts');
    if (!existsSync(srcDir)) return;
    this._mkdir(destDir);
    for (const file of readdirSync(srcDir)) {
      const srcFile = join(srcDir, file);
      const destFile = join(destDir, file);
      if (statSync(srcFile).isFile()) {
        this._writeNew(destFile, readFileSync(srcFile, 'utf8'));
      }
    }
    this._copyGhostAssets();
  }

  _copyGhostAssets(modifiedSet = null) {
    const ghostsSrc = join(REPO_ROOT, 'assets', 'ghosts');
    const ghostsDest = join(this.projectRoot, '.specman', 'assets', 'ghosts');
    if (!existsSync(ghostsSrc)) return;
    this._mkdir(ghostsDest);
    for (const file of readdirSync(ghostsSrc)) {
      const srcFile = join(ghostsSrc, file);
      if (!statSync(srcFile).isFile()) continue;
      const destFile = join(ghostsDest, file);
      if (modifiedSet) {
        const rel = this._rel(destFile);
        if (modifiedSet.has(rel)) continue;
        writeFileSync(destFile, readFileSync(srcFile, 'utf8'), 'utf8');
        this._register(destFile);
      } else {
        this._writeNew(destFile, readFileSync(srcFile, 'utf8'));
      }
    }
  }

  refreshArtifactTemplates(modifiedSet) {
    const srcDir = join(TEMPLATES_DIR, 'artifacts');
    const destDir = join(this.projectRoot, '.specman', 'templates');
    if (!existsSync(srcDir)) return;
    this._mkdir(destDir);
    for (const file of readdirSync(srcDir)) {
      const srcFile = join(srcDir, file);
      if (!statSync(srcFile).isFile()) continue;
      const destFile = join(destDir, file);
      const rel = this._rel(destFile);
      if (modifiedSet.has(rel)) continue;
      writeFileSync(destFile, readFileSync(srcFile, 'utf8'), 'utf8');
      this._register(destFile);
    }
    this._copyGhostAssets(modifiedSet);
  }

  updateGitignore(outputFolder, ignoreArtifacts) {
    const gitignorePath = join(this.projectRoot, '.gitignore');
    const entries = ['# spec-man', '.specman/config.user.toml'];
    if (ignoreArtifacts) entries.push(`${outputFolder}/`);
    const block = '\n' + entries.join('\n') + '\n';

    if (existsSync(gitignorePath)) {
      const existing = readFileSync(gitignorePath, 'utf8');
      if (!existing.includes('# spec-man')) {
        appendFileSync(gitignorePath, block, 'utf8');
      }
    } else {
      writeFileSync(gitignorePath, block.trimStart(), 'utf8');
      this._register(gitignorePath);
    }
  }

  saveCreatedFiles() {
    const statePath = join(this.projectRoot, '.specman', 'state.json');
    if (!existsSync(statePath)) return;
    const state = readJsonSafe(statePath);
    state.created_files = [...new Set([...(state.created_files ?? []), ...this.createdFiles])];
    writeJsonAtomic(statePath, state);
  }
}
