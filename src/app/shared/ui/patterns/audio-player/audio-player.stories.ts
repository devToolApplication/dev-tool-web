import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { SharedModule } from '@shared/shared.module';
import { AudioPlayerComponent } from './audio-player.component';

const meta: Meta<AudioPlayerComponent> = {
  title: 'Shared/UI/Patterns/AudioPlayer',
  component: AudioPlayerComponent,
  decorators: [moduleMetadata({ imports: [SharedModule] })],
};
export default meta;

export const Default: StoryObj<AudioPlayerComponent> = {
  args: { src: 'data:audio/mpeg;base64,', title: 'Chương 1' },
};
