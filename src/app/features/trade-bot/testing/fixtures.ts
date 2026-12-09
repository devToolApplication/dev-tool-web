/** Dữ liệu mock đợt 1 (theo mockup): setup `SELL_RES_REJECT` v6, run `run_8f2`, 312 lệnh, 6 check. */
type Rec = Record<string, any>;

const DAY = 86_400_000;
/** Đầu dữ liệu nến của mọi coin trong mock: 2024-06-01 UTC. */
export const DATA_START = Date.UTC(2024, 5, 1);
export const iso = (offsetMs: number): string => new Date(Date.now() + offsetMs).toISOString();
const ago = (days: number, hours = 0): string => iso(-(days * DAY + hours * 3_600_000));

/** PRNG xác định để dữ liệu mock không đổi giữa các lần tải. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const INSTRUMENTS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT', 'LINKUSDT', 'DOTUSDT', 'LTCUSDT', 'MATICUSDT'];

const checks = (dd: number, trades: number, stab: number): Rec[] => [
  { key: 'cagrPct', value: 18.2, threshold: 15, op: 'GTE' },
  { key: 'maxDrawdownPct', value: dd, threshold: 20, op: 'LTE' },
  { key: 'profitableInstrumentsPct', value: 74, threshold: 60, op: 'GTE' },
  { key: 'totalTrades', value: trades, threshold: 100, op: 'GTE' },
  { key: 'paramStability', value: stab, threshold: 0.6, op: 'GTE' },
  { key: 'expectancyR', value: 0.21, threshold: 0.1, op: 'GTE' },
];

interface SetupSeed {
  code: string;
  side: 'BUY' | 'SELL';
  status: 'DRAFT' | 'APPROVED' | 'DISABLED';
  approved: number | null;
  latest: number;
  run: Rec | null;
  live: [number, number] | null;
  awaiting: number;
}

function latestRun(runId: string, version: number, pass: boolean, cagr: number, dd: number, delta: [number, number] | null, extra: Rec = {}): Rec {
  return {
    runId,
    version,
    mode: 'WALK_FORWARD',
    status: 'DONE',
    pass,
    failedChecks: pass ? [] : [{ name: 'maxDrawdownPct', threshold: 20, actual: dd }],
    cagrPct: cagr,
    maxDrawdownPct: dd,
    profitableInstrumentsPct: 74,
    totalTrades: 312,
    deltaVsPrevious: delta ? { cagrPct: delta[0], maxDrawdownPct: delta[1] } : null,
    ...extra,
  };
}

export function setupSeeds(): SetupSeed[] {
  return [
    { code: 'SELL_RES_REJECT', side: 'SELL', status: 'APPROVED', approved: 5, latest: 6, run: latestRun('run_8f2', 6, false, 18.2, 24.3, [0.8, 7.4]), live: [14, 3.2], awaiting: 2 },
    { code: 'BUY_SUP_BOUNCE', side: 'BUY', status: 'APPROVED', approved: 3, latest: 3, run: latestRun('run_71c', 3, true, 22.6, 14.1, [1.9, -2.2]), live: [11, 2.4], awaiting: 0 },
    { code: 'BUY_BREAKOUT_RETEST', side: 'BUY', status: 'APPROVED', approved: 2, latest: 4, run: latestRun('run_a40', 4, true, 19.4, 17.8, [-0.6, 1.1]), live: [9, 1.7], awaiting: 1 },
    { code: 'SELL_EMA_PULLBACK', side: 'SELL', status: 'APPROVED', approved: 7, latest: 7, run: latestRun('run_55d', 7, true, 24.1, 12.6, [2.3, -1.4]), live: [13, 1.9], awaiting: 0 },
    { code: 'BUY_RSI_DIV', side: 'BUY', status: 'DRAFT', approved: null, latest: 2, run: latestRun('run_9aa', 2, false, 0, 0, null, { status: 'RUNNING', pass: null, progressPct: 64, failedChecks: [], cagrPct: null, maxDrawdownPct: null, profitableInstrumentsPct: null, totalTrades: null }), live: null, awaiting: 0 },
    { code: 'SELL_RANGE_FADE', side: 'SELL', status: 'DRAFT', approved: null, latest: 3, run: latestRun('run_c19', 3, true, 16.2, 18.3, [0.4, 0.9]), live: null, awaiting: 0 },
    { code: 'BUY_TREND_PULLBACK', side: 'BUY', status: 'DRAFT', approved: null, latest: 1, run: latestRun('run_b77', 1, false, 9.8, 27.9, null), live: null, awaiting: 0 },
    { code: 'SELL_FAKE_BREAK', side: 'SELL', status: 'DISABLED', approved: null, latest: 5, run: latestRun('run_d02', 5, false, 6.1, 31.4, [-3.2, 6.0]), live: [4, -1.8], awaiting: 0 },
    { code: 'BUY_GAP_FILL', side: 'BUY', status: 'DRAFT', approved: null, latest: 2, run: latestRun('run_e55', 2, false, 17.5, 21.9, [1.1, -0.5]), live: null, awaiting: 0 },
    { code: 'SELL_VOL_SPIKE', side: 'SELL', status: 'DRAFT', approved: null, latest: 1, run: null, live: null, awaiting: 0 },
    { code: 'BUY_ENGULF_HTF', side: 'BUY', status: 'DRAFT', approved: null, latest: 2, run: latestRun('run_f31', 2, false, 12.4, 22.7, [-1.0, 2.3]), live: null, awaiting: 0 },
    { code: 'SELL_DOUBLE_TOP', side: 'SELL', status: 'DRAFT', approved: null, latest: 1, run: latestRun('run_g12', 1, true, 20.3, 15.9, null), live: [8, 0.4], awaiting: 0 },
  ];
}

export function setupRows(): Rec[] {
  return setupSeeds().map((s) => ({
    code: s.code,
    side: s.side,
    status: s.status,
    approvedVersion: s.approved,
    latestVersion: s.latest,
    latestRun: s.run,
    live30d: s.live ? { signals: s.live[0], totalR: s.live[1] } : null,
    threadsAwaitingAi: s.awaiting,
  }));
}

export function setupCounts(rows: Rec[]): Rec {
  return {
    approved: rows.filter((r) => r['status'] === 'APPROVED').length,
    total: rows.length,
    latestPass: rows.filter((r) => r['latestRun']?.['pass'] === true).length,
    live30Signals: rows.reduce((a, r) => a + (r['live30d']?.['signals'] ?? 0), 0),
    live30R: Math.round(rows.reduce((a, r) => a + (r['live30d']?.['totalR'] ?? 0), 0) * 10) / 10,
    awaitingAiThreads: rows.reduce((a, r) => a + r['threadsAwaitingAi'], 0),
  };
}

export function setupVersions(code: string): Rec[] {
  const seed = setupSeeds().find((s) => s.code === code);
  if (!seed) return [];
  const out: Rec[] = [];
  for (let v = seed.latest; v >= 1; v--) {
    const approved = v === seed.approved;
    out.push({
      version: v,
      status: approved ? 'APPROVED' : v > (seed.approved ?? 0) && v === seed.latest ? 'DRAFT' : seed.approved && v < seed.approved ? 'DISABLED' : 'DRAFT',
      changeSummary: v === seed.latest ? 'Thêm điều kiện kháng cự khung H4' : v === 1 ? 'Bản đầu tiên' : `Chỉnh tham số SL (bản ${v})`,
      createdAt: ago(7 * (seed.latest - v + 1)),
      bestRun: { runId: `run_v${v}_${code.slice(0, 3).toLowerCase()}`, cagrPct: 14 + v * 1.3 },
      liveParams: approved ? { lookbackBars: 48, atrMult: 1.8, minSlAtr: 0.6, maxSlAtr: 2.4, maxBars: 96, riskPct: 0.5 } : null,
      approvedRunId: approved ? 'run_3ac' : null,
    });
  }
  return out;
}

export function setupSpec(code: string, version: number): Rec {
  return {
    code,
    version,
    side: code.startsWith('BUY') ? 'BUY' : 'SELL',
    universe: { tags: ['major'], timeframe: 'H1' },
    entry: { all: [{ rule: 'resistance', params: { lookbackBars: 48, touches: 2 } }, { rule: 'rejection_wick', params: { minWickRatio: 0.6 } }] },
    exit: { sl: { type: 'SWING', lookbackBars: 20 }, tp: { type: 'R_MULTIPLE', value: 2 }, maxBars: 96 },
    overrides: { atrMult: 1.8 },
  };
}

export function liveVsBacktest(code: string): Rec {
  const live = setupSeeds().find((s) => s.code === code)?.live;
  return {
    signals: live?.[0] ?? 0,
    rows: [
      { metric: 'winRatePct', live: 46.2, outOfSample: 48.9 },
      { metric: 'avgR', live: 0.19, outOfSample: 0.23 },
      { metric: 'totalR', live: live?.[1] ?? 0, outOfSample: 5.1 },
      { metric: 'maxDrawdownR', live: 3.4, outOfSample: 2.8 },
    ],
  };
}

// ---------- Run ----------

export function buildTrades(runId: string): Rec[] {
  const rnd = seeded(runId.split('').reduce((a, c) => a + c.charCodeAt(0), 7));
  const reasons = ['SL', 'TP', 'TIME'];
  const out: Rec[] = [];
  for (let i = 1; i <= 312; i++) {
    const reason = rnd() < 0.5 ? 'SL' : rnd() < 0.7 ? 'TP' : 'TIME';
    const r = reason === 'SL' ? -1 : reason === 'TP' ? 2 : Math.round((rnd() * 2 - 0.8) * 100) / 100;
    const instrument = INSTRUMENTS[Math.floor(rnd() * INSTRUMENTS.length)];
    const entryMs = Date.now() - (320 - i) * DAY * 1.1;
    const entryPrice = Math.round((100 + rnd() * 400) * 100) / 100;
    const sl = Math.round(entryPrice * 1.012 * 100) / 100;
    out.push({
      tradeNo: i,
      instrumentId: instrument,
      side: 'SELL',
      entryAt: new Date(entryMs).toISOString(),
      exitAt: new Date(entryMs + (4 + Math.floor(rnd() * 40)) * 3_600_000).toISOString(),
      entryPrice,
      exitPrice: Math.round((entryPrice - r * (sl - entryPrice)) * 100) / 100,
      sl,
      tp: Math.round((entryPrice - 2 * (sl - entryPrice)) * 100) / 100,
      r,
      exitReason: reason,
      barsHeld: 4 + Math.floor(rnd() * 40),
      mfeR: Math.round(rnd() * 2.5 * 100) / 100,
      maeR: -Math.round(rnd() * 1.1 * 100) / 100,
      volRegime: ['LOW', 'MID', 'HIGH'][Math.floor(rnd() * 3)],
      htfTrend: rnd() < 0.55 ? 'UP' : 'DOWN',
      year: new Date(entryMs).getUTCFullYear(),
    });
  }
  void reasons;
  return out;
}

const TF_MS: Record<string, number> = { M15: 900_000, H1: 3_600_000, H4: 14_400_000, D1: DAY };
export const MAX_CANDLES = 5000;

/** Nến mock xác định theo (coin, thời điểm): cùng một thời điểm cho giá gần như nhau ở mọi khung. `anchor` neo mức giá quanh lệnh. */
export function buildCandles(instrumentId: string, tf: string, from: number, to: number, anchor: { time: number; price: number } | null): Rec[] {
  const step = TF_MS[tf] ?? TF_MS['H1'];
  const base = anchor?.price ?? 100 + (instrumentId.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 400);
  const t0 = anchor?.time ?? from;
  const out: Rec[] = [];
  const start = Math.ceil(from / step) * step;
  const wave = (t: number): number => base * (1 + 0.006 * Math.sin((t - t0) / (step * 9)) + 0.003 * Math.sin((t - t0) / (step * 3.1)));
  for (let t = start; t <= to && out.length < MAX_CANDLES; t += step) {
    const rnd = seeded(Math.floor(t / 60_000) + instrumentId.length);
    const o = wave(t);
    const c = wave(t + step) + (rnd() - 0.5) * base * 0.002;
    const h = Math.max(o, c) + rnd() * base * 0.0025;
    const l = Math.min(o, c) - rnd() * base * 0.0025;
    const r2 = (n: number): number => Math.round(n * 100) / 100;
    out.push({ t, o: r2(o), h: r2(h), l: r2(l), c: r2(c), v: Math.round(100 + rnd() * 900) });
  }
  return out;
}

