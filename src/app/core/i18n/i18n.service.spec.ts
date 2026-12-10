import { I18nService } from './i18n.service';

describe('I18nService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('registers error page translation keys for both languages', () => {
    const service = new I18nService();
    service.setLanguage('en');

    expect(service.t('errors.notFoundTitle')).toBe('Not Found');

    service.setLanguage('vi');

    expect(service.t('errors.notFoundTitle')).toBe('Không tìm thấy');
  });

  it('falls back to the key when a translation is missing', () => {
    const service = new I18nService();

    expect(service.t('unknown.key')).toBe('unknown.key');
    expect(service.t('')).toBe('');
  });

  it('setLanguage cập nhật thuộc tính lang của trang và lưu lựa chọn', () => {
    const service = new I18nService();
    service.setLanguage('en');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('app-language')).toBe('en');
    service.setLanguage('vi');
    expect(document.documentElement.lang).toBe('vi');
  });

  it('bỏ qua ngôn ngữ đã lưu không hợp lệ và dùng tiếng Việt', () => {
    localStorage.setItem('app-language', 'fr');
    const service = new I18nService();
    expect(service.language()).toBe('vi');
    expect(document.documentElement.lang).toBe('vi');
  });
});
