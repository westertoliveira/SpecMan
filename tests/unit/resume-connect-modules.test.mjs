import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { execFileSync } from 'child_process';
import { detectResumableDemand } from '../../dist/commands/resume.js';
import { connectTracker } from '../../dist/commands/connect.js';
import { scanMappedModules } from '../../dist/commands/modules.js';

function initProject(dir) {
  mkdirSync(join(dir, '.specman'), { recursive: true });
  writeFileSync(
    join(dir, '.specman', 'state.json'),
    JSON.stringify({
      schema_version: '2.4',
      version: '2.4.0',
      project: 'big-erp',
      output_folder: '.specman',
      mode: 'control',
      gate_mode: 'task',
      git_strategy: 'story',
      tracker: { provider: 'local', board_id: '', project_key: '' },
      mcps: [],
      active_demand: null,
      paused_demands: [],
      engines: ['claude-code', 'antigravity'],
      agents: ['specman'],
    }, null, 2),
    'utf8'
  );
  writeFileSync(
    join(dir, '.specman', 'config.toml'),
    '[scribber]\nprovider = "local"\n',
    'utf8'
  );
}

test('detectResumableDemand descobre demanda em andamento no disco e identifica estágio físico', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-res-'));
  try {
    initProject(dir);
    const specDir = join(dir, '.specman', 'specs', 'D002-faturamento');
    mkdirSync(specDir, { recursive: true });
    writeFileSync(join(specDir, 'requirements.md'), '# Req\n', 'utf8');

    const res = detectResumableDemand(dir);
    assert.equal(res.installed, true);
    assert.equal(res.found, true);
    assert.equal(res.discovered_on_disk, true);
    assert.equal(res.demand.id, 'D002-faturamento');
    assert.equal(res.demand.stage, 'design');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('connectTracker conecta Jira/Trello em 1 passo (MCP + env + state.json + config.toml)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-conn-'));
  try {
    initProject(dir);
    const res = connectTracker(dir, 'trello');
    assert.equal(res.ok, true);
    assert.equal(res.provider, 'trello');
    assert.equal(res.mcp_configured, true);
    assert.equal(existsSync(join(dir, '.mcp.json')), true);
    assert.equal(existsSync(join(dir, '.agents', 'mcp_config.json')), true);
    assert.equal(existsSync(join(dir, '.specman', 'mcp.env.example')), true);

    const state = JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8'));
    assert.equal(state.tracker.provider, 'trello');
    assert.ok(state.mcps.includes('trello'));
    assert.match(readFileSync(join(dir, '.specman', 'config.toml'), 'utf8'), /provider = "trello"/);

    // Conecta MCPs de Design (Penpot, FigCraft ArtCraft e Pen.dev/OpenPencil) sem sobrescrever tracker
    const penpot = connectTracker(dir, 'penpot');
    assert.equal(penpot.ok, true);
    assert.equal(penpot.kind, 'design');
    assert.equal(penpot.provider, 'penpot');

    const figcraft = connectTracker(dir, 'figcraft');
    assert.equal(figcraft.ok, true);
    assert.equal(figcraft.provider, 'figcraft');

    const pendev = connectTracker(dir, 'pendev');
    assert.equal(pendev.ok, true);
    assert.equal(pendev.provider, 'pencil');

    const claudeMcp = JSON.parse(readFileSync(join(dir, '.mcp.json'), 'utf8'));
    assert.deepEqual(claudeMcp.mcpServers.penpot.args, ['-y', '@penpot/mcp']);
    assert.equal(claudeMcp.mcpServers.figcraft.command, 'figcraft-cli');
    assert.deepEqual(claudeMcp.mcpServers.pencil.args, ['-y', '@open-pencil/mcp']);

    const stateAfter = JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8'));
    assert.equal(stateAfter.tracker.provider, 'trello');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('scanMappedModules detecta módulos fresh e stale após novo commit nos paths do módulo', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-mod-'));
  try {
    execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'dev@erp.com'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.name', 'Dev'], { cwd: dir, stdio: 'ignore' });
    mkdirSync(join(dir, 'src', 'billing'), { recursive: true });
    writeFileSync(join(dir, 'src', 'billing', 'invoice.ts'), 'export const calc = () => 1;\n', 'utf8');
    execFileSync('git', ['add', '.'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'init billing'], { cwd: dir, stdio: 'ignore' });
    const baseCommit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim();

    mkdirSync(join(dir, '.specman', 'steering', 'modules'), { recursive: true });
    writeFileSync(
      join(dir, '.specman', 'steering', 'modules', 'billing.md'),
      `---\nmodule: billing\npaths: ["src/billing/**"]\nlast_excavated_commit: "${baseCommit}"\nupdated_at: "2026-12-12"\n---\n# Module Steering — billing\n`,
      'utf8'
    );

    let scan = scanMappedModules(dir);
    assert.equal(scan.modules.length, 1);
    assert.equal(scan.modules[0].status, 'fresh');
    assert.equal(scan.staleCount, 0);

    // Novo commit dentro de src/billing/ -> módulo fica stale
    writeFileSync(join(dir, 'src', 'billing', 'invoice.ts'), 'export const calc = () => 2;\n', 'utf8');
    execFileSync('git', ['add', 'src/billing/invoice.ts'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'feat: update billing calc'], { cwd: dir, stdio: 'ignore' });

    scan = scanMappedModules(dir);
    assert.equal(scan.modules[0].status, 'stale');
    assert.equal(scan.modules[0].commits_since, 1);
    assert.equal(scan.staleCount, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
