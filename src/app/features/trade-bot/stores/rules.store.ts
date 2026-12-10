import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { CatalogApiService } from '../api/catalog-api.service';
import { RulesApiService } from '../api/rules-api.service';
import type { CatalogEntry, Rule, RuleSearchCriteria, RuleStatus, RuleVersion } from '../models/rule/rule.model';

/** Thư viện rule: danh sách, rule đang chọn (kèm các phiên bản), catalog evaluator. */
@Injectable()
export class RulesStore {
  private readonly api = inject(RulesApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly catalogApi = inject(CatalogApiService);
  private listSeq = 0;
  private detailSeq = 0;

  readonly rules = signal<readonly Rule[]>([]);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly hasLoaded = signal(false);
  readonly q = signal('');
  readonly status = signal<RuleStatus | null>(null);

  /** Mã rule đang chọn (theo URL) và mục đang được focus bằng bàn phím. */
  readonly selectedCode = signal<string | null>(null);
  readonly activeIndex = signal(0);
  readonly detail = signal<Rule | null>(null);
  readonly versions = signal<readonly RuleVersion[]>([]);
  readonly detailLoading = signal(false);
  readonly detailError = signal<string | null>(null);
  readonly isSaving = signal(false);
  readonly actionError = signal<string | null>(null);

  readonly view = signal<'rule' | 'catalog'>('rule');
  readonly catalog = signal<readonly CatalogEntry[]>([]);
  readonly catalogLoading = signal(false);
  readonly catalogError = signal<string | null>(null);

  readonly activeCode = computed(() => this.rules()[this.activeIndex()]?.code ?? null);

  load(): void {
    const seq = ++this.listSeq;
    this.isLoading.set(true);
    this.error.set(null);
    const c: RuleSearchCriteria = { q: this.q() || null, status: this.status(), size: 100 };
    this.api.searchRules(c).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        if (seq !== this.listSeq) return;
        this.rules.set(p.items);
        this.isLoading.set(false);
        this.hasLoaded.set(true);
        this.syncActive();
      },
      error: (e: unknown) => {
        if (seq !== this.listSeq) return;
        this.rules.set([]);
        this.error.set(extractErrorMessage(e) ?? 'tradeBot.rules.loadFailed');
        this.isLoading.set(false);
        this.hasLoaded.set(true);
      },
    });
  }

  setQuery(q: string): void {
    this.q.set(q);
    this.load();
  }

  setStatus(s: RuleStatus | null): void {
    this.status.set(s);
    this.load();
  }

  /** ↑/↓ trong danh sách: di chuyển focus, kẹp trong khoảng, không đổi rule đang chọn. */
  step(delta: number): void {
    const n = this.rules().length;
    if (!n) return;
    this.activeIndex.update((i) => Math.min(n - 1, Math.max(0, i + delta)));
  }

  /** Chọn rule (theo URL): tải chi tiết và các phiên bản. */
  select(code: string | null): void {
    this.selectedCode.set(code);
    this.syncActive();
    this.detail.set(null);
    this.versions.set([]);
    this.detailError.set(null);
    this.actionError.set(null);
    if (!code) return;
    // Rule vừa được tạo ở nơi khác (ví dụ AI soạn xong) chưa có trong danh sách đã tải: tải lại.
    if (this.hasLoaded() && !this.isLoading() && !this.rules().some((r) => r.code === code)) this.load();
    const seq = ++this.detailSeq;
    this.detailLoading.set(true);
    forkJoin({ rule: this.api.getRule(code), versions: this.api.listRuleVersions(code) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ rule, versions }) => {
        if (seq !== this.detailSeq) return;
        this.detail.set(rule);
        this.versions.set(versions);
        this.detailLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.detailSeq) return;
        this.detailError.set(extractErrorMessage(e) ?? 'tradeBot.rules.detailFailed');
        this.detailLoading.set(false);
      },
    });
  }

  validate = (spec: unknown) => this.api.validateRule(spec);

  /** Lưu thành bản nháp / phiên bản mới rồi tải lại. */
  saveDraft(spec: unknown, onDone?: () => void): void {
    this.isSaving.set(true);
    this.actionError.set(null);
    this.api.createRule(spec).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.load();
        this.select(this.selectedCode());
        onDone?.();
      },
      error: (e: unknown) => {
        this.isSaving.set(false);
        this.actionError.set(extractErrorMessage(e) ?? 'tradeBot.rules.saveFailed');
      },
    });
  }

  activate(code: string, version: number): void {
    this.isSaving.set(true);
    this.actionError.set(null);
    this.api.activateRule(code, version).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.load();
        this.select(code);
      },
      error: (e: unknown) => {
        this.isSaving.set(false);
        this.actionError.set(extractErrorMessage(e) ?? 'tradeBot.rules.activateFailed');
      },
    });
  }

  setView(v: 'rule' | 'catalog'): void {
    this.view.set(v);
    if (v === 'catalog' && !this.catalog().length && !this.catalogLoading()) this.loadCatalog();
  }

  loadCatalog(): void {
    this.catalogLoading.set(true);
    this.catalogError.set(null);
    this.catalogApi.listRuleTypes().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (c) => {
        this.catalog.set(c);
        this.catalogLoading.set(false);
      },
      error: (e: unknown) => {
        this.catalogError.set(extractErrorMessage(e) ?? 'tradeBot.rules.catalogFailed');
        this.catalogLoading.set(false);
      },
    });
  }

  private syncActive(): void {
    const i = this.rules().findIndex((r) => r.code === this.selectedCode());
    if (i >= 0) this.activeIndex.set(i);
    else if (this.activeIndex() >= this.rules().length) this.activeIndex.set(0);
  }
}
