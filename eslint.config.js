// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*'],
  },
  {
    // BabyByDay has no pop-ups, ever: status and confirmations are inline (see AGENTS.md).
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Modal', 'Alert'],
              message: 'BabyByDay has no pop-ups. Show it inline instead (InlineNotice, an inline confirm row).',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'alert', message: 'No pop-ups: show it inline.' },
        { name: 'confirm', message: 'No pop-ups: confirm inline.' },
        { name: 'prompt', message: 'No pop-ups: ask inline.' },
      ],
    },
  },
]);
