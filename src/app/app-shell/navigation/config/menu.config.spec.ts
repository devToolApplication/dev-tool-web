import { APP_LAYOUT_MENU } from './menu.config';

describe('APP_LAYOUT_MENU', () => {
  it('starts empty until new feature screens register their entries', () => {
    expect(APP_LAYOUT_MENU).toEqual([]);
  });
});