export function lossAnalysis(): Rec {
  const g = (bucket: string, label: string, count: number, win: number, avg: number, total: number, share: number): Rec => ({ bucket, label, count, winRatePct: win, avgR: avg, totalR: total, shareOfLossesPct: share });
  return {
    dimensions: [
      { dimension: 'exitReason', groups: [g('SL', 'Chạm SL', 158, 0, -1, -158, 100), g('TIME', 'Hết nến giữ', 44, 38.6, -0.12, -5.3, 0)] },
      { dimension: 'htfTrend', groups: [g('UP', 'D1 xu hướng tăng', 121, 31.4, -0.31, -37.5, 68.2), g('DOWN', 'D1 xu hướng giảm', 91, 52.7, 0.12, 10.9, 31.8)] },
      { dimension: 'volRegime', groups: [g('HIGH', 'Biến động cao', 87, 27.6, -0.44, -38.3, 41.1), g('MID', 'Biến động vừa', 98, 47.9, 0.05, 4.9, 33.5), g('LOW', 'Biến động thấp', 27, 51.9, 0.18, 4.9, 25.4)] },
      { dimension: 'slAtrBucket', groups: [g('<1', 'SL < 1 ATR', 64, 34.4, -0.28, -17.9, 30.2), g('1-2', 'SL 1–2 ATR', 111, 47.7, 0.09, 10.0, 44.9), g('>2', 'SL > 2 ATR', 37, 43.2, -0.02, -0.7, 24.9)] },
      { dimension: 'mfeBeforeLoss', groups: [g('<0.5R', 'MFE < 0.5R', 102, 0, -1, -102, 64.5), g('0.5-1R', 'MFE 0.5–1R', 41, 0, -1, -41, 25.9), g('>1R', 'MFE > 1R', 15, 0, -1, -15, 9.6)] },
    ],
    findings: [
      { text: '41% lệnh thua rơi vào lúc biến động cao (volRegime = HIGH).', dimension: 'volRegime', bucket: 'HIGH' },
      { text: 'Khi D1 đang xu hướng tăng, setup SELL mất −37.5R.', dimension: 'htfTrend', bucket: 'UP' },
    ],
  };
}

