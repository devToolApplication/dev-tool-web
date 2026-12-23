import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { CatalogApiService } from '../api/catalog-api.service';
import { InstrumentsApiService } from '../api/instruments-api.service';
import { RulesApiService } from '../api/rules-api.service';
import { SetupsApiService } from '../api/setups-api.service';
import type { CatalogEntry } from '../models/rule/rule.model';
import type { RefOption } from '../components/rule/condition-editor/condition-detail.component';
import { childNodes, resolveIssueTarget } from '../models/setup/condition-tree';
import { localIssues } from '../models/setup/draft-checks';
import { toDraftIssueText } from '../models/setup/exit-issues';
import type { ExitTypes } from '../models/setup/exit-types.model';
import { fromSetupSpec, toRuleSpec, toSetupCreateRequest } from '../models/setup/setup-draft.mapper';
import { emptyDraft, type ConditionNode, type SetupDraft } from '../models/setup/setup-draft.model';
import type { SetupCheck, ValidationIssue } from '../models/setup/setup.model';
import { toValidationIssues } from '../models/setup/validation.mapper';

export interface DraftIssue {
  /** Đường dẫn gốc của BE (`stopLoss.atrMult`, `rule.rule.children[0]…`) để panel không gắn nút tìm đúng ô. */
  readonly field: string;
  readonly nodeId: string | null;
  readonly param: string | null;
  readonly message: string;
}

const GENERIC_ERROR = 'tradeBot.setupCreate.error.generic';

