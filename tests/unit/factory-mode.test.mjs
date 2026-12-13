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

function createInstalledProject(dir, { allowFactory = true, mode = 'control', activeDemand = null } = {}) {
  mkdirSync(join(dir, '.specman'), { recursive: true });
  writeFileSync(
    join(dir, '.specman', 'state.json'),
    JSON.stringify({
      schema_version: '2.4',
      version: '2.8.0',
      project: 'demo-app',
      output_folder: '_sdd',
      mode,
      gate_mode: 'task',
      git_strategy: 'story',
      ...(activeDemand ? { active_demand: activeDemand } : {}),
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

function validEvidenceContent(demandId = 'F001-odonto') {
  return [
    `# Evidência — ${demandId}`,
    '',
    '## 1. Fatos Observados (`EVD-01`)',
    '- **Dor observada:** Falta de controle em agendamentos de clínicas',
    '- **Quem sofre a dor (Cliente nº 1):** Clínicas odontológicas pequenas (2–5 cadeiras)',
    '- **Como resolve hoje:** Agenda de papel e WhatsApp manual',
    '- **Custo atual da dor (gasto atual do cliente nº 1):** 15% de faltas por mês (~R$ 1.800/mês) e R$ 290/mês em software legado',
    '- **Entrevistas realizadas (comportamento passado):**',
    '  - Entrevista #1 — Dra. Clara — teve 9 faltas na última semana e pagou R$ 290/mês em sistema antigo que abandonou',
    '- **Fontes externas verificáveis:**',
    '  - Relato em grupo de gestão odontológica coletado em 2026-12-10',
    '- **Concorrentes (preço e data da coleta):**',
    '  - Software X — R$ 290/mês — coletado em 2026-12-10',
    '- **Custo de distribuição observado:** Web direto (licença R$ 0); gateway PIX/cartão 2,99% + R$ 0,49',
    '',
    '## 2. Hipóteses (`EVD-02`)',
    '- **Hipóteses de dor, preço e canal:**',
    '  - Clínicas aceitam R$ 99/mês para reduzir faltas sem precisar de prontuário completo',
    '- **Teste de preço (âncora + plano de teste):** Ancorado no Software X (R$ 290/mês); testar com página de oferta e pré-venda para 10 clínicas fora do círculo pessoal',
    '- **Primeiros 10 clientes possíveis:** 10 clínicas da região via associação odontológica local',
    '- **Hipótese de monetização:** Assinatura mensal R$ 99/mês com diagnóstico gratuito de faltas',
    '',
    '## 3. Lacunas Antes de Codar (`EVD-03`)',
    '- **Lacunas e plano de descoberta:**',
    '  - Confirmar se aceitam envio por link antes de integração oficial WhatsApp → testar na página de oferta',
    '',
    '## 4. Critério de Decisão (`EVD-04`)',
    '- **Métrica de sucesso do MVP:** 5 clínicas ativas confirmando 30+ consultas/semana em 30 dias',
    '- **Critério de matar ou pivotar:** Menos de 2 clínicas pagantes após 30 dias com os 10 primeiros leads',
  ].join('\n');
}

function validBusinessCaseContent() {
  return [
    '# Business Case — F001-odonto',
    '## 1. Cliente e Dor (`BIZ-01`)',
    '- **Cliente nº 1 / Público-Alvo (ICP):** Clínicas odontológicas pequenas (2–5 cadeiras).',
    '- **Dor central:** 15% de faltas em consultas por confirmação manual.',
    '## 2. Posicionamento em 1 Frase',
    '- **Posicionamento:** Confirmação simples de consultas para clínicas pequenas sem o peso de um ERP odontológico.',
    '## 3. Oferta, Escada de Preço & Sazonalidade (`PRC-01`)',
    '- **Modelo de monetização:** Diagnóstico gratuito + plano pago R$ 99/mês.',
    '- **Âncora de preço (gasto atual do mercado):** Ancorado em R$ 290/mês do Software X e ~R$ 1.800/mês de faltas.',
    '- **Plano de teste de preço:** Página de oferta com preço R$ 99/mês e cobrança de piloto para 10 clínicas fora do círculo pessoal.',
    '- **Sazonalidade:** Queda leve em janeiro; mensal na entrada e anual só após 90 dias de uso contínuo.',
    '## 4. Distribuição, Conta Simples & Aquisição Repetível',
    '- **Distribuição (canal, licença e comissão):** Web direto (licença R$ 0, sem revisão de loja), gateway 2,99% + R$ 0,49.',
    '- **Conta simples (quantos clientes pagam o custo mensal):** Infra R$ 150/mês ÷ R$ 95 líquidos = 2 clientes pagam o custo mensal.',
    '- **Aquisição repetível:** Associações locais de dentistas e indicação por fornecedores dentários.',
    '## 5. Métrica Principal, Evidência & Kill/Pivot (`MET-01`, `EVT-01`, `KILL-01`)',
    '- **Métrica principal (`MET-01`):** 5 clínicas ativas confirmando 30+ consultas/semana em 30 dias.',
    '- **Evidência de pagamento ou uso (`EVT-01`):** Pagamento do primeiro ciclo ou 30 confirmações reais por semana.',
    '- **Critério objetivo de matar ou pivotar (`KILL-01`):** Menos de 2 clínicas pagantes após 30 dias.',
    '## 6. Recorte MVP',
    '- [ ] Cadastro de agenda e confirmação automática',
  ].join('\n');
}

function validCtoBlueprintContent() {
  return [
    '# CTO Blueprint — F001-odonto',
    '## 1. Stack',
    '- **Estilo Arquitetural:** Monólito modular.',
    '## 2. Auth, Tenant & Billing',
    'JWT + tenant_id + gateway sandbox.',
    '## 3. Custo e Prazo de Distribuição',
    '- **Licença de loja:** Web direto (R$ 0).',
    '- **Comissão:** Gateway 2,99% + R$ 0,49.',
    '- **Revisão e prazo de publicação:** Deploy imediato (0 dias de loja, 2 dias KYC gateway).',
    '- **Infraestrutura mensal:** Docker/Fly.io (~R$ 150/mês).',
    '- **Suporte:** 2h/semana via WhatsApp/e-mail.',
    '- **Alvo de Deploy:** Docker / Fly.io',
    '```mermaid',
    'flowchart LR',
    'A-->B',
    '```',
  ].join('\n');
}

function setupFactoryDemandDir(root, demandId = 'F001-biz-check') {
  createInstalledProject(root, { allowFactory: true, mode: 'factory', activeDemand: demandId });
  const specDir = join(root, '_sdd', 'specs', demandId);
  mkdirSync(specDir, { recursive: true });
  writeFileSync(
    join(specDir, 'factory-run.json'),
    JSON.stringify({
      schema_version: '2.4',
      demand_id: demandId,
      idea: 'SaaS de agendamentos para clínicas',
      autonomy: 'checkpoint',
      stage: 'business',
      created_at: new Date().toISOString(),
    }),
    'utf8'
  );
  const state = JSON.parse(readFileSync(join(root, '.specman', 'state.json'), 'utf8'));
  return { specDir, state };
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
    writeFileSync(join(specDir, 'evidence.md'), validEvidenceContent(real.demand_id), 'utf8');
    writeFileSync(join(specDir, 'business-case.md'), validBusinessCaseContent(), 'utf8');

    const bizOk = runValidation(newDir, { phase: 'business' });
    assert.equal(bizOk.ok, true, bizOk.errors.join('; '));
    assert.equal(detectResumableDemand(newDir).demand.stage, 'business_approval');

    recordGateDecision(newDir, stateObj, { gateName: 'business', decision: 'approved', interactiveConfirmed: true, note: 'MVP fechado' });
    assert.equal(detectResumableDemand(newDir).demand.stage, 'cto');

    assert.equal(runValidation(newDir, { phase: 'cto' }).ok, false);
    writeFileSync(join(specDir, 'cto-blueprint.md'), validCtoBlueprintContent(), 'utf8');
    const ctoOk = runValidation(newDir, { phase: 'cto', strict: true });
    assert.equal(ctoOk.ok, true, ctoOk.errors.join('; '));
    assert.equal(detectResumableDemand(newDir).demand.stage, 'cto_approval');

    // Antes de aprovar gate cto, validate --phase requirements --strict bloqueia
    writeFileSync(
      join(specDir, 'requirements.md'),
      '# Req\n### REQ-01 — Agendamentos\n> **Origem:** BIZ-01, PRC-01\n- [ ] AC-01.1: ok\n',
      'utf8'
    );
    assert.equal(runValidation(newDir, { phase: 'requirements', strict: true }).ok, false);

    const ctoGate = recordGateDecision(newDir, stateObj, { gateName: 'cto', decision: 'approved', interactiveConfirmed: true, note: 'Stack aprovada' });
    assert.ok(ctoGate.handoffPath && existsSync(join(newDir, ctoGate.handoffPath)), 'handoff-factory.md gerado automaticamente');
    const handoffText = readFileSync(join(newDir, ctoGate.handoffPath), 'utf8');
    assert.match(handoffText, /BIZ-01 \(Cliente e dor\)/);
    assert.match(handoffText, /MET-01 \(Métrica principal\)/);
    assert.match(handoffText, /PRC-01 \(Preço testado\)/);
    assert.match(handoffText, /EVT-01 \(Evidência de pagamento ou uso\)/);
    assert.match(handoffText, /KILL-01 \(Critério de matar ou pivotar\)/);

    assert.equal(runValidation(newDir, { phase: 'requirements', strict: true }).ok, true);

    // Feature sem origem rastreável volta para decisão humana
    writeFileSync(
      join(specDir, 'requirements.md'),
      '# Req\n### REQ-01 — Feature sem origem\n- [ ] AC-01.1: ok\n',
      'utf8'
    );
    const reqNoOrigin = runValidation(newDir, { phase: 'requirements', strict: true });
    assert.equal(reqNoOrigin.ok, false);
    assert.ok(reqNoOrigin.errors.some((e) => e.includes('Feature sem origem volta para decisão humana')));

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

test('validate --phase business falha quando evidence.md está ausente', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-biz-noev-'));
  try {
    const { specDir } = setupFactoryDemandDir(dir);
    writeFileSync(join(specDir, 'business-case.md'), validBusinessCaseContent(), 'utf8');

    const res = runValidation(dir, { phase: 'business' });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('evidence.md ausente')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('validate --phase business falha quando evidence.md não separa Fatos observados de Hipóteses', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-biz-nofact-'));
  try {
    const { specDir } = setupFactoryDemandDir(dir);
    const mixedEvidence = validEvidenceContent()
      .replace('## 1. Fatos Observados (`EVD-01`)', '## 1. Contexto Geral (`EVD-01`)')
      .replace('## 2. Hipóteses (`EVD-02`)', '## 2. Ideias (`EVD-02`)')
      .replace('- **Hipóteses de dor, preço e canal:**', '- **Ideias gerais:**');
    writeFileSync(join(specDir, 'evidence.md'), mixedEvidence, 'utf8');
    writeFileSync(join(specDir, 'business-case.md'), validBusinessCaseContent(), 'utf8');

    const res = runValidation(dir, { phase: 'business' });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('Fatos observados') && e.includes('Hipóteses')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('validate --phase business falha quando preço está sem âncora no gasto atual', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-biz-noanchor-'));
  try {
    const { specDir } = setupFactoryDemandDir(dir);
    writeFileSync(join(specDir, 'evidence.md'), validEvidenceContent(), 'utf8');
    const bizNoAnchor = validBusinessCaseContent().replace(
      '- **Âncora de preço (gasto atual do mercado):** Ancorado em R$ 290/mês do Software X e ~R$ 1.800/mês de faltas.',
      '- **Âncora de preço (gasto atual do mercado):** ...'
    );
    writeFileSync(join(specDir, 'business-case.md'), bizNoAnchor, 'utf8');

    const res = runValidation(dir, { phase: 'business' });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('preço sem âncora')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('validate --phase business falha quando preço está sem plano de teste', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-biz-notestplan-'));
  try {
    const { specDir } = setupFactoryDemandDir(dir);
    const evBarePrice = validEvidenceContent().replace(
      '- **Teste de preço (âncora + plano de teste):** Ancorado no Software X (R$ 290/mês); testar com página de oferta e pré-venda para 10 clínicas fora do círculo pessoal',
      '- **Teste de preço:** R$ 99/mês'
    );
    const bizNoTestPlan = validBusinessCaseContent().replace(
      '- **Plano de teste de preço:** Página de oferta com preço R$ 99/mês e cobrança de piloto para 10 clínicas fora do círculo pessoal.',
      '- **Plano de teste de preço:** ...'
    );
    writeFileSync(join(specDir, 'evidence.md'), evBarePrice, 'utf8');
    writeFileSync(join(specDir, 'business-case.md'), bizNoTestPlan, 'utf8');

    const res = runValidation(dir, { phase: 'business' });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('preço sem plano de teste')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('validate --phase business falha quando distribuição não está declarada', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-biz-nodist-'));
  try {
    const { specDir } = setupFactoryDemandDir(dir);
    const evNoDist = validEvidenceContent().replace(
      '- **Custo de distribuição observado:** Web direto (licença R$ 0); gateway PIX/cartão 2,99% + R$ 0,49\n',
      ''
    );
    const bizNoDist = validBusinessCaseContent()
      .replace('## 4. Distribuição, Conta Simples & Aquisição Repetível', '## 4. Conta Simples & Aquisição Repetível')
      .replace(
        '- **Distribuição (canal, licença e comissão):** Web direto (licença R$ 0, sem revisão de loja), gateway 2,99% + R$ 0,49.\n',
        ''
      );
    writeFileSync(join(specDir, 'evidence.md'), evNoDist, 'utf8');
    writeFileSync(join(specDir, 'business-case.md'), bizNoDist, 'utf8');

    const res = runValidation(dir, { phase: 'business' });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('distribuição não declarada')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('validate --phase business falha quando métrica principal ou critério de matar/pivotar está ausente', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-biz-nokill-'));
  try {
    const { specDir } = setupFactoryDemandDir(dir);
    const evNoMetricKill = validEvidenceContent()
      .replace('- **Métrica de sucesso do MVP:** 5 clínicas ativas confirmando 30+ consultas/semana em 30 dias', '- **Métrica de sucesso do MVP:** ...')
      .replace('- **Critério de matar ou pivotar:** Menos de 2 clínicas pagantes após 30 dias com os 10 primeiros leads', '- **Critério de matar ou pivotar:** ...');
    const bizNoMetricKill = validBusinessCaseContent()
      .replace('- **Métrica principal (`MET-01`):** 5 clínicas ativas confirmando 30+ consultas/semana em 30 dias.', '- **Métrica principal (`MET-01`):** ...')
      .replace('- **Critério objetivo de matar ou pivotar (`KILL-01`):** Menos de 2 clínicas pagantes após 30 dias.', '- **Critério objetivo de matar ou pivotar (`KILL-01`):** ...');

    writeFileSync(join(specDir, 'evidence.md'), evNoMetricKill, 'utf8');
    writeFileSync(join(specDir, 'business-case.md'), bizNoMetricKill, 'utf8');

    const res = runValidation(dir, { phase: 'business' });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('Métrica de sucesso do MVP')));
    assert.ok(res.errors.some((e) => e.includes('Critério de matar ou pivotar')));
    assert.ok(res.errors.some((e) => e.includes('métrica principal (MET-01)')));
    assert.ok(res.errors.some((e) => e.includes('critério objetivo de matar ou pivotar (KILL-01)')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('validate --phase business falha quando gate business foi aprovado sobre artefato alterado depois', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-biz-tamper-'));
  try {
    const { specDir, state } = setupFactoryDemandDir(dir);
    writeFileSync(join(specDir, 'evidence.md'), validEvidenceContent(), 'utf8');
    writeFileSync(join(specDir, 'business-case.md'), validBusinessCaseContent(), 'utf8');

    assert.equal(runValidation(dir, { phase: 'business' }).ok, true);
    recordGateDecision(dir, state, { gateName: 'business', decision: 'approved', interactiveConfirmed: true });
    assert.equal(runValidation(dir, { phase: 'business' }).ok, true);

    // Editar evidence.md depois do gate business invalida o gate automaticamente
    writeFileSync(
      join(specDir, 'evidence.md'),
      validEvidenceContent() + '\n<!-- alteracao apos aprovacao humana -->\n',
      'utf8'
    );
    const resAfterEdit = runValidation(dir, { phase: 'business' });
    assert.equal(resAfterEdit.ok, false);
    assert.ok(resAfterEdit.errors.some((e) => e.includes('Gate "business" invalidado') && e.includes('SHA-256')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('validate --phase cto falha quando cto-blueprint.md omite custo e prazo de distribuição', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-cto-nodist-'));
  try {
    const { specDir } = setupFactoryDemandDir(dir);
    writeFileSync(
      join(specDir, 'cto-blueprint.md'),
      '# CTO Blueprint\n## Stack\nMonólito modular.\n## Auth & Billing\nJWT + tenant_id + billing.\n## Infra & Custo\nDocker ~R$ 100/mês.\n```mermaid\nflowchart LR\nA-->B\n```\n',
      'utf8'
    );

    const res = runValidation(dir, { phase: 'cto' });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('custo e prazo de distribuição')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
