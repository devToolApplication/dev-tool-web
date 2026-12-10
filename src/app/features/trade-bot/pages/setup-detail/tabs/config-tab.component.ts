import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { Observable } from 'rxjs';
import { SetupsApiService } from '../../../api/setups-api.service';
import type { ValidationIssue } from '../../../models/setup/setup.model';
import { SetupDetailStore } from '../../../stores/setup-detail.store';
import { toFiniteNumber } from '../../../utils/select-value';

/** Tab Cấu hình: xem spec theo phiên bản, so sánh hai phiên bản, soạn bản nháp (tay hoặc AI). */
@Component({
  selector: 'tb-setup-config-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './config-tab.component.html',
  styleUrl: './config-tab.component.css',
})
export class SetupConfigTabComponent implements OnInit {
  protected readonly store = inject(SetupDetailStore);
  private readonly setups = inject(SetupsApiService);
  private readonly permissions = inject(PermissionService);

  readonly code = input.required<string>();
  /** Mở sẵn ở chế độ so sánh phiên bản đang duyệt với bản mới nhất. */
  readonly initialDiff = input(false);
  readonly dirtyChange = output<boolean>();

  protected readonly canWrite = computed(() => this.permissions.has('TRADE_BOT_CONFIG_WRITE'));
  protected readonly configVersion = signal<number | null>(null);
  protected readonly compareVersion = signal<number | null>(null);
  protected readonly diffMode = signal(false);
  protected readonly editing = signal(false);
  protected readonly aiDraftOpen = signal(false);

  protected readonly versionOptions = computed(() => this.store.versions().map((v) => ({ label: `v${v.version}`, value: v.version })));
  protected readonly selectedVersion = computed(() => this.configVersion() ?? this.store.versions()[0]?.version ?? null);
  protected readonly currentSpec = computed(() => this.store.specs()[this.configVersion() ?? -1] ?? null);
  protected readonly otherSpec = computed(() => this.store.specs()[this.compareVersion() ?? -1] ?? null);
  protected readonly viewSpec = computed(() => this.currentSpec() ?? this.store.setup()?.spec ?? null);

  /** Kiểm nghiệp vụ spec cho trình soạn JSON (không có state nào để store giữ). */
  protected readonly validateFn = (spec: unknown): Observable<ValidationIssue[]> => this.setups.validateSetup(spec);

  ngOnInit(): void {
    if (this.initialDiff()) this.openDiff();
  }

  protected openDiff(): void {
    this.diffMode.set(true);
    const latest = this.store.versions()[0]?.version ?? null;
    const approved = this.store.setup()?.approvedVersion ?? null;
    this.pickVersion(approved ?? latest);
    this.pickCompare(latest);
  }

  protected onToggleDiff(): void {
    if (this.diffMode()) this.diffMode.set(false);
    else this.openDiff();
  }

  protected pickVersion(value: unknown): void {
    const version = toFiniteNumber(value);
    if (version === null) return;
    this.configVersion.set(version);
    this.store.loadVersionSpec(version);
  }

  protected pickCompare(value: unknown): void {
    const version = toFiniteNumber(value);
    if (version === null) return;
    this.compareVersion.set(version);
    this.store.loadVersionSpec(version);
  }

  protected onSaveDraft(spec: unknown): void {
    this.store.createDraft(spec).subscribe((v) => {
      if (!v) return;
      this.editing.set(false);
      this.dirtyChange.emit(false);
      this.pickVersion(v.version);
    });
  }

  protected onAiDrafted(): void {
    this.aiDraftOpen.set(false);
    this.store.load(this.code());
  }
}
