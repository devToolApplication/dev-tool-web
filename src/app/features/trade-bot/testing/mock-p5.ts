import { Injectable, inject } from '@angular/core';
import type { MockHandler, MockRequest, MockResult } from './mock-handler';
import { MockDb, page } from './mock-db';
import * as fx from './fixtures';
import { beRuleDetail, beSignal, beSignalEvent } from './wire';
import { Subject } from 'rxjs';

type Rec = Record<string, any>;

const COINS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT', 'LINKUSDT', 'DOTUSDT', 'LTCUSDT', 'ATOMUSDT'];

function seedInstruments(): Rec[] {
  return COINS.map((symbol, i) => {
    const backfilling = i === 9;
    const error = i === 10;
    const stale = i === 7;
    return {
      id: symbol, symbol, exchange: 'Binance Futures', active: i !== 11,
      syncState: error ? 'ERROR' : backfilling ? 'BACKFILLING' : stale ? 'STALE' : 'OK',
      monthsDone: backfilling ? 14 : 30, monthsTotal: 30,
      lastClosedCandleAt: Math.floor((Date.now() - (stale ? 95 : 3) * 60_000) / 900_000) * 900_000,
      lagMinutes: stale ? 95 : 0, feePct: 0.04, slippagePct: i % 3 === 0 ? 0.02 : 0.03, tags: i < 2 ? ['major'] : ['alt'],
      stale, lastError: error ? 'Binance 429: rate limit khi tải nến M15' : null, gapsConfirmed: i === 3 ? ['2025-03-14'] : [],
    };
  });
}

function seedSignals(): Rec[] {
  const setups: [string, number, string, number][] = [['SELL_RES_REJECT', 6, 'SELL', 240], ['BRK_RETEST', 3, 'BUY', 100], ['SELL_RES_REJECT', 6, 'SELL', 150]];
  const coins = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT'];
  const rnd = fx.seeded(11);
  return Array.from({ length: 36 }, (_, i) => {
    const [setupCode, version, side, base] = setups[i % 3];
    const open = i < 5;
    const status = open ? (i % 2 ? 'ENTERED' : 'PENDING_ENTRY') : (['TP', 'SL', 'TP', 'EXPIRED', 'SL'] as const)[i % 5];
    const entry = Math.round((base + rnd() * 10) * 100) / 100;
    const sl = side === 'SELL' ? entry * 1.01 : entry * 0.99;
    const tp = side === 'SELL' ? entry * 0.97 : entry * 1.03;
    const r = status === 'TP' ? 2.4 : status === 'SL' ? -1 : null;
    return {
      id: `sg_${100 - i}`, time: fx.iso(-(i * 5 + 1) * 3_600_000), setupCode, version, instrumentId: coins[i % coins.length], side, status,
      plan: { entry, sl: Math.round(sl * 100) / 100, tp: Math.round(tp * 100) / 100 }, price: open ? Math.round(entry * (1 + (rnd() - 0.5) * 0.01) * 100) / 100 : null, r,
      closedAt: r === null ? null : fx.iso(-i * 5 * 3_600_000),
    };
  });
}

function seedRules(): Rec[] {
  const mk = (code: string, name: string, concepts: string[], evaluator: string, version: number, status: string, setupCount: number): Rec => ({
    code, name, concepts, evaluator, version, status, setupCount,
    spec: { code, version, evaluator, tf: 'H4', params: { lookback: 20, touchTolerancePct: 0.15 }, when: { all: [{ alias: 'htf.trend', evaluator: 'trend_ma', tf: 'D1' }, { alias: 'rej.touch', evaluator: 'zone_touch', tf: 'H4' }] } },
  });
  return [
    mk('REJ_TOUCH', 'Chạm kháng cự rồi bị từ chối', ['kháng cự', 'từ chối'], 'zone_touch', 3, 'ACTIVE', 2),
    mk('BRK_RETEST', 'Phá vỡ rồi retest', ['phá vỡ', 'retest'], 'break_retest', 2, 'ACTIVE', 1),
    mk('TREND_D1_UP', 'Xu hướng D1 tăng', ['xu hướng'], 'trend_ma', 1, 'ACTIVE', 3),
    mk('VOL_SPIKE', 'Biến động tăng đột ngột', ['biến động'], 'volume_spike', 4, 'ACTIVE', 1),
    mk('PIN_BAR', 'Nến râu dài (pin bar)', ['nến đảo chiều'], 'candle_pattern', 1, 'DRAFT', 0),
    mk('RSI_EXTREME', 'RSI quá mua/quá bán', ['động lượng'], 'rsi_threshold', 2, 'ARCHIVED', 0),
  ];
}

