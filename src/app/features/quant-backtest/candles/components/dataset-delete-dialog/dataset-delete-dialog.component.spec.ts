import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, Pipe, PipeTransform } from '@angular/core';
import { of, throwError } from 'rxjs';
import { describe, beforeEach, it, expect, vi } from 'vitest';
import { DatasetDeleteDialogComponent } from './dataset-delete-dialog.component';
import { CandleDataApiService } from '../../api/candle-data-api.service';
import { ToastService } from '../../../../../core/notifications/toast.service';
import type { DatasetItemDto } from '../../models/candle-data.model';

@Pipe({ name: 'translateContent', standalone: false })
class TranslateContentPipeStub implements PipeTransform {
  transform(value: unknown): string {
    return String(value ?? '');
  }
}

describe('DatasetDeleteDialogComponent', () => {
  let component: DatasetDeleteDialogComponent;
  let fixture: ComponentFixture<DatasetDeleteDialogComponent>;
  let apiServiceMock: {
    deleteDataset: ReturnType<typeof vi.fn>;
  };
  let toastMock: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
  };

  const sampleDataset: DatasetItemDto = {
    datasetVersion: 'binance-usdm-btcusdt-202601',
    provider: 'BINANCE',
    venue: 'BINANCE',
    assetClass: 'CRYPTO',
    marketType: 'USD_M_FUTURES',
    instrumentIds: ['BTCUSDT-PERP'],
    timeframe: '1m',
    start: '2026-01-01T00:00:00Z',
    end: '2026-01-31T23:59:00Z',
    barCount: 44640,
    status: 'READY',
    createdAt: '2026-02-01T00:00:00Z',
    completedAt: '2026-02-01T00:05:00Z',
    ingestionMode: 'BACKFILL',
    parentDatasetVersion: null,
  };

  beforeEach(async () => {
    apiServiceMock = {
      deleteDataset: vi.fn().mockReturnValue(of(undefined)),
    };
    toastMock = {
      success: vi.fn(),
      error: vi.fn(),
    };

    await TestBed.configureTestingModule({
      declarations: [DatasetDeleteDialogComponent, TranslateContentPipeStub],
      providers: [
        { provide: CandleDataApiService, useValue: apiServiceMock },
        { provide: ToastService, useValue: toastMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DatasetDeleteDialogComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('dataset', sampleDataset);
  });

  it('requires exact dataset version match before delete is enabled', () => {
    expect(component.isConfirmed).toBe(false);

    component.onInputChange('wrong-name');
    expect(component.isConfirmed).toBe(false);

    component.onInputChange('binance-usdm-btcusdt-202601');
    expect(component.isConfirmed).toBe(true);
  });

  it('calls deleteDataset and emits deleted on success', () => {
    component.onInputChange('binance-usdm-btcusdt-202601');
    const deleteSpy = vi.spyOn(component.deleted, 'emit');

    component.onDelete();

    expect(apiServiceMock.deleteDataset).toHaveBeenCalledWith('binance-usdm-btcusdt-202601');
    expect(deleteSpy).toHaveBeenCalledWith('binance-usdm-btcusdt-202601');
    expect(toastMock.success).toHaveBeenCalled();
  });

  it('surfaces backend conflict error (e.g. DATASET_REFERENCED_BY_BACKTEST)', () => {
    apiServiceMock.deleteDataset.mockReturnValueOnce(
      throwError(() => ({
        error: {
          errorCode: 'DATASET_REFERENCED_BY_BACKTEST',
          errorMessage: 'Cannot delete dataset referenced by active backtest',
        },
      })),
    );

    component.onInputChange('binance-usdm-btcusdt-202601');
    component.onDelete();

    expect(component.deleting()).toBe(false);
    expect(component.errorCode()).toBe('DATASET_REFERENCED_BY_BACKTEST');
    expect(component.errorMessage()).toBe('Cannot delete dataset referenced by active backtest');
    expect(toastMock.error).toHaveBeenCalled();
  });
});
