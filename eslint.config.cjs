const path = require('node:path');
const eslintPluginUnusedImports = require('eslint-plugin-unused-imports');
const eslintPluginImport = require('eslint-plugin-import');
const eslintPluginUnicorn = require('eslint-plugin-unicorn');

// Inline plugin to enforce folder-specific filename suffixes
const localPlugin = {
  rules: {
    'enforce-suffix': {
      meta: {
        type: 'suggestion',
        docs: { description: 'Require specific filename suffix in a folder' },
        schema: [
          {
            type: 'object',
            properties: {
              suffix: { type: 'string' },
            },
            required: ['suffix'],
            additionalProperties: false,
          },
        ],
        messages: {
          wrongSuffix: "Filename '{{name}}' must end with .{{suffix}}.js",
        },
      },
      create(context) {
        const filename = context.getFilename ? context.getFilename() : context.filename;
        // In case of text input or unknown
        if (!filename || filename === '<text>') {
          return {};
        }
        const base = path.basename(filename);
        return {
          Program() {
            if (base === 'index.js') return;
            const options = context.options && context.options[0] ? context.options[0] : {};
            const expected = `.${options.suffix}.js`;
            if (typeof expected === 'string' && !base.endsWith(expected)) {
              context.report({
                loc: { line: 1, column: 0 },
                messageId: 'wrongSuffix',
                data: { name: base, suffix: options.suffix },
              });
            }
          },
        };
      },
    },
  },
};

