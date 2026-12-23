import { describe, expect, it } from 'vitest';
import { isExitField, toDraftIssueText } from './exit-issues';

describe('toDraftIssueText: đường dẫn lỗi của BE sang ô trên form', () => {
  const map = (field: string, code?: string) =>
    toDraftIssueText({ field, message: 'Value is outside the allowed range', code });

  it('sl/tp/exit.maxBars/partialTp đổi sang tên khối của form', () => {
    expect(map('sl.atrMult', 'PARAM_OUT_OF_RANGE').field).toBe('stopLoss.atrMult');
    expect(map('tp').field).toBe('takeProfit');
    expect(map('exit.maxBars').field).toBe('timeExit.maxBars');
    expect(map('partialTp.levels').field).toBe('partialTakeProfit.levels');
    expect(map('guards').field).toBe('guards');
  });
  it('lỗi ở ô thoát lệnh được dịch; lỗi nơi khác giữ nguyên thông báo của BE', () => {
    expect(map('sl.atrMult', 'PARAM_OUT_OF_RANGE').message).toBe(
      'tradeBot.setupCreate.issue.outOfRange',
    );
    expect(map('tp.ratio', 'PARAM_INVALID').message).toBe(
      'tradeBot.setupCreate.issue.invalidValue',
    );
    expect(map('code').message).toBe('Value is outside the allowed range');
  });
  it('chỉ khối có chỗ hiện trên form mới là ô thoát lệnh', () => {
    expect(isExitField('stopLoss.atrMult')).toBe(true);
    expect(isExitField('guards')).toBe(true);
    expect(isExitField('trailingStop.multiplier')).toBe(false);
    expect(isExitField('partialTakeProfit.levels')).toBe(false);
  });
});
