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
import { buildManifest } from '../../lib/installer/manifest.js';
import { ENGINES } from '../../lib/installer/detector.js';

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
