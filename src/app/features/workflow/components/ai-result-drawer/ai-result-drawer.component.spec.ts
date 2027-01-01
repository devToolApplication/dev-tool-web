import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import type { WorkflowTaskDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';
import { WorkflowModule } from '../../workflow.module';
import { AiResultDrawerComponent } from './ai-result-drawer.component';

beforeEach(() => TestBed.configureTestingModule({ imports: [WorkflowModule] }));

const task: WorkflowTaskDto = {
  taskId: 'task-1',
  status: 'COMPLETED',
  errorCode: null,
  errorMessage: null,
  provider: 'provider-a',
  model: 'model-a',
  createdAt: '2026-12-30T10:00:00Z',
  startedAt: '2026-12-30T10:00:01Z',
  finishedAt: '2026-12-30T10:00:02Z',
  prompt: '<b>Prompt text</b>',
  outputSchema: { type: 'object' },
  result: { answer: 'Plain text result.', count: 2 },
  rawText: null,
};

interface DisplayedMetric {
  readonly label: string;
  readonly value: string;
}

function displayedMetrics(host: HTMLElement): readonly DisplayedMetric[] {
  return [...host.querySelectorAll('dt')].map((label) => ({
    label: label.textContent?.trim() ?? '',
    value: label.parentElement?.querySelector('dd')?.textContent?.trim() ?? '',
  }));
}

function taskWithUsage(usage: unknown): WorkflowTaskDto {
  return Object.assign({}, task, { usage }) as WorkflowTaskDto;
}

function render(
  inputs: { task?: WorkflowTaskDto | null; expired?: boolean; block?: string | null } = {},
) {
  const fixture = TestBed.createComponent(AiResultDrawerComponent);
  fixture.componentRef.setInput('open', true);
  fixture.componentRef.setInput('runId', 'run-1');
  fixture.componentRef.setInput('taskId', task.taskId);
  fixture.componentRef.setInput('title', 'Meaning review');
  fixture.componentRef.setInput('task', task);
  for (const [key, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(key, value);
  }
  fixture.detectChanges();
  return fixture;
}

describe('AiResultDrawerComponent', () => {
  it('shows the three tabs and renders simple fields in a shared table', () => {
    const fixture = render();
    const host = document.body;

    expect(host.querySelector('[role="tab"]')?.textContent).toContain('AI trả về');
    expect(host.textContent).toContain('Đã gửi');
    expect(host.textContent).toContain('JSON gốc');
    expect(host.querySelector('[role="table"]')).not.toBeNull();
    expect(
      [...host.querySelectorAll('[role="columnheader"]')].some((header) =>
        header.textContent?.includes('Trường'),
      ) ||
        [...host.querySelectorAll('[role="cell"]')].some(
          (cell) => cell.getAttribute('data-label') === 'Trường',
        ),
    ).toBe(true);
    expect(
      [...host.querySelectorAll('[role="cell"]')].some(
        (cell) => cell.getAttribute('data-label') === 'Giá trị',
      ),
    ).toBe(true);
    expect(host.textContent).toContain('Plain text result.');
    expect(host.querySelector('b')).toBeNull();
    fixture.destroy();
  });

  it('renders nested generic values with the shared JSON viewer', () => {
    const fixture = render({ task: { ...task, result: { nested: { safe: true } } } });

    expect(document.body.querySelector('.json-viewer')).not.toBeNull();
    expect(document.body.textContent).toContain('safe');
    fixture.destroy();
  });

  it('shows raw text literally when there is no structured result', () => {
    const fixture = render({
      task: { ...task, result: null, rawText: '<script>literal answer</script>' },
    });

    expect(document.body.textContent).toContain('<script>literal answer</script>');
    expect(document.body.querySelector('script')).toBeNull();
    fixture.destroy();
  });

  it('shows the unsaved-response state for older tasks without raw text', () => {
    const fixture = render({ task: { ...task, result: null, rawText: null } });

    expect(document.body.textContent).toContain('Không lưu được câu trả lời');
    fixture.destroy();
  });

  it('renders generic arrays of objects as a shared table', () => {
    const fixture = render({
      block: 'future-block',
      task: {
        ...task,
        result: [
          { id: 's1', value: 'First' },
          { id: 's2', value: 'Second' },
        ],
      },
    });

    expect(document.body.querySelector('[role="table"]')).not.toBeNull();
    expect(document.body.textContent).toContain('First');
    expect(document.body.textContent).toContain('Second');
    fixture.destroy();
  });

  it('renders structured HTML and markdown strings as text', () => {
    const literal = '<b>**literal response**</b>';
    const fixture = render({ task: { ...task, result: { answer: literal } } });

    expect(document.body.textContent).toContain(literal);
    expect(document.body.querySelector('b')).toBeNull();
    fixture.destroy();
  });

  it('copies the exact prompt from the sent tab', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const fixture = render();
    const promptTab = [...document.body.querySelectorAll('[role="tab"]')].find((tab) =>
      tab.textContent?.includes('Đã gửi'),
    );
    (promptTab as HTMLButtonElement).click();
    fixture.detectChanges();
    const copyButton = [...document.body.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Sao chép prompt'),
    );
    (copyButton as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(writeText).toHaveBeenCalledWith(task.prompt);
    fixture.destroy();
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('shows running and expired-task messages', () => {
    const running = render({ task: { ...task, status: 'RUNNING', result: null } });
    expect(document.body.textContent).toContain('AI đang chạy, chưa có kết quả');
    running.destroy();

    const expired = render({ expired: true, task: null });
    expect(document.body.textContent).toContain('Kết quả đã quá hạn lưu');
    expired.destroy();
  });

  it('UT-05 AC-05 shows input, cached input, output, and total tokens', () => {
    const fixture = render({
      task: taskWithUsage({ inputTokens: 12940, cachedInputTokens: 8192, outputTokens: 1880 }),
    });
    const metrics = displayedMetrics(document.body.querySelector('.wf-ai-result') as HTMLElement);

    expect(metrics).toEqual(
      expect.arrayContaining([
        { label: 'Token vào', value: '12.940' },
        { label: 'Đọc từ cache', value: '8.192' },
        { label: 'Token ra', value: '1.880' },
        { label: 'Tổng', value: '14.820' },
      ]),
    );
    fixture.destroy();
  });

  it('UT-06 AC-05 shows four em dashes when usage is missing', () => {
    const fixture = render();
    const metrics = displayedMetrics(document.body.querySelector('.wf-ai-result') as HTMLElement);

    expect(metrics).toEqual(
      expect.arrayContaining([
        { label: 'Token vào', value: '—' },
        { label: 'Đọc từ cache', value: '—' },
        { label: 'Token ra', value: '—' },
        { label: 'Tổng', value: '—' },
      ]),
    );
    fixture.destroy();
  });

  it('UT-07 AC-04/05 shows no partial token values when usage has an invalid field type', () => {
    const fixture = render({
      task: taskWithUsage({ inputTokens: '12940', cachedInputTokens: 8192, outputTokens: 1880 }),
    });
    const metrics = displayedMetrics(document.body.querySelector('.wf-ai-result') as HTMLElement);

    expect(metrics).toEqual(
      expect.arrayContaining([
        { label: 'Token vào', value: '—' },
        { label: 'Đọc từ cache', value: '—' },
        { label: 'Token ra', value: '—' },
        { label: 'Tổng', value: '—' },
      ]),
    );
    expect(metrics.map((metric) => metric.value).join(' ')).not.toContain('NaN');
    fixture.destroy();
  });

  it('UT-08 AC-05 shows four em dashes for a task expired from retention', () => {
    const fixture = render({ expired: true, task: null });
    const metrics = displayedMetrics(document.body.querySelector('.wf-ai-result') as HTMLElement);

    expect(metrics).toEqual(
      expect.arrayContaining([
        { label: 'Token vào', value: '—' },
        { label: 'Đọc từ cache', value: '—' },
        { label: 'Token ra', value: '—' },
        { label: 'Tổng', value: '—' },
      ]),
    );
    fixture.destroy();
  });

  it('reveals translation rows in batches of 200', () => {
    const segments = Array.from({ length: 205 }, (_, index) => ({
      id: `s${index}`,
      text: `Text ${index}`,
    }));
    const fixture = render({
      block: 'translate',
      task: { ...task, result: { segments }, prompt: '{}' },
    });

    expect(document.body.textContent).toContain('Text 199');
    expect(document.body.textContent).not.toContain('Text 200');
    const showMore = [...document.body.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Xem thêm'),
    );
    expect(showMore).toBeDefined();
    showMore?.click();
    fixture.detectChanges();
    expect(document.body.textContent).toContain('Text 204');
    fixture.destroy();
  });

  it('uses task input segments for translation sources when prompts contain inline variables', () => {
    const fixture = render({
      block: 'translate',
      task: {
        ...task,
        prompt: 'Translate {{segments}} using {{translation}}.',
        input: {
          segments: [{ id: 's1', text: 'Source from task input.' }],
          translation: [{ id: 's1', text: 'Current translation from task input.' }],
        },
        result: { segments: [{ id: 's1', text: 'New translated sentence.' }] },
      },
    });

    expect(document.body.textContent).toContain('Source from task input.');
    expect(document.body.textContent).toContain('New translated sentence.');
    fixture.destroy();
  });

  it('shows review source and current translation from task input by sentence ID', () => {
    const fixture = render({
      block: 'meaning',
      task: {
        ...task,
        prompt: 'Review {{segments}} against {{translation}}.',
        input: {
          segments: [{ id: 's1', text: 'Source sentence from task input.' }],
          translation: [{ id: 's1', text: 'Current translation from task input.' }],
        },
        result: {
          status: 'FAIL',
          issues: [{ segmentId: 's1', severity: 'MAJOR', note: 'Issue note.' }],
        },
      },
    });

    expect(document.body.textContent).toContain('Source sentence from task input.');
    expect(document.body.textContent).toContain('Current translation from task input.');
    fixture.destroy();
  });
});
