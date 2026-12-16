import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import {
  getOpenBotMirrorStatus,
  pullFromOpenBot,
  syncToOpenBot,
} from '../../lib/commands/openbot.js';
import { AGENT_REGISTRY } from '../../lib/agents/registry.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..');

test('openbot sync espelha os 10 agentes + workflow de 7 fases e preserva model/provider em agent.json', () => {
  const openbotDir = mkdtempSync(join(tmpdir(), 'specman-openbot-'));
  try {
    // Pré-configura um agent.json customizado pelo usuário no OpenBot
    const archDir = join(openbotDir, 'Agents', 'specman-arquiteto');
    mkdirSync(archDir, { recursive: true });
    writeFileSync(
      join(archDir, 'agent.json'),
      JSON.stringify({ model: 'claude-sonnet-4', provider: 'anthropic', custom_flag: true }, null, 2),
      'utf8'
    );

    const res = syncToOpenBot(REPO_ROOT, { target: openbotDir });
    assert.equal(res.ok, true);
    assert.equal(res.agentsCount, AGENT_REGISTRY.length);
    assert.equal(res.agentsCount, 10);

    // Verifica preservação de modelo/provider no agent.json e cópia do avatar.png HD
    const archCfg = JSON.parse(readFileSync(join(archDir, 'agent.json'), 'utf8'));
    assert.equal(archCfg.model, 'claude-sonnet-4');
    assert.equal(archCfg.provider, 'anthropic');
    assert.equal(archCfg.custom_flag, true);
    assert.equal(archCfg.avatar, 'avatar.png');
    assert.equal(existsSync(join(archDir, 'avatar.png')), true);
    assert.equal(archCfg.specman_mirror.agent_id, 'specman-arquiteto');

    // Verifica workflow unificado de 7 fases + 3 mecanismos
    const wfPath = join(openbotDir, 'Shared', 'Workflows', 'specman-sdlc-7-phases.json');
    assert.equal(existsSync(wfPath), true);
    const wf = JSON.parse(readFileSync(wfPath, 'utf8'));
    assert.equal(wf.nodes.length, 7);
    assert.equal(wf.mechanisms.review_all_artifacts_against_kb, true);
    assert.ok(wf.demand_presets.upgrade);
    assert.ok(wf.demand_presets.investigate);

    // Status inicial deve ser 100% synced
    const st = getOpenBotMirrorStatus(REPO_ROOT, { target: openbotDir });
    assert.equal(st.summary.openbot_ahead, 0);
    assert.equal(st.summary.missing_in_openbot, 0);
    assert.ok(st.summary.synced > 0);
  } finally {
    rmSync(openbotDir, { recursive: true, force: true });
  }
});

test('openbot sync detecta drift local e openbot pull importa edições de volta para agents/', () => {
  const sandboxRepo = mkdtempSync(join(tmpdir(), 'specman-repo-copy-'));
  const openbotDir = mkdtempSync(join(tmpdir(), 'specman-openbot-pull-'));
  try {
    cpSync(join(REPO_ROOT, 'agents'), join(sandboxRepo, 'agents'), { recursive: true });

    // 1. Sync inicial
    syncToOpenBot(sandboxRepo, { target: openbotDir });

    // 2. Usuário edita a skill do Reviewer diretamente no OpenBot
    const obReviewerSkill = join(openbotDir, 'local-skills', 'specman-reviewer', 'SKILL.md');
    const original = readFileSync(obReviewerSkill, 'utf8');
    const edited = `${original}\n<!-- ajuste-feito-no-openbot -->\n`;
    writeFileSync(obReviewerSkill, edited, 'utf8');

    // 3. Status acusa openbot_ahead e sync sem --force protege contra sobrescrita
    const stBefore = getOpenBotMirrorStatus(sandboxRepo, { target: openbotDir });
    assert.equal(stBefore.summary.openbot_ahead, 1);

    const safeSync = syncToOpenBot(sandboxRepo, { target: openbotDir });
    assert.ok(safeSync.skippedDrift.some((d) => d.path === 'local-skills/specman-reviewer/SKILL.md'));

    // 4. Pull importa de volta para sandboxRepo/agents/specman-reviewer/SKILL.md
    const pulled = pullFromOpenBot(sandboxRepo, { target: openbotDir });
    assert.equal(pulled.ok, true);
    assert.equal(pulled.pulled.length, 1);
    const repoSkill = readFileSync(join(sandboxRepo, 'agents', 'specman-reviewer', 'SKILL.md'), 'utf8');
    assert.ok(repoSkill.includes('<!-- ajuste-feito-no-openbot -->'));

    // 5. Status volta a ficar 100% synced
    const stAfter = getOpenBotMirrorStatus(sandboxRepo, { target: openbotDir });
    assert.equal(stAfter.summary.openbot_ahead, 0);
    assert.equal(stAfter.summary.conflict, 0);
  } finally {
    rmSync(sandboxRepo, { recursive: true, force: true });
    rmSync(openbotDir, { recursive: true, force: true });
  }
});