const CATALOG: Rec[] = [
  { evaluator: 'zone_touch', concept: 'Vùng S/R', description: 'Giá chạm vùng hỗ trợ/kháng cự đã xác nhận.', params: [{ name: 'lookback', min: 5, max: 100, default: 20 }, { name: 'touchTolerancePct', min: 0.01, max: 1, default: 0.15 }], facts: ['zoneTop', 'zoneBottom', 'touchCount'] },
  { evaluator: 'trend_ma', concept: 'Xu hướng', description: 'Xu hướng theo độ dốc và vị trí giá so với MA.', params: [{ name: 'maPeriod', min: 5, max: 200, default: 50 }], facts: ['htfTrend', 'maSlope'] },
  { evaluator: 'break_retest', concept: 'Phá vỡ', description: 'Phá vỡ vùng rồi quay lại kiểm tra.', params: [{ name: 'retestBars', min: 1, max: 30, default: 8 }], facts: ['breakLevel', 'retestDepth'] },
  { evaluator: 'volume_spike', concept: 'Biến động', description: 'Khối lượng vượt trung bình nhiều lần.', params: [{ name: 'multiple', min: 1.2, max: 10, default: 2.5 }], facts: ['volMultiple'] },
  { evaluator: 'candle_pattern', concept: 'Nến đảo chiều', description: 'Mẫu nến râu dài, nhấn chìm.', params: [{ name: 'wickRatio', min: 1, max: 6, default: 2 }], facts: ['wickRatio'] },
  { evaluator: 'rsi_threshold', concept: 'Động lượng', description: 'RSI vượt ngưỡng quá mua/quá bán.', params: [{ name: 'period', min: 2, max: 50, default: 14 }, { name: 'level', min: 50, max: 95, default: 70 }], facts: ['rsi'] },
];

const EXIT_TYPES: Rec = {
  stopLoss: [{ type: 'ATR', params: { atrMult: { min: 0.5, max: 10, step: 0.1 }, period: { min: 2, max: 100 } } }, { type: 'PERCENT', params: { pct: { min: 0.1, max: 20 } } }],
  takeProfit: [{ type: 'RR', params: { ratio: { min: 0.5, max: 10, step: 0.1 } } }],
  timeExit: { type: 'MAX_BARS', params: { maxBars: { min: 1, max: 500 } } },
  guards: { minSlAtr: { min: 0.1, max: 10 }, maxSlAtr: { min: 0.1, max: 20 }, minRr: { min: 0, max: 10 } },
  entry: 'NEXT_OPEN',
};

/** Dạng BE của một mục catalog: `{name, concepts, params:{properties}, facts}`. */
function beCatalog(e: Rec): Rec {
  const props: Rec = {};
  for (const p of e['params'] as Rec[]) props[String(p['name'])] = { type: 'number', minimum: p['min'], maximum: p['max'], default: p['default'] };
  return { name: e['evaluator'], concepts: [e['concept']], params: { properties: props }, facts: e['facts'] };
}

