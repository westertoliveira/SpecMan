// ESLint flat config para Spec-Man (Node ESM + TypeScript incremental)
// Requer devDependencies: npm install -D eslint typescript-eslint typescript @types/node
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['node_modules/**', 'dist/**', 'tests/fixtures/**', '.specman/**'],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  }
);
