export const SETUP_TIMEFRAMES: readonly string[] = ['M15', 'H1', 'H4', 'D1'];

export type ConditionKind = 'ATOMIC' | 'GROUP' | 'NOT' | 'SEQUENCE' | 'REF';

export interface SequenceStep {
  readonly alias: string;
  readonly withinBars: number;
  readonly node: ConditionNode;
}

/** Một nút của cây điều kiện. `id` chỉ có ở FE để chọn/gắn lỗi; không bao giờ gửi lên BE. */
export interface ConditionNode {
  readonly id: string;
  readonly alias: string;
  readonly kind: ConditionKind;
  readonly evaluator?: string;
  readonly params?: Readonly<Record<string, unknown>>;
  readonly timeframe?: string;
  readonly operator?: 'AND' | 'OR';
  readonly children?: readonly ConditionNode[];
  readonly child?: ConditionNode;
  readonly steps?: readonly SequenceStep[];
  readonly ref?: string;
  readonly version?: number;
  readonly paramOverrides?: Readonly<Record<string, unknown>>;
}

/** Khối thoát lệnh: `type` cùng các tham số do `exit-types` của BE quy định (giữ nguyên tham số lạ). */
export type ExitBlock = Readonly<Record<string, unknown>>;

export interface SetupDraft {
  readonly code: string;
  readonly side: 'BUY' | 'SELL';
  readonly triggerTimeframe: string;
  readonly instruments: readonly string[];
  readonly signalExpiryBars: number | null;
  readonly rule: ConditionNode | null;
  readonly entryType: string;
  readonly stopLoss: ExitBlock | null;
  readonly takeProfit: ExitBlock | null;
  readonly timeExit: ExitBlock | null;
  readonly trailingStop: ExitBlock | null;
  readonly partialTakeProfit: ExitBlock | null;
  readonly guards: ExitBlock | null;
  readonly liveParams: Readonly<Record<string, unknown>>;
}

export const emptyDraft = (): SetupDraft => ({
  code: '',
  side: 'BUY',
  triggerTimeframe: 'H1',
  instruments: [],
  signalExpiryBars: null,
  rule: null,
  entryType: 'NEXT_OPEN',
  stopLoss: null,
  takeProfit: null,
  timeExit: null,
  trailingStop: null,
  partialTakeProfit: null,
  guards: null,
  liveParams: {},
});
