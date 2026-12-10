import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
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

  readonly setup = signal<SetupDetail | null>(null);
  readonly versions = signal<readonly SetupVersion[]>([]);
  readonly liveVsBacktest = signal<LiveVsBacktest | null>(null);
  readonly notes = signal<readonly Note[]>([]);
  readonly runs = signal<readonly Run[]>([]);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly isSaving = signal(false);
  /** Lỗi rào chắn của server khi duyệt (liệt kê theo từng điều kiện). */
  readonly violations = signal<readonly Violation[]>([]);
  readonly actionError = signal<string | null>(null);
  private code = '';

  load(code: string): void {
    this.code = code;
    this.isLoading.set(true);
    this.error.set(null);
    forkJoin({
      setup: this.setups.getSetup(code),
      versions: this.setups.listVersions(code),
      live: this.setups.getLiveVsBacktest(code).pipe(catchError(() => of(null))),
      notes: this.notesApi.listNotes(code).pipe(catchError(() => of([] as Note[]))),
      runs: this.runsApi.searchRuns({ setupCode: code, size: 50 }).pipe(map((p) => p.items), catchError(() => of([] as Run[]))),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this.setup.set(r.setup);
        this.versions.set(r.versions);
        this.liveVsBacktest.set(r.live);
        this.notes.set(r.notes);
        this.runs.set(r.runs);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(extractErrorMessage(err) ?? 'tradeBot.common.loadFailed');
        this.isLoading.set(false);
      },
    });
  }

  /** Trả `true` khi thành công. Lỗi 422 giữ danh sách `violations`, dialog không đóng. */
  approve(version: number, runId: string, reason: string): Observable<boolean> {
    this.isSaving.set(true);
    this.violations.set([]);
    this.actionError.set(null);
    return this.setups.approveVersion(this.code, version, { runId, reason }).pipe(
      tap(() => {
        this.isSaving.set(false);
        this.load(this.code);
      }),
      map(() => true),
      catchError((err: unknown) => this.fail(err)),
    );
  }

  disable(reason: string): Observable<boolean> {
    this.isSaving.set(true);
    this.actionError.set(null);
    return this.setups.disableSetup(this.code, { reason }).pipe(
      tap(() => {
        this.isSaving.set(false);
        this.load(this.code);
      }),
      map(() => true),
      catchError((err: unknown) => this.fail(err)),
    );
  }

  createDraft(spec: unknown): Observable<SetupVersion | null> {
    this.isSaving.set(true);
    this.actionError.set(null);
    return this.setups.createSetup(spec).pipe(
      tap(() => {
        this.isSaving.set(false);
        this.load(this.code);
      }),
      catchError((err: unknown) => {
        this.isSaving.set(false);
        this.actionError.set(extractErrorMessage(err) ?? 'tradeBot.common.saveFailed');
        return of(null);
      }),
    );
  }

  updateNote(id: string, conclusion: string): void {
    this.notesApi.updateNote(this.code, id, conclusion).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (n) => this.notes.update((list) => list.map((x) => (x.id === id ? n : x))),
      error: (err: unknown) => this.actionError.set(extractErrorMessage(err) ?? 'tradeBot.common.saveFailed'),
    });
  }

  deleteNote(id: string): void {
    this.notesApi.deleteNote(this.code, id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.notes.update((list) => list.filter((x) => x.id !== id)),
      error: (err: unknown) => this.actionError.set(extractErrorMessage(err) ?? 'tradeBot.common.saveFailed'),
    });
  }

  private fail(err: unknown): Observable<boolean> {
    this.isSaving.set(false);
    const data = err instanceof HttpErrorResponse ? (err.error as { data?: { violations?: Violation[] } } | null)?.data : undefined;
    this.violations.set(data?.violations ?? []);
    this.actionError.set(extractErrorMessage(err) ?? 'tradeBot.common.saveFailed');
    return of(false);
  }
}
