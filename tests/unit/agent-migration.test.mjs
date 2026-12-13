import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  LEGACY_AGENT_ID_MAP,
  migrateLegacyAgentIds,
  migrateLegacyAgentSkills,
} from '../../lib/installer/agent-migrations.js';
import { buildManifest, saveManifest } from '../../lib/installer/manifest.js';
import { ENGINES } from '../../lib/installer/detector.js';
import updateCommand from '../../lib/commands/update.js';

const antigravity = ENGINES.find((e) => e.id === 'antigravity');

test('migrateLegacyAgentIds renomeia sdd-* e specman-coordinator para specman-techlead sem duplicatas', () => {
  const { agents, renamed } = migrateLegacyAgentIds([
    'specman',
    'sdd-arquiteto',
    'sdd-coordinator',
    'specman-coordinator',
    'sdd-qa',
    'specman-qa',
    'sdd-planner',
  ]);
  assert.deepEqual(agents, ['specman', 'specman-arquiteto', 'specman-techlead', 'specman-qa', 'specman-planner']);
  assert.equal(renamed.length, 5);
  assert.equal(LEGACY_AGENT_ID_MAP['specman-coordinator'], 'specman-techlead');
  assert.equal(LEGACY_AGENT_ID_MAP['sdd-coordinator'], 'specman-techlead');
});

test('migrateLegacyAgentSkills remove pastas sdd-* intactas e migra customizações do usuário para specman-*', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-mig-'));
  try {
    const plannerDir = join(dir, '.agents', 'skills', 'sdd-planner');
    const qaDir = join(dir, '.agents', 'skills', 'sdd-qa');
    mkdirSync(plannerDir, { recursive: true });
    mkdirSync(qaDir, { recursive: true });

    writeFileSync(join(plannerDir, 'SKILL.md'), '---\nname: sdd-planner\n---\nOriginal planner\n', 'utf8');
    writeFileSync(join(qaDir, 'SKILL.md'), '---\nname: sdd-qa\n---\nOriginal QA\n', 'utf8');

    const manifest = buildManifest(dir, [
      '.agents/skills/sdd-planner/SKILL.md',
      '.agents/skills/sdd-qa/SKILL.md',
    ]);

    // Usuário customiza sdd-qa/SKILL.md
    writeFileSync(
      join(qaDir, 'SKILL.md'),
      '---\nname: sdd-qa\n---\nOriginal QA\n<!-- regra-custom-da-empresa -->\n',
      'utf8'
    );

    const res = migrateLegacyAgentSkills(dir, [antigravity], manifest);
    assert.equal(res.migratedDirs.length, 2);
    assert.equal(res.migratedCustomFiles.length, 1);
    assert.equal(res.migratedCustomFiles[0].to, '.agents/skills/specman-qa/SKILL.md');

    // Pastas antigas sdd-* removidas
    assert.equal(existsSync(plannerDir), false);
    assert.equal(existsSync(qaDir), false);

    // Customização migrada para specman-qa com frontmatter atualizado
    const migratedQa = join(dir, '.agents', 'skills', 'specman-qa', 'SKILL.md');
    assert.equal(existsSync(migratedQa), true);
    const content = readFileSync(migratedQa, 'utf8');
    assert.ok(content.includes('name: specman-qa'));
    assert.ok(content.includes('<!-- regra-custom-da-empresa -->'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Migração end-to-end v2.2.0 -> v2.6.0 via update --yes preserva customizações e atualiza state/config/manifest', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-v22-v26-'));
  const prevCwd = process.cwd();
  try {
    mkdirSync(join(dir, '.specman', '_config'), { recursive: true });
    mkdirSync(join(dir, '.agents', 'skills', 'sdd-coordinator'), { recursive: true });
    mkdirSync(join(dir, '.agents', 'skills', 'sdd-arquiteto'), { recursive: true });

    writeFileSync(
      join(dir, '.specman', 'state.json'),
      JSON.stringify({
        version: '2.2.0',
        project: 'corp-legacy',
        user_name: 'Lead',
        output_folder: '_sdd',
        gate_mode: 'history',
        git_strategy: 'story',
        engines: ['antigravity'],
        agents: ['specman', 'sdd-coordinator', 'sdd-arquiteto'],
        created_files: ['.agents/skills/sdd-coordinator', '.agents/skills/sdd-arquiteto'],
      }, null, 2),
      'utf8'
    );
    writeFileSync(
      join(dir, '.specman', 'config.toml'),
      '[gates]\nexecution_level = "history"\n\n[agents]\ninstalled = ["specman", "sdd-coordinator", "sdd-arquiteto"]\n',
      'utf8'
    );
    writeFileSync(
      join(dir, '.agents', 'skills', 'sdd-coordinator', 'SKILL.md'),
      '---\nname: sdd-coordinator\n---\nDefault coordinator\n',
      'utf8'
    );
    writeFileSync(
      join(dir, '.agents', 'skills', 'sdd-arquiteto', 'SKILL.md'),
      '---\nname: sdd-arquiteto\n---\nDefault arquiteto\n',
      'utf8'
    );

    const manifest = buildManifest(dir, [
      '.agents/skills/sdd-coordinator/SKILL.md',
      '.agents/skills/sdd-arquiteto/SKILL.md',
    ]);
    saveManifest(dir, manifest);

    // Usuário customiza sdd-coordinator/SKILL.md na v2.2
    writeFileSync(
      join(dir, '.agents', 'skills', 'sdd-coordinator', 'SKILL.md'),
      '---\nname: sdd-coordinator\n---\nDefault coordinator\n<!-- custom-corp-v22 -->\n',
      'utf8'
    );

    process.chdir(dir);
    await updateCommand(['--yes']);

    // sdd-coordinator migrado para specman-techlead preservando customização
    assert.equal(existsSync(join(dir, '.agents', 'skills', 'sdd-coordinator')), false);
    assert.equal(existsSync(join(dir, '.agents', 'skills', 'sdd-arquiteto')), false);
    const techleadSkill = join(dir, '.agents', 'skills', 'specman-techlead', 'SKILL.md');
    assert.equal(existsSync(techleadSkill), true);
    const techleadText = readFileSync(techleadSkill, 'utf8');
    assert.ok(techleadText.includes('name: specman-techlead'));
    assert.ok(techleadText.includes('<!-- custom-corp-v22 -->'));

    // state.json migrado
    const nextState = JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8'));
    assert.equal(nextState.gate_mode, 'autopilot');
    assert.equal(nextState.mode, 'control');
    assert.ok(nextState.agents.includes('specman-techlead'));
  } finally {
    process.chdir(prevCwd);
    rmSync(dir, { recursive: true, force: true });
  }
});
