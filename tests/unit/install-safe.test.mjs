import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  MARKER_END,
  MARKER_START,
  Writer,
  removeManagedBlock,
  upsertManagedBlock,
} from '../../dist/installer/writer.js';
import {
  createBackup,
  finalizeBackup,
  listBackups,
  restoreBackup,
} from '../../dist/installer/backup.js';
import { ENGINES } from '../../dist/installer/detector.js';

const antigravityEngine = ENGINES.find((e) => e.id === 'antigravity');
const claudeEngine = ENGINES.find((e) => e.id === 'claude-code');

test('Writer em dryRun=true não escreve nada no disco e gera preview de diff', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-dry-'));
  try {
    writeFileSync(join(dir, 'AGENTS.md'), '# Regras Internas da Empresa\n- Nunca publicar segredos.\n', 'utf8');

    const writer = new Writer(dir, { dryRun: true });
    await writer.installSkill('specman', '.agents/skills');
    await writer.installEntryFile(antigravityEngine, { nonInteractive: true });
    writer.createStateAndConfig({
      project_name: 'corp-repo',
      user_name: 'Dev',
      chat_language: 'pt-br',
      doc_language: 'pt-br',
      output_folder: '.specman',
      gate_mode: 'task',
      git_strategy: 'story',
      tracker_provider: 'local',
      engines: ['antigravity'],
      agents: ['specman'],
    }, '2.3.0');

    assert.equal(existsSync(join(dir, '.specman')), false, '.specman não deve existir após dry-run');
    assert.equal(existsSync(join(dir, '.agents')), false, '.agents não deve existir após dry-run');
    assert.equal(
      readFileSync(join(dir, 'AGENTS.md'), 'utf8'),
      '# Regras Internas da Empresa\n- Nunca publicar segredos.\n'
    );
    const mergeOp = writer.operations.find((o) => o.path === 'AGENTS.md');
    assert.equal(mergeOp.action, 'merge');
    assert.ok(mergeOp.preview.includes(MARKER_START));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Merge delimitado preserva 100% do conteúdo da empresa em install, update e uninstall', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-merge-'));
  try {
    const companyContent = '# Regras da Acme Corp\n\nSempre usar Java 21 e Spring Boot 3.\n';
    writeFileSync(join(dir, 'AGENTS.md'), companyContent, 'utf8');
    writeFileSync(join(dir, 'CLAUDE.md'), '# Claude Corp Rules\n', 'utf8');

    const writer = new Writer(dir);
    await writer.installEntryFile(antigravityEngine, { nonInteractive: true, gateMode: 'task' });
    await writer.installEntryFile(claudeEngine, { nonInteractive: true, gateMode: 'task' });

    const mergedAgents = readFileSync(join(dir, 'AGENTS.md'), 'utf8');
    assert.ok(mergedAgents.includes('Regras da Acme Corp'));
    assert.ok(mergedAgents.includes(MARKER_START));
    assert.ok(mergedAgents.includes(MARKER_END));
    assert.ok(writer.mergedFiles.includes('AGENTS.md'));
    assert.ok(writer.mergedFiles.includes('CLAUDE.md'));
    assert.equal(writer.createdFiles.includes('AGENTS.md'), false);

    // Update: altera apenas o bloco delimitado (ex.: gateMode mudou para autopilot)
    const writer2 = new Writer(dir);
    await writer2.installEntryFile(antigravityEngine, { force: true, nonInteractive: true, gateMode: 'autopilot' });
    const updatedAgents = readFileSync(join(dir, 'AGENTS.md'), 'utf8');
    assert.ok(updatedAgents.includes('Regras da Acme Corp'));
    assert.ok(updatedAgents.includes('`autopilot`'));
    assert.equal(updatedAgents.split(MARKER_START).length, 2, 'Não deve duplicar marcadores');

    // Uninstall: remove apenas o bloco Spec-Man e restaura o arquivo original da empresa
    const stripped = removeManagedBlock(updatedAgents);
    assert.equal(stripped.removed, true);
    assert.equal(stripped.isEmpty, false);
    assert.equal(stripped.content.trim(), companyContent.trim());
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('upsertManagedBlock migra marcador legado <!-- spec-man --> sem perder regras anteriores', () => {
  const legacy = '# Empresa\n\n---\n\n<!-- spec-man -->\nConteudo antigo\n';
  const res = upsertManagedBlock(legacy, '<!-- spec-man -->\nConteudo novo');
  assert.equal(res.action, 'update-block');
  assert.equal(res.hadUserContent, true);
  assert.ok(res.content.includes('# Empresa'));
  assert.ok(res.content.includes(MARKER_START));
  assert.ok(res.content.includes('Conteudo novo'));
  assert.ok(res.content.includes(MARKER_END));
});

test('Backup e rollback restauram arquivos pré-existentes e removem arquivos criados pela instalação', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-bkp-'));
  try {
    const originalAgents = '# Original Corp AGENTS\n';
    writeFileSync(join(dir, 'AGENTS.md'), originalAgents, 'utf8');

    const backup = createBackup(dir, ['AGENTS.md', '.gitignore'], { reason: 'install', version: '2.3.0' });
    const writer = new Writer(dir);
    await writer.installSkill('specman', '.agents/skills');
    await writer.installEntryFile(antigravityEngine, { nonInteractive: true });
    writer.createStateAndConfig({
      project_name: 'corp',
      user_name: 'Dev',
      chat_language: 'pt-br',
      doc_language: 'pt-br',
      output_folder: '.specman',
      gate_mode: 'task',
      git_strategy: 'story',
      tracker_provider: 'local',
      engines: ['antigravity'],
      agents: ['specman'],
    }, '2.3.0');
    writer.saveCreatedFiles();
    finalizeBackup(backup.manifestPath, writer.createdFiles);

    assert.equal(listBackups(dir).length, 1);
    assert.ok(readFileSync(join(dir, 'AGENTS.md'), 'utf8').includes(MARKER_START));
    assert.equal(existsSync(join(dir, '.agents', 'skills', 'specman', 'SKILL.md')), true);

    const restored = restoreBackup(dir, backup.id);
    assert.equal(restored.ok, true);
    assert.equal(readFileSync(join(dir, 'AGENTS.md'), 'utf8'), originalAgents);
    assert.equal(existsSync(join(dir, '.agents', 'skills', 'specman')), false);
    assert.equal(existsSync(join(dir, '.specman')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('installSkill cria e atualiza subagente nativo mesmo se pasta da skill já existir', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-subagent-test-'));
  try {
    const writer = new Writer(dir);
    await writer.installSkill('specman-product-manager', '.agents/skills');
    const subagentPath = join(dir, '.agents', 'agents', 'specman-product-manager.md');
    assert.equal(existsSync(subagentPath), true);
    assert.match(readFileSync(subagentPath, 'utf8'), /no fluxo \*\*Spec-Man\*\*/);

    // Simula instalação parcial onde a skill existe mas o subagente nativo foi removido
    rmSync(subagentPath, { force: true });
    assert.equal(existsSync(subagentPath), false);

    await writer.installSkill('specman-product-manager', '.agents/skills');
    assert.equal(existsSync(subagentPath), true, 'deve recriar subagente mesmo quando skill já existe');

    // Simula subagente antigo (v5) e verifica forceSubagent
    writeFileSync(subagentPath, '---\nname: specman-product-manager\n---\nSpec-Man v5\n', 'utf8');
    await writer.installSkill('specman-product-manager', '.agents/skills', { forceSubagent: true });
    assert.match(readFileSync(subagentPath, 'utf8'), /no fluxo \*\*Spec-Man\*\*/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
