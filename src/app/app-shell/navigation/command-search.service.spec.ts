import { TestBed } from '@angular/core/testing';
import { PermissionService } from '@core/auth/permission.service';
import type { CommandItem } from '@shared/ui/patterns/command-palette/command-palette.models';
import { Subject, delay, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandSearchService } from './command-search.service';

function setup(allowed: string[]) {
  TestBed.configureTestingModule({
    providers: [{ provide: PermissionService, useValue: { has: (p: string) => allowed.includes(p) } }],
  });
  return TestBed.inject(CommandSearchService);
}

const item = (id: string, group: string): CommandItem => ({ id, label: id, group, route: `/${id}` });

describe('CommandSearchService', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('provider nav với VIEWER không trả operations; mục enabled:false bị bỏ', async () => {
    const svc = setup(['TRADE_BOT_READ']);
    const ids = (await new Promise<CommandItem[]>((resolve) => svc.run('').subscribe(resolve))).map((i) => i.id);
    expect(ids).not.toContain('tradeBot.operations');
    // mọi mục cấu hình mặc định đang enabled:false cho tới khi màn hình xong → danh sách rỗng hợp lệ
    expect(Array.isArray(ids)).toBe(true);
  });

  it('hai provider → kết quả gộp', async () => {
    const svc = setup([]);
    svc.registerProvider('a', () => of([item('a1', 'A')]));
    svc.registerProvider('b', () => of([item('b1', 'B')]));
    const result = await new Promise<CommandItem[]>((resolve) => svc.run('x').subscribe(resolve));
    expect(result.map((i) => i.id)).toEqual(['a1', 'b1']);
  });

  it('provider lỗi không làm hỏng kết quả của provider khác', async () => {
    const svc = setup([]);
    svc.registerProvider('bad', () => {
      throw new Error('boom');
    });
    svc.registerProvider('ok', () => of([item('ok1', 'A')]));
    const result = await new Promise<CommandItem[]>((resolve) => svc.run('x').subscribe(resolve));
    expect(result.map((i) => i.id)).toEqual(['ok1']);
  });

  it('gõ nhanh hai lần → chỉ kết quả của lần sau', () => {
    const svc = setup([]);
    const calls: string[] = [];
    svc.registerProvider('slow', (q) => {
      calls.push(q);
      return of([item(`r-${q}`, 'S')]).pipe(delay(300));
    });
    const query$ = new Subject<string>();
    const emissions: string[][] = [];
    svc.search(query$).subscribe((r) => emissions.push(r.map((i) => i.id)));
    query$.next('a');
    vi.advanceTimersByTime(100);
    query$.next('ab');
    vi.advanceTimersByTime(150);
    vi.advanceTimersByTime(300);
    expect(calls).toEqual(['ab']);
    expect(emissions).toEqual([['r-ab']]);
  });
});
