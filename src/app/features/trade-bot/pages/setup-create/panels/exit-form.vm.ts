import type { CatalogParam } from '../../../models/rule/rule.model';
import type { ParamBounds, ExitTypeDef } from '../../../models/setup/exit-types.model';
import type { ExitBlock } from '../../../models/setup/setup-draft.model';
import { buildField, setParam, type ParamFieldVm } from '../../../components/rule/param-form/param-form.vm';

const asParam = (name: string, b: ParamBounds): CatalogParam => ({
  name, kind: b.values.length ? 'enum' : 'number', min: b.min, max: b.max, default: null, step: b.step, values: b.values, required: false, defaultValue: undefined,
});

/** Trường của một bộ biên (`exit-types.*.params` hoặc `guards`): đọc biên từ BE, không hard-code. */
export function boundsFields(params: Readonly<Record<string, ParamBounds>>, block: ExitBlock | null): ParamFieldVm[] {
  return Object.entries(params).map(([name, b]) => buildField(asParam(name, b), block?.[name], false));
}

/** Trường theo loại thoát đã chọn; chưa chọn loại thì không có trường. */
export const exitFields = (def: ExitTypeDef | undefined, block: ExitBlock | null): ParamFieldVm[] => (def ? boundsFields(def.params, block) : []);

/** Đổi loại: bỏ hết tham số của loại cũ (mỗi loại có bộ tham số riêng). `null` = không dùng. */
export const switchExitType = (_block: ExitBlock | null, type: string | null): ExitBlock | null => (type ? { type } : null);

/** Ghi một tham số vào khối; khối chỉ còn rỗng (không type, không tham số) thì thành `null`. */
export function setBlockParam(block: ExitBlock | null, name: string, value: unknown): ExitBlock | null {
  const next = setParam(block ?? {}, name, value);
  return Object.keys(next).length === 0 ? null : next;
}