module.exports = [
  // Globally ignore example files and generated folders from linting
  {
    ignores: ['src/examples/**', 'backups/**', 'logs/**'],
  },
  {
    files: ['**/*.js'],
    ignores: ['node_modules', 'dist', 'build', 'public', 'uploads'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: {
        require: 'readonly',
        module: 'readonly',
        __dirname: 'readonly',
        process: 'readonly',
      },
    },
    plugins: {
      'unused-imports': eslintPluginUnusedImports,
      import: eslintPluginImport,
      unicorn: eslintPluginUnicorn,
      local: localPlugin,
    },
    settings: {
      'import/resolver': {
        alias: {
          map: [['@', './src']],
          extensions: ['.js', '.json'],
        },
      },
    },
    rules: {
      'unused-imports/no-unused-imports': 'warn',
      'no-unused-vars': 'off',
      // Enforce consistent import order
      'import/order': [
        'error',
        {
          groups: [
            'builtin', // Node.js built-in modules
            'external', // NPM packages
            'internal', // Internal modules (via path aliases)
            ['parent', 'sibling', 'index'], // Relative paths
          ],
          pathGroups: [
            // Group 1: Config and foundational setup (highest priority internal)
            { pattern: '@/config', group: 'internal', position: 'after' },
            { pattern: '@/config/**', group: 'internal', position: 'after' },

            // Group 2: Types and validations
            { pattern: '@/types', group: 'internal', position: 'after' },
            { pattern: '@/types/**', group: 'internal', position: 'after' },
            { pattern: '@/validations', group: 'internal', position: 'after' },
            { pattern: '@/validations/**', group: 'internal', position: 'after' },

            // Group 3: Core utilities and infrastructure
            { pattern: '@/utils', group: 'internal', position: 'after' },
            { pattern: '@/utils/**', group: 'internal', position: 'after' },
            { pattern: '@/helpers', group: 'internal', position: 'after' },
            { pattern: '@/helpers/**', group: 'internal', position: 'after' },
            { pattern: '@/logger', group: 'internal', position: 'after' },
            { pattern: '@/logger/**', group: 'internal', position: 'after' },

            // Group 4: Design patterns
            { pattern: '@/decorators', group: 'internal', position: 'after' },
            { pattern: '@/decorators/**', group: 'internal', position: 'after' },
            { pattern: '@/strategies', group: 'internal', position: 'after' },
            { pattern: '@/strategies/**', group: 'internal', position: 'after' },
            { pattern: '@/factories', group: 'internal', position: 'after' },
            { pattern: '@/factories/**', group: 'internal', position: 'after' },
            { pattern: '@/singletons', group: 'internal', position: 'after' },
            { pattern: '@/singletons/**', group: 'internal', position: 'after' },

            // Group 5: Data layer
            { pattern: '@/model', group: 'internal', position: 'after' },
            { pattern: '@/model/**', group: 'internal', position: 'after' },
            { pattern: '@/repository', group: 'internal', position: 'after' },
            { pattern: '@/repository/**', group: 'internal', position: 'after' },
            { pattern: '@/adapters', group: 'internal', position: 'after' },
            { pattern: '@/adapters/**', group: 'internal', position: 'after' },

            // Group 6: Application layer
            { pattern: '@/middleware', group: 'internal', position: 'after' },
            { pattern: '@/middleware/**', group: 'internal', position: 'after' },
            { pattern: '@/services', group: 'internal', position: 'after' },
            { pattern: '@/services/**', group: 'internal', position: 'after' },

            // Group 7: Events/Observers
            { pattern: '@/observers', group: 'internal', position: 'after' },
            { pattern: '@/observers/**', group: 'internal', position: 'after' },

            // Group 8: Presentation layer
            { pattern: '@/controllers', group: 'internal', position: 'after' },
            { pattern: '@/controllers/**', group: 'internal', position: 'after' },

            // Group 9: Entry points (lowest priority)
            { pattern: '@/routes', group: 'internal', position: 'after' },
            { pattern: '@/routes/**', group: 'internal', position: 'after' },
            { pattern: '@/commands', group: 'internal', position: 'after' },
            { pattern: '@/commands/**', group: 'internal', position: 'after' },
          ],
          pathGroupsExcludedImportTypes: [],
          'newlines-between': 'always',
          alphabetize: {
            order: 'asc',
            caseInsensitive: true,
          },
          warnOnUnassignedImports: true,
        },
      ],
      // Default: enforce filename casing (allow common styles except special folders)
      'unicorn/filename-case': [
        'error',
        {
          cases: { camelCase: true, kebabCase: true, pascalCase: true },
          ignore: [/\.service\.js$/, /\.controller\.js$/, /\.route\.js$/],
        },
      ],
    },
  },
  // Validations module uses dotted filenames; skip case enforcement
  {
    files: ['src/validations/**/*.js'],
    plugins: { unicorn: eslintPluginUnicorn },
    rules: {
      'unicorn/filename-case': 'off',
    },
  },
  // Services naming: something.service.js
  {
    files: ['src/services/**/*.js'],
    plugins: { unicorn: eslintPluginUnicorn, local: localPlugin },
    rules: {
      'unicorn/filename-case': 'off',
      'local/enforce-suffix': ['error', { suffix: 'service' }],
    },
  },
  // Controllers naming: something.controller.js
  {
    files: ['src/controllers/**/*.js'],
    plugins: { unicorn: eslintPluginUnicorn, local: localPlugin },
    rules: {
      'unicorn/filename-case': 'off',
      'local/enforce-suffix': ['error', { suffix: 'controller' }],
    },
  },
  // Routes naming: something.route.js (including nested like routes/v1)
  {
    files: ['src/routes/**/*.js'],
    plugins: { unicorn: eslintPluginUnicorn, local: localPlugin },
    rules: {
      'unicorn/filename-case': 'off',
      'local/enforce-suffix': ['error', { suffix: 'route' }],
    },
  },
  // File-specific adjustment: allow current require style without import/order noise
  {
    files: ['src/utils/system-authenticator.js'],
    rules: {
      'import/order': 'off',
    },
  },
  // Allow index.js in any folder without filename checks
  {
    files: ['**/index.js'],
    plugins: { unicorn: eslintPluginUnicorn, local: localPlugin },
    rules: {
      'unicorn/filename-case': 'off',
      'local/enforce-suffix': 'off',
    },
  },
  // Migrations: allow any filename case
  {
    files: ['migrations/**/*.js'],
    plugins: { unicorn: eslintPluginUnicorn },
    rules: {
      'unicorn/filename-case': 'off',
    },
  },
];