export function buildMetrics(): Rec {
  const rnd = seeded(42);
  let equity = 100;
  let peak = 100;
  const curve: Rec[] = [];
  for (let i = 0; i < 60; i++) {
    equity *= 1 + (rnd() - 0.43) * 0.04;
    peak = Math.max(peak, equity);
    curve.push({ t: new Date(Date.now() - (60 - i) * 6 * DAY).toISOString(), equity: Math.round(equity * 100) / 100, drawdownPct: Math.round(((peak - equity) / peak) * 1000) / 10 });
  }
  return {
    curve,
    byYear: [
      { year: 2022, trades: 61, totalR: 6.4, returnPct: 12.1 },
      { year: 2023, trades: 98, totalR: 14.8, returnPct: 21.7 },
      { year: 2024, trades: 118, totalR: -3.2, returnPct: -4.9 },
      { year: 2025, trades: 35, totalR: 8.9, returnPct: 17.3 },
    ],
    byWindow: [1, 2, 3, 4, 5].map((n) => ({ window: `W${n}`, from: ago(900 - n * 150), to: ago(750 - n * 150), returnPct: [6.2, 9.4, -2.8, 11.5, 4.1][n - 1], trades: [58, 66, 71, 62, 55][n - 1] })),
    stability: [
      { param: 'lookbackBars', chosen: 48, stability: 0.81 },
      { param: 'atrMult', chosen: 1.8, stability: 0.55 },
      { param: 'minSlAtr', chosen: 0.6, stability: 0.72 },
    ],
    exitReasons: [{ reason: 'SL', count: 158, sharePct: 50.6 }, { reason: 'TP', count: 110, sharePct: 35.3 }, { reason: 'TIME', count: 44, sharePct: 14.1 }],
  };
}