function previewResult(r: MockRequest): Rec {
  const b = (r.body ?? {}) as Rec;
  const from = Number(b['from']);
  const to = Number(b['to']);
  const stepMs = ({ M15: 900_000, H1: 3_600_000, H4: 14_400_000, D1: 86_400_000 } as Rec)[String(b['tf'])] ?? 3_600_000;
  const scanned = Math.max(0, Math.floor((to - from) / stepMs));
  const spec: Rec[] = [
    { alias: 'entry', kind: 'event', tf: String(b['tf']), evaluator: 'all_of', description: 'Điều kiện vào lệnh', depth: 0, share: 60 },
    { alias: 'htf.trend', kind: 'condition', tf: 'D1', evaluator: 'trend_ma', description: 'D1 đang tăng', depth: 1, pct: 62 },
    { alias: 'rej.touch', kind: 'event', tf: 'H4', evaluator: 'zone_touch', description: 'Giá chạm vùng kháng cự', depth: 1, share: 22 },
    { alias: 'vol.spike', kind: 'condition', tf: 'H1', evaluator: 'volume_spike', description: 'Khối lượng gấp 2,5 lần', depth: 2, pct: 9 },
  ];
  const branches = spec.map((s) => ({
    alias: s['alias'], kind: s['kind'], tf: s['tf'], evaluator: s['evaluator'], description: s['description'], depth: s['depth'],
    matches: s['share'] ? Math.floor(scanned / s['share']) : Math.floor((scanned * s['pct']) / 100 / 12), truePct: s['pct'] ?? null,
  }));
  const points: Rec = {};
  for (const br of branches) {
    const n = Math.min(40, br['matches'] as number);
    points[br['alias'] as string] = Array.from({ length: n }, (_, i) => from + Math.floor(((i + 1) / (n + 1)) * (to - from)));
  }
  const pivots = Array.from({ length: 12 }, (_, i) => ({ time: from + Math.floor(((i + 0.5) / 12) * (to - from)), price: 100 + Math.sin(i) * 3 }));
  return { matches: branches[0]['matches'], branches, scannedBars: scanned, durationMs: 120 + Math.floor(scanned / 40), strongestFilter: 'vol.spike', points, pivots };
}


function seedExperiments(): Rec[] {
  const mk = (id: string, title: string, intent: string, status: string, used: number, pass: number, running: number, total: number, daysAgo: number, notes: Rec[] | null, drafts: Rec[]): Rec => ({
    id, title, intent, status, budget: { maxRuns: 200, used, maxConcurrent: 4 }, runsSummary: { pass, running, total }, createdAt: fx.iso(-daysAgo * 86_400_000), activeJobId: null,
    criteria: { minCagrPct: 12, maxDrawdownPct: 25, minProfitableInstrumentsPct: 60 }, walkForward: { trainMonths: 24, testMonths: 6, stepMonths: 6, mode: 'ROLLING' }, notes, draftSetups: drafts,
  });
  return [
    mk('exp_1', 'Bán tại kháng cự có đảo chiều', 'Bán khi giá chạm kháng cự H4 và có nến đảo chiều, SL trên râu nến, TP theo RR 2.', 'OPEN', 37, 6, 2, 37, 2,
      [{ at: fx.iso(-2 * 86_400_000), text: 'Giả thuyết: SL quá sát nên bị quét trước khi giá đảo chiều.' }, { at: fx.iso(-86_400_000), text: 'Nới SL thêm 0,3 ATR cải thiện tỷ lệ thắng nhưng giảm Calmar.' }, { at: fx.iso(-3_600_000), text: 'Ba bản nháp đạt ngưỡng ngoài mẫu, cần xem độ ổn định tham số.' }],
      [{ code: 'SELL_RES_REJECT', version: 7 }, { code: 'SELL_RES_REJECT_WIDE', version: 1 }]),
    mk('exp_2', 'Breakout retest theo xu hướng D1', 'Chỉ vào lệnh breakout khi xu hướng D1 cùng chiều, chờ retest vùng vừa phá.', 'CLOSED', 120, 14, 0, 120, 9, [{ at: fx.iso(-9 * 86_400_000), text: 'Phiên đóng: đủ ngân sách, chọn BRK_RETEST v3.' }], [{ code: 'BRK_RETEST', version: 3 }]),
    mk('exp_3', 'Biến động tăng đột ngột', 'Thử bắt đợt tăng khối lượng bất thường trên khung M15.', 'OPEN', 4, 0, 1, 4, 0, null, []),
  ];
}

