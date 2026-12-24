import test from 'node:test';
import assert from 'node:assert/strict';
import { checkArchitectureBoundaries } from '../../dist/validator/architecture-checks.js';

test('checkArchitectureBoundaries blocks forbidden imports in matching layer', () => {
  const result = checkArchitectureBoundaries(
    [
      {
        file: 'src/domain/order.ts',
        status: 'M',
        addedLines: ["import { db } from '../infra/postgres.js';"],
      },
    ],
    {
      enabled: true,
      strict: true,
      rules: [
        {
          name: 'domain-no-infra',
          from: 'src/domain/**',
          deny_import: ['../infra/**'],
        },
      ],
    }
  );
  assert.equal(result.ok, false);
  assert.equal(result.violations.length, 1);
  assert.match(result.errors[0], /domain-no-infra/);
});

test('checkArchitectureBoundaries passes when imports follow boundaries', () => {
  const result = checkArchitectureBoundaries(
    [
      {
        file: 'src/domain/order.ts',
        status: 'M',
        addedLines: ["import type { Money } from './money.js';"],
      },
    ],
    {
      enabled: true,
      strict: true,
      rules: [
        {
          name: 'domain-no-infra',
          from: 'src/domain/**',
          deny_import: ['../infra/**'],
        },
      ],
    }
  );
  assert.equal(result.ok, true);
  assert.equal(result.violations.length, 0);
});