export function instrumentStats(runId: string): Rec[] {
  const rnd = seeded(runId.length * 31);
  return INSTRUMENTS.map((id) => {
    const trades = 15 + Math.floor(rnd() * 30);
    const total = Math.round((rnd() * 14 - 4) * 10) / 10;
    return { instrumentId: id, trades, winRatePct: Math.round((38 + rnd() * 22) * 10) / 10, avgR: Math.round((total / trades) * 100) / 100, totalR: total };
  }).sort((a, b) => b.totalR - a.totalR);
}

export function runDetail(runId: string): Rec | null {
  const seed = setupSeeds().find((s) => s.run?.['runId'] === runId);
  const known = runId === 'run_3ac' || runId.startsWith('run_v');
  if (!seed && !known && runId !== 'run_bad') return null;
  if (runId === 'run_bad') {
    return { runId, setupCode: 'BUY_RSI_DIV', version: 1, mode: 'WALK_FORWARD', status: 'FAILED', pass: null, progressPct: 38, from: ago(900), to: ago(1), instrumentCount: 12, paramSetCount: 48, finishedAt: null, checks: [], summary: null, errorMessage: 'Thiếu dữ liệu nến H1 cho MATICUSDT từ 2023-03-01', metrics: null, instrumentStats: [] };
  }
  const r = seed?.run ?? latestRun(runId, 3, true, 21.4, 15.8, null);
  const running = r['status'] === 'RUNNING';
  return {
    runId,
    setupCode: seed?.code ?? 'SELL_RES_REJECT',
    version: r['version'],
    mode: r['mode'] ?? 'WALK_FORWARD',
    status: r['status'],
    pass: r['pass'],
    progressPct: r['progressPct'] ?? null,
    from: ago(900),
    to: ago(1),
    instrumentCount: 12,
    paramSetCount: 48,
    finishedAt: running ? null : ago(0, 3),
    checks: running ? [] : checks(r['maxDrawdownPct'], 312, 0.55),
    summary: running ? null : { cagrPct: r['cagrPct'], maxDrawdownPct: r['maxDrawdownPct'], profitableInstrumentsPct: 74, totalTrades: 312, expectancyR: 0.21, paramStability: 0.55 },
    metrics: running ? null : buildMetrics(),
    instrumentStats: running ? [] : instrumentStats(runId),
    errorMessage: null,
  };
}

