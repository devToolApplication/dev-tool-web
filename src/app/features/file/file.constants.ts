export const FILE_ROUTES = {
  root: '/file',
  files: '/file/files',
  storages: '/file/storages',
  secrets: '/file/secrets',
} as const;

export const FILE_PAGE_SIZE = 10;
/** Số kho và secret tối đa nạp vào ô chọn. */
export const FILE_LOOKUP_SIZE = 100;
/** Trùng giới hạn mặc định của file-mcrs. */
export const FILE_MAX_BYTES = 50 * 1024 * 1024;
