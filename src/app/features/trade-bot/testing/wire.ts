/**
 * Mock giữ dữ liệu ở dạng dễ sửa; mọi thứ trả ra phải đi qua đây để có đúng hình dạng
 * của trade-bot-mcrs, nhờ đó màn hình chạy mock vẫn dùng đúng mapper như khi gọi BE thật.
 */
type Rec = Record<string, any>;

const SIGNAL_WIRE: Record<string, [string, string | null]> = {
  PENDING_ENTRY: ['PENDING_ENTRY', null],
  ENTERED: ['ENTERED', 'OPEN'],
  TP: ['ENTERED', 'WIN'],
  SL: ['ENTERED', 'LOSS'],
  EXPIRED: ['EXPIRED', null],
  CANCELLED: ['INVALIDATED', null],
};

export function beSignal(s: Rec): Rec {
  const [status, state] = SIGNAL_WIRE[s['status']];
  return {
    id: s['id'], setup: { code: s['setupCode'], version: s['version'] }, instrumentId: s['instrumentId'], triggerTimeframe: 'H1', barTime: s['time'], side: s['side'],
    plan: { entry: 'NEXT_OPEN', refPrice: s['plan'].entry, sl: s['plan'].sl, tp: s['plan'].tp },
    status,
    outcome: { state: state ?? 'WAITING', entryPrice: status === 'ENTERED' ? s['plan'].entry : null, r: s['r'], exitTime: s['closedAt'] },
  };
}

export function beSignalEvent(s: Rec): Rec {
  const wire = beSignal(s);
  return { signalId: s['id'], setup: s['setupCode'], instrumentId: s['instrumentId'], status: wire['status'], outcomeState: wire['outcome'].state };
}

export function beTrade(t: Rec): Rec {
  const i = Number(t['tradeNo']);
  return {
    n: i, instrumentId: t['instrumentId'], side: t['side'], entryTime: t['entryAt'], exitTime: t['exitAt'], entry: t['entryPrice'], exit: t['exitPrice'],
    sl: t['sl'], tp: t['tp'], r: t['r'], exitReason: t['exitReason'], barsHeld: t['barsHeld'], mfeR: t['mfeR'], maeR: t['maeR'],
    context: { htfTrend: i % 2 ? 'UP' : 'DOWN', volRegime: ['HIGH', 'MID', 'LOW'][i % 3], dow: 'MON', hourUtc: 15 },
  };
}

export function beLossAnalysis(a: Rec): Rec {
  const dimensions = Object.fromEntries(
    (a['dimensions'] as Rec[]).map((d) => [
      d['dimension'],
      (d['groups'] as Rec[]).map((g) => ({ value: g['bucket'], trades: g['count'], winRatePct: g['winRatePct'], avgR: g['avgR'], totalR: g['totalR'], pctOfLosses: g['shareOfLossesPct'] })),
    ]),
  );
  const findings = (a['findings'] as Rec[]).map((f) => {
    const g = ((dimensions[f['dimension']] ?? []) as Rec[]).find((x) => x['value'] === f['bucket']);
    return { dimension: f['dimension'], value: f['bucket'], trades: g?.['trades'] ?? 0, avgR: g?.['avgR'] ?? 0, overallAvgR: 0.12, differenceR: (g?.['avgR'] ?? 0) - 0.12 };
  });
  return { dimensions, findings };
}

/** `{type, ref: object}` của mock → `{type, ref: chuỗi, params}` của BE. */
export function beThread(t: Rec): Rec {
  const { type, ref } = t['anchor'] as { type: string; ref: Rec };
  const params = type === 'REVIEW_ITEM' ? { reviewId: ref['reviewId'] ?? 'rev_2', itemId: ref['reviewItemId'] } : type === 'RUN' ? { runId: t['runId'] } : ref;
  return { ...t, anchor: { type, ref: wireRef(type, params), params } };
}

function wireRef(type: string, p: Rec): string {
  if (type === 'RUN') return String(p['runId']);
  if (type === 'REVIEW_ITEM') return `${p['reviewId']}#${p['itemId']}`;
  if (type === 'LOSS_GROUP') return `${p['dimension']}=${p['bucket']}`;
  if (type === 'TRADE') return `${p['instrumentId']}#${p['tradeNo']}`;
  return String(type === 'WINDOW' ? p['windowIndex'] : p['instrumentId']);
}

/** Chiều ngược lại cho `POST /threads`: chuỗi `ref` → dạng mock đang lưu. */
export function mockAnchor(a: { type: string; ref: string }): Rec {
  const { type, ref } = a;
  if (type === 'RUN') return { type, ref: {} };
  if (type === 'REVIEW_ITEM') return { type, ref: { reviewId: ref.split('#')[0], reviewItemId: ref.split('#')[1] } };
  if (type === 'LOSS_GROUP') return { type, ref: { dimension: ref.split('=')[0], bucket: ref.split('=')[1] } };
  if (type === 'TRADE') return { type, ref: { instrumentId: ref.split('#')[0], tradeNo: Number(ref.split('#')[1]) } };
  if (type === 'WINDOW') return { type, ref: { windowIndex: Number(ref) } };
  return { type, ref: { instrumentId: ref } };
}

export function beNote(n: Rec): Rec {
  return { id: n['id'], setupCode: n['setupCode'], conclusion: n['conclusion'], threadId: n['sourceThreadId'], createdBy: { type: 'USER', name: 'lamld' }, createdAt: n['createdAt'], mine: n['mine'] };
}

export const beAiJob = (j: Rec): Rec => ({ ...j, createdBy: j['createdBy']?.name ?? j['createdBy'] ?? null });

/** `RuleDetailResponse` không có spec hay trạng thái hiện tại. */
export function beRuleDetail(r: Rec): Rec {
  return {
    code: r['code'], name: r['name'], concepts: r['concepts'], evaluator: r['evaluator'], description: '',
    versions: Array.from({ length: r['version'] }, (_, i) => ({ version: i + 1, status: i + 1 === r['version'] ? r['status'] : 'ARCHIVED' })),
    usedBySetups: Array.from({ length: r['setupCount'] }, (_, i) => ({ code: `SETUP_${i + 1}`, version: 1, status: 'APPROVED' })),
  };
}
