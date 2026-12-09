import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import { FakeRealtime } from '../testing/fake-realtime';
import { TradeBotModule } from '../trade-bot.module';
import { EvidenceChipComponent } from './review/evidence-chip.component';
import { MdTextComponent } from './review/md-text.component';
import { MetricDeltaComponent } from './verdict/metric-delta.component';
import { VerdictBadgeComponent } from './verdict/verdict-badge.component';
import { CheckChipRowComponent } from './verdict/check-chip-row.component';
import { ThreadStatusBadgeComponent } from './thread/thread-status-badge.component';
import { ReviewChangeTagComponent } from './review/review-change-tag.component';
import { MetricStripComponent } from './verdict/metric-strip.component';

beforeEach(() => {
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [provideRouter([]), { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() }],
  });
});

function make<T>(type: new () => T, inputs: Record<string, unknown>): ComponentFixture<T> {
  const f = TestBed.createComponent(type);
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  f.detectChanges();
  return f;
}
const text = (f: ComponentFixture<unknown>): string => (f.nativeElement as HTMLElement).textContent ?? '';

describe('verdict-badge', () => {
  it('luôn có chữ cho đạt, không đạt, đang chạy', () => {
    expect(text(make(VerdictBadgeComponent, { pass: true }))).toContain('ĐẠT');
    expect(text(make(VerdictBadgeComponent, { pass: false }))).toContain('KHÔNG ĐẠT');
    expect(text(make(VerdictBadgeComponent, { running: true }))).toContain('ĐANG CHẠY');
  });
});

describe('check-chip-row', () => {
  const checks = [
    { key: 'maxDrawdownPct', value: 24.3, threshold: 20, op: 'LTE' as const },
    { key: 'totalTrades', value: 312, threshold: 100, op: 'GTE' as const },
    { key: 'cagrPct', value: 18.2, threshold: 15, op: 'GTE' as const },
  ];
  it('hiện đủ chip', () => {
    const f = make(CheckChipRowComponent, { checks });
    expect((f.nativeElement as HTMLElement).querySelectorAll('app-chip').length).toBe(3);
    expect(text(f)).toContain('24.3% > 20%');
  });
  it('compact: chip trượt trước, còn lại gộp "+n"', () => {
    const f = make(CheckChipRowComponent, { checks, compact: true });
    const chips = (f.nativeElement as HTMLElement).querySelectorAll('app-chip');
    expect(chips.length).toBe(2);
    expect(text(f)).toContain('+2');
  });
});

describe('metric-delta', () => {
  it('betterWhen=lower, −1.2 → tốt', () => {
    const f = make(MetricDeltaComponent, { value: -1.2, betterWhen: 'lower' });
    expect((f.nativeElement as HTMLElement).querySelector('.delta--good')).not.toBeNull();
    expect(text(f)).toContain('−1.2');
  });
  it('null → "lần đầu"', () => {
    expect(text(make(MetricDeltaComponent, { value: null }))).toContain('lần đầu');
  });
  it('+0.8 higher → tốt; thụt vốn tăng → xấu', () => {
    expect((make(MetricDeltaComponent, { value: 0.8 }).nativeElement as HTMLElement).querySelector('.delta--good')).not.toBeNull();
    expect((make(MetricDeltaComponent, { value: 7.4, betterWhen: 'lower' }).nativeElement as HTMLElement).querySelector('.delta--bad')).not.toBeNull();
  });
});

describe('evidence-chip', () => {
  it('target null → aria-disabled, bấm không phát navigate', () => {
    const f = make(EvidenceChipComponent, { evidence: { type: 'FOO', label: 'Lạ', count: null, params: {} }, runId: 'r1' });
    const spy = vi.fn();
    f.componentInstance.navigate.subscribe(spy);
    const btn = (f.nativeElement as HTMLElement).querySelector('.chip__main') as HTMLElement;
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    btn.click();
    expect(spy).not.toHaveBeenCalled();
  });
  it('hợp lệ → phát navigate, nhãn kèm số lệnh', () => {
    const f = make(EvidenceChipComponent, { evidence: { type: 'LOSS_GROUP', label: 'volRegime = HIGH', count: 87, params: { dimension: 'volRegime', bucket: 'HIGH' } }, runId: 'r1' });
    const spy = vi.fn();
    f.componentInstance.navigate.subscribe(spy);
    expect(text(f)).toContain('87 lệnh');
    ((f.nativeElement as HTMLElement).querySelector('.chip__main') as HTMLElement).click();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('md-text', () => {
  it('DOM không có <img>, link ngoài không bấm được', () => {
    const f = make(MdTextComponent, { source: '<img src=x onerror=alert(1)> [x](https://evil.com) **ok**' });
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('a')).toBeNull();
    expect(el.querySelector('strong')?.textContent).toBe('ok');
    expect(el.textContent).toContain('<img src=x onerror=alert(1)>');
  });
  it('link /trade-bot/ render thẻ a', () => {
    const f = make(MdTextComponent, { source: '[r](/trade-bot/runs/run_1)' });
    expect((f.nativeElement as HTMLElement).querySelector('a')?.getAttribute('href')).toBe('/trade-bot/runs/run_1');
  });
  it('mã nguồn không dùng innerHTML', async () => {
    const src = await import('node:fs').then((fs) => fs.readFileSync('src/app/features/trade-bot/components/review/md-text.component.ts', 'utf8'));
    expect(src).not.toMatch(/\[innerHTML\]/);
  });
});

describe('badges và strip', () => {
  it('thread-status-badge, review-change-tag có nhãn', () => {
    expect(text(make(ThreadStatusBadgeComponent, { status: 'AWAITING_AI' }))).toContain('Chờ AI');
    expect(text(make(ThreadStatusBadgeComponent, { status: 'AI_REPLIED' }))).toContain('AI đã trả lời');
    expect(text(make(ReviewChangeTagComponent, { change: 'NEW' }))).toContain('Mới');
    expect(text(make(ReviewChangeTagComponent, { change: 'EDITED' }))).toContain('Đã sửa');
  });
  it('metric-strip render một thẻ mỗi metric, null → —', () => {
    const f = make(MetricStripComponent, {
      metrics: [
        { key: 'cagr', labelKey: 'CAGR', value: 18.2, format: 'percent', tone: 'default' },
        { key: 'dd', labelKey: 'Thụt vốn', value: null, format: 'percent', tone: 'danger' },
      ],
    });
    expect((f.nativeElement as HTMLElement).querySelectorAll('app-summary-metric-card').length).toBe(2);
    expect(text(f)).toContain('—');
  });
});
