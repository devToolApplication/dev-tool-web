import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { TradeBotModule } from '../../../trade-bot.module';
import { ExploreIdeaDialogComponent } from './explore-idea-dialog.component';

type Internals = { idea: { set(v: string): void }; budget: { set(v: number | null): void }; universe: { set(v: string[]): void }; timeframe: { set(v: string[]): void }; timeframeOptions: { value: string }[]; canStart(): boolean; budgetError(): string | null; onStart(): void };

function setup() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ imports: [TradeBotModule] });
  const f = TestBed.createComponent(ExploreIdeaDialogComponent);
  f.componentRef.setInput('visible', true);
  f.detectChanges();
  const submitted = vi.fn();
  f.componentInstance.submitted.subscribe(submitted);
  return { f, c: f.componentInstance as unknown as Internals, submitted };
}

describe('ExploreIdeaDialogComponent', () => {
  it('ngân sách mặc định 50; 0 hoặc 201 → lỗi và không gửi', () => {
    const { c, submitted } = setup();
    c.idea.set('Bán tại kháng cự');
    expect(c.canStart()).toBe(true);
    c.budget.set(0);
    expect(c.budgetError()).toBe('tradeBot.exploreIdea.budgetRange');
    expect(c.canStart()).toBe(false);
    c.budget.set(201);
    c.onStart();
    expect(submitted).not.toHaveBeenCalled();
  });

  it('thiếu ý tưởng → không gửi; đủ thì phát submitted kèm coin và khung thời gian đã chọn', () => {
    const { c, submitted } = setup();
    expect(c.canStart()).toBe(false);
    c.idea.set('  Ý tưởng mới  ');
    c.universe.set(['BTCUSDT', 'ETHUSDT']);
    c.timeframe.set(['H1', 'H4']);
    c.onStart();
    expect(submitted).toHaveBeenCalledWith({ idea: 'Ý tưởng mới', budget: 50, universe: ['BTCUSDT', 'ETHUSDT'], timeframes: ['H1', 'H4'] });
  });

  it('khung thời gian có đúng 4 lựa chọn M15 H1 H4 D1', () => {
    const { c } = setup();
    expect(c.timeframeOptions.map((o) => o.value)).toEqual(['M15', 'H1', 'H4', 'D1']);
  });

  it('để trống coin và khung thời gian → gửi mảng rỗng (nghĩa là tất cả), kể cả khi chưa có coin nào để chọn', () => {
    const { f, c, submitted } = setup();
    f.componentRef.setInput('symbolOptions', []);
    f.detectChanges();
    c.idea.set('Ý tưởng');
    c.onStart();
    expect(submitted).toHaveBeenCalledWith({ idea: 'Ý tưởng', budget: 50, universe: [], timeframes: [] });
  });

  it('không còn ô gõ tự do cho coin và khung thời gian', () => {
    setup();
    expect(document.body.querySelectorAll('app-select-multi').length).toBe(2);
    expect(document.body.querySelector('app-input-text')).toBeNull();
  });

  it('lỗi tải danh sách coin → hiện cảnh báo trong hộp thoại', () => {
    const { f } = setup();
    f.componentRef.setInput('symbolsError', 'tradeBot.exploreIdea.symbolsLoadFailed');
    f.detectChanges();
    expect(document.body.querySelector('app-alert')).not.toBeNull();
  });
});
