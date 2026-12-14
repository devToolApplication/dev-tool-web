export type ServiceAuthType = 'NONE' | 'SECRET_REF';

/** Dòng hiển thị và chi tiết của một service trong danh mục. */
export interface ServiceTargetRow {
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly baseUrl: string;
  readonly authType: ServiceAuthType;
  readonly secretCode: string | null;
  readonly enabled: boolean;
  readonly defaultTimeoutMs: number;
  readonly defaultHeaders: Readonly<Record<string, string>>;
  readonly healthPath: string;
  /** Số job đang dùng service; BE chưa trả nên có thể `null`. */
  readonly jobCount: number | null;
}

export type ServiceTargetAuthInput = { readonly type: 'NONE' } | { readonly type: 'SECRET_REF'; readonly secretCode: string };

/** Dữ liệu gửi lên khi tạo hoặc sửa service. */
export interface ServiceTargetInput {
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly baseUrl: string;
  readonly defaultTimeoutMs: number;
  readonly defaultHeaders: Readonly<Record<string, string>>;
  readonly healthPath: string;
  readonly auth: ServiceTargetAuthInput;
  readonly enabled: boolean;
}

export interface ServiceCheckResult {
  readonly ok: boolean;
  readonly status: number | null;
  readonly latencyMs: number;
  readonly error: string | null;
}

export interface ServiceTargetOption {
  readonly code: string;
  readonly name: string;
  readonly enabled: boolean;
}

export interface ServiceTargetSearchCriteria {
  readonly page: number;
  readonly size: number;
  readonly keyword?: string | null;
  readonly enabled?: boolean | null;
}
