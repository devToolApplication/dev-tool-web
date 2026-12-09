export type AppIconName =
  | 'trend'
  | 'flow'
  | 'bot'
  | 'file'
  | 'clock'
  | 'gear'
  | 'search'
  | 'panel'
  | 'chevron-down'
  | 'chevron-right'
  | 'menu'
  | 'chart'
  | 'signal'
  | 'compare'
  | 'flask'
  | 'book'
  | 'coin'
  | 'pulse'
  | 'sparkle'
  | 'close';

/** Đường vẽ SVG 24×24, nét 1.8. */
export const APP_ICON_PATHS: Record<AppIconName, string> = {
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  flow: 'M4 5h5v5H4zM15 14h5v5h-5zM9 7.5h3a3 3 0 0 1 3 3V14',
  bot: 'M12 3v3M6 8h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM9 13h.01M15 13h.01',
  file: 'M7 3h7l5 5v13H7zM14 3v5h5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 13a7.9 7.9 0 0 0 0-2l2-1.5-2-3.4-2.3 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4L10.6 6a7.4 7.4 0 0 0-1.7 1l-2.3-1-2 3.4 2 1.5a7.9 7.9 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7.4 7.4 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.4 7.4 0 0 0 1.7-1l2.3 1 2-3.4z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
  panel: 'M4 5h16v14H4zM9 5v14',
  'chevron-down': 'M6 9l6 6 6-6',
  'chevron-right': 'M9 6l6 6-6 6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  chart: 'M3 3v18h18M7 14l3-4 3 3 5-6',
  signal: 'M2 12h4l3-8 4 16 3-8h6',
  compare: 'M8 4v16M16 4v16M4 8l4-4 4 4M12 16l4 4 4-4',
  flask: 'M9 3h6M10 3v6L4 19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2l-6-10V3',
  book: 'M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 1 2-2h13',
  coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 10h4.5a1.5 1.5 0 0 1 0 3H9h5a1.5 1.5 0 0 1 0 3H9M12 8v2M12 16v2',
  pulse: 'M3 12h4l2-6 4 12 2-6h6',
  sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  close: 'M6 6l12 12M18 6L6 18',
};
