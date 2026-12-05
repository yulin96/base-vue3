import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import eslintConfigPrettier from 'eslint-config-prettier/flat'
import pluginOxlint from 'eslint-plugin-oxlint'
import pluginVue from 'eslint-plugin-vue'
import { globalIgnores } from 'eslint/config'

const compatibilityRules = [
  { selector: 'ExportAllDeclaration', message: 'Explicitly name each export.' },
  {
    selector:
      'CallExpression[callee.name="structuredClone"], MemberExpression[property.name="structuredClone"], MemberExpression[property.value="structuredClone"]',
    message: 'structuredClone requires a compatible alternative for Chrome 87 and Safari 13.',
  },
  {
    selector:
      'MemberExpression:matches([object.name="crypto"], [object.property.name="crypto"]):matches([property.name="randomUUID"], [property.value="randomUUID"])',
    message: 'crypto.randomUUID requires a compatible alternative for Chrome 87 and Safari 13.',
  },
  {
    selector:
      'MemberExpression:matches([object.name="AbortSignal"], [object.property.name="AbortSignal"]):matches([property.name="timeout"], [property.value="timeout"])',
    message: 'Use an AbortController with a timer for Chrome 87 and Safari 13.',
  },
]

export default defineConfigWithVueTs(
  {
    name: 'app/vue-files-to-lint',
    files: ['**/*.vue'],
  },

  globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/output/**']),

  ...pluginVue.configs['flat/recommended'],
  vueTsConfigs.base,

  eslintConfigPrettier,
  ...pluginOxlint.buildFromOxlintConfigFile('./.oxlintrc.json'),

  {
    rules: {
      'vue/multi-word-component-names': 'off',
    },
  },

  {
    files: ['src/**/*.{ts,vue}'],
    rules: {
      'no-restricted-syntax': ['error', ...compatibilityRules],
    },
  },

  {
    files: ['src/{pages,components}/**/*.vue'],
    languageOptions: { globals: { fetch: 'readonly', window: 'readonly', self: 'readonly' } },
    rules: {
      'no-restricted-globals': [
        'error',
        {
          globals: [{ name: 'fetch', message: 'Use a typed endpoint or the existing resource utility.' }],
          checkGlobalObject: true,
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'axios', allowTypeImports: true, message: 'Call a typed endpoint from src/api.' }],
          patterns: [{ regex: '(?:^|/)utils/request(?:\\.ts)?$', message: 'Call a typed endpoint from src/api.' }],
        },
      ],
      'vue/no-restricted-syntax': [
        'error',
        {
          selector:
            'VStartTag[parent.name="img"]:not(:has(VAttribute:matches([key.name="alt"], [key.name.name="bind"][key.argument.name="alt"])))',
          message: 'Provide alt text for the image, or use alt="" when it is decorative.',
        },
        {
          selector: 'VElement[name=/^(button|form)$/]',
          message: 'Use the project interaction markup for buttons and form containers.',
        },
        {
          selector: 'VAttribute[directive=true][key.name.name="on"][key.argument.name="submit"]',
          message: 'Call validation and submission from the click handler.',
        },
      ],
    },
  },

  {
    files: ['src/pages/**/*.vue'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...compatibilityRules,
        {
          selector: 'Program:not(:has(CallExpression[callee.name="useGsapContext"][arguments.length=2]))',
          message: 'Bind useGsapContext(container, setup) in each page.',
        },
      ],
    },
  },
)
