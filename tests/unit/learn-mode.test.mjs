import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import install from '../../lib/commands/install.js';
import { startDemand } from '../../lib/commands/start.js';
import { recordCheckpoint, revealHint, revealSolution, sealSolution } from '../../lib/commands/learn.js';
import { runValidation } from '../../lib/commands/validate.js';

function initRepo(dir) {
  execFileSync('git', ['init', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@spec-man.dev'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir, stdio: 'ignore' });
  mkdirSync(join(dir, 'src'), { recursive: true });
  writeFileSync(join(dir, 'src', 'app.js'), 'export const app = () => "ok";\n', 'utf8');
  execFileSync('git', ['add', '-A'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: init'], { cwd: dir, stdio: 'ignore' });
}

test('modo learn cria licao, registra dicas progressivas, checkpoint e valida solucao lacrada SHA-256', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'specman-learn-'));
  const prevCwd = process.cwd();
  try {
    initRepo(tmp);
    process.chdir(tmp);
    await install(['--yes', '--engines=claude-code']);

    const started = startDemand(tmp, 'criar endpoint de catalogo', { track: 'lite', learn: true, stack: 'quarkus' });
    assert.equal(started.ok, true);
    assert.equal(started.learn_mode, true);
    assert.equal(started.stack, 'quarkus');
    assert.ok(started.active_agents.includes('specman-mentor'));
    assert.ok(!started.active_agents.includes('specman-dev-senior-backend'));

    const lessonId = started.current_lesson;
    const lessonDir = join(tmp, '_sdd', 'learn', lessonId);
    assert.equal(existsSync(join(lessonDir, 'lesson.md')), true);
    assert.equal(existsSync(join(lessonDir, 'hints.md')), true);
    assert.equal(existsSync(join(lessonDir, 'solution.md')), true);
    assert.equal(existsSync(join(lessonDir, 'notes.md')), true);

    const briefPath = join(tmp, '_sdd', 'specs', started.demand_id, 'brief.md');
    writeFileSync(briefPath, readFileSync(briefPath, 'utf8').replace('`<!-- caminho/do/arquivo.ext -->`', '`src/app.js`'), 'utf8');

    // Dicas progressivas
    const hint2 = revealHint(tmp, 2);
    assert.equal(hint2.ok, true);
    assert.equal(hint2.max_hint_level, 2);

    // Checkpoint
    const cp = recordCheckpoint(tmp, { cmd: 'node -e "process.exit(0)"' });
    assert.equal(cp.ok, true);
    assert.equal(cp.status, 'checkpoint_passed');

    // Validação determinística do modo learn
    const valOk = runValidation(tmp);
    assert.equal(valOk.ok, true, `Erros inesperados: ${valOk.errors.join('; ')}`);

    // Lacra e revela solução íntegra
    const sealed = sealSolution(tmp);
    assert.equal(sealed.ok, true);
    const revOk = revealSolution(tmp);
    assert.equal(revOk.ok, true);
    assert.equal(revOk.intact, true);

    // Se adulterar solution.md após lacre, validate bloqueia
    writeFileSync(join(lessonDir, 'solution.md'), '# adulterada\n', 'utf8');
    const valTampered = runValidation(tmp);
    assert.equal(valTampered.ok, false);
    assert.ok(valTampered.errors.some((e) => e.includes('lacre SHA-256')));
  } finally {
    process.chdir(prevCwd);
    rmSync(tmp, { recursive: true, force: true });
  }
});
