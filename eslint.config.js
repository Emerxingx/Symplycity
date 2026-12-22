// ESLint flat config (P-03). jsx-a11y is left out until it supports ESLint 10 (ADR-0002);
// axe in Playwright (Q-01) covers accessibility on every page.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';
import globals from 'globals';

// RC10: all time comes from the now() helper so SYMPLY_NOW can freeze it in tests.
const noDirectDate = {
  'no-restricted-syntax': [
    'error',
    {
      selector: "NewExpression[callee.name='Date'][arguments.length=0]",
      message: 'Use now() from src/lib/now.ts instead of new Date() (RC10).',
    },
    {
      selector: "MemberExpression[object.name='Date'][property.name='now']",
      message: 'Use now() from src/lib/now.ts instead of Date.now() (RC10).',
    },
    {
      selector: "CallExpression[callee.name='Date']",
      message: 'Date() returns the current time; use now() from src/lib/now.ts (RC10).',
    },
    {
      selector: "MemberExpression[object.name='globalThis'][property.name='Date']",
      message: 'Use now() from src/lib/now.ts, not globalThis.Date (RC10).',
    },
  ],
};

export default tseslint.config(
  {
    ignores: [
      'dist/',
      // Generated, size-capped production scripts (dist-audit caps: nav.js 6 kB, rail.js 13 kB). Their readable sources in src/scripts-source/ ARE linted;
      // rebuild with npm run build:js (npm run verify checks they match).
      'public/js/nav.js',
      'public/js/rail.js',
      'dist-cms/',
      '.astro/',
      'node_modules/',
      'reports/',
      'bridge/',
      'playwright-report/',
      'test-results/',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  { languageOptions: { globals: { ...globals.node } } },
  {
    files: ['public/js/**/*.js', 'src/scripts-source/**/*.js'],
    languageOptions: { globals: { ...globals.browser } },
  },
  { files: ['src/**/*.{ts,astro,js,mjs}'], rules: noDirectDate },
  { files: ['src/lib/now.ts'], rules: { 'no-restricted-syntax': 'off' } },
);
