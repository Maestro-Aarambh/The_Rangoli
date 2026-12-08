import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Hooks v7 flags ordinary fetch-on-mount / draft-sync effects as errors.
      // Keep them off so CI (added as a deploy gate) does not block security
      // releases; rewrite those effects later, not as a behavior-risking sweep.
      "react-hooks/set-state-in-effect": "off",
      // Providers + useX() hooks share a file on purpose (Theme, notifications).
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
    },
  },
])
