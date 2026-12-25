import { TestBed } from '@angular/core/testing';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioApiService } from '../../api/audio-api.service';
import { GlossaryApiService } from '../../api/glossary-api.service';
import { AudioSettingsTabComponent, SAME_AS_DIALOGUE } from './audio-settings-tab.component';

const profiles = [
  { llmType: 'v', name: 'VieNeu', voices: ['Binh', 'Lan', 'Moi'], voiceSamples: { Binh: 'f-binh', Lan: 'f-lan' }, enabled: true },
  { llmType: 'off', name: 'Tắt', voices: ['Z'], enabled: false },
];

type Tab = {
  voices(): { value: string }[];
  profileOptions(): { value: string }[];
  canSave(): boolean;
  pickProfile(value: string): void;
  narrator: { set(value: string): void };
  mode: { set(value: string): void };
  dialogue: { set(value: string): void };
  save(): void;
  persons(): { id: string }[];
  pickCharacter(id: string, voice: string): void;
  preview(voice: string): void;
  playing(): string;
  hasSample(voice: string): boolean;
  fetching(): string;
};

describe('AudioSettingsTabComponent', () => {
  const api = { profiles: vi.fn(), settings: vi.fn(), saveSettings: vi.fn(), download: vi.fn() };
  const glossary = { list: vi.fn() };
  const term = (id: string, type: string, status = 'APPROVED') => ({ id, type, status, translated: id, original: id, aliases: [] });
  let canWrite = true;
  const toast = { success: vi.fn(), error: vi.fn() };
  let players: { src: string; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn>; onended?: () => void }[] = [];

  beforeEach(() => {
    vi.resetAllMocks();
    canWrite = true;
    api.profiles.mockReturnValue(of(profiles));
    api.settings.mockReturnValue(of(null));
    api.saveSettings.mockReturnValue(of(undefined));
    api.download.mockImplementation((id: string) => of(new Blob([id])));
    players = [];
    vi.stubGlobal('Audio', class {
      play = vi.fn(() => Promise.resolve());
      pause = vi.fn();
      constructor(readonly src: string) { players.push(this); }
    });
    let n = 0;
    URL.createObjectURL = vi.fn(() => `blob:${++n}`);
    URL.revokeObjectURL = vi.fn();
    glossary.list.mockReturnValue(of([term('nang', 'person'), term('kiem', 'item'), term('cu', 'person', 'DEPRECATED')]));
    TestBed.configureTestingModule({
      providers: [
        { provide: AudioApiService, useValue: api },
        { provide: GlossaryApiService, useValue: glossary },
        { provide: ToastService, useValue: toast },
        { provide: I18nService, useValue: { t: (key: string) => key, language: () => 'vi' } },
        { provide: PermissionService, useValue: { has: () => canWrite } },
      ],
    });
    TestBed.overrideComponent(AudioSettingsTabComponent, { set: { template: '' } });
  });

  const create = () => {
    const fixture = TestBed.createComponent(AudioSettingsTabComponent);
    fixture.componentRef.setInput('novelId', 'n1');
    fixture.detectChanges();
    return fixture.componentInstance as unknown as Tab;
  };

  it('chỉ đề nghị cấu hình đang bật; chọn rồi mới có giọng để chọn và lưu được', () => {
    const tab = create();
    expect(tab.profileOptions().map((o) => o.value)).toEqual(['v']);
    expect(tab.canSave()).toBe(false);
    tab.pickProfile('v');
    expect(tab.voices().map((o) => o.value)).toEqual(['Binh', 'Lan', 'Moi']);
    tab.narrator.set('Binh');
    expect(tab.canSave()).toBe(true);
    tab.save();
    expect(api.saveSettings).toHaveBeenCalledWith('n1', { llmType: 'v', mode: 'SINGLE', narratorVoice: 'Binh', dialogueVoice: null, characterVoices: {} });
  });

  it('kiểu hai giọng cần giọng thoại', () => {
    const tab = create();
    tab.pickProfile('v');
    tab.narrator.set('Binh');
    tab.mode.set('DIALOGUE');
    expect(tab.canSave()).toBe(false);
    tab.dialogue.set('Lan');
    expect(tab.canSave()).toBe(true);
  });

  it('nạp cài đặt đã lưu; không có quyền cấu hình thì không lưu được', () => {
    canWrite = false;
    api.settings.mockReturnValue(of({ llmType: 'v', mode: 'DIALOGUE', narratorVoice: 'Binh', dialogueVoice: 'Lan', characterVoices: {} }));
    const tab = create();
    expect(tab.voices()).toHaveLength(3);
    expect(tab.canSave()).toBe(false);
  });

  it('theo nhân vật: chỉ liệt kê nhân vật còn dùng; chọn giọng cho ai thì lưu người đó', () => {
    const tab = create();
    tab.pickProfile('v');
    tab.narrator.set('Binh');
    tab.mode.set('CHARACTER');
    expect(tab.persons().map((p) => p.id)).toEqual(['nang']);
    expect(tab.canSave()).toBe(false);
    tab.dialogue.set('Lan');
    tab.pickCharacter('nang', 'Binh');
    tab.save();
    expect(api.saveSettings).toHaveBeenCalledWith('n1', expect.objectContaining({ mode: 'CHARACTER', dialogueVoice: 'Lan', characterVoices: { nang: 'Binh' } }));

    tab.pickCharacter('nang', SAME_AS_DIALOGUE);
    tab.save();
    expect(api.saveSettings).toHaveBeenLastCalledWith('n1', expect.objectContaining({ characterVoices: {} }));
  });

  it('nghe thử: tải đúng file của giọng rồi phát; bấm lại thì dừng; giọng khác dừng giọng cũ', () => {
    const tab = create();
    tab.pickProfile('v');
    tab.preview('Binh');
    expect(api.download).toHaveBeenLastCalledWith('f-binh');
    expect([tab.playing(), players[0]!.play.mock.calls.length]).toEqual(['Binh', 1]);
    tab.preview('Lan');
    expect(players[0]!.pause).toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
    expect(tab.playing()).toBe('Lan');
    tab.preview('Lan');
    expect([tab.playing(), players[1]!.pause.mock.calls.length]).toEqual(['', 1]);
  });

  it('nghe thử: đọc xong thì về trạng thái chờ; giọng chưa có mẫu thì không tải', () => {
    const tab = create();
    tab.pickProfile('v');
    tab.preview('Binh');
    players[0]!.onended!();
    expect(tab.playing()).toBe('');
    expect([tab.hasSample('Binh'), tab.hasSample('Moi'), tab.hasSample('')]).toEqual([true, false, false]);
    tab.preview('Moi');
    expect(api.download).toHaveBeenCalledTimes(1);
  });

  it('nghe thử: bấm giọng khác khi giọng trước còn đang tải thì chỉ phát giọng sau', () => {
    const slow = new Subject<Blob>();
    api.download.mockReturnValueOnce(slow);
    const tab = create();
    tab.pickProfile('v');
    tab.preview('Binh');
    tab.preview('Lan');
    slow.next(new Blob(['muộn']));
    expect([players.length, tab.playing()]).toEqual([1, 'Lan']);
  });

  it('nghe thử: đang tải cho tới khi có tiếng', async () => {
    const slow = new Subject<Blob>();
    api.download.mockReturnValueOnce(slow);
    const tab = create();
    tab.pickProfile('v');
    tab.preview('Binh');
    expect(tab.fetching()).toBe('Binh');
    slow.next(new Blob(['a']));
    await Promise.resolve();
    expect([tab.fetching(), tab.playing()]).toEqual(['', 'Binh']);
  });

  it('nghe thử: đổi giọng khi giọng trước chưa kịp phát thì không báo lỗi giọng cũ', async () => {
    const tab = create();
    tab.pickProfile('v');
    let abort!: (reason: Error) => void;
    const slow = new Subject<Blob>();
    api.download.mockReturnValueOnce(slow).mockReturnValueOnce(new Subject<Blob>());
    tab.preview('Binh');
    vi.stubGlobal('Audio', class {
      play = () => new Promise<void>((_resolve, reject) => (abort = reject));
      pause = vi.fn();
    });
    slow.next(new Blob(['a']));
    tab.preview('Lan');
    abort(new Error('AbortError'));
    await new Promise((done) => setTimeout(done));
    expect(toast.error).not.toHaveBeenCalled();
    expect([tab.playing(), tab.fetching()]).toEqual(['Lan', 'Lan']);
  });

  it('nghe thử: tải lỗi thì báo và trở lại trạng thái chờ', () => {
    api.download.mockReturnValue(throwError(() => new Error('x')));
    const tab = create();
    tab.pickProfile('v');
    tab.preview('Binh');
    expect(toast.error).toHaveBeenCalledWith('novelTranslate.audio.listenFailed');
    expect([tab.playing(), tab.fetching()]).toEqual(['', '']);
  });

  it('nghe thử: rời trang thì tắt tiếng', () => {
    const fixture = TestBed.createComponent(AudioSettingsTabComponent);
    fixture.componentRef.setInput('novelId', 'n1');
    fixture.detectChanges();
    const tab = fixture.componentInstance as unknown as Tab;
    tab.pickProfile('v');
    tab.preview('Binh');
    fixture.destroy();
    expect(players[0]!.pause).toHaveBeenCalled();
  });
});
