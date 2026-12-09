// Kiểu của dự án — không lộ kiểu thư viện chart.
export interface PriceBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
  live?: boolean;
}

export interface ChartMarker {
  id: string;
  time: number;
  position: 'above' | 'below';
  shape: 'arrowUp' | 'arrowDown' | 'circle' | 'square';
  tone: 'up' | 'down' | 'ok' | 'bad' | 'ai' | 'muted';
  text?: string;
}

export interface PriceLine {
  id: string;
  price: number;
  tone: 'up' | 'down' | 'ma' | 'zone' | 'muted';
  dashed?: boolean;
  label?: string;
}

export interface PriceBand {
  id: string;
  from: number;
  to: number;
  top: number;
  bottom: number;
  tone: 'zone' | 'up' | 'down' | 'ai';
  label?: string;
}

export interface LineOverlay {
  id: string;
  points: { time: number; value: number }[];
  tone: 'ma' | 'zone' | 'ai' | 'muted';
  label?: string;
}

export interface VerticalMarker {
  id: string;
  time: number;
  label: string;
  tone: 'muted' | 'active';
}

export interface SubPane {
  id: 'rsi' | 'volume';
  points: { time: number; value: number }[];
}

export interface VisibleRange {
  from: number;
  to: number;
}

export interface CrosshairInfo {
  time: number | null;
  price: number | null;
}
