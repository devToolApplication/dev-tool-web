import type { Meta, StoryObj } from '@storybook/angular-vite';
import { VaultFieldsComponent } from './vault-fields.component';

const meta: Meta<VaultFieldsComponent> = {
  title: 'Features/AI Agent/Provider Accounts/Vault Fields',
  component: VaultFieldsComponent,
  args: { email: 'user@example.com', totpError: null, password: '', totp: '' },
};
export default meta;
type Story = StoryObj<VaultFieldsComponent>;
export const VaultForm: Story = {};
