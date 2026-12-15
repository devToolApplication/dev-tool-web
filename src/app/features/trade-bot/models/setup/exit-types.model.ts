export interface ParamBounds {
  readonly min: number | null;
  readonly max: number | null;
  readonly step: number | null;
  readonly values: readonly string[];
}

export interface ExitTypeDef {
  readonly type: string;
  readonly params: Readonly<Record<string, ParamBounds>>;
}

/** Catalog loại thoát lệnh của BE (`/catalog/exit-types`): form lấy trường và biên từ đây, không hard-code. */
export interface ExitTypes {
  readonly stopLoss: readonly ExitTypeDef[];
  readonly takeProfit: readonly ExitTypeDef[];
  readonly timeExit: ExitTypeDef;
  readonly guards: Readonly<Record<string, ParamBounds>>;
  readonly entry: string;
}
