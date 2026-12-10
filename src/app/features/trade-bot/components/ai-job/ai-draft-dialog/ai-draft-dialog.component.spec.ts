import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { TradeBotModule } from '../../../trade-bot.module';
import { AiDraftDialogComponent } from './ai-draft-dialog.component';

function setup(running = false) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ imports: [TradeBotModule] });
  const f = TestBed.createComponent(AiDraftDialogComponent);
  f.componentRef.setInput('visible', true);
  f.componentRef.setInput('running', running);
  f.detectChanges();
  const c = f.componentInstance as unknown as { description: { set(v: string): void }; canStart(): boolean; onStart(): void };
  const submitted = vi.fn();
  f.componentInstance.submitted.subscribe(submitted);
  return { f, c, submitted };
}

describe('AiDraftDialogComponent', () => {
  it('mô tả 10 ký tự → không gửi; đủ 20 ký tự → phát submitted', () => {
    const { c, submitted } = setup();
    c.description.set('x'.repeat(10));
    expect(c.canStart()).toBe(false);
    c.onStart();
    expect(submitted).not.toHaveBeenCalled();
    c.description.set('x'.repeat(25));
    expect(c.canStart()).toBe(true);
    c.onStart();
    expect(submitted).toHaveBeenCalledWith({ kind: 'RULE', description: 'x'.repeat(25), baseRef: null });
  });

  it('đang chạy → không gửi lại', () => {
    const { c, submitted } = setup(true);
    c.description.set('x'.repeat(25));
    c.onStart();
    expect(submitted).not.toHaveBeenCalled();
  });

  it('resetToken đổi → xoá mô tả đã nhập', () => {
    const { f, c } = setup();
    c.description.set('x'.repeat(25));
    f.componentRef.setInput('resetToken', 1);
    f.detectChanges();
    expect(c.canStart()).toBe(false);
  });
});
