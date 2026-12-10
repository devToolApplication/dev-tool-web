import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';

import { SelectButton } from './select-button';

describe('SelectButton', () => {
  let component: SelectButton;
  let fixture: ComponentFixture<SelectButton>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SharedModule],
      providers: provideSharedTesting(),
    }).compileComponents();

    fixture = TestBed.createComponent(SelectButton);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('nút đang chọn có aria-pressed=true để trình đọc màn hình biết lựa chọn hiện tại', async () => {
    fixture.componentRef.setInput('options', [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }]);
    fixture.componentRef.setInput('value', 'b');
    fixture.detectChanges();
    const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
  });
});
