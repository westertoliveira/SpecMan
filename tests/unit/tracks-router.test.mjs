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

test('analyzeDemandRisk classifica tipo, fatias e gatilhos de risco corretamente', () => {
  const ui = analyzeDemandRisk('trocar cor do botão salvar na tela de perfil');
  assert.equal(ui.demandType, 'ui_tweak');
  assert.equal(ui.recommendedMode, 'control');
  assert.equal(ui.sliceScope, 'single_task');
  assert.ok(ui.riskFlags.includes('frontend'));

  const largeFeature = analyzeDemandRisk('criar modulo de assinaturas e cobranca recorrente');
  assert.equal(largeFeature.recommendedMode, 'control');
  assert.equal(largeFeature.needsPlanner, true);

  const hotfixAuth = analyzeDemandRisk('corrigir erro 500 no login JWT');
  assert.equal(hotfixAuth.demandType, 'hotfix');
  assert.equal(hotfixAuth.recommendedMode, 'control');
  assert.equal(hotfixAuth.sliceScope, 'single_task');
  assert.equal(hotfixAuth.needsPlanner, false);
  assert.equal(hotfixAuth.needsSecurity, true);
  assert.ok(hotfixAuth.riskFlags.includes('auth'));

  const stackUpgrade = analyzeDemandRisk('upgrade Spring Boot 2.7 para Spring Boot 3.3 com Java 21');
  assert.equal(stackUpgrade.demandType, 'upgrade');
  assert.equal(stackUpgrade.recommendedMode, 'control');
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

test('startDemand inicia em control (trilha lite), alias autopilot vira gate, learn combinável; cria intent/brief', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-modes-start-'));
  const prevCwd = process.cwd();
  try {
    initGitRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);
    execFileSync('git', ['add', '-A'], { cwd: tmp, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'chore: install specman'], { cwd: tmp, stdio: 'ignore' });

    const started = startDemand(tmp, 'trocar cor do botão salvar na tela de perfil', { mode: 'control' });
    assert.equal(started.ok, true);
    assert.equal(started.mode, 'control');
    assert.equal(started.seq, 1);
    assert.ok(started.demand_id.startsWith('001-D001-'));
    assert.ok(started.active_agents.includes('specman'));
    assert.ok(started.active_agents.includes('specman-qa-engineer'));

    const historyPath = join(tmp, '.specman', 'HISTORY.md');
    assert.equal(existsSync(historyPath), true);
    const historyContent = readFileSync(historyPath, 'utf8');
    assert.ok(historyContent.includes('**#001**') && historyContent.includes(started.demand_id));

    const constitutionPath = join(tmp, '.specman', 'constitution.md');
    assert.equal(existsSync(constitutionPath), true);

    assert.equal(started.track, 'lite');
    assert.ok(started.created_files.some((f) => f.endsWith('intent.md')));
    assert.ok(started.created_files.some((f) => f.endsWith('brief.md')));
    const autoStarted = startDemand(tmp, 'adicionar endpoint de pedidos', { mode: 'autopilot' });
    assert.equal(autoStarted.ok, true);
    assert.equal(autoStarted.mode, 'control');
    assert.equal(autoStarted.gate_mode, 'autopilot');

    const learnStarted = startDemand(tmp, 'implementar serviço de autenticação', { mode: 'learn', stack: 'node-ts' });
    assert.equal(learnStarted.ok, true);
    assert.equal(learnStarted.mode, 'learn');
    assert.equal(learnStarted.learn_mode, true);
    const guidePath = join(tmp, '.specman', 'learn', learnStarted.current_lesson, 'lesson.md');
    const guideText = readFileSync(guidePath, 'utf8');
    assert.match(guideText, /Decisões Técnicas e Motivos/i);
    assert.match(guideText, /Código-fonte completo comentado/i);

    const valOk = runValidation(tmp);
    assert.equal(valOk.ok, true, `Esperava validação OK, erros: ${valOk.errors.join('; ')}`);
    assert.equal(valOk.mode, 'learn');
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});
