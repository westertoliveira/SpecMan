import test from 'node:test';
import assert from 'node:assert/strict';
import { checkParallelScopeConflicts } from '../../dist/validator/parallel-checks.js';

test('checkParallelScopeConflicts detects overlapping files_scope without depends_on', () => {
  const res = checkParallelScopeConflicts(
    [
      { id: 'T01', status: 'pending', depends_on: [], files_scope: ['src/orders/service.ts'] },
      { id: 'T02', status: 'pending', depends_on: [], files_scope: ['src/orders/**'] },
    ],
    { strict: false }
  );
  assert.equal(res.conflicts.length, 1);
  assert.equal(res.warnings.length, 1);
  assert.match(res.warnings[0], /T01/);
  assert.match(res.warnings[0], /T02/);
});

test('checkParallelScopeConflicts allows overlap when tasks are serialized via depends_on', () => {
  const res = checkParallelScopeConflicts(
    [
      { id: 'T01', status: 'pending', depends_on: [], files_scope: ['src/orders/service.ts'] },
      { id: 'T02', status: 'pending', depends_on: ['T01'], files_scope: ['src/orders/service.ts'] },
    ],
    { strict: true }
  );
  assert.equal(res.ok, true);
  assert.equal(res.conflicts.length, 0);
});
