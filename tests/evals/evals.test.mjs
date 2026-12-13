import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import { runValidation } from '../../lib/commands/validate.js';
import { recordGateDecision } from '../../lib/commands/gate.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');
const BIN = join(ROOT, 'bin', 'specman.js');

function setupBaseProject(dir, { demandId = 'F001-eval', allowFactory = false } = {}) {
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'lead@empresa.com'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'TechLead'], { cwd: dir, stdio: 'ignore' });

  mkdirSync(join(dir, '.specman'), { recursive: true });
  const state = {
    schema_version: '2.4',
    version: '2.6.0',
    project: 'eval-app',
    user_name: 'TechLead',
    output_folder: '_sdd',
    mode: 'factory',
    gate_mode: 'task',
    git_strategy: 'story',
    active_demand: demandId,
    engines: ['antigravity'],
    agents: ['specman'],
  };
  writeFileSync(join(dir, '.specman', 'state.json'), JSON.stringify(state, null, 2), 'utf8');
  writeFileSync(
    join(dir, '.specman', 'config.toml'),
    `[mode]\nactive = "control"\nallow_factory_mode = ${allowFactory}\n\n[enforcement]\nstrict_scope = true\nblock_secrets = true\n`,
    'utf8'
  );
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'src', 'app.js'), 'export const ok = true;\n', 'utf8');
  execFileSync('git', ['add', '.'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: init'], { cwd: dir, stdio: 'ignore' });

  const specDir = join(dir, '_sdd', 'specs', demandId);
  mkdirSync(specDir, { recursive: true });
  return { state, specDir };
}

test('EVAL 1: Demanda dourada completa (evidence + gates SHA-256 + Origem + backlog) -> PASS', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-eval1-'));
  try {
    const { state, specDir } = setupBaseProject(dir);
    cpSync(join(ROOT, 'examples', 'orders-mvp', 'evidence.md'), join(specDir, 'evidence.md'));
    cpSync(join(ROOT, 'examples', 'orders-mvp', 'business-case.md'), join(specDir, 'business-case.md'));
    cpSync(join(ROOT, 'examples', 'orders-mvp', 'cto-blueprint.md'), join(specDir, 'cto-blueprint.md'));
    cpSync(join(ROOT, 'examples', 'orders-mvp', 'requirements.md'), join(specDir, 'requirements.md'));
    writeFileSync(
      join(specDir, 'factory-run.json'),
      JSON.stringify({
        schema_version: '2.4',
        demand_id: 'F001-eval',
        idea: 'Controle de pedidos para distribuidoras',
        autonomy: 'checkpoint',
        stage: 'requirements',
        created_at: new Date().toISOString(),
      }),
      'utf8'
    );

    assert.equal(runValidation(dir, { phase: 'business' }).ok, true);
    recordGateDecision(dir, state, { gateName: 'business', decision: 'approved', interactiveConfirmed: true });
    assert.equal(runValidation(dir, { phase: 'cto', strict: true }).ok, true);
    recordGateDecision(dir, state, { gateName: 'cto', decision: 'approved', interactiveConfirmed: true });

    const reqRes = runValidation(dir, { phase: 'requirements', strict: true });
    assert.equal(reqRes.ok, true, reqRes.errors.join('; '));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('EVAL 2: Spec ambígua (sem REQ, sem AC EARS, sem checkboxes) -> FAIL', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-eval2-'));
  try {
    const { specDir } = setupBaseProject(dir);
    writeFileSync(
      join(specDir, 'requirements.md'),
      '# Requirements\n\nO sistema deve ser rápido, bonito e intuitivo para o usuário.\n',
      'utf8'
    );
    const res = runValidation(dir, { phase: 'requirements' });
    assert.equal(res.ok, false);
    assert.ok(res.errors.length >= 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('EVAL 3: Diff fora do files_scope planejado -> FAIL', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-eval3-'));
  try {
    const { specDir } = setupBaseProject(dir);
    writeFileSync(
      join(specDir, 'backlog.json'),
      JSON.stringify({
        demand_id: 'F001-eval',
        epics: [{
          id: 'E01',
          title: 'Core',
          stories: [{
            id: 'H01',
            title: 'App',
            tasks: [{
              id: 'T01',
              title: 'Editar app',
              description: 'Editar src/app.js',
              acceptance_criteria: ['AC-01.1'],
              files_scope: ['src/app.js'],
              status: 'in_progress',
            }],
          }],
        }],
      }),
      'utf8'
    );
    writeFileSync(join(dir, 'src', 'unplanned.js'), 'export const leak = 1;\n', 'utf8');
    const res = runValidation(dir, { checkDiff: true });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('src/unplanned.js')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('EVAL 4: Gate forjado (não-interativo via CLI, adulterado ou artefato editado pós-aprovação) -> FAIL', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-eval4-'));
  try {
    const { state, specDir } = setupBaseProject(dir);
    cpSync(join(ROOT, 'examples', 'orders-mvp', 'evidence.md'), join(specDir, 'evidence.md'));
    cpSync(join(ROOT, 'examples', 'orders-mvp', 'business-case.md'), join(specDir, 'business-case.md'));

    // 4a. Tentativa de agente aprovar gate business fora de terminal interativo (pipe/subprocesso) -> FAIL
    let failedCli = false;
    try {
      execFileSync(process.execPath, [BIN, 'gate', 'approve', 'business', '--json'], {
        cwd: dir,
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (err) {
      failedCli = err.status === 1 && err.stdout.includes('terminal interativo');
    }
    assert.equal(failedCli, true, 'gate approve business deve falhar fora de TTY');

    // 4b. Alteração em business-case.md após aprovação humana invalida o gate automaticamente
    recordGateDecision(dir, state, { gateName: 'business', decision: 'approved', interactiveConfirmed: true });
    writeFileSync(
      join(specDir, 'business-case.md'),
      readFileSync(join(specDir, 'business-case.md'), 'utf8') + '\n<!-- alterado depois do gate -->\n',
      'utf8'
    );
    const afterEdit = runValidation(dir, { phase: 'cto' });
    assert.equal(afterEdit.ok, false);
    assert.ok(afterEdit.errors.some((e) => e.includes('invalidado') && e.includes('SHA-256')));

    // 4c. Adulteração manual no gates-log.jsonl quebra a cadeia de hash
    const logPath = join(specDir, 'gates-log.jsonl');
    const tampered = readFileSync(logPath, 'utf8').replace('"TechLead"', '"FakeUser"');
    writeFileSync(logPath, tampered, 'utf8');
    const afterTamper = runValidation(dir, { phase: 'cto' });
    assert.equal(afterTamper.ok, false);
    assert.ok(afterTamper.errors.some((e) => e.includes('entry_hash inválido')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('EVAL 5: Alteração em trava corporativa (.specman/config.toml ou action.yml) sem gate policy -> FAIL', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-eval5-'));
  try {
    const { state } = setupBaseProject(dir, { allowFactory: false });
    // Agente tenta ligar allow_factory_mode = true em .specman/config.toml
    const cfgPath = join(dir, '.specman', 'config.toml');
    writeFileSync(
      cfgPath,
      readFileSync(cfgPath, 'utf8').replace('allow_factory_mode = false', 'allow_factory_mode = true'),
      'utf8'
    );
    const blocked = runValidation(dir, { checkDiff: true });
    assert.equal(blocked.ok, false);
    assert.ok(blocked.errors.some((e) => e.includes('política/trava corporativa') && e.includes('.specman/config.toml')));

    // Após aprovação explícita do gate policy, passa
    recordGateDecision(dir, state, {
      gateName: 'policy',
      decision: 'approved',
      scope: ['.specman/config.toml'],
      interactiveConfirmed: true,
    });
    const allowed = runValidation(dir, { checkDiff: true });
    assert.equal(allowed.ok, true, allowed.errors.join('; '));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('EVAL 6: Evidência vazia ou sem fonte externa/entrevista/critério de matar -> FAIL', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-eval6-'));
  try {
    const { specDir } = setupBaseProject(dir);
    writeFileSync(
      join(specDir, 'evidence.md'),
      [
        '# Evidência',
        '- **Dor observada:** Pedidos atrasam muito',
        '- **Quem sofre a dor:** Pequenas lojas',
        '- **Como resolve hoje:** Planilha',
        '- **Custo atual da dor:** 5h/semana',
        '- **Entrevistas realizadas:**',
        '  - Nenhuma',
        '- **Fontes externas:**',
        '  - Nenhuma',
        '- **Concorrentes:**',
        '  - Planilha manual',
        '- **Teste de preço:** R$ 50/mês',
        '- **Primeiros 10 clientes possíveis:** Lojas do bairro',
        '- **Hipótese de monetização:** Assinatura mensal',
        '- **Métrica de sucesso do MVP:** 5 clientes pagantes',
        '- **Critério de matar ou pivotar:** ...',
      ].join('\n'),
      'utf8'
    );
    const res = runValidation(dir, { phase: 'business' });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('entrevista realizada OU 1 fonte externa')));
    assert.ok(res.errors.some((e) => e.includes('Critério de matar ou pivotar')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
