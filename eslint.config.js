import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import hooks from 'eslint-plugin-react-hooks'
export default [
  {
    ignores: [
      'node_modules/**',
      '.npm-temp/**',
      'dist/**',
      'dist-preview/**',
      'firebase/dist/**',
      'firebase/dist-preview/**',
      'firebase/.firebase/**',
      'test-results/**',
      'playwright-report/**',
      'public/**',
      'docs/**',
      'coverage/**',
      'src/data/**',
      '**/*.generated.*',
      '**/*.min.*',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.tsx', 'src/**/*.ts'],
    plugins: { 'react-hooks': hooks },
    rules: { ...hooks.configs.recommended.rules },
  },
]
