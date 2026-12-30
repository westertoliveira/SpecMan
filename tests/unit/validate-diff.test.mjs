import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import { runValidation } from '../../dist/commands/validate.js';
import { recordGateDecision } from '../../dist/commands/gate.js';
import { matchesGlob, checkSecretsInDiff, checkFilesScope } from '../../dist/validator/diff-checks.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = resolve(__dirname, '..', 'fixtures');

function initGitRepo(dir) {
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'ci@specman.dev'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'SpecMan CI'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['add', '.'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: initial fixture'], { cwd: dir, stdio: 'ignore' });
}

function setupSpecmanDemand(dir, { filesScope, approvedDeps = [], maxDiffFiles = 25, maxDiffLines = 1200 }) {
  mkdirSync(join(dir, '.specman'), { recursive: true });
  writeFileSync(
    join(dir, '.specman', 'state.json'),
    JSON.stringify({
      schema_version: '2.3',
      version: '2.3.0',
      project: 'fixture-app',
      user_name: 'Lead',
      output_folder: '.specman',
      gate_mode: 'task',
      git_strategy: 'story',
      active_demand: 'D001-orders',
      engines: ['antigravity'],
      agents: ['specman'],
    }, null, 2),
    'utf8'
  );
  writeFileSync(
    join(dir, '.specman', 'config.toml'),
    `[gates]\nexecution_level = "task"\n\n[enforcement]\nstrict_scope = true\nblock_secrets = true\nrequire_migration_gate = true\nrequire_dependency_approval = true\nblock_deleted_tests = true\nmax_diff_files = ${maxDiffFiles}\nmax_diff_lines = ${maxDiffLines}\n`,
    'utf8'
  );

  const specDir = join(dir, '.specman', 'specs', 'D001-orders');
  mkdirSync(specDir, { recursive: true });
  writeFileSync(
    join(specDir, 'requirements.md'),
    '# Requirements\n\n### REQ-01 — Pedidos\n- [ ] **AC-01.1:** Retorna status do pedido.\n',
    'utf8'
  );
  writeFileSync(
    join(specDir, 'tasks.md'),
    '# Tasks\n\n- [ ] **T01** Atualizar serviço (`REQ-01`, `AC-01.1`)\n  - **Objetivo:** Atualizar serviço\n  - **Implementação:**\n    - [ ] `ST01.1` Ajuste\n  - **Testes:** Unitário\n  - **Demo:** Rodar teste\n',
    'utf8'
  );
  writeFileSync(
    join(specDir, 'backlog.json'),
    JSON.stringify({
      demand_id: 'D001-orders',
      approved_dependencies: approvedDeps,
      epics: [
        {
          id: 'E01',
          title: 'Pedidos',
          description: 'Gestão de pedidos',
          acceptance_criteria: ['AC-01.1'],
          stories: [
            {
              id: 'H01',
              title: 'Status',
              description: 'Consultar status',
              acceptance_criteria: ['AC-01.1'],
              tasks: [
                {
                  id: 'T01',
                  title: 'Atualizar OrderService',
                  description: 'Implementar regra de status',
                  acceptance_criteria: ['AC-01.1'],
                  spec_refs: ['REQ-01', 'AC-01.1'],
                  files_scope: filesScope,
                  status: 'in_progress',
                  depends_on: [],
                  subtasks: [{ id: 'ST01.1', title: 'Ajustar status', done: false }],
                },
              ],
            },
          ],
        },
      ],
    }, null, 2),
    'utf8'
  );
  execFileSync('git', ['add', '.specman', '.specman'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: setup specman demand'], { cwd: dir, stdio: 'ignore' });
}

test('matchesGlob suporta prefixos, curingas simples e **', () => {
  assert.equal(matchesGlob('src/main/resources/db/migration/V2__idx.sql', '**/db/migration/**'), true);
  assert.equal(matchesGlob('packages/api/src/index.ts', 'packages/api/**'), true);
  assert.equal(matchesGlob('packages/web/src/App.tsx', 'packages/api/**'), false);
});

test('Java/Spring fixture: bloqueia fora de escopo, migration sem gate, nova dep no pom.xml e teste apagado', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-java-'));
  try {
    cpSync(join(FIXTURES_DIR, 'java-spring-maven'), dir, { recursive: true });
    initGitRepo(dir);
    setupSpecmanDemand(dir, {
      filesScope: ['src/main/java/com/acme/orders/**', 'pom.xml', 'src/main/resources/db/migration/**'],
    });

    // 1. Alteração dentro do escopo -> PASS
    const svcPath = join(dir, 'src/main/java/com/acme/orders/OrderService.java');
    writeFileSync(svcPath, readFileSync(svcPath, 'utf8') + '// updated\n', 'utf8');
    let res = runValidation(dir, { checkDiff: true });
    assert.equal(res.ok, true, res.errors.join('; '));

    // 2. Arquivo fora do escopo -> FAIL
    writeFileSync(join(dir, 'README.md'), '# Unplanned\n', 'utf8');
    res = runValidation(dir, { checkDiff: true });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('fora do files_scope') && e.includes('README.md')));
    unlinkSync(join(dir, 'README.md'));

    // 3. Migration Flyway sem gate -> FAIL; após gate approve db_migration -> PASS
    const migPath = join(dir, 'src/main/resources/db/migration/V2__add_total.sql');
    writeFileSync(migPath, 'ALTER TABLE orders ADD COLUMN total DECIMAL(10,2);\n', 'utf8');
    res = runValidation(dir, { checkDiff: true });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('db_migration')));

    const state = JSON.parse(readFileSync(join(dir, '.specman', 'state.json'), 'utf8'));
    recordGateDecision(dir, state, {
      gateName: 'db_migration',
      decision: 'approved',
      scope: ['src/main/resources/db/migration/V2__add_total.sql'],
      note: 'Aprovado pelo DBA',
      interactiveConfirmed: true,
    });
    res = runValidation(dir, { checkDiff: true });
    assert.equal(res.ok, true, res.errors.join('; '));

    // 4. Nova dependência no pom.xml sem aprovação -> FAIL; após approve -> PASS
    const pomPath = join(dir, 'pom.xml');
    const pom = readFileSync(pomPath, 'utf8').replace(
      '</dependencies>',
      '    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-data-redis</artifactId></dependency>\n  </dependencies>'
    );
    writeFileSync(pomPath, pom, 'utf8');
    res = runValidation(dir, { checkDiff: true });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('spring-boot-starter-data-redis')));

    recordGateDecision(dir, state, {
      gateName: 'dependency_approval',
      decision: 'approved',
      scope: ['spring-boot-starter-data-redis'],
      note: 'Cache Redis aprovado',
      interactiveConfirmed: true,
    });
    res = runValidation(dir, { checkDiff: true });
    assert.equal(res.ok, true, res.errors.join('; '));

    // 5. Teste apagado sem aprovação -> FAIL
    unlinkSync(join(dir, 'src/test/java/com/acme/orders/OrderServiceTest.java'));
    res = runValidation(dir, { checkDiff: true });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('delete_test') && e.includes('OrderServiceTest.java')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Node/TS fixture: bloqueia segredo no diff, nova dep no package.json e diff acima do limite', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-node-'));
  try {
    cpSync(join(FIXTURES_DIR, 'node-ts'), dir, { recursive: true });
    initGitRepo(dir);
    setupSpecmanDemand(dir, {
      filesScope: ['src/**', 'package.json', '.env'],
      maxDiffFiles: 2,
      maxDiffLines: 15,
    });

    // 1. Segredo AWS + arquivo .env -> FAIL
    const svcPath = join(dir, 'src/users/service.ts');
    writeFileSync(svcPath, 'export const awsKey = "AKIAIOSFODNN7EXAMPLE";\n', 'utf8');
    writeFileSync(join(dir, '.env'), 'DB_PASS=supersecret\n', 'utf8');
    let res = runValidation(dir, { checkDiff: true });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('AWS Access Key')));
    assert.ok(res.errors.some((e) => e.includes('Arquivo sensível') && e.includes('.env')));
    unlinkSync(join(dir, '.env'));

    // 2. Placeholder não gera falso positivo
    const placeholderCheck = checkSecretsInDiff([
      { file: 'src/config.ts', status: 'M', addedLines: ['const password = "changeme_example_placeholder";'] },
      { file: '.env.example', status: 'A', addedLines: ['API_KEY=your_key_here'] },
    ]);
    assert.equal(placeholderCheck.ok, true);

    // 3. Nova dependência em package.json -> FAIL
    writeFileSync(svcPath, 'export const ok = true;\n', 'utf8');
    const pkgPath = join(dir, 'package.json');
    writeFileSync(
      pkgPath,
      JSON.stringify({ name: 'node-ts-fixture', version: '1.0.0', dependencies: { zod: '^3.23.0', lodash: '^4.17.21' } }, null, 2),
      'utf8'
    );
    res = runValidation(dir, { checkDiff: true });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('lodash')));

    // 4. Diff budget (linhas > 15) -> FAIL
    writeFileSync(pkgPath, readFileSync(join(FIXTURES_DIR, 'node-ts/package.json'), 'utf8'), 'utf8');
    writeFileSync(svcPath, Array.from({ length: 30 }, (_, i) => `export const v${i} = ${i};`).join('\n') + '\n', 'utf8');
    res = runValidation(dir, { checkDiff: true });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('limite de linhas')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Monorepo fixture: valida --base (comparação de branch de PR) e --task', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-mono-'));
  try {
    cpSync(join(FIXTURES_DIR, 'monorepo'), dir, { recursive: true });
    initGitRepo(dir);
    const baseBranch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim();
    execFileSync('git', ['checkout', '-b', 'feat/api-only'], { cwd: dir, stdio: 'ignore' });

    setupSpecmanDemand(dir, { filesScope: ['packages/api/**'] });
    writeFileSync(join(dir, 'packages/api/src/index.ts'), 'export const apiVersion = "1.1.0";\n', 'utf8');
    writeFileSync(join(dir, 'packages/web/src/App.tsx'), 'export function App() { return "Leak"; }\n', 'utf8');
    execFileSync('git', ['add', 'packages/'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'feat: api and unplanned web change'], { cwd: dir, stdio: 'ignore' });

    const res = runValidation(dir, { checkDiff: true, base: baseBranch, taskId: 'T01' });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('packages/web/src/App.tsx') && e.includes('T01')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Válvula legítima do files_scope permite teste do escopo, lockfile com dep aprovada e config do plano', () => {
  const tasks = [
    {
      id: 'T01',
      files_scope: ['src/orders/OrderService.ts'],
      config_files: ['tsconfig.json'],
    },
  ];

  // 1. Teste correspondente ao escopo + config declarada -> PASS via válvula
  const allowed = checkFilesScope(
    [
      { file: 'src/orders/OrderService.ts', status: 'M' },
      { file: 'tests/orders/OrderService.test.ts', status: 'A' },
      { file: 'tsconfig.json', status: 'M' },
    ],
    { tasks }
  );
  assert.equal(allowed.ok, true, allowed.errors.join('; '));
  assert.equal(allowed.valveAllowed.length, 2);

  // 2. Lockfile bloqueado sem dependency_approval; liberado com approvedDeps ou gate
  const lockBlocked = checkFilesScope(
    [{ file: 'package-lock.json', status: 'M' }],
    { tasks }
  );
  assert.equal(lockBlocked.ok, false);

  const lockAllowed = checkFilesScope(
    [{ file: 'package-lock.json', status: 'M' }],
    { tasks, approvedDeps: ['zod'] }
  );
  assert.equal(lockAllowed.ok, true, lockAllowed.errors.join('; '));
  assert.equal(lockAllowed.valveAllowed[0].reason, 'approved_dependency_lockfile');

  // 3. Teste de outro módulo e config não declarada continuam bloqueados
  const unrelatedBlocked = checkFilesScope(
    [
      { file: 'tests/billing/InvoiceService.test.ts', status: 'A' },
      { file: 'vitest.config.ts', status: 'M' },
    ],
    { tasks }
  );
  assert.equal(unrelatedBlocked.ok, false);
  assert.equal(unrelatedBlocked.outOfScope.length, 2);
});

