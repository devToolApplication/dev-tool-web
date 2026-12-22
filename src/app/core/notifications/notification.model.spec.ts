import { formatNotificationTitle, toNotificationItem } from './notification.model';

const dto = {
  id: '1',
  source: 's',
  type: 't',
  resource: { kind: 'k', id: '1' },
  severity: 'info' as const,
  titleKey: 'notification.x',
  read: false,
};

describe('notification model', () => {
  it('bù field core bỏ đi và đổi ngày', () => {
    expect(toNotificationItem(dto)).toMatchObject({ params: {}, link: null, createdAt: null });
    expect(toNotificationItem({ ...dto, createdAt: '2026-12-22T01:00:00Z' }).createdAt).toEqual(
      new Date('2026-12-22T01:00:00Z'),
    );
    expect(toNotificationItem({ ...dto, createdAt: 'x' }).createdAt).toBeNull();
  });

  it('thay tham số, giữ nguyên chỗ thiếu', () => {
    expect(formatNotificationTitle('Chương {chapter} của {novel}', { chapter: '12' })).toBe(
      'Chương 12 của {novel}',
    );
  });
});
