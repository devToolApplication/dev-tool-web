import { provideHttpClient } from '@angular/common/http';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, withHashLocation } from '@angular/router';
import { applicationConfig, moduleMetadata } from '@storybook/angular-vite';
import type { Preview } from '@storybook/angular-vite';
import { SharedModule } from '../src/app/shared/shared.module';

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Theme',
      toolbar: {
        title: 'Theme',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [
    applicationConfig({
      providers: [provideHttpClient(), provideNoopAnimations(), provideRouter([], withHashLocation())],
    }),
    moduleMetadata({ imports: [SharedModule] }),
    (story, context) => {
      document.documentElement.dataset['theme'] = String(context.globals['theme'] ?? 'light');
      return story();
    },
  ],
};

export default preview;
