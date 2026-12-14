import { SimpleChange } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { AutoComplete } from './auto-complete';

describe('AutoComplete', () => {
  let component: AutoComplete;
  let fixture: ComponentFixture<AutoComplete>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SharedModule],
      providers: provideSharedTesting(),
    }).compileComponents();

    fixture = TestBed.createComponent(AutoComplete);
    component = fixture.componentInstance;
  });

  it('creates suggestions from configured options and a free typed value', () => {
    component.options = [
      { label: 'Alpha', value: 'alpha' },
      { label: 'Beta', value: 'beta' },
    ];

    component.onSearch('alp');

    expect(component.suggestions).toEqual(['alp', 'alpha']);
  });

  it('emits value changes and enter presses', () => {
    const valueChange = vi.spyOn(component.valueChange, 'emit');
    const enterPress = vi.spyOn(component.enterPress, 'emit');
    const event = new KeyboardEvent('keydown', { key: 'Enter' });
    const preventDefault = vi.spyOn(event, 'preventDefault');

    component.onInput('typed');
    component.onEnter(event);

    expect(valueChange).toHaveBeenCalledWith('typed');
    expect(preventDefault).toHaveBeenCalled();
    expect(enterPress).toHaveBeenCalled();
  });

  it('options đổi sau khi gõ (kết quả máy chủ về trễ) → gợi ý được tính lại theo giá trị đang gõ', () => {
    component.options = [];
    component.value = 'nea';
    component.onSearch('nea');
    expect(component.suggestions).toEqual(['nea']);

    component.options = [{ label: 'NEARUSDT', value: 'NEARUSDT' }];
    component.ngOnChanges({ options: new SimpleChange([], component.options, false) });

    expect(component.suggestions).toEqual(['nea', 'NEARUSDT']);
    expect(component.dropdownOpen).toBe(true);
  });

  it('options đổi khi ô đang không có giá trị thì không tự mở danh sách', () => {
    component.options = [{ label: 'A', value: 'A' }];
    component.ngOnChanges({ options: new SimpleChange([], component.options, false) });
    expect(component.dropdownOpen).toBe(false);
  });
});
