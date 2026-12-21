/** Tiền tố selector component của feature: `nt-`. */
export const NOVEL_TRANSLATE_SELECTOR_PREFIX = 'nt';

const ROOT = '/novel-translate';

/** Đường dẫn các màn Novel Translate. */
export const NOVEL_TRANSLATE_ROUTES = {
  root: ROOT,
  novels: `${ROOT}/novels`,
  novelDetail: (novelId: string) => `${ROOT}/novels/${novelId}`,
  glossary: (novelId: string) => `${ROOT}/novels/${novelId}/glossary`,
  sourceSearch: `${ROOT}/source-search`,
} as const;
