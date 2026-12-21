import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import nextPlugin from '@next/eslint-plugin-next';
import reactHooks from 'eslint-plugin-react-hooks';
import pluginQuery from '@tanstack/eslint-plugin-query';

/**
 * Guardrails for the TanStack Query migration and the React Compiler:
 * - react-hooks `recommended` includes the compiler diagnostics (purity, refs, set-state-in-render,
 *   immutability, …). Code the compiler can't optimise shows up here before it is enabled.
 * - @tanstack/query checks query-key dependencies, rest-destructuring and a stable QueryClient.
 */
export default defineConfig(
  {
    ignores: ['.next/**', '.next-*/**', '.test-dist/**', 'next-env.d.ts', 'node_modules/**'],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  pluginQuery.configs['flat/recommended'],
  nextPlugin.configs['core-web-vitals'],
  {
    rules: {
      // Leading underscore marks intentionally unused bindings (e.g. omitted rest fields).
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },
);