// ---------- Review / thread / note ----------

const ev = (type: string, label: string, count: number | null, params: Rec): Rec => ({ type, label, count, params });

export function reviews(runId: string): Rec[] {
  if (runId !== 'run_8f2') return [];
  const v1 = {
    id: 'rev_1', runId, version: 1, createdAt: ago(0, 5), author: 'ai',
    summary: 'Setup có lợi thế ở thị trường biến động thấp nhưng thụt vốn vượt ngưỡng vì chuỗi lệnh thua tập trung năm 2024.',
    sections: {
      strengths: [{ id: 's1', text: 'Tỷ lệ coin có lãi **74%**, vượt ngưỡng 60%.', evidence: [ev('INSTRUMENT', 'BTCUSDT', 41, { instrumentId: 'BTCUSDT' })], change: 'UNCHANGED', previousText: null }],
      weaknesses: [
        { id: 'w1', text: '41% lệnh thua rơi vào lúc biến động cao.', evidence: [ev('LOSS_GROUP', 'volRegime = HIGH', 87, { dimension: 'volRegime', bucket: 'HIGH' })], change: 'UNCHANGED', previousText: null },
        { id: 'w2', text: 'Cửa sổ walk-forward W3 âm, kéo thụt vốn lên 24.3%.', evidence: [ev('WINDOW', 'W3', 71, { windowIndex: 3 })], change: 'UNCHANGED', previousText: null },
      ],
      lossCauses: [{ id: 'l1', text: 'SELL ngược xu hướng D1 tăng mất −37.5R.', evidence: [ev('LOSS_GROUP', 'htfTrend = UP', 121, { dimension: 'htfTrend', bucket: 'UP' })], change: 'UNCHANGED', previousText: null }],
      suggestions: [{ id: 'g1', text: 'Thêm bộ lọc `htfTrend != UP` cho vào lệnh.', evidence: [], change: 'UNCHANGED', previousText: null }],
    },
    triggeredByThreadIds: [],
  };
  const v2 = {
    ...v1, id: 'rev_2', version: 2, createdAt: ago(0, 1),
    summary: 'Sau trao đổi, AI bổ sung nguyên nhân về lệnh lớn nhất và điều chỉnh đánh giá biến động.',
    sections: {
      strengths: v1.sections.strengths,
      weaknesses: [
        { ...v1.sections.weaknesses[0], text: '41% lệnh thua rơi vào lúc biến động cao, **tập trung ở ETHUSDT và SOLUSDT**.', change: 'EDITED', previousText: v1.sections.weaknesses[0].text },
        v1.sections.weaknesses[1],
      ],
      lossCauses: [v1.sections.lossCauses[0], { id: 'l2', text: 'Lệnh #217 lỗ −1R sau khi MFE đạt 1.4R: thoát muộn.', evidence: [ev('TRADE', 'ETHUSDT #217', null, { instrumentId: 'ETHUSDT', tradeNo: 217 })], change: 'NEW', previousText: null }],
      suggestions: v1.sections.suggestions,
    },
    triggeredByThreadIds: ['thr_1'],
  };
  return [v1, v2];
}

