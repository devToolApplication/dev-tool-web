import { describe, expect, it } from 'vitest';
import { emptyDraft } from '../../../models/setup/setup-draft.model';
import { render } from '../../../testing/render';
import { GeneralPanelComponent } from './general-panel.component';

const make = () => render(GeneralPanelComponent, { draft: { ...emptyDraft(), code: 'S1' }, instrumentOptions: ['EURUSD', 'GBPUSD'] });

describe('GeneralPanelComponent', () => {
  it('hiện các ô code, hướng, khung, instrument, hạn tín hiệu', () => {
    const { el } = make();
    expect(el.querySelector('app-input-text')).not.toBeNull();
    expect(el.querySelectorAll('app-select')).toHaveLength(2);
    expect(el.querySelector('app-input-multi')).not.toBeNull();
    expect(el.querySelector('app-input-number')).not.toBeNull();
  });

  it('phát draftChange khi đổi code/hướng/khung/instrument/hạn tín hiệu', () => {
    const { c } = make();
    const seen: unknown[] = [];
    c.draftChange.subscribe((d) => seen.push(d));
    c.setCode('NEW');
    c.setSide('SELL');
    c.setTimeframe('H4');
    c.setInstruments(['EURUSD']);
    c.setExpiry(3);
    c.setExpiry(null);
    expect(seen.map((d) => ({ ...(d as object) }))).toMatchObject([{ code: 'NEW' }, { side: 'SELL' }, { triggerTimeframe: 'H4' }, { instruments: ['EURUSD'] }, { signalExpiryBars: 3 }, { signalExpiryBars: null }]);
  });

  it('đổi hướng không đổi các trường khác của nháp', () => {
    const { c } = make();
    const seen: { code: string }[] = [];
    c.draftChange.subscribe((d) => seen.push(d));
    c.setSide('SELL');
    expect(seen[0].code).toBe('S1');
  });
});
