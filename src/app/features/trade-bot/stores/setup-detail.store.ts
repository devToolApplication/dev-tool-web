import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { ToastService } from '@core/notifications/toast.service';
import { extractErrorMessage } from '@core/http/error-message';
import { NotesApiService } from '../api/notes-api.service';
import { RunsApiService } from '../api/runs-api.service';
import { SetupsApiService } from '../api/setups-api.service';
import type { Run } from '../models/run/run.model';
import type { LiveVsBacktest, SetupDetail, SetupVersion } from '../models/setup/setup.model';
import type { Note } from '../models/thread/thread.model';
import type { Violation } from '../pages/setup-detail/setup-detail.vm';

@Injectable()
export class SetupDetailStore {
  private readonly setups = inject(SetupsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly runsApi = inject(RunsApiService);
  private readonly notesApi = inject(NotesApiService);
  private readonly toast = inject(ToastService);

  private readonly _setup = signal<SetupDetail | null>(null);
  readonly setup = this._setup.asReadonly();
  private readonly _versions = signal<readonly SetupVersion[]>([]);
  readonly versions = this._versions.asReadonly();
  private readonly _liveVsBacktest = signal<LiveVsBacktest | null>(null);
  readonly liveVsBacktest = this._liveVsBacktest.asReadonly();
  private readonly _specs = signal<Readonly<Record<number, unknown>>>({});
  /** Spec đã tải theo số phiên bản (cache trong màn). */
  readonly specs = this._specs.asReadonly();
  private readonly _notes = signal<readonly Note[]>([]);
  readonly notes = this._notes.asReadonly();
  private readonly _runs = signal<readonly Run[]>([]);
  readonly runs = this._runs.asReadonly();
  private readonly _isLoading = signal(false);
  readonly isLoading = this._isLoading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  loadVersionSpec(version: number): void {
    const code = this.code;
    if (this._specs()[version] !== undefined || !code) return;
    this.setups
      .getVersion(code, version)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (d) => this._specs.update((s) => ({ ...s, [version]: d.spec })), error: () => undefined });
  }

  private readonly _isSaving = signal(false);
  readonly isSaving = this._isSaving.asReadonly();
  /** Lỗi rào chắn của server khi duyệt (liệt kê theo từng điều kiện). */
  private readonly _violations = signal<readonly Violation[]>([]);
  readonly violations = this._violations.asReadonly();
  private readonly _actionError = signal<string | null>(null);
  readonly actionError = this._actionError.asReadonly();
  private code = '';

  load(code: string): void {
    if (code !== this.code) this._specs.set({});
    this.code = code;
    this._isLoading.set(true);
    this._error.set(null);
    forkJoin({
      setup: this.setups.getSetup(code),
      versions: this.setups.listVersions(code),
      live: this.setups.getLiveVsBacktest(code).pipe(catchError(() => of(null))),
      notes: this.notesApi.listNotes(code).pipe(catchError(() => of([] as Note[]))),
      runs: this.runsApi.searchRuns({ setupCode: code, size: 50 }).pipe(map((p) => p.items), catchError(() => of([] as Run[]))),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this._setup.set(r.setup);
        this._versions.set(r.versions);
        this._liveVsBacktest.set(r.live);
        this._notes.set(r.notes);
        this._runs.set(r.runs);
        this._isLoading.set(false);
      },
      error: (err: unknown) => {
        this._error.set(extractErrorMessage(err) ?? 'tradeBot.common.loadFailed');
        this._isLoading.set(false);
      },
    });
  }

  /** Trả `true` khi thành công. Lỗi 422 giữ danh sách `violations`, dialog không đóng. */
  approve(version: number, runId: string, reason: string): Observable<boolean> {
    this._isSaving.set(true);
    this._violations.set([]);
    this._actionError.set(null);
    return this.setups.approveVersion(this.code, version, { runId, reason }).pipe(
      tap(() => {
        this._isSaving.set(false);
        this.load(this.code);
      }),
      map(() => true),
      catchError((err: unknown) => this.fail(err)),
    );
  }

  disable(reason: string): Observable<boolean> {
    this._isSaving.set(true);
    this._actionError.set(null);
    return this.setups.disableSetup(this.code, { reason }).pipe(
      tap(() => {
        this._isSaving.set(false);
        this.load(this.code);
      }),
      map(() => true),
      catchError((err: unknown) => this.fail(err)),
    );
  }

  createDraft(spec: unknown): Observable<SetupVersion | null> {
    this._isSaving.set(true);
    this._actionError.set(null);
    return this.setups.createSetup(spec).pipe(
      tap(() => {
        this._isSaving.set(false);
        this.load(this.code);
      }),
      catchError((err: unknown) => {
        this._isSaving.set(false);
        this._actionError.set(extractErrorMessage(err) ?? 'tradeBot.common.saveFailed');
        return of(null);
      }),
    );
  }

  updateNote(id: string, conclusion: string): void {
    this.notesApi.updateNote(this.code, id, conclusion).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (n) => this._notes.update((list) => list.map((x) => (x.id === id ? n : x))),
      error: (err: unknown) => this.toast.error(extractErrorMessage(err) ?? 'tradeBot.common.saveFailed'),
    });
  }

  deleteNote(id: string): void {
    this.notesApi.deleteNote(this.code, id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this._notes.update((list) => list.filter((x) => x.id !== id)),
      error: (err: unknown) => this.toast.error(extractErrorMessage(err) ?? 'tradeBot.common.saveFailed'),
    });
  }

  private fail(err: unknown): Observable<boolean> {
    this._isSaving.set(false);
    const data = err instanceof HttpErrorResponse ? (err.error as { data?: { violations?: Violation[] } } | null)?.data : undefined;
    this._violations.set(data?.violations ?? []);
    this._actionError.set(extractErrorMessage(err) ?? 'tradeBot.common.saveFailed');
    return of(false);
  }
}
