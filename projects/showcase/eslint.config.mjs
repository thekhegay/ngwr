// @ts-check
import tsEslint from 'typescript-eslint';

import rootConfig from '../../eslint.config.mjs';

export default tsEslint.config(
  ...rootConfig,
  {
    files: ['**/*.ts'],
    rules: {
      '@angular-eslint/component-selector': [
        'error',
        {
          type: ['element', 'attribute'],
          prefix: 'ngwr',
          style: 'kebab-case',
        },
      ],
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'ngwr',
          style: 'camelCase',
        },
      ],
      'no-console': 'warn',
    },
  },
  {
    // A preview is one small component, markup and data together.
    files: ['**/*.preview.ts'],
    rules: {
      '@angular-eslint/component-max-inline-declarations': 'off',
    },
  }
);
