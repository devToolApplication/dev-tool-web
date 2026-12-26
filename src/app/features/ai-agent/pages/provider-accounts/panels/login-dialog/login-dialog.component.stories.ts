import type { Meta, StoryObj } from '@storybook/angular-vite';
import { LoginDialogComponent } from './login-dialog.component';

const meta: Meta<LoginDialogComponent> = {
  title: 'Features/AI Agent/Provider Accounts/Login Dialog',
  component: LoginDialogComponent,
  args: { open: true, state: { step: 'FORM' }, initialLabel: '' },
};
export default meta;
type Story = StoryObj<LoginDialogComponent>;
export const Form: Story = {};
export const Waiting: Story = {
  args: { state: { step: 'WAITING', login: { loginId: 'demo', status: 'PENDING', method: 'DEVICE', authUrl: null, accountEmail: null, verificationUrl: 'https://example.com/verify', userCode: 'ABCD-EFGH', expiresAt: '2026-12-26T14:00:00Z', accountId: null, errorMessage: null } } },
};
export const WaitingCallback: Story = {
  args: { state: { step: 'WAITING', login: { loginId: 'demo-callback', status: 'PENDING', method: 'CALLBACK', authUrl: 'https://auth.openai.com/authorize', accountEmail: null, verificationUrl: null, userCode: null, expiresAt: '2026-12-26T14:00:00Z', accountId: null, errorMessage: null } } },
};
export const Failed: Story = { args: { state: { step: 'FAILED', message: 'Login failed' } } };