export function threads(): Rec[] {
  const user = (id: string, body: string, h: number): Rec => ({ id, author: { type: 'USER', name: 'lamld' }, body, createdAt: ago(0, h) });
  const ai = (id: string, body: string, h: number, assessment?: Rec): Rec => ({ id, author: { type: 'AI', name: 'tradebot-analyst' }, body, createdAt: ago(0, h), assessment: assessment ?? null });
  return [
    { id: 'thr_1', runId: 'run_8f2', setupCode: 'SELL_RES_REJECT', anchor: { type: 'REVIEW_ITEM', ref: { reviewItemId: 'w1' } }, status: 'AI_REPLIED',
      messages: [user('m1', 'Có phải biến động cao là nguyên nhân chính không?', 4), ai('m2', 'Một phần. Nhóm HIGH chiếm 41% lệnh thua nhưng nhóm D1 tăng còn lớn hơn.', 3, { supported: [{ text: 'HIGH có avgR −0.44.', evidence: [ev('LOSS_GROUP', 'volRegime = HIGH', 87, { dimension: 'volRegime', bucket: 'HIGH' })] }], notSupported: [{ text: 'Nhóm LOW vẫn có lãi nên không phải mọi biến động đều xấu.', evidence: [] }] })],
      conclusion: null, aiConclusion: { assessment: 'PARTIAL', summary: 'Biến động cao đóng góp nhưng không phải nguyên nhân duy nhất.' }, createdAt: ago(0, 4), updatedAt: ago(0, 3) },
    { id: 'thr_2', runId: 'run_8f2', setupCode: 'SELL_RES_REJECT', anchor: { type: 'TRADE', ref: { instrumentId: 'ETHUSDT', tradeNo: 217 } }, status: 'AWAITING_AI',
      messages: [user('m3', 'Lệnh này đã có MFE 1.4R, vì sao vẫn thoát lỗ?', 2)], conclusion: null, aiConclusion: null, createdAt: ago(0, 2), updatedAt: ago(0, 2) },
    { id: 'thr_3', runId: 'run_8f2', setupCode: 'SELL_RES_REJECT', anchor: { type: 'WINDOW', ref: { windowIndex: 3 } }, status: 'AWAITING_AI',
      messages: [user('m4', 'W3 âm nặng, có phải do dữ liệu thiếu?', 1)], conclusion: null, aiConclusion: null, createdAt: ago(0, 1), updatedAt: ago(0, 1) },
    { id: 'thr_4', runId: 'run_8f2', setupCode: 'SELL_RES_REJECT', anchor: { type: 'RUN', ref: {} }, status: 'RESOLVED',
      messages: [user('m5', 'Tham số atrMult có ổn định không?', 30), ai('m6', 'Độ ổn định 0.55, dưới ngưỡng 0.6.', 29)], conclusion: 'atrMult chưa ổn định, thử thu hẹp khoảng quét.', aiConclusion: { assessment: 'SUPPORTED', summary: 'atrMult dao động mạnh giữa các cửa sổ.' }, createdAt: ago(1, 6), updatedAt: ago(1, 0) },
    { id: 'thr_5', runId: 'run_a40', setupCode: 'BUY_BREAKOUT_RETEST', anchor: { type: 'INSTRUMENT', ref: { instrumentId: 'SOLUSDT' } }, status: 'AWAITING_AI',
      messages: [user('m7', 'SOLUSDT lãi nhiều nhất, có đáng tin không?', 5)], conclusion: null, aiConclusion: null, createdAt: ago(0, 5), updatedAt: ago(0, 5) },
    { id: 'thr_6', runId: 'run_71c', setupCode: 'BUY_SUP_BOUNCE', anchor: { type: 'LOSS_GROUP', ref: { dimension: 'htfTrend', bucket: 'DOWN' } }, status: 'AI_REPLIED',
      messages: [user('m8', 'Nhóm D1 giảm có nên loại khỏi setup không?', 9), ai('m9', 'Có, nhóm này thua đều ở mọi cửa sổ.', 8)], conclusion: null, aiConclusion: { assessment: 'SUPPORTED', summary: 'Nhóm D1 giảm thua ở cả 4 cửa sổ.' }, createdAt: ago(0, 9), updatedAt: ago(0, 8) },
  ];
}

