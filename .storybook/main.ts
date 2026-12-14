import type { StorybookConfig } from '@storybook/angular-vite';

const config: StorybookConfig = {
  framework: '@storybook/angular-vite',
  stories: ['../src/**/*.stories.ts'],
  addons: ['@storybook/addon-a11y', '@storybook/addon-docs', '@storybook/addon-vitest'],
  async viteFinal(config) {
    const { mergeConfig } = await import('vite');
    return mergeConfig(config, { resolve: { tsconfigPaths: true } });
  },
};

export default config;
