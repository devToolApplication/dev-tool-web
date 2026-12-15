import { TestBed } from '@angular/core/testing';
import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { describe, expect, it } from 'vitest';
import type { DiagramEdge, DiagramNode } from './condition-diagram.models';
import { ConditionDiagramComponent } from './condition-diagram.component';

const n = (id: string, over: Partial<DiagramNode> = {}): DiagramNode => ({ id, kind: 'LEAF', title: id, subtitle: 'sub', invalid: false, ...over });
const nodes = [n('r', { kind: 'AND' }), n('a'), n('b', { invalid: true })];
const edges: DiagramEdge[] = [{ id: 'e1', source: 'r', target: 'a' }, { id: 'e2', source: 'r', target: 'b' }];

async function make(inputs: Record<string, unknown>) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ imports: [SharedModule], providers: [...provideSharedTesting()] });
  const f = TestBed.createComponent(ConditionDiagramComponent);
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  f.detectChanges();
  await f.whenStable();
  await new Promise((r) => setTimeout(r, 50));
  f.detectChanges();
  await f.whenStable();
  return { f, el: f.nativeElement as HTMLElement };
}

describe('ConditionDiagramComponent', () => {
  it('đổi DiagramNode sang nút thư viện: mỗi nút một phần tử có nhãn', async () => {
    const { el } = await make({ nodes, edges });
    const items = el.querySelectorAll('.node');
    expect(items).toHaveLength(3);
    expect(items[0].getAttribute('data-kind')).toBe('AND');
    expect(items[2].getAttribute('data-invalid')).toBe('true');
  });

  it('phát nodeSelect (id chuỗi của dự án) khi bấm hoặc Enter', async () => {
    const { f, el } = await make({ nodes, edges });
    const seen: unknown[] = [];
    f.componentInstance.nodeSelect.subscribe((id) => seen.push(id));
    const items = el.querySelectorAll<HTMLElement>('.node');
    items[1].click();
    items[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(seen).toEqual(['a', 'b']);
    expect(seen.every((x) => typeof x === 'string')).toBe(true);
  });

  it('nút đang chọn được đánh dấu aria-pressed', async () => {
    const { el } = await make({ nodes, edges, selectedId: 'a' });
    expect(el.querySelectorAll('.node')[1].getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelectorAll('.node')[0].getAttribute('aria-pressed')).toBe('false');
  });

  it('rỗng hiện trạng thái rỗng, không dựng sơ đồ', async () => {
    const { el } = await make({ nodes: [], edges: [] });
    expect(el.querySelector('[data-empty]')).not.toBeNull();
    expect(el.querySelector('[role="toolbar"]')).not.toBeNull();
  });

  it('thanh công cụ có ba nút có nhãn truy cập', async () => {
    const { el } = await make({ nodes, edges });
    expect(el.querySelectorAll('[role="toolbar"] app-button')).toHaveLength(3);
  });

  it('huỷ component không để lại listener treo (destroy không ném lỗi)', async () => {
    const { f } = await make({ nodes, edges });
    expect(() => f.destroy()).not.toThrow();
  });

  it('đổi nodes/edges sau khi adapter đã nạp thì sơ đồ vẽ lại (không kẹt ở bản đầu)', async () => {
    const { f, el } = await make({ nodes: [], edges: [] });
    f.componentRef.setInput('nodes', nodes);
    f.componentRef.setInput('edges', edges);
    f.detectChanges();
    await f.whenStable();
    await new Promise((r) => setTimeout(r, 50));
    f.detectChanges();
    expect(el.querySelectorAll('.node')).toHaveLength(3);
    f.componentRef.setInput('nodes', [nodes[0]]);
    f.componentRef.setInput('edges', []);
    f.detectChanges();
    await new Promise((r) => setTimeout(r, 50));
    f.detectChanges();
    expect(el.querySelectorAll('.node')).toHaveLength(1);
  });
});
