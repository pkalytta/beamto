import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist/', 'docs/stitch/', 'node_modules/', '.claude/', 'server/.wrangler/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: { tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // Der Spielkern darf weder Phaser noch das DOM kennen.
    files: ['src/core/**/*.ts', 'src/content/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['phaser', 'preact', '@preact/*', '../scene/*', '../ui/*'] },
      ],
    },
  },
  {
    // Balancing-Simulation (npm run sim) läuft unter Node.
    files: ['scripts/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Bestenlisten-Server (M10): Cloudflare Worker oder Node.
    files: ['server/**/*.ts'],
    languageOptions: { globals: { ...globals.node, ...globals.serviceworker } },
  },
  prettier,
);
