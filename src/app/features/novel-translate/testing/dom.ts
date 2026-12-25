import type { ComponentFixture } from '@angular/core/testing';

/** Đọc và thao tác trang như người dùng; dialog được gắn vào body nên tìm cả ở đó. */
export function dom(fixture: ComponentFixture<unknown>) {
  const all = <T extends Element>(selector: string) => Array.from(document.body.querySelectorAll<T>(selector));
  const host = fixture.nativeElement as HTMLElement;
  document.body.appendChild(host);
  const buttons = (label: string) => all<HTMLButtonElement>('button').filter((button) => button.textContent?.trim().startsWith(label) || button.getAttribute('aria-label')?.startsWith(label));
  const settle = () => {
    fixture.detectChanges();
    fixture.detectChanges();
  };
  return {
    text: () => document.body.textContent ?? '',
    buttons,
    settle,
    click(label: string, index = 0) {
      const button = buttons(label)[index];
      if (!button) throw new Error(`Button not found: ${label}`);
      button.click();
      settle();
    },
    type(ariaLabel: string, value: string) {
      const field = all<HTMLInputElement>('input, textarea').find((f) =>
        [f.getAttribute('aria-label'), host.ownerDocument.querySelector(`label[for="${f.id}"]`)?.textContent?.trim()].includes(ariaLabel),
      );
      if (!field) throw new Error(`Field not found: ${ariaLabel}`);
      field.value = value;
      field.dispatchEvent(new Event('input'));
      settle();
    },
  };
}