function seedLeaderboard(id: string): Rec[] {
  const rows: Rec[] = [];
  for (let i = 0; i < 8; i++) {
    const pass = i < 3;
    rows.push({
      runId: `${id}_r${i + 1}`, setup: { code: i % 2 ? 'SELL_RES_REJECT_WIDE' : 'SELL_RES_REJECT', version: 7 - (i % 3) }, mode: 'WALK_FORWARD',
      calmar: Math.round((1.9 - i * 0.2) * 100) / 100, cagrPct: Math.round((22 - i * 1.7) * 10) / 10, maxDrawdownPct: Math.round((14 + i * 2.1) * 10) / 10, profitablePct: Math.round(78 - i * 5),
      pass, failedChecks: pass ? [] : i % 2 ? ['maxDrawdownPct', 'profitableInstrumentsPct'] : ['maxDrawdownPct'],
    });
  }
  return rows;
}

/** Mock đợt 2 (P5): đăng ký riêng qua `TRADE_BOT_MOCK_HANDLERS`, đúng hợp đồng `chart/signal/rule/marketdata`. */
@Injectable({ providedIn: 'root' })
export class MockDbP5 {
  private readonly instruments: Rec[] = seedInstruments();
  private readonly rules: Rec[] = seedRules();
  private readonly signals: Rec[] = seedSignals();
  private readonly experiments: Rec[] = seedExperiments();
  private signalSeq = 200;
  /** Tín hiệu mới cho `MockRealtimeClient` (topic `/topic/signals`). */
  readonly signals$ = new Subject<Rec>();
  private readonly db = inject(MockDb);

  /** Sinh một tín hiệu mới, thêm vào đầu danh sách và trả về (dùng cho realtime giả). */
  newSignal(): Rec {
    const coins = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'];
    const n = ++this.signalSeq;
    const entry = 100 + (n % 7);
    const row: Rec = { id: `sg_${n}`, time: fx.iso(0), setupCode: 'SELL_RES_REJECT', version: 6, instrumentId: coins[n % 3], side: 'SELL', status: 'PENDING_ENTRY', plan: { entry, sl: entry * 1.01, tp: entry * 0.97 }, price: entry, r: null, closedAt: null };
    this.signals.unshift(row);
    this.signals$.next(beSignalEvent(row));
    return row;
  }

