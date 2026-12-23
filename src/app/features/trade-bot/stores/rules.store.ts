import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { CatalogApiService } from '../api/catalog-api.service';
import { RulesApiService, type RuleBody } from '../api/rules-api.service';
import type { CatalogEntry, Rule, RuleSearchCriteria, RuleStatus, RuleVersion } from '../models/rule/rule.model';

/** Thư viện rule: danh sách, rule đang chọn (kèm các phiên bản), catalog evaluator. */
@Injectable()
export class RulesStore {
  private readonly api = inject(RulesApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly catalogApi = inject(CatalogApiService);
  private listSeq = 0;
  private detailSeq = 0;

  private readonly _rules = signal<readonly Rule[]>([]);
  readonly rules = this._rules.asReadonly();
  private readonly _isLoading = signal(false);
  readonly isLoading = this._isLoading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _hasLoaded = signal(false);
  readonly hasLoaded = this._hasLoaded.asReadonly();
  private readonly _q = signal('');
  readonly q = this._q.asReadonly();
  private readonly _status = signal<RuleStatus | null>(null);
  readonly status = this._status.asReadonly();

  /** Mã rule đang chọn (theo URL) và mục đang được focus bằng bàn phím. */
  private readonly _selectedCode = signal<string | null>(null);
  readonly selectedCode = this._selectedCode.asReadonly();
  private readonly _activeIndex = signal(0);
  readonly activeIndex = this._activeIndex.asReadonly();
  private readonly _detail = signal<Rule | null>(null);
  readonly detail = this._detail.asReadonly();
  private readonly _versions = signal<readonly RuleVersion[]>([]);
  readonly versions = this._versions.asReadonly();
  private readonly _detailLoading = signal(false);
  readonly detailLoading = this._detailLoading.asReadonly();
  private readonly _detailError = signal<string | null>(null);
  readonly detailError = this._detailError.asReadonly();
  private readonly _isSaving = signal(false);
  readonly isSaving = this._isSaving.asReadonly();
  private readonly _actionError = signal<string | null>(null);
  readonly actionError = this._actionError.asReadonly();

  private readonly _view = signal<'rule' | 'catalog'>('rule');
  readonly view = this._view.asReadonly();
  private readonly _catalog = signal<readonly CatalogEntry[]>([]);
  readonly catalog = this._catalog.asReadonly();
  private readonly _catalogLoading = signal(false);
  readonly catalogLoading = this._catalogLoading.asReadonly();
  private readonly _catalogError = signal<string | null>(null);
  readonly catalogError = this._catalogError.asReadonly();

  readonly activeCode = computed(() => this.rules()[this.activeIndex()]?.code ?? null);

  load(): void {
    const seq = ++this.listSeq;
    this._isLoading.set(true);
    this._error.set(null);
    const c: RuleSearchCriteria = { q: this.q() || null, status: this.status(), size: 100 };
    this.api.searchRules(c).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        if (seq !== this.listSeq) return;
        this._rules.set(p.items);
        this._isLoading.set(false);
        this._hasLoaded.set(true);
        this.syncActive();
      },
      error: (e: unknown) => {
        if (seq !== this.listSeq) return;
        this._rules.set([]);
        this._error.set(extractErrorMessage(e) ?? 'tradeBot.rules.loadFailed');
        this._isLoading.set(false);
        this._hasLoaded.set(true);
      },
    });
  }

  resetFilters(): void {
    this._q.set('');
    this.setStatus(null);
  }

  setQuery(q: string): void {
    this._q.set(q);
    this.load();
  }

  setStatus(s: RuleStatus | null): void {
    this._status.set(s);
    this.load();
  }

  /** ↑/↓ trong danh sách: di chuyển focus, kẹp trong khoảng, không đổi rule đang chọn. */
  step(delta: number): void {
    const n = this.rules().length;
    if (!n) return;
    this._activeIndex.update((i) => Math.min(n - 1, Math.max(0, i + delta)));
  }

  /** Chọn rule (theo URL): tải chi tiết và các phiên bản. */
  select(code: string | null): void {
    this._selectedCode.set(code);
    this.syncActive();
    this._detail.set(null);
    this._versions.set([]);
    this._detailError.set(null);
    this._actionError.set(null);
    if (!code) return;
    // Rule vừa được tạo ở nơi khác (ví dụ AI soạn xong) chưa có trong danh sách đã tải: tải lại.
    if (this.hasLoaded() && !this.isLoading() && !this.rules().some((r) => r.code === code)) this.load();
    const seq = ++this.detailSeq;
    this._detailLoading.set(true);
    forkJoin({ rule: this.api.getRule(code), versions: this.api.listRuleVersions(code) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ rule, versions }) => {
        if (seq !== this.detailSeq) return;
        this._detail.set(rule);
        this._versions.set(versions);
        this._detailLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.detailSeq) return;
        this._detailError.set(extractErrorMessage(e) ?? 'tradeBot.rules.detailFailed');
        this._detailLoading.set(false);
      },
    });
  }

  validate = (spec: unknown) => this.api.validateRule(this.bodyOf(spec));

  /** BE cần `code`, `name`, `concepts` kèm spec: lấy từ rule đang mở. */
  private bodyOf(spec: unknown): RuleBody {
    const r = this._detail();
    return { code: r?.code ?? '', name: r?.name ?? '', concepts: r?.concepts ?? [], spec };
  }

  /** Lưu thành bản nháp / phiên bản mới rồi tải lại. */
  saveDraft(spec: unknown, onDone?: () => void): void {
    this._isSaving.set(true);
    this._actionError.set(null);
    this.api.createRuleWithMeta(this.bodyOf(spec)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this._isSaving.set(false);
        this.load();
        this.select(this.selectedCode());
        onDone?.();
      },
      error: (e: unknown) => {
        this._isSaving.set(false);
        this._actionError.set(extractErrorMessage(e) ?? 'tradeBot.rules.saveFailed');
      },
    });
  }

  activate(code: string, version: number): void {
    this._isSaving.set(true);
    this._actionError.set(null);
    this.api.activateRule(code, version).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this._isSaving.set(false);
        this.load();
        this.select(code);
      },
      error: (e: unknown) => {
        this._isSaving.set(false);
        this._actionError.set(extractErrorMessage(e) ?? 'tradeBot.rules.activateFailed');
      },
    });
  }

  setView(v: 'rule' | 'catalog'): void {
    this._view.set(v);
    if (v === 'catalog' && !this.catalog().length && !this.catalogLoading()) this.loadCatalog();
  }

  loadCatalog(): void {
    this._catalogLoading.set(true);
    this._catalogError.set(null);
    this.catalogApi.listRuleTypes().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (c) => {
        this._catalog.set(c);
        this._catalogLoading.set(false);
      },
      error: (e: unknown) => {
        this._catalogError.set(extractErrorMessage(e) ?? 'tradeBot.rules.catalogFailed');
        this._catalogLoading.set(false);
      },
    });
  }

  private syncActive(): void {
    const i = this.rules().findIndex((r) => r.code === this.selectedCode());
    if (i >= 0) this._activeIndex.set(i);
    else if (this.activeIndex() >= this.rules().length) this._activeIndex.set(0);
  }
}
