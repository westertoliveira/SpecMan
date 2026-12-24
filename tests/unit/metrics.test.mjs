import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { computeDemandMetrics } from '../../dist/commands/metrics.js';

test('computeDemandMetrics aggregates productivity, bottlenecks, rework, and agent KPIs from features/', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-metrics-'));
  try {
    const demandDir = join(dir, '.specman', 'features', '001-checkout');
    mkdirSync(demandDir, { recursive: true });
    writeFileSync(
      join(demandDir, 'backlog.json'),
      JSON.stringify({
        demand_id: '001-checkout',
        epics: [
          {
            id: 'E1',
            title: 'Checkout',
            stories: [
              {
                id: 'H1',
                title: 'Pix',
                tasks: [
                  { id: 'T01', title: 'API', description: 'API', acceptance_criteria: ['AC-01.1'], status: 'done' },
                  { id: 'T02', title: 'UI', description: 'UI', acceptance_criteria: ['AC-01.2'], status: 'in_progress' },
                ],
              },
            ],
          },
        ],
      })
    );
    writeFileSync(
      join(demandDir, 'flow-state.json'),
      JSON.stringify({
        demand_id: '001-checkout',
        tasks: {
          T01: {
            stage: 'done',
            updated_at: '2026-12-24T01:00:00.000Z',
            history: [
              { stage: 'explore', at: '2026-12-24T00:00:00.000Z', actor: 'specman-backend-engineer', evidence: 'ok' },
              { stage: 'plan', at: '2026-12-24T00:05:00.000Z', actor: 'specman-backend-engineer', evidence: 'ok' },
              { stage: 'build', at: '2026-12-24T00:10:00.000Z', actor: 'specman-backend-engineer', evidence: 'ok' },
              { stage: 'verify', at: '2026-12-24T00:40:00.000Z', actor: 'specman-backend-engineer', evidence: 'ok' },
              { stage: 'build', at: '2026-12-24T00:45:00.000Z', actor: 'specman-backend-engineer', evidence: 'rework' },
              { stage: 'review', at: '2026-12-24T00:50:00.000Z', actor: 'specman-security-reviewer', evidence: 'ok' },
              { stage: 'test', at: '2026-12-24T00:55:00.000Z', actor: 'specman-qa-engineer', evidence: 'ok' },
              { stage: 'done', at: '2026-12-24T01:00:00.000Z', actor: 'specman-product-manager', evidence: 'ok' },
            ],
          },
        },
      })
    );
    writeFileSync(
      join(demandDir, 'review-cycles.json'),
      JSON.stringify({
        demand_id: '001-checkout',
        artifacts: {
          'review.md': { attempts: 2, status: 'APPROVED', history: [] },
        },
      })
    );

    const report = computeDemandMetrics(dir, '.specman', '001-checkout', { write: true });
    assert.equal(report.productivity.tasks_total, 2);
    assert.equal(report.productivity.tasks_done, 1);
    assert.equal(report.productivity.completion_pct, 50);
    assert.equal(report.rework.regressions_count, 1);
    assert.equal(report.rework.review_attempts_total, 2);
    assert.equal(report.bottlenecks.slowest_stage, 'build');
    assert.equal(report.written_files.length, 2);
    assert.ok(report.agents.some((a) => a.actor === 'specman-backend-engineer' && a.rework_transitions === 1));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