/** Trạng thái trang tạo setup thủ công. Cung cấp ở cấp page; lá không inject store này. */
@Injectable()
export class ManualSetupStore {
  private readonly setups = inject(SetupsApiService);
  private readonly catalogApi = inject(CatalogApiService);
  private readonly instrumentsApi = inject(InstrumentsApiService);
  private readonly rulesApi = inject(RulesApiService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _draft = signal<SetupDraft>(emptyDraft());
  readonly draft = this._draft.asReadonly();
  private readonly _catalog = signal<readonly CatalogEntry[]>([]);
  readonly catalog = this._catalog.asReadonly();
  private readonly _exitTypes = signal<ExitTypes | null>(null);
  readonly exitTypes = this._exitTypes.asReadonly();
  private readonly _instruments = signal<readonly { value: string; label: string }[]>([]);
  readonly instruments = this._instruments.asReadonly();
  private readonly _refRules = signal<readonly RefOption[]>([]);
  /** Rule đang ACTIVE để chọn trong nút tham chiếu (REF). */
  readonly refRules = this._refRules.asReadonly();
  private readonly _issues = signal<readonly DraftIssue[]>([]);
  readonly issues = this._issues.asReadonly();
  private readonly _checkResult = signal<SetupCheck | null>(null);
  readonly checkResult = this._checkResult.asReadonly();
  private readonly _isChecking = signal(false);
  readonly isChecking = this._isChecking.asReadonly();
  private readonly _isSaving = signal(false);
  readonly isSaving = this._isSaving.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _savedCode = signal<string | null>(null);
  readonly savedCode = this._savedCode.asReadonly();

  private readonly _savedRule = signal<{ code: string; version: number } | null>(null);
  /** Rule vừa lưu từ cây điều kiện (để báo cho người dùng). */
  readonly savedRule = this._savedRule.asReadonly();

  /** Evaluator trong cây mà catalog không biết (vd JSON dán vào): vẫn giữ tham số, chỉ cảnh báo. */
  readonly unknownEvaluators = computed(() => {
    const known = new Set(this._catalog().map((c) => c.evaluator));
    if (known.size === 0) return [];
    const found = new Set<string>();
    const walk = (n: ConditionNode): void => {
      if (n.kind === 'ATOMIC' && n.evaluator && !known.has(n.evaluator)) found.add(n.evaluator);
      childNodes(n).forEach(walk);
    };
    const root = this._draft().rule;
    if (root) walk(root);
    return [...found];
  });

  readonly localIssues = computed(() => localIssues(this._draft()));
  readonly canSave = computed(() => this.localIssues().length === 0 && !this._isSaving());

  loadCatalog(): void {
    this._error.set(null);
    forkJoin({
      rules: this.catalogApi.listRuleTypes(),
      exits: this.catalogApi.getExitTypes(),
      symbols: this.instrumentsApi.listChoices(),
      refs: this.rulesApi.searchRules({ status: 'ACTIVE', page: 0, size: 100 }),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ rules, exits, symbols, refs }) => {
          this._catalog.set(rules);
          this._exitTypes.set(exits);
          this._instruments.set(symbols);
          this._refRules.set(refs.items.map((r) => ({ code: r.code, version: r.version })));
        },
        error: (e: unknown) => this._error.set(extractErrorMessage(e) ?? GENERIC_ERROR),
      });
  }

  patch(partial: Partial<SetupDraft>): void {
    this.setDraft({ ...this._draft(), ...partial });
  }

  updateCondition(fn: (root: ConditionNode | null) => ConditionNode | null): void {
    this.setDraft({ ...this._draft(), rule: fn(this._draft().rule) });
  }

  replaceDraft(d: SetupDraft): void {
    this.setDraft(d);
  }

  /** Nhân bản: nạp spec một phiên bản có sẵn làm nháp mới (bỏ code). Lỗi → giữ nháp trống. */
  loadFrom(code: string, version: number): void {
    this._error.set(null);
    this.setups
      .getVersion(code, version)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (v) => this.setDraft({ ...fromSetupSpec(v.spec), code: '' }),
        error: (e: unknown) => this._error.set(extractErrorMessage(e) ?? GENERIC_ERROR),
      });
  }

  /** Tab JSON hợp lệ → thay cả nháp (form là nguồn hiển thị của cùng một nháp). */
  applyJson(spec: unknown): void {
    this.setDraft(fromSetupSpec(spec));
  }

  /** Lưu riêng cây điều kiện thành rule dùng lại được; nháp không đổi. */
  saveConditionAsRule(meta: { code: string; name: string; concepts: readonly string[] }): void {
    const root = this._draft().rule;
    if (!root || this._isSaving()) return;
    this._isSaving.set(true);
    this._error.set(null);
    this.rulesApi
      .createRuleWithMeta({ ...meta, spec: toRuleSpec(root) })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => {
          this._savedRule.set({ code: meta.code, version: r.version });
          this._isSaving.set(false);
        },
        error: (e: unknown) => {
          this._error.set(extractErrorMessage(e) ?? GENERIC_ERROR);
          this._isSaving.set(false);
        },
      });
  }

  /** Kiểm tra spec của tab JSON: lỗi 400 thành danh sách theo trường; lỗi khác thành một lỗi chung (không giả "hợp lệ"). */
  validateJson(spec: unknown): Observable<ValidationIssue[]> {
    return this.setups.checkSetup(spec).pipe(
      map((): ValidationIssue[] => []),
      catchError((e: unknown) => {
        const found = toValidationIssues(e);
        return of(found.length ? [...found] : [{ field: '', message: extractErrorMessage(e) ?? GENERIC_ERROR }]);
      }),
    );
  }

  reset(): void {
    this.setDraft(emptyDraft());
    this._savedCode.set(null);
    this._error.set(null);
  }

  check(): void {
    if (this._isChecking() || this.localIssues().length > 0) return;
    this._isChecking.set(true);
    this._error.set(null);
    this.setups
      .checkSetup(toSetupCreateRequest(this._draft()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => {
          this._issues.set([]);
          this._checkResult.set(r);
          this._isChecking.set(false);
        },
        error: (e: unknown) => {
          this.fail(e);
          this._isChecking.set(false);
        },
      });
  }

  save(): void {
    if (this._isSaving() || this.localIssues().length > 0) return;
    this._isSaving.set(true);
    this._error.set(null);
    const code = this._draft().code;
    this.setups
      .createSetup(toSetupCreateRequest(this._draft()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this._savedCode.set(code);
          this._isSaving.set(false);
        },
        error: (e: unknown) => {
          this.fail(e);
          this._isSaving.set(false);
        },
      });
  }

  /** Đổi nháp thì lỗi/kết quả kiểm tra cũ không còn đúng với nội dung mới. */
  private setDraft(d: SetupDraft): void {
    this._draft.set(d);
    this._issues.set([]);
    this._checkResult.set(null);
  }

  /** 400 validate → lỗi theo nút; còn lại → thông báo chung. Không bao giờ giả kết quả. */
  private fail(e: unknown): void {
    const found = toValidationIssues(e);
    if (found.length === 0) {
      this._error.set(extractErrorMessage(e) ?? GENERIC_ERROR);
      return;
    }
    const root = this._draft().rule;
    this._issues.set(
      found.map((i) => {
        const t = resolveIssueTarget(i.field, root);
        return { ...toDraftIssueText(i), nodeId: t?.nodeId ?? null, param: t?.param ?? null };
      }),
    );
  }
}
