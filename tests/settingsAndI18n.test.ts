import { describe, expect, it } from 'vitest';
import { ALL_CAMPAIGN_STAGES } from '../src/data/act1.data';
import { getCampaignEpilogue } from '../src/data/campaign.data';
import { ALL_EQUIPMENT } from '../src/data/itemsExtra.data';
import { getStageText } from '../src/i18n';
import {
  formatAuraLabel,
  formatBattleEventLabel,
  formatSpellLabel,
  getItemDescription,
  getItemName,
  ITEM_NAMES_VI,
} from '../src/i18n/itemFormatter';
import { UI_EN } from '../src/i18n/ui.en';
import { UI_VI } from '../src/i18n/ui.vi';
import {
  cycleLanguage,
  cycleScreenScale,
  getSettings,
  resetSettings,
  setQuality,
  toggleMusic,
  toggleSound,
  updateSettings,
} from '../src/shared/settings';

describe('Settings Preferences & Full VI/EN Localization', () => {
  it('manages persistent settings defaults, clamping, toggles, quality, and display zoom', () => {
    const init = resetSettings();
    expect(init.language).toBe('vi');
    expect(init.quality).toBe('high');
    expect(init.screenScale).toBe('fit');
    expect(init.soundOn).toBe(true);
    expect(init.musicOn).toBe(true);
    expect(init.soundVolume).toBe(0.8);
    expect(init.musicVolume).toBe(0.7);

    const clamped = updateSettings({ soundVolume: 1.8, musicVolume: -0.5 });
    expect(clamped.soundVolume).toBe(1);
    expect(clamped.musicVolume).toBe(0);

    expect(toggleSound()).toBe(false);
    expect(toggleMusic()).toBe(false);
    expect(setQuality('low')).toBe('low');
    expect(cycleLanguage(1)).toBe('en');
    expect(cycleLanguage(1)).toBe('vi');

    expect(cycleScreenScale(1)).toBe('zoom110');
    expect(cycleScreenScale(1)).toBe('zoom125');
    expect(cycleScreenScale(1)).toBe('zoom140');
    expect(cycleScreenScale(1)).toBe('fill');
    expect(cycleScreenScale(1)).toBe('fit');
    expect(getSettings().quality).toBe('low');

    resetSettings();
  });

  it('has 100% UI key parity between UI_VI and UI_EN without empty strings', () => {
    const viKeys = Object.keys(UI_VI).sort();
    const enKeys = Object.keys(UI_EN).sort();
    expect(viKeys).toEqual(enKeys);

    for (const k of viKeys) {
      expect(UI_VI[k].trim().length).toBeGreaterThan(0);
      expect(UI_EN[k].trim().length).toBeGreaterThan(0);
    }
  });

  it('translates all 344 SWF items into Vietnamese with valid VI and EN descriptions', () => {
    expect(ALL_EQUIPMENT.length).toBe(344);
    for (const item of ALL_EQUIPMENT) {
      const viName = ITEM_NAMES_VI[item.id];
      expect(viName, `Missing Vietnamese name for ${item.id}`).toBeDefined();
      expect(viName.trim().length).toBeGreaterThan(0);
      expect(getItemName(item, 'vi')).toBe(viName);
      expect(getItemName(item, 'en')).toBe(item.name);

      const viDesc = getItemDescription(item, 'vi');
      const enDesc = getItemDescription(item, 'en');
      expect(viDesc.length).toBeGreaterThan(0);
      expect(enDesc.length).toBeGreaterThan(0);
      expect(viDesc).not.toContain('undefined');
      expect(enDesc).not.toContain('undefined');

      if (item.spell) {
        expect(formatSpellLabel(item.spell, item.castingTimeSec, 'vi').length).toBeGreaterThan(0);
        expect(formatSpellLabel(item.spell, item.castingTimeSec, 'en').length).toBeGreaterThan(0);
      }
      if (item.aura) {
        expect(formatAuraLabel(item.aura, 'vi').length).toBeGreaterThan(0);
        expect(formatAuraLabel(item.aura, 'en').length).toBeGreaterThan(0);
      }
    }

    expect(formatBattleEventLabel('Tử Linh Trỗi Dậy!', 'en')).toBe('Undead Risen!');
    expect(formatBattleEventLabel('Côn Trùng Nở!', 'vi')).toBe('Côn Trùng Nở!');
  });

  it('provides story, endStory, and stage text for all 48 campaign stages in both VI and EN', () => {
    expect(ALL_CAMPAIGN_STAGES.length).toBe(48);
    for (const stage of ALL_CAMPAIGN_STAGES) {
      const vi = getStageText(stage, 'vi');
      const en = getStageText(stage, 'en');
      expect(vi.name.length).toBeGreaterThan(0);
      expect(vi.story.length).toBeGreaterThan(0);
      expect(vi.storyPages.length).toBeGreaterThanOrEqual(1);
      expect(vi.endStory.length).toBeGreaterThan(0);
      expect(en.name.length).toBeGreaterThan(0);
      expect(en.story.length).toBeGreaterThan(0);
      expect(en.storyPages.length).toBeGreaterThanOrEqual(1);
      expect(en.endStory.length).toBeGreaterThan(0);
      expect(vi.name).not.toBe(en.name);
      expect(vi.story).not.toBe(en.story);
      expect(vi.endStory).not.toBe(en.endStory);
    }
    expect(getCampaignEpilogue('vi')).not.toBe(getCampaignEpilogue('en'));
  });
});
