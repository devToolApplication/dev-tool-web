import { dto, strOrNull } from '../dto';
import type { Dto } from '../dto';
import type { SignalDto } from './signal.dto';
import type { LiveSummaryRow, Signal, SignalGrade, SignalGradeLevel, SignalSearchCriteria, SignalStatus } from './signal.model';

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const isSignalGradeLevel = (v: unknown): v is SignalGradeLevel => v === 'STRONG' || v === 'NORMAL' || v === 'WEAK';

function toSignalGrade(v: unknown): SignalGrade | null {
  const grade = dto(v);
  const level = grade['level'];
  const comment = grade['comment'];
  if (!isSignalGradeLevel(level) || typeof comment !== 'string' || typeof grade['gradedAt'] !== 'string') return null;
  return { level, comment };
}

/** `status` của BE chỉ nói đã vào lệnh hay chưa; thắng/thua nằm ở `outcome.state`. */
function toStatus(status: unknown, outcome: unknown): SignalStatus {
  if (status === 'PENDING_ENTRY') return 'PENDING_ENTRY';
  if (status === 'INVALIDATED' || outcome === 'DATA_GAP') return 'CANCELLED';
  if (status !== 'ENTERED') return 'EXPIRED';
  return outcome === 'WIN' ? 'TP' : outcome === 'LOSS' ? 'SL' : outcome === 'TIME_EXIT' ? 'TIME_EXIT' : 'ENTERED';
}

/** `SignalResponse` của BE → `Signal`. Giá vào là giá khớp thật, chưa khớp thì lấy giá kế hoạch. */
export function toSignal(d: SignalDto): Signal {
  const plan = dto(d['plan']);
  const setup = dto(d['setup']);
  const outcome = dto(d['outcome']);
  return {
    id: str(d['id']),
    time: str(d['barTime']),
    setupCode: str(setup['code']),
    version: num(setup['version']) ?? 0,
    instrumentId: str(d['instrumentId']),
    side: d['side'] === 'BUY' ? 'BUY' : 'SELL',
    status: toStatus(d['status'], outcome['state']),
    entry: num(outcome['entryPrice']) ?? num(plan['refPrice']) ?? 0,
    sl: num(plan['sl']) ?? 0,
    tp: num(plan['tp']),
    r: num(outcome['r']),
    closedAt: strOrNull(outcome['exitTime']),
    grade: toSignalGrade(d['grade']),
  };
}

/** Bộ lọc của web → `SignalListQuery` của BE. */
export function toSignalParams(c: SignalSearchCriteria): Record<string, string | number> {
  const closed = c.status === 'TP' ? 'WIN' : c.status === 'SL' ? 'LOSS' : c.status === 'TIME_EXIT' ? 'TIME_EXIT' : null;
  const out: Record<string, string | number | null | undefined> = {
    setup: c.setupCode,
    instrument: c.instrumentId,
    side: c.side,
    status: closed ? null : c.status,
    outcome: closed,
    page: c.page,
    size: c.size,
  };
  return Object.fromEntries(Object.entries(out).filter((e): e is [string, string | number] => e[1] !== null && e[1] !== undefined && e[1] !== ''));
}

export function toLiveSummaryRow(d: Dto): LiveSummaryRow {
  return {
    setupCode: str(d['setupCode']),
    version: num(d['version']) ?? 0,
    liveWinRatePct: num(d['liveWinRatePct']),
    oosWinRatePct: num(d['oosWinRatePct']),
    liveAvgR: num(d['liveAvgR']),
    oosAvgR: num(d['oosAvgR']),
    signals: num(d['signals']) ?? 0,
    totalR: num(d['totalR']) ?? 0,
  };
}