test('checkSpecDrift em validator/diff/checks.ts aceita .specman/features/ e specs/ legado', async () => {
  const { checkSpecDrift: modularCheckSpecDrift } = await import('../../dist/validator/diff/checks.js');

  const withFeature = modularCheckSpecDrift(
    [
      { status: 'M', file: 'src/auth/login.ts' },
      { status: 'M', file: '.specman/features/001-login/requirements.md' },
    ],
    { outputFolder: '.specman', warnSpecDrift: true, blockSpecDrift: true }
  );
  assert.equal(withFeature.ok, true);
  assert.equal(withFeature.drifted, false);

  const withLegacySpec = modularCheckSpecDrift(
    [
      { status: 'M', file: 'src/auth/login.ts' },
      { status: 'M', file: '.specman/specs/001-login/requirements.md' },
    ],
    { outputFolder: '.specman', warnSpecDrift: true, blockSpecDrift: true }
  );
  assert.equal(withLegacySpec.ok, true);
  assert.equal(withLegacySpec.drifted, false);

  const drifted = modularCheckSpecDrift(
    [{ status: 'M', file: 'src/auth/login.ts' }],
    { outputFolder: '.specman', warnSpecDrift: true, blockSpecDrift: false }
  );
  assert.equal(drifted.drifted, true);
  assert.match(drifted.warnings[0], /\.specman\/features\//);
});
