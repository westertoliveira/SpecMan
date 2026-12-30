import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AUTONOMY_LEVELS, AGENT_REGISTRY } from '../../dist/agents/registry.js';
import { setAutonomyLevel, getCurrentAutonomy } from '../../dist/commands/autonomy.js';
import { switchProjectMode } from '../../dist/commands/mode.js';

function createFakeProject() {
  const dir = mkdtempSync(join(tmpdir(), 'specman-autonomy-'));
  mkdirSync(join(dir, '.specman'), { recursive: true });
  writeFileSync(
    join(dir, '.specman', 'state.json'),
    JSON.stringify({
      schema_version: '2.0',
      version: '6.2.0',
      project: 'demo',
      output_folder: '.specman',
      mode: 'control',
      gate_mode: 'task',
      git_strategy: 'story',
      autonomy_level: 2,
      engines: ['antigravity'],
      agents: ['specman', 'specman-product-manager'],
    }, null, 2),
    'utf8'
  );
  writeFileSync(
    join(dir, '.specman', 'config.toml'),
    '[mode]\nactive = "control"\n\n[gates]\nexecution_level = "task"\n\n[autonomy]\nlevel = 2\n',
    'utf8'
  );
  return dir;
}

test('AUTONOMY_LEVELS contém exatamente os 4 níveis canônicos (0–3)', () => {
  assert.equal(AUTONOMY_LEVELS.length, 4);
  assert.deepEqual(
    AUTONOMY_LEVELS.map((l) => [l.level, l.slug]),
    [
      [0, 'learn'],
      [1, 'supervised'],
      [2, 'checkpoint'],
      [3, 'autopilot'],
    ]
  );
});

test('specman-product-manager possui tool Task para coordenar subagentes', () => {
  const pm = AGENT_REGISTRY.find((a) => a.id === 'specman-product-manager');
  assert.ok(pm);
  assert.ok(pm.allowedTools?.includes('Task'));
});

test('setAutonomyLevel aceita 0–3 e aliases PT/EN e rejeita valores legados 4/5/6/lite/control', () => {
  const dir = createFakeProject();
  try {
    assert.equal(setAutonomyLevel(dir, 'learn').ok, true);
    assert.equal(getCurrentAutonomy(dir).slug, 'learn');

    assert.equal(setAutonomyLevel(dir, 'supervisionado').ok, true);
    assert.equal(getCurrentAutonomy(dir).slug, 'supervised');

    assert.equal(setAutonomyLevel(dir, 'checkpoint').ok, true);
    assert.equal(getCurrentAutonomy(dir).slug, 'checkpoint');

    assert.equal(setAutonomyLevel(dir, 'autopilot').ok, true);
    assert.equal(getCurrentAutonomy(dir).slug, 'autopilot');

    assert.equal(setAutonomyLevel(dir, '4').ok, false);
    assert.equal(setAutonomyLevel(dir, '5').ok, false);
    assert.equal(setAutonomyLevel(dir, '6').ok, false);
    assert.equal(setAutonomyLevel(dir, 'lite').ok, false);
    assert.equal(setAutonomyLevel(dir, 'control').ok, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('autonomia única: mode e gate atualizam a mesma fonte sem dessincronizar', () => {
  const dir = createFakeProject();
  try {
    const auto = switchProjectMode(dir, 'autopilot');
    assert.equal(auto.ok, true);
    if (auto.ok) assert.equal(auto.gate_mode, 'autopilot');
    assert.equal(getCurrentAutonomy(dir).level, 3);
    let state = JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8'));
    assert.equal(state.gate_mode, 'autopilot');
    assert.equal(state.autonomy_level, 3);
    assert.match(readFileSync(join(dir, '.specman', 'config.toml'), 'utf8'), /level = 3/);

    const learn = switchProjectMode(dir, 'learn');
    assert.equal(learn.ok, true);
    assert.equal(getCurrentAutonomy(dir).level, 0);
    state = JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8'));
    assert.equal(state.mode, 'learn');
    assert.equal(state.previous_autonomy_level, 3);

    const control = switchProjectMode(dir, 'control');
    assert.equal(control.ok, true);
    assert.equal(getCurrentAutonomy(dir).level, 3);

    const supervised = switchProjectMode(dir, 'supervisioned');
    assert.equal(supervised.ok, true);
    assert.equal(getCurrentAutonomy(dir).level, 1);
    state = JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8'));
    assert.equal(state.gate_mode, 'task');

    assert.equal(setAutonomyLevel(dir, 'checkpoint').ok, true);
    assert.equal(getCurrentAutonomy(dir).slug, 'checkpoint');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
