import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { switchProjectMode } from '../../lib/commands/mode.js';
import { bootstrapFactoryRun } from '../../lib/commands/factory.js';
import { runValidation } from '../../lib/commands/validate.js';
import { recordGateDecision } from '../../lib/commands/gate.js';
import { detectResumableDemand } from '../../lib/commands/resume.js';

function createInstalledProject(dir, { allowFactory = true, mode = 'control' } = {}) {
  mkdirSync(join(dir, '.specman'), { recursive: true });
  writeFileSync(
    join(dir, '.specman', 'state.json'),
    JSON.stringify({
      schema_version: '2.4',
      version: '2.4.0',
      project: 'demo-app',
      output_folder: '_sdd',
      mode,
      gate_mode: 'task',
      git_strategy: 'story',
      engines: ['antigravity'],
      agents: ['specman'],
    }, null, 2),
    'utf8'
  );
  writeFileSync(
    join(dir, '.specman', 'config.toml'),
    `[mode]\nactive = "${mode}"\nallow_factory_mode = ${allowFactory}\n\n[gates]\nexecution_level = "task"\n`,
    'utf8'
  );
}

test('Alternância bidirecional control -> factory -> control atualiza state.json e config.toml', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-mode-'));
  try {
    createInstalledProject(dir, { allowFactory: true, mode: 'control' });

    const toFactory = switchProjectMode(dir, 'factory');
    assert.equal(toFactory.ok, true);
    assert.equal(toFactory.previous_mode, 'control');
    assert.equal(toFactory.mode, 'factory');
    assert.equal(JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8')).mode, 'factory');
    assert.match(readFileSync(join(dir, '.specman', 'config.toml'), 'utf8'), /active = "factory"/);

    const backControl = switchProjectMode(dir, 'control');
    assert.equal(backControl.ok, true);
    assert.equal(backControl.previous_mode, 'factory');
    assert.equal(backControl.mode, 'control');
    assert.equal(JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8')).mode, 'control');
    assert.match(readFileSync(join(dir, '.specman', 'config.toml'), 'utf8'), /active = "control"/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Trava corporativa allow_factory_mode = false bloqueia mode factory, mas permite voltar para control', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-lock-'));
  try {
    createInstalledProject(dir, { allowFactory: false, mode: 'control' });
    const blocked = switchProjectMode(dir, 'factory');
    assert.equal(blocked.ok, false);
    assert.equal(blocked.blocked, true);

    const stillControl = switchProjectMode(dir, 'control');
    assert.equal(stillControl.ok, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('bootstrapFactoryRun protege repo existente, suporta --dry-run e inicializa pasta limpa com factory-run.json válido', async () => {
  const root = mkdtempSync(join(tmpdir(), 'specman-fac-'));
  try {
    // 1. Diretório com código existente sem --allow-existing -> bloqueia
    const existingRepo = join(root, 'existing-corp');
    mkdirSync(join(existingRepo, 'src'), { recursive: true });
    writeFileSync(join(existingRepo, 'package.json'), '{"name":"corp"}\n', 'utf8');
    const blocked = await bootstrapFactoryRun({
      idea: 'SaaS de agendamentos para clínicas',
      targetDir: existingRepo,
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.blocked, true);

    // 2. Dry-run em pasta nova -> não escreve nada
    const newDir = join(root, 'odonto-saas');
    const dry = await bootstrapFactoryRun({
      idea: 'SaaS de agendamentos para clínicas odontológicas',
      targetDir: newDir,
      autonomy: 'checkpoint',
      stack: 'spring-react',
      deployTarget: 'docker',
      dryRun: true,
    });
    assert.equal(dry.ok, true);
    assert.equal(dry.dry_run, true);
    assert.equal(existsSync(newDir), false);

    // 3. Execução real -> cria repo, instala spec-man em modo factory, idea.md e factory-run.json
    const real = await bootstrapFactoryRun({
      idea: 'SaaS de agendamentos para clínicas odontológicas',
      targetDir: newDir,
      autonomy: 'checkpoint',
      stack: 'spring-react',
      deployTarget: 'docker',
      engines: ['antigravity'],
    });
    assert.equal(real.ok, true);
    assert.match(real.demand_id, /^F001-/);
    assert.equal(existsSync(join(newDir, '_sdd', 'specs', real.demand_id, 'idea.md')), true);
    assert.equal(existsSync(join(newDir, '_sdd', 'specs', real.demand_id, 'factory-run.json')), true);

    // 4. Validação determinística das fases business -> gate business -> cto -> gate cto -> handoff para SpecMan
    const specDir = join(newDir, '_sdd', 'specs', real.demand_id);
    const stateObj = JSON.parse(readFileSync(join(newDir, '.specman', 'state.json'), 'utf8'));

    assert.equal(runValidation(newDir, { phase: 'business' }).ok, false);
    writeFileSync(
      join(specDir, 'evidence.md'),
      [
        '# Evidência — ' + real.demand_id,
        '- **Dor observada:** Falta de controle em agendamentos de clínicas',
        '- **Quem sofre a dor:** Clínicas odontológicas pequenas',
        '- **Como resolve hoje:** Agenda de papel e WhatsApp manual',
        '- **Custo atual da dor:** 15% de faltas por mês',
        '- **Entrevistas realizadas:**',
        '  - Entrevista #1 — Dra. Clara — pagaria R$ 99/mês',
        '- **Fontes externas:**',
        '  - Relato em grupo de gestão odontológica',
        '- **Concorrentes:**',
        '  - Software X (R$ 290/mês)',
        '- **Teste de preço:** R$ 99/mês aceito na entrevista',
        '- **Primeiros 10 clientes possíveis:** 10 clínicas da região',
        '- **Hipótese de monetização:** Assinatura SaaS mensal R$ 99',
        '- **Métrica de sucesso do MVP:** 5 clínicas ativas em 30 dias',
        '- **Critério de matar ou pivotar:** Menos de 2 clínicas ativas após 30 dias',
      ].join('\n'),
      'utf8'
    );
    writeFileSync(
      join(specDir, 'business-case.md'),
      '# Business Case\n## Dor\nFaltas em consultas.\n## Público-Alvo / ICP\nClínicas.\n## Monetização SaaS\nPlanos R$99/mês.\n## MVP\n- [ ] Agenda\n',
      'utf8'
    );
    assert.equal(runValidation(newDir, { phase: 'business' }).ok, true);
    assert.equal(detectResumableDemand(newDir).demand.stage, 'business_approval');

    recordGateDecision(newDir, stateObj, { gateName: 'business', decision: 'approved', interactiveConfirmed: true, note: 'MVP fechado' });
    assert.equal(detectResumableDemand(newDir).demand.stage, 'cto');

    assert.equal(runValidation(newDir, { phase: 'cto' }).ok, false);
    writeFileSync(
      join(specDir, 'cto-blueprint.md'),
      '# CTO Blueprint\n## Stack\nMonólito modular.\n## Auth, Tenant & Billing\nJWT + tenant_id + Stripe sandbox.\n## Infra & Custo\nDocker/Fly.io.\n```mermaid\nflowchart LR\nA-->B\n```\n',
      'utf8'
    );
    assert.equal(runValidation(newDir, { phase: 'cto', strict: true }).ok, true);
    assert.equal(detectResumableDemand(newDir).demand.stage, 'cto_approval');

    // Antes de aprovar gate cto, validate --phase requirements --strict bloqueia
    writeFileSync(
      join(specDir, 'requirements.md'),
      '# Req\n### REQ-01 — Agendamentos\n> **Origem:** BIZ-01, EVD-01\n- [ ] AC-01.1: ok\n',
      'utf8'
    );
    assert.equal(runValidation(newDir, { phase: 'requirements', strict: true }).ok, false);

    const ctoGate = recordGateDecision(newDir, stateObj, { gateName: 'cto', decision: 'approved', interactiveConfirmed: true, note: 'Stack aprovada' });
    assert.ok(ctoGate.handoffPath && existsSync(join(newDir, ctoGate.handoffPath)), 'handoff-factory.md gerado automaticamente');
    assert.equal(runValidation(newDir, { phase: 'requirements', strict: true }).ok, true);

    assert.equal(runValidation(newDir, { phase: 'release' }).ok, false);
    writeFileSync(
      join(specDir, 'release-report.md'),
      '# Release Report\n## Build\nPASS\n## Smoke Test\n/health 200 OK\n## Status\nREADY_FOR_DEPLOY\n',
      'utf8'
    );
    assert.equal(runValidation(newDir, { phase: 'release' }).ok, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
