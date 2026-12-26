import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import angular from 'angular-eslint';

const restrict = (patterns, paths = []) => ({
  'no-restricted-imports': ['error', { patterns, paths }],
});

export default tseslint.config(
  { ignores: ['dist/**', '.tmp/**', '.angular/**', 'node_modules/**', 'storybook-static/**', 'src.rar'] },
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended, ...angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@angular-eslint/component-class-suffix': 'off',
      '@angular-eslint/no-output-native': 'off',
      '@angular-eslint/directive-class-suffix': 'off',
      '@angular-eslint/prefer-standalone': 'off',
      '@angular-eslint/prefer-inject': 'off',
      '@angular-eslint/component-selector': 'off',
      '@angular-eslint/directive-selector': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      ...restrict([
        { group: ['primeng', 'primeng/*'], message: 'Dùng app-* shared component.' },
        { group: ['bpmn-js*'], message: 'Chỉ import bpmn-js qua bpmn-editor.adapter.ts.' },
      ]),
    },
  },
  {
    // Mapper nhận DTO thô từ BE (chưa tin kiểu) và dữ liệu mock: dùng Record<string, any> có chủ đích.
    files: ['**/models/**/*.mapper.ts', '**/trade-bot/testing/**/*.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
  {
    files: ['**/*.spec.ts', 'e2e/**/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended],
    rules: {},
  },
  {
    files: ['src/app/shared/**/*.ts'],
    ignores: ['**/*.spec.ts', '**/*.stories.ts'],
    rules: restrict([
      { group: ['primeng', 'primeng/*'], message: 'Dùng app-* shared component.' },
      { group: ['bpmn-js*'], message: 'Chỉ import bpmn-js qua bpmn-editor.adapter.ts.' },
      { group: ['@features/*', '@app/features/*'], message: 'Shared không import feature.' },
    ]),
  },
  {
    files: ['src/app/**/*.ts'],
    ignores: [
      'src/app/shared/ui/patterns/price-chart/*.adapter.ts',
      'src/app/shared/ui/patterns/line-chart/*.adapter.ts',
      'src/app/shared/ui/patterns/bpmn-editor/bpmn-editor.adapter.ts',
      'src/app/core/integrations/stomp/**',
      'src/app/shared/utils/date-time.ts',
      '**/*.spec.ts',
    ],
    rules: restrict([
      { group: ['primeng', 'primeng/*'], message: 'Dùng app-* shared component.' },
      { group: ['bpmn-js*'], message: 'Chỉ import bpmn-js qua bpmn-editor.adapter.ts.' },
      { group: ['lightweight-charts'], message: 'Chỉ qua adapter chart.' },
      { group: ['@stomp/stompjs'], message: 'Chỉ qua core/integrations/stomp.' },
      { group: ['luxon'], message: 'Chỉ qua shared/utils/date-time.ts.' },
    ]),
  },
  {
    files: ['src/app/shared/ui/patterns/bpmn-editor/bpmn-editor.adapter.ts'],
    rules: restrict([
      { group: ['primeng', 'primeng/*'], message: 'Dùng app-* shared component.' },
    ]),
  },
);
