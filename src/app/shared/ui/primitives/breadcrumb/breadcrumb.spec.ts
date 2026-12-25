import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';

import { Breadcrumb } from './breadcrumb';

describe('Breadcrumb', () => {
  let component: Breadcrumb;
  let fixture: ComponentFixture<Breadcrumb>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SharedModule],
      providers: provideSharedTesting(),
    }).compileComponents();

    fixture = TestBed.createComponent(Breadcrumb);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('không hiện Home hoặc dấu phân cách trước mục đầu khi home null', () => {
    fixture.componentRef.setInput('home', null);
    component.items = [{ label: 'Current' }];
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Home');
    expect(fixture.nativeElement.querySelector('.pi-chevron-right')).toBeNull();
  });
});
