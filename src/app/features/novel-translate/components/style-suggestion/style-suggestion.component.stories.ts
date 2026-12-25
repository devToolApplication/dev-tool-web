import { of } from 'rxjs';
import { moduleMetadata } from '@storybook/angular-vite';
import type { Meta, StoryObj } from '@storybook/angular-vite';
import { PermissionService } from '@core/auth/permission.service';
import { StyleGuideApiService } from '../../api/style-guide-api.service';
import { NovelTranslateModule } from '../../novel-translate.module';
import { StyleSuggestionComponent } from './style-suggestion.component';

const api = {
  suggestion: (novelId: string) =>
    of(
      novelId === 'running'
        ? { id: 'draft-running', status: 'RUNNING' as const, translatedChapters: 32 }
        : novelId === 'failed'
          ? {
              id: 'draft-failed',
              status: 'FAILED' as const,
              error: 'Agent task failed',
              translatedChapters: 32,
            }
          : {
              id: 'draft-ready',
              status: 'READY' as const,
              guide: 'Giọng kể hiện đại, câu ngắn và rõ.',
              items: [{ name: 'Thông báo trò chơi', content: 'Ngắn gọn, rõ luật chơi.' }],
              samples: [
                {
                  segmentId: 'segment-1',
                  source: '他走了。',
                  current: 'Anh đi rồi.',
                  translation: 'Hắn đi.',
                },
              ],
              translatedChapters: 32,
            },
    ),
  voice: () => of({ guide: 'Giọng kể đang dùng.' }),
  suggest: () => of(undefined),
  apply: () => of(undefined),
};

const meta: Meta<StyleSuggestionComponent> = {
  title: 'Novel Translate/Style Suggestion',
  component: StyleSuggestionComponent,
  decorators: [
    moduleMetadata({
      imports: [NovelTranslateModule],
      providers: [
        { provide: StyleGuideApiService, useValue: api },
        { provide: PermissionService, useValue: { has: () => true } },
      ],
    }),
  ],
  args: { novelId: 'ready' },
};

export default meta;
type Story = StoryObj<StyleSuggestionComponent>;

export const Ready: Story = {};
export const Running: Story = { args: { novelId: 'running' } };
export const Failed: Story = { args: { novelId: 'failed' } };
