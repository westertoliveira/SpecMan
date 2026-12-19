import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  loadProjectConfig,
  parseToml,
  updateTomlKey,
} from '../../dist/utils/config-loader.js';

test('parseToml interpreta seções, tipos, comentários inline e arrays multilinhas', () => {
  const toml = `
# Comentário topo
[project]
name = "orders-api" # comentário inline
output_folder = ".specman"

[enforcement]
strict_scope = true
max_diff_files = 15
migration_globs = [
  "**/db/migration/**", # flyway
  "**/migrations/**"
]
`;
  const parsed = parseToml(toml);
  assert.equal(parsed.project.name, 'orders-api');
  assert.equal(parsed.project.output_folder, '.specman');
  assert.equal(parsed.enforcement.strict_scope, true);
  assert.equal(parsed.enforcement.max_diff_files, 15);
  assert.deepEqual(parsed.enforcement.migration_globs, ['**/db/migration/**', '**/migrations/**']);
});

test('parseToml lança erro claro com número da linha para sintaxe inválida', () => {
  assert.throws(
    () => parseToml('[gates]\nexecution_level = invalid_unquoted\n'),
    /Linha 2/
  );
});

test('updateTomlKey atualiza somente a chave na seção correta preservando comentários', () => {
  const raw = `[gates]\nexecution_level = "task" # comentário preservado\npr_merge = true\n\n[git]\nbranch_strategy = "story"\n`;
  const updated = updateTomlKey(raw, 'gates', 'execution_level', 'autopilot');
  assert.match(updated, /execution_level = "autopilot" # comentário preservado/);
  assert.match(updated, /branch_strategy = "story"/);
});

test('loadProjectConfig faz merge de config.toml + config.user.toml e valida schema', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-cfg-'));
  try {
    mkdirSync(join(dir, '.specman'), { recursive: true });
    writeFileSync(
      join(dir, '.specman', 'config.toml'),
      '[gates]\nexecution_level = "task"\n\n[enforcement]\nmax_diff_files = 10\n',
      'utf8'
    );
    writeFileSync(
      join(dir, '.specman', 'config.user.toml'),
      '[enforcement]\nmax_diff_files = 20\n',
      'utf8'
    );
    const loaded = loadProjectConfig(dir);
    assert.equal(loaded.valid, true, loaded.errors.join('; '));
    assert.equal(loaded.config.gates.execution_level, 'task');
    assert.equal(loaded.config.enforcement.max_diff_files, 20);
    assert.equal(loaded.config.enforcement.block_secrets, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
