import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { ConditionNode } from '../../models/setup/setup-draft.model';
import { ManualSetupStore } from '../../stores/manual-setup.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import { toSetupCreateRequest } from '../../models/setup/setup-draft.mapper';
import { toOneOf } from '../../utils/select-value';
import type { SaveRuleMeta } from './panels/save-rule-dialog.component';
import { exitIssueMap, isExitField, parseCloneSource, topIssues } from './setup-create.vm';

const STEPS = ['general', 'conditions', 'exits', 'review'] as const;

/** Trang tạo setup thủ công: bốn bước Chung, Điều kiện, Thoát lệnh, Kiểm tra; nghiệp vụ nằm ở `ManualSetupStore`. */
@Component({
  selector: 'tb-setup-create-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ManualSetupStore],
  templateUrl: './setup-create.page.html',
  styleUrl: './setup-create.page.css',
})
export class SetupCreatePage {
  protected readonly store = inject(ManualSetupStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirm = inject(ConfirmDialogService);
  protected readonly routes = TRADE_BOT_ROUTES;
  protected readonly wide = toSignal(inject(BreakpointObserver).observe('(min-width: 1024px)').pipe(map((s) => s.matches)), { initialValue: false });

  private readonly baseline = this.store.draft();
  protected readonly loadFailed = computed(() => this.store.error() !== null && this.store.catalog().length === 0);
  protected readonly ready = computed(() => this.store.exitTypes() !== null && this.store.catalog().length > 0);
  protected readonly exitIssues = computed(() => exitIssueMap(this.store.issues()));
  protected readonly headIssues = computed(() => topIssues(this.store.issues()));
  /** Số lỗi gắn với nút điều kiện hoặc khối thoát lệnh (hiện ở chỗ đó, nằm dưới màn hình), báo ở đầu trang để không bị bỏ sót. */
  protected readonly nodeIssueCount = computed(() => this.store.issues().filter((i) => i.nodeId !== null || isExitField(i.field)).length);
  protected readonly localMessages = computed(() => this.store.localIssues().map((i) => i.messageKey));

  protected readonly tab = signal<'form' | 'json'>('form');
  protected readonly saveRuleOpen = signal(false);
  /** `?from=` sai định dạng: báo lỗi, giữ nháp trống. */
  protected readonly cloneError = signal(false);
  protected readonly tabItems = [
    { label: 'tradeBot.setupCreate.tab.form', value: 'form' },
    { label: 'tradeBot.setupCreate.tab.json', value: 'json' },
  ];
  protected readonly steps = STEPS.map((id, i) => ({ id, label: `tradeBot.setupCreate.step.${i + 1}` }));
  protected readonly step = signal<(typeof STEPS)[number]>('general');
  protected readonly stepIndex = computed(() => STEPS.indexOf(this.step()));
  protected readonly draftJson = computed(() => toSetupCreateRequest(this.store.draft()));
  protected readonly validateJson = (spec: unknown) => this.store.validateJson(spec);

  constructor() {
    this.store.loadCatalog();
    const raw = this.route.snapshot?.queryParamMap?.get('from') ?? null;
    if (raw !== null) {
      const src = parseCloneSource(raw);
      if (src) this.store.loadFrom(src.code, src.version);
      else this.cloneError.set(true);
    }
    effect(() => {
      if (this.store.savedRule()) untracked(() => this.saveRuleOpen.set(false));
    });
    effect(() => {
      const code = this.store.savedCode();
      if (code) untracked(() => void this.router.navigateByUrl(TRADE_BOT_ROUTES.setup(code)));
    });
  }

  setTab(t: 'form' | 'json'): void {
    this.tab.set(t);
  }

  protected onTab(v: string): void {
    const next = toOneOf(v, ['form', 'json'] as const);
    if (next) this.tab.set(next);
  }

  onApplyJson(spec: unknown): void {
    this.store.applyJson(spec);
  }

  protected goTo(id: string): void {
    const next = toOneOf(id, STEPS);
    if (next) this.step.set(next);
  }

  protected move(delta: number): void {
    this.goTo(STEPS[this.stepIndex() + delta] ?? '');
  }

  openSaveRule(): void {
    this.saveRuleOpen.set(true);
  }

  onSaveRule(meta: SaveRuleMeta): void {
    this.store.saveConditionAsRule(meta);
  }

  protected onRoot(root: ConditionNode | null): void {
    this.store.updateCondition(() => root);
  }

  reload(): void {
    this.store.loadCatalog();
  }

  /** Dùng cho `canDeactivate`: nháp đã khác ban đầu mà chưa lưu thì hỏi xác nhận. */
  hasUnsavedChanges(): boolean {
    return this.store.savedCode() === null && this.store.draft() !== this.baseline;
  }

  async confirmLeave(): Promise<boolean> {
    if (!this.hasUnsavedChanges()) return true;
    return this.confirm.confirm({ title: 'tradeBot.setupCreate.leave.title', message: 'tradeBot.setupCreate.leave.message', confirmText: 'tradeBot.setupCreate.leave.confirm', variant: 'warning' });
  }
}
