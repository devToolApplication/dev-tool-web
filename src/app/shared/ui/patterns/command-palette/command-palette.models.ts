export interface CommandItem {
  readonly id: string;
  /** chữ đã dịch hoặc mã thô như mã setup */
  readonly label: string;
  /** nhóm hiển thị, chữ đã dịch */
  readonly group: string;
  readonly hint?: string;
  readonly route: string;
  readonly queryParams?: Record<string, string>;
}