  handlers(): MockHandler[] {
    const ok = (data: unknown): MockResult => ({ status: 200, data });
    const err = (status: number, errorCode: string, errorMessage: string): MockResult => ({ status, errorCode, errorMessage });
    const beStatus = (i: Rec): string => (i['syncState'] === 'BACKFILLING' ? 'BACKFILLING' : i['syncState'] === 'ERROR' ? 'ERROR' : 'READY');
    /** Dựng lại `InstrumentResponse` của BE từ dòng mock (mock lưu dạng hiển thị của web). */
    const beInstrument = (i: Rec): Rec => ({
      id: i['id'], source: i['source'] ?? 'BINANCE_UM', symbol: i['symbol'], assetClass: i['source'] === 'OANDA' ? 'FOREX' : 'CRYPTO', contract: i['source'] === 'OANDA' ? 'SPOT_FX' : 'PERPETUAL', active: i['active'],
      exchange: { status: 'TRADING', onboardDate: null, deliveryDate: null, tickSize: 0.01, stepSize: 0.001, refreshedAt: null },
      costs: { feeBps: Math.round(Number(i['feePct']) * 100), slippageBps: Math.round(Number(i['slippagePct']) * 100) },
      allowShort: true,
      syncState: {
        status: beStatus(i),
        historyStart: i['monthsDone'] ? new Date(Date.now() - (Number(i['monthsDone']) + 0.5) * 30.44 * 86_400_000).toISOString() : null,
        lastClosedOpenTime: i['lastClosedCandleAt'] ? new Date(i['lastClosedCandleAt']).toISOString() : i['lagMinutes'] != null ? new Date(Date.now() - i['lagMinutes'] * 60_000).toISOString() : null,
        backfill: { monthsTotal: i['monthsTotal'], monthsDone: i['monthsDone'], phase: 'DOWNLOAD', attempts: 0 },
        resyncFrom: null, lastSyncAt: null, lastError: i['lastError'],
      },
      tags: i['tags'],
    });
    const find = (r: MockRequest): Rec | undefined => this.instruments.find((i) => i['id'] === r.params['id']);
    const findExperiment = (r: MockRequest): Rec | undefined => {
      const id = r.params['id'];
      const found = this.experiments.find((x) => x['id'] === id);
      if (found || !id?.startsWith('exp_ai_')) return found;
      // Phiên do AI tạo từ ý tưởng: tạo khi mở lần đầu.
      const row: Rec = { id, title: 'Phiên từ ý tưởng', intent: 'Phiên tạo bằng “Tạo phiên từ ý tưởng”.', status: 'OPEN', budget: { maxRuns: 50, used: 12, maxConcurrent: 4 }, runsSummary: { pass: 1, running: 2, total: 12 }, createdAt: fx.iso(0), activeJobId: null, criteria: null, walkForward: null, notes: [{ at: fx.iso(0), text: 'AI đã tạo phiên và đang chạy các lần thử đầu tiên.' }], draftSetups: [] };
      this.experiments.unshift(row);
      return row;
    };
    const findRule = (r: MockRequest): Rec | undefined => {
      const code = r.params['code'];
      const found = this.rules.find((x) => x['code'] === code);
      if (found || !code?.startsWith('AI_DRAFT_')) return found;
      // Bản nháp do AI soạn: tạo khi mở lần đầu để mock không cần liên kết hai lớp.
      const row: Rec = { code, name: 'Bản nháp AI', concepts: ['AI'], evaluator: 'zone_touch', version: 1, status: 'DRAFT', setupCount: 0, spec: { code, evaluator: 'zone_touch', params: { lookback: 20 } } };
      this.rules.unshift(row);
      return row;
    };
    return [
      {
        method: 'GET',
        pattern: '/signals/live-summary',
        handle: () =>
          ok([
            { setupCode: 'SELL_RES_REJECT', version: 6, liveWinRatePct: 41.2, oosWinRatePct: 47.9, liveAvgR: 0.02, oosAvgR: 0.18, signals: 14, totalR: 3.2 },
            { setupCode: 'BRK_RETEST', version: 3, liveWinRatePct: 52.0, oosWinRatePct: 49.5, liveAvgR: 0.21, oosAvgR: 0.17, signals: 9, totalR: 4.1 },
          ]),
      },
      {
        method: 'GET',
        pattern: '/charts/signals',
        handle: (r) => {
          const from = Date.parse(r.query.get('from') ?? '');
          const to = Date.parse(r.query.get('to') ?? '');
          const mid = Math.floor((from + to) / 2);
          const sig = (id: string, t: number, side: string, setupCode: string) => ({ id, setupCode, setupVersion: 1, instrumentId: r.query.get('instrumentId'), barTime: new Date(t).toISOString(), side, status: 'CLOSED' });
          return ok([sig('sg_1', mid, 'SELL', 'SELL_RES_REJECT'), sig('sg_2', mid + 36 * 3_600_000, 'BUY', 'BRK_RETEST')]);
        },
      },
      {
        method: 'GET',
        pattern: '/signals/:id',
        handle: (r) => {
          const row = this.signals.find((s) => s['id'] === r.params['id']);
          return row ? ok(beSignal(row)) : err(404, 'TRADE_BOT_NOT_FOUND', 'Không tìm thấy tín hiệu');
        },
      },
      {
        method: 'GET',
        pattern: '/signals',
        handle: (r) => {
          let list = [...this.signals];
          const f = (k: string): string | null | undefined => r.query.get(k);
          if (f('setup')) list = list.filter((s) => s['setupCode'] === f('setup'));
          if (f('instrument')) list = list.filter((s) => s['instrumentId'] === f('instrument'));
          if (f('side')) list = list.filter((s) => s['side'] === f('side'));
          let wire = list.map(beSignal);
          const st = f('status')?.split(',');
          if (st) wire = wire.filter((s) => st.includes(String(s['status'])));
          if (f('outcome')) wire = wire.filter((s) => s['outcome'].state === f('outcome'));
          return page(wire, r.query);
        },
      },
      {
        method: 'GET',
        pattern: '/comparisons',
        handle: (r) => {
          const a = r.query.get('runA') ?? '';
          const b = r.query.get('runB') ?? '';
          if (!this.db.comparisons.has(`${a}|${b}`)) return err(404, 'TRADE_BOT_NOT_FOUND', 'Chưa có nhận xét so sánh');
          return ok({ markdown: `**${b}** giảm thụt vốn so với **${a}** nhưng đánh đổi bằng CAGR thấp hơn.\n\n- Tham số \`lookback\` đổi làm số lệnh giảm.\n- Ổn định tham số tốt hơn ở bản mới, nên ưu tiên duyệt bản B nếu chấp nhận CAGR thấp hơn.` });
        },
      },
      {
        method: 'GET',
        pattern: '/experiments',
        handle: (r) => {
          let list = [...this.experiments];
          const st = r.query.get('status');
          if (st) list = list.filter((x) => x['status'] === st);
          return page(list, r.query);
        },
      },
      {
        method: 'GET',
        pattern: '/experiments/:id/leaderboard',
        handle: (r) => (findExperiment(r) ? ok(seedLeaderboard(String(r.params['id'])).slice(0, Number(r.query.get('limit') ?? 20))) : err(404, 'TRADE_BOT_NOT_FOUND', 'Không tìm thấy phiên thử nghiệm')),
      },
      {
        method: 'GET',
        pattern: '/experiments/:id',
        handle: (r) => (findExperiment(r) ? ok(findExperiment(r)) : err(404, 'TRADE_BOT_NOT_FOUND', 'Không tìm thấy phiên thử nghiệm')),
      },
      { method: 'POST', pattern: '/rules/preview', handle: (r) => ok(previewResult(r)) },
      { method: 'POST', pattern: '/setups/preview', handle: (r) => ok(previewResult(r)) },
      { method: 'GET', pattern: '/catalog/rule-types', handle: () => ok(CATALOG.map(beCatalog)) },
      { method: 'GET', pattern: '/catalog/exit-types', handle: () => ok(EXIT_TYPES) },
      {
        method: 'GET',
        pattern: '/rules',
        handle: (r) => {
          let list = [...this.rules];
          const q = r.query.get('q')?.toLowerCase();
          if (q) list = list.filter((x) => `${x['code']} ${x['name']} ${x['concepts'].join(' ')}`.toLowerCase().includes(q));
          const st = r.query.get('status');
          if (st) list = list.filter((x) => x['status'] === st);
          return page(list, r.query);
        },
      },
      { method: 'POST', pattern: '/rules/validate', handle: (r) =>
        JSON.stringify(r.body ?? {}).includes('"BAD"')
          ? { status: 400, errorCode: 'TRADE_BOT_RULE_INVALID', errorMessage: 'Rule không hợp lệ', data: { errors: [{ field: 'when.all[0].evaluator', message: 'Evaluator "BAD" không tồn tại' }] } }
          : ok({ valid: true, warmupBars: 40, facts: [] }) },
      {
        method: 'POST',
        pattern: '/rules',
        handle: (r) => {
          const body = (r.body ?? {}) as Rec;
          const spec = (body['spec'] ?? {}) as Rec;
          const code = String(body['code'] || 'NEW_RULE');
          const found = this.rules.find((x) => x['code'] === code);
          const version = (found?.['version'] ?? 0) + 1;
          if (found) Object.assign(found, { version, status: 'DRAFT', spec });
          else this.rules.unshift({ code, name: String(body['name'] ?? code), concepts: body['concepts'] ?? [], evaluator: String(spec['evaluator'] ?? 'zone_touch'), version, status: 'DRAFT', setupCount: 0, spec });
          return ok({ version, status: 'DRAFT', createdAt: fx.iso(0), createdBy: 'lamld' });
        },
      },
      { method: 'GET', pattern: '/rules/:code/versions', handle: (r) => ok(Array.from({ length: findRule(r)?.['version'] ?? 1 }, (_, i) => ({ version: i + 1, status: i + 1 === findRule(r)?.['version'] ? findRule(r)?.['status'] : 'ARCHIVED', createdAt: fx.iso(-(i + 1) * 86_400_000), createdBy: 'lamld' })).reverse()) },
      {
        method: 'POST',
        pattern: '/rules/:code/versions/:v/activate',
        handle: (r) => {
          const row = findRule(r);
          if (!row) return err(404, 'TRADE_BOT_NOT_FOUND', 'Không tìm thấy rule');
          row['status'] = 'ACTIVE';
          return ok({ version: Number(r.params['v']), status: 'ACTIVE', createdAt: fx.iso(0), createdBy: 'lamld' });
        },
      },
      { method: 'GET', pattern: '/rules/:code/versions/:v', handle: (r) => (findRule(r) ? ok(findRule(r)) : err(404, 'TRADE_BOT_NOT_FOUND', 'Không tìm thấy rule')) },
      {
        method: 'GET',
        pattern: '/rules/:code',
        handle: (r) => {
          const row = findRule(r);
          return row ? ok(beRuleDetail(row)) : err(404, 'TRADE_BOT_NOT_FOUND', 'Không tìm thấy rule');
        },
      },
      {
        method: 'GET',
        pattern: '/charts/overlays',
        handle: (r) => {
          const instrumentId = r.query.get('instrumentId') ?? 'BTCUSDT';
          const rnd = fx.seeded(instrumentId.length * 31 + (r.query.get('runId') ?? '').length);
          const start = Math.floor((Date.now() - 26 * 86_400_000) / 3_600_000) * 3_600_000;
          const trades = Array.from({ length: 38 }, (_, i) => {
            const rr = Math.round((rnd() * 4 - 1.6) * 100) / 100;
            return {
              tradeNo: i + 1, instrumentId, entryTime: new Date(start + i * 16 * 3_600_000 + Math.floor(rnd() * 6) * 3_600_000).toISOString(),
              side: rnd() > 0.5 ? 'BUY' : 'SELL', exitReason: rr > 0 ? 'TP' : rnd() > 0.25 ? 'SL' : 'TIMEOUT', r: rr,
            };
          });
          const windows = Array.from({ length: 4 }, (_, k) => {
            const trainFrom = start + k * 6.5 * 86_400_000;
            return { index: k + 1, testFrom: new Date(trainFrom + 4.5 * 86_400_000).toISOString(), testToExclusive: new Date(trainFrom + 6.5 * 86_400_000).toISOString() };
          });
          return ok({ trades, windows });
        },
      },
      {
        method: 'GET',
        pattern: '/charts/indicators',
        handle: (r) => {
          const from = Date.parse(r.query.get('from') ?? '');
          const to = Date.parse(r.query.get('to') ?? '');
          const step = Math.max(3_600_000, Math.floor((to - from) / 300));
          const ma: Rec[] = [];
          const rsi: Rec[] = [];
          for (let t = Math.ceil(from / step) * step; t <= to; t += step) {
            const barTime = new Date(t).toISOString();
            ma.push({ barTime, value: Math.round((100 + Math.sin(t / (step * 20)) * 4) * 100) / 100, facts: {} });
            rsi.push({ barTime, value: Math.round((50 + Math.sin(t / (step * 8)) * 25) * 10) / 10, facts: {} });
          }
          return ok([{ spec: 'rsi:14', points: rsi }, { spec: 'sma:50', points: ma }]);
        },
      },
      {
        method: 'GET',
        pattern: '/instruments/symbols',
        handle: (r) => {
          const q = (r.query.get('q') ?? '').trim().toUpperCase();
          const limit = Number(r.query.get('limit') ?? 50);
          const source = r.query.get('source') ?? 'BINANCE_UM';
          const added = new Set(this.instruments.map((i) => String(i['symbol'])));
          const catalog = source === 'OANDA' ? ['EUR_USD', 'GBP_USD', 'USD_JPY'] : ['AAVEUSDT', 'NEARUSDT', 'OPUSDT', 'SUIUSDT'];
          const symbols = catalog.filter((sym) => !added.has(sym) && sym.startsWith(q)).slice(0, limit);
          return ok(symbols.map((symbol) => ({ symbol })));
        },
      },
      {
        method: 'GET',
        pattern: '/instruments',
        handle: (r) => {
          let list = [...this.instruments];
          const status = r.query.get('status');
          if (status) list = list.filter((i) => beStatus(i) === status);
          const active = r.query.get('active');
          if (active) list = list.filter((i) => String(i['active']) === active);
          const out = page(list, r.query) as Rec;
          return { ...out, data: (out['data'] as Rec[]).map(beInstrument) };
        },
      },
      {
        method: 'POST',
        pattern: '/instruments',
        handle: (r) => {
          const symbol = String((r.body as Rec)?.['symbol'] ?? '').trim().toUpperCase();
          const source = String((r.body as Rec)?.['source'] ?? 'BINANCE_UM');
          if (!/^[A-Z0-9_]{5,15}$/.test(symbol) || symbol.startsWith('FAKE') || symbol.startsWith('XXX')) return err(404, 'SYMBOL_NOT_FOUND', `Binance không có cặp ${symbol || '(trống)'}`);
          if (this.instruments.some((i) => i['symbol'] === symbol)) return err(409, 'INSTRUMENT_EXISTS', `${symbol} đã có trong danh sách`);
          const row: Rec = { id: symbol, source, symbol, exchange: source === 'OANDA' ? 'OANDA' : 'Binance Futures', active: false, syncState: 'BACKFILLING', monthsDone: 0, monthsTotal: 30, lastClosedCandleAt: null, lagMinutes: null, feePct: 0.04, slippagePct: 0.03, tags: [], stale: false, lastError: null, gapsConfirmed: [] };
          this.instruments.push(row);
          return ok(beInstrument(row));
        },
      },
      {
        method: 'PATCH',
        pattern: '/instruments/:id',
        handle: (r) => {
          const row = find(r);
          if (!row) return err(404, 'TRADE_BOT_NOT_FOUND', 'Không tìm thấy coin');
          const body = (r.body ?? {}) as Rec;
          if (body['active'] !== undefined) {
            if (r.query.get('fail') === '1' || row['symbol'] === 'DOGEUSDT') return err(500, 'TRADE_BOT_INTERNAL', 'Không đổi được trạng thái coin, thử lại sau');
            row['active'] = Boolean(body['active']);
          }
          if (body['feeBps'] !== undefined) row['feePct'] = Number(body['feeBps']) / 100;
          if (body['slippageBps'] !== undefined) row['slippagePct'] = Number(body['slippageBps']) / 100;
          if (body['tags'] !== undefined) row['tags'] = body['tags'];
          return ok(beInstrument(row));
        },
      },
      {
        method: 'POST',
        pattern: '/instruments/:id/resync',
        handle: (r) => {
          const row = find(r);
          if (!row) return err(404, 'TRADE_BOT_NOT_FOUND', 'Không tìm thấy coin');
          row['syncState'] = 'BACKFILLING';
          row['monthsDone'] = 0;
          row['lastError'] = null;
          return ok(beInstrument(row));
        },
      },
    ];
  }
}
