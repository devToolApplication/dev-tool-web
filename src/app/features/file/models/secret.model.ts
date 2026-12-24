import type { ActiveStatus } from './storage.model';

export interface Secret {
  id: string;
  name: string;
  category: string;
  code: string;
  description?: string | null;
  status: ActiveStatus;
}

export interface SecretRequest {
  name: string;
  category: string;
  code: string;
  description: string;
  status: ActiveStatus;
  /** Bỏ trống khi sửa thì không gửi: BE giữ giá trị cũ. */
  secretValue?: string;
}
