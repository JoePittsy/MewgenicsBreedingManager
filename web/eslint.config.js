import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const MAX_FILE_LINES = 200;
const MAX_FUNCTION_LINES = 60;

/** Stops the given folders being imported, so each layer only knows the ones below it. */
const forbid = (files, folders) => ({
  files: [files],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: folders.map((folder) => ({
        group: [`**/${folder}/**`],
        message: `This layer must not depend on ${folder}/.`,
      })),
    }],
  },
});

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  { files: ['**/*.{ts,tsx}'], ...hooks.configs.flat.recommended },
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }] } },
  {
    files: ['src/**/*.{ts,tsx}', 'scripts/**/*.ts'],
    rules: {
      'max-lines': ['error', { max: MAX_FILE_LINES, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: MAX_FUNCTION_LINES, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 12],
      'max-depth': ['error', 3],
      'max-params': ['error', 4],
      eqeqeq: 'error',
      'no-console': 'error',
    },
  },
  forbid('src/core/**', ['art', 'ui', 'worker', 'live', 'storage', 'state']),
  forbid('src/live/**', ['ui', 'state', 'storage']),
  forbid('src/storage/**', ['ui', 'state', 'live']),
  forbid('src/art/**', ['ui', 'worker', 'live', 'storage', 'state']),
  forbid('src/worker/**', ['ui', 'state', 'live', 'storage']),
  forbid('src/state/**', ['ui']),
);
