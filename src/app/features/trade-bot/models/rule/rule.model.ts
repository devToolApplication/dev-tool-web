export const RULE_STATUS = ['ACTIVE', 'DRAFT', 'DEPRECATED'] as const;
export type RuleStatus = (typeof RULE_STATUS)[number];

export interface Rule {
  readonly code: string;
  readonly name: string;
  readonly concepts: readonly string[];
  readonly evaluator: string;
  readonly version: number;
  readonly status: RuleStatus;
  readonly setupCount: number;
  readonly spec: Record<string, unknown>;
}

export interface RuleVersion {
  readonly version: number;
  readonly status: RuleStatus;
  readonly createdAt: string;
  readonly createdBy: string;
}

export interface RuleSearchCriteria {
  q?: string | null;
  status?: RuleStatus | null;
  page?: number;
  size?: number;
}

export type CatalogParamKind = 'number' | 'integer' | 'enum' | 'enumList' | 'integerList';

export interface CatalogParam {
  readonly name: string;
  readonly kind: CatalogParamKind;
  readonly min: number | null;
  readonly max: number | null;
  /** Mặc định dạng số (giữ cho màn catalog cũ); tham số không phải số thì `null`. */
  readonly default: number | null;
  readonly step: number | null;
  /** Giá trị cho phép của enum/enumList. */
  readonly values: readonly string[];
  readonly required: boolean;
  /** Mặc định đúng kiểu schema (số, chuỗi, mảng). */
  readonly defaultValue: unknown;
}

/** `if mode ∈ whenIn then require[…]`: tham số bắt buộc phụ thuộc giá trị của tham số khác. */
export interface ConditionalRequirement {
  readonly whenParam: string;
  readonly whenIn: readonly string[];
  readonly require: readonly string[];
}

export interface CatalogEntry {
  readonly evaluator: string;
  readonly concept: string;
  readonly description: string;
  readonly params: readonly CatalogParam[];
  readonly conditionals: readonly ConditionalRequirement[];
  readonly facts: readonly string[];
}

export interface Branch {
  readonly alias: string;
  readonly kind: 'event' | 'condition';
  readonly tf: string;
  readonly evaluator: string;
  readonly description: string;
  readonly depth: number;
  readonly matches: number;
  /** Chỉ điều kiện kéo dài: % số nến mà điều kiện đúng. */
  readonly truePct?: number | null;
}

export interface PreviewRequest {
  readonly spec?: unknown;
  readonly ref?: string | null;
  readonly instrumentId: string;
  readonly tf: string;
  readonly from: number;
  readonly to: number;
}

export interface PreviewPoint {
  readonly time: number;
  readonly price: number;
}

export interface PreviewResult {
  readonly matches: number;
  readonly branches: readonly Branch[];
  readonly scannedBars: number;
  readonly durationMs: number;
  /** Alias của nhánh lọc mạnh nhất (ít khớp nhất), nếu có. */
  readonly strongestFilter: string | null;
  /** Thời điểm khớp theo alias (mili-giây). */
  readonly points: Readonly<Record<string, readonly number[]>>;
  readonly pivots: readonly PreviewPoint[];
}
