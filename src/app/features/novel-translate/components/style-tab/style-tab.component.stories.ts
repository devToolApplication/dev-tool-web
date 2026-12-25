import { throwError, of } from 'rxjs';
import { moduleMetadata } from '@storybook/angular-vite';
import type { Meta, StoryObj } from '@storybook/angular-vite';
import { PermissionService } from '@core/auth/permission.service';
import { StyleGuideApiService } from '../../api/style-guide-api.service';
import type { StyleItem } from '../../models/style.model';
import { NovelTranslateModule } from '../../novel-translate.module';
import { StyleTabComponent } from './style-tab.component';

const items: StyleItem[] = [
  {
    id: 'style-announcement',
    name: 'Thông báo trò chơi',
    changes: [
      { id: 'change-old', fromChapter: 1, content: 'Thông báo dài và trang trọng.', by: 'AI' },
      { id: 'change-current', fromChapter: 500, content: 'Ngắn gọn, rõ luật chơi.', by: 'AI' },
    ],
  },
  {
    id: 'style-terms',
    name: 'Thuật ngữ game',
    changes: [
      {
        id: 'change-terms',
        fromChapter: 1,
        content: 'Dùng từ game thủ Việt quen dùng.',
        by: 'PERSON',
      },
    ],
  },
];

const api = {
  get: (novelId: string) =>
    novelId === 'failed'
      ? throwError(() => new Error('Could not load style items'))
      : of(novelId === 'empty' ? [] : items),
  add: () => of(undefined),
  edit: () => of(undefined),
  remove: () => of(undefined),
  addChange: () => of(undefined),
  removeChange: () => of(undefined),
  voice: () => of({ guide: 'Giọng kể tự nhiên, câu văn sáng rõ.' }),
  suggestion: () => of({ translatedChapters: 32 }),
  suggest: () => of(undefined),
  apply: () => of(undefined),
};

const meta: Meta<StyleTabComponent> = {
  title: 'Novel Translate/Style Tab',
  component: StyleTabComponent,
  decorators: [
    moduleMetadata({
      imports: [NovelTranslateModule],
      providers: [
        { provide: StyleGuideApiService, useValue: api },
        { provide: PermissionService, useValue: { has: () => true } },
      ],
    }),
  ],
  args: { novelId: 'filled' },
};

export default meta;
type Story = StoryObj<StyleTabComponent>;

export const Filled: Story = {};
export const Empty: Story = { args: { novelId: 'empty' } };
export const LoadError: Story = { args: { novelId: 'failed' } };