export function notes(code: string): Rec[] {
  if (code !== 'SELL_RES_REJECT') return [];
  return [
    { id: 'note_1', setupCode: code, conclusion: 'atrMult chưa ổn định, thử thu hẹp khoảng quét.', sourceThreadId: 'thr_4', createdAt: ago(1), mine: true },
    { id: 'note_2', setupCode: code, conclusion: 'Tránh vào lệnh SELL khi D1 đang tăng mạnh.', sourceThreadId: null, createdAt: ago(9), mine: false },
  ];
}

export function mockAiJobs(): Rec[] {
  const mk = (id: string, type: string, target: Rec, targetKey: string, status: string, h: number): Rec => ({
    id, type, target, targetKey, note: null, status,
    limits: { apiCalls: 60, backtests: 0 }, usage: { apiCalls: status === 'SUCCEEDED' ? 41 : 3, backtests: 0 }, lastStep: 'GET /v1/runs/run_8f2/loss-analysis',
    resultLinks: status === 'SUCCEEDED' ? [{ kind: 'REVIEW', ref: 'rev_2' }] : [], errorCode: status === 'FAILED' ? 'AI_JOB_LIMIT_EXCEEDED' : null,
    errorMessage: status === 'FAILED' ? 'Vượt giới hạn số lời gọi API' : null, createdBy: { name: 'lamld' }, createdAt: ago(0, h), startedAt: ago(0, h), finishedAt: status === 'SUCCEEDED' || status === 'FAILED' ? ago(0, h - 0.1) : null,
  });
  return [
    mk('aij_91', 'REVIEW_RUN', { runId: 'run_8f2' }, 'REVIEW_RUN:run_8f2', 'SUCCEEDED', 5),
    mk('aij_90', 'REPLY_THREADS', { scope: 'ALL_AWAITING' }, 'REPLY_THREADS:ALL_AWAITING', 'FAILED', 8),
    mk('aij_89', 'COMPARE_RUNS', { runA: 'run_71c', runB: 'run_a40' }, 'COMPARE_RUNS:run_71c:run_a40', 'STOPPED', 26),
  ];
}

export function jobCalls(jobId: string): Rec[] {
  const paths = ['/v1/runs/run_8f2', '/v1/runs/run_8f2/loss-analysis', '/v1/runs/run_8f2/trades', '/v1/setups/SELL_RES_REJECT/notes', '/v1/runs/run_8f2/reviews'];
  const out = paths.map((p, i) => ({ jobId, seq: i + 1, at: ago(0, 5 - i * 0.05), method: i === 4 ? 'POST' : 'GET', path: p, status: 200, elapsedMs: 80 + i * 35, summary: i === 4 ? 'Tạo review rev_2' : 'OK', rejected: null as Rec | null }));
  // Một lời gọi bị chặn để màn nhật ký có dữ liệu "bị từ chối".
  if (jobId === 'aij_90') out.splice(3, 0, { jobId, seq: 0, at: ago(0, 7.9), method: 'POST', path: '/v1/setups/SELL_RES_REJECT/versions', status: 403, elapsedMs: 12, summary: 'Bị chặn', rejected: { code: 'AI_JOB_FORBIDDEN_ACTION', reason: 'AI không được tạo phiên bản setup' } });
  return out.map((c, i) => ({ ...c, seq: i + 1 }));
}
