import { Injectable, effect, inject } from '@angular/core';
import { map } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { CommandSearchService } from '../../../app-shell/navigation/command-search.service';
import { SetupsApiService } from '../api/setups-api.service';
import { TRADE_BOT_ROUTES } from '../trade-bot.constants';
import { AwaitingThreadsService } from './awaiting-threads.service';
import { SetupsStore } from './setups.store';

/** Nối màn Setup với phần còn lại của app: ô tìm nhanh (Ctrl+K) và badge "Thảo luận" trên menu. */
@Injectable()
export class SetupsCommandSearchService {
  private readonly store = inject(SetupsStore);
  private readonly api = inject(SetupsApiService);
  private readonly i18n = inject(I18nService);
  private readonly commandSearch = inject(CommandSearchService);
  private readonly badge = inject(AwaitingThreadsService);

  constructor() {
    // Danh sách setup đã có tổng số luồng chờ AI: dùng làm giá trị đầu cho badge menu "Thảo luận".
    effect(() => {
      const n = this.store.counts()?.awaitingAiThreads;
      if (typeof n === 'number') this.badge.set(n);
    });
    this.commandSearch.registerProvider('tradeBot.setups', (q) =>
      this.api.searchSetups({ q, size: 8 }).pipe(
        map((page) =>
          page.items.map((s) => ({ id: `setup:${s.code}`, label: s.code, group: this.i18n.t('tradeBot.nav.setups'), hint: this.i18n.t(`tradeBot.setupStatus.${s.status}`), route: TRADE_BOT_ROUTES.setup(s.code) })),
        ),
      ),
    );
  }
}
