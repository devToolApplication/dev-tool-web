import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { TradeBotModule } from '../../../trade-bot.module';
import { ExploreIdeaDialogComponent } from './explore-idea-dialog.component';

type Internals = { idea: { set(v: string): void }; budget: { set(v: number | null): void }; universe: { set(v: string): void }; canStart(): boolean; budgetError(): string | null; onStart(): void };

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

  it('thiếu ý tưởng → không gửi; đủ thì phát submitted kèm universe tách theo dấu phẩy', () => {
    const { c, submitted } = setup();
    expect(c.canStart()).toBe(false);
    c.idea.set('  Ý tưởng mới  ');
    c.universe.set('BTCUSDT, ETHUSDT ,');
    c.onStart();
    expect(submitted).toHaveBeenCalledWith({ idea: 'Ý tưởng mới', budget: 50, universe: ['BTCUSDT', 'ETHUSDT'], timeframes: [] });
  });
});
