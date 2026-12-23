import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';

import { Select } from './select';

describe('Select', () => {
  let component: Select;
  let fixture: ComponentFixture<Select>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SharedModule],
      providers: provideSharedTesting(),
    }).compileComponents();

    fixture = TestBed.createComponent(Select);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('nhãn đã chọn dài được cắt một dòng (có title xem đủ) và chừa chỗ cho nút xoá; nhãn nổi không xuống dòng', async () => {
    const long = 'EMA_TEST v1 · run_01MAGMA5S3Z6MM1MHES2BN26FT';
    fixture.componentRef.setInput('label', 'Lần chạy');
    fixture.componentRef.setInput('options', [{ label: long, value: 'r1' }]);
    fixture.componentRef.setInput('showClear', true);
    component.writeValue('r1');
    fixture.changeDetectorRef.markForCheck();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const value = el.querySelector('button.peer > span') as HTMLElement;
    expect(value.classList).toContain('truncate');
    expect(value.getAttribute('title')).toBe(long);
    expect(el.querySelector('button.peer')?.classList).toContain('pr-14');
    expect(el.querySelector('label')?.classList).toContain('whitespace-nowrap');
  });
});
