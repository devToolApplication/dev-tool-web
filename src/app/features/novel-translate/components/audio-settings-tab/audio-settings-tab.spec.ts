import { TestBed } from '@angular/core/testing';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioApiService } from '../../api/audio-api.service';
import { AudioSettingsTabComponent } from './audio-settings-tab.component';

const profiles = [
  { llmType: 'v', name: 'VieNeu', voices: ['Binh', 'Lan'], enabled: true },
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
};

describe('AudioSettingsTabComponent', () => {
  const api = { profiles: vi.fn(), settings: vi.fn(), saveSettings: vi.fn() };
  let canWrite = true;

  beforeEach(() => {
    vi.resetAllMocks();
    canWrite = true;
    api.profiles.mockReturnValue(of(profiles));
    api.settings.mockReturnValue(of(null));
    api.saveSettings.mockReturnValue(of(undefined));
    TestBed.configureTestingModule({
      providers: [
        { provide: AudioApiService, useValue: api },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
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
    expect(tab.voices().map((o) => o.value)).toEqual(['Binh', 'Lan']);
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
    expect(tab.voices()).toHaveLength(2);
    expect(tab.canSave()).toBe(false);
  });
});
