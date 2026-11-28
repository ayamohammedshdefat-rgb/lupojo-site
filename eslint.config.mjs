import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    // App code must never read the seed file: all content comes from Firestore.
    // The Firebase client SDK is for the dashboard sign-in only (public pages ship no Firebase JS).
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/firebase-client.ts', 'src/components/admin/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/scripts/**', '**/seed/**', '**/lupo-menu.json'],
              message: 'App code must read menu content from Firestore, never from the seed file.',
            },
            {
              group: ['firebase', 'firebase/*', '@/lib/firebase-client'],
              message: 'The Firebase client SDK is only allowed in the dashboard (src/components/admin).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/lib/firebase-client.ts', 'src/components/admin/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/scripts/**', '**/seed/**', '**/lupo-menu.json'],
              message: 'App code must read menu content from Firestore, never from the seed file.',
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'reference/**',
    'test-results/**',
    'playwright-report/**',
  ]),
]);

export default eslintConfig;
