/** Giá cho người đọc: tối đa 4 chữ số thập phân. */
export const priceText = (v: number): string => v.toLocaleString('en-US', { maximumFractionDigits: 4 });
