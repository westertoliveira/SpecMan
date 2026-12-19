import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { analyzeDemandRisk, startDemand, suggestGitFlowBranch } from '../../dist/commands/start.js';
import { runValidation } from '../../dist/commands/validate.js';
import install from '../../dist/commands/install.js';

function initGitRepo(dir) {
  execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@spec-man.dev'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir, stdio: 'ignore' });
  mkdirSync(join(dir, 'src', 'profile'), { recursive: true });
  mkdirSync(join(dir, 'src', 'auth'), { recursive: true });
  writeFileSync(join(dir, 'src', 'profile', 'SaveButton.tsx'), 'export const SaveButton = () => null;\n', 'utf8');
  writeFileSync(join(dir, 'src', 'auth', 'login.ts'), 'export const login = () => true;\n', 'utf8');
  execFileSync('git', ['add', '-A'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: init'], { cwd: dir, stdio: 'ignore' });
}

test('analyzeDemandRisk classifica ui_tweak como lite e demandas amplas como control', () => {
  const ui = analyzeDemandRisk('trocar cor do botão salvar na tela de perfil');
  assert.equal(ui.demandType, 'ui_tweak');
  assert.equal(ui.recommendedTrack, 'lite');
  assert.ok(ui.riskFlags.includes('frontend'));

  const largeFeature = analyzeDemandRisk('criar modulo de assinaturas e cobranca recorrente');
  assert.equal(largeFeature.recommendedTrack, 'control');

  const hotfixAuth = analyzeDemandRisk('corrigir erro 500 no login JWT');
  assert.equal(hotfixAuth.demandType, 'hotfix');
  assert.equal(hotfixAuth.recommendedTrack, 'control');
  assert.equal(hotfixAuth.sliceScope, 'single_task');
  assert.equal(hotfixAuth.needsPlanner, false);
  assert.equal(hotfixAuth.needsSecurity, true);
  assert.ok(hotfixAuth.riskFlags.includes('auth'));

  const stackUpgrade = analyzeDemandRisk('upgrade Spring Boot 2.7 para Spring Boot 3.3 com Java 21');
  assert.equal(stackUpgrade.demandType, 'upgrade');
  assert.equal(stackUpgrade.recommendedTrack, 'control');
  assert.ok(stackUpgrade.riskFlags.includes('dependency_upgrade'));
  assert.ok(stackUpgrade.activeAgents.includes('specman-architect'));
  assert.ok(stackUpgrade.activeAgents.includes('specman-security-reviewer'));
});

test('suggestGitFlowBranch segue padrao GitFlow (main/develop/feature/bugfix/hotfix)', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-gitflow-'));
  try {
    initGitRepo(tmp);
    execFileSync('git', ['checkout', '-b', 'develop'], { cwd: tmp, stdio: 'ignore' });

    const feat = suggestGitFlowBranch('L001', 'botao-perfil', 'ui_tweak', tmp);
    assert.equal(feat.branch, 'feature/l001-botao-perfil');
    assert.equal(feat.baseBranch, 'develop');

    const bug = suggestGitFlowBranch('L002', 'calculo-frete', 'bugfix', tmp);
    assert.equal(bug.branch, 'bugfix/l002-calculo-frete');
    assert.equal(bug.baseBranch, 'develop');

    const hot = suggestGitFlowBranch('D001', 'erro-login', 'hotfix', tmp);
    assert.equal(hot.branch, 'hotfix/d001-erro-login');
    assert.equal(hot.baseBranch, 'main');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('trilha lite cria brief.md, aprova diff no escopo e escalona para control em caminho critico', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-lite-'));
  const prevCwd = process.cwd();
  try {
    initGitRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);
    execFileSync('git', ['add', '-A'], { cwd: tmp, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'chore: install specman'], { cwd: tmp, stdio: 'ignore' });

    const started = startDemand(tmp, 'trocar cor do botão salvar na tela de perfil');
    assert.equal(started.ok, true);
    assert.equal(started.track, 'lite');
    assert.equal(started.seq, 1);
    assert.ok(started.demand_id.startsWith('001-L001-'));
    assert.ok(started.active_agents.includes('specman'));
    assert.ok(started.active_agents.includes('specman-qa-engineer'));

    const historyPath = join(tmp, '.specman', 'HISTORY.md');
    assert.equal(existsSync(historyPath), true);
    const historyContent = readFileSync(historyPath, 'utf8');
    assert.ok(historyContent.includes('**#001**') && historyContent.includes(started.demand_id));

    const constitutionPath = join(tmp, '.specman', 'constitution.md');
    assert.equal(existsSync(constitutionPath), true);

    const briefPath = join(tmp, '.specman', 'specs', started.demand_id, 'brief.md');
    assert.equal(existsSync(briefPath), true);

    // Preenche files_scope em brief.md apenas para SaveButton.tsx
    let brief = readFileSync(briefPath, 'utf8');
    brief = brief.replace('`<!-- caminho/do/arquivo.ext -->`', '`src/profile/SaveButton.tsx`');
    writeFileSync(briefPath, brief, 'utf8');

    // Altera apenas SaveButton.tsx -> deve passar em lite
    writeFileSync(join(tmp, 'src', 'profile', 'SaveButton.tsx'), 'export const SaveButton = () => "blue";\n', 'utf8');
    const okRes = runValidation(tmp, { checkDiff: true });
    assert.equal(okRes.ok, true, `Esperava validação lite OK, erros: ${okRes.errors.join('; ')}`);
    assert.equal(okRes.track, 'lite');

    // Toca caminho crítico (src/auth/login.ts) -> deve bloquear e exigir escalonamento para control
    writeFileSync(join(tmp, 'src', 'auth', 'login.ts'), 'export const login = () => false;\n', 'utf8');
    const escRes = runValidation(tmp, { checkDiff: true });
    assert.equal(escRes.ok, false);
    assert.equal(escRes.checks.liteEscalation?.escalated, true);
    assert.ok(escRes.errors.some((e) => e.includes('Escalonamento obrigatório (lite → control)')));

    // Risco declarado no state.json também dispara escalonamento lite -> control
    const statePath = join(tmp, '.specman', 'state.json');
    const stateObj = JSON.parse(readFileSync(statePath, 'utf8'));
    stateObj.risk_flags = ['auth'];
    writeFileSync(statePath, JSON.stringify(stateObj, null, 2), 'utf8');
    writeFileSync(join(tmp, 'src', 'auth', 'login.ts'), 'export const login = () => true;\n', 'utf8');
    const riskEscRes = runValidation(tmp, { checkDiff: true });
    assert.equal(riskEscRes.ok, false);
    assert.equal(riskEscRes.checks.liteEscalation?.escalated, true);
    assert.ok(riskEscRes.checks.liteEscalation.reasons.some((r) => r.includes('risco declarado')));
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});
