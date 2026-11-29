import { getCampaignStageText } from '../data/campaign.data';
import type { BoosterPackDef, BoosterSetMeta } from '../data/boosters.data';
import {
  getSettings,
  subscribeSettings,
  type Language,
} from '../shared/settings';
import type {
  ActStageDef,
  BattlefieldTheme,
  CreatureRace,
  DamageType,
} from '../shared/types';
import { UI_EN } from './ui.en';
import { UI_VI } from './ui.vi';

export function getLang(): Language {
  return getSettings().language;
}

export function t(
  key: string,
  params?: Record<string, string | number>,
  lang: Language = getLang(),
): string {
  const dict = lang === 'en' ? UI_EN : UI_VI;
  let text = dict[key] ?? UI_VI[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

export function getDamageTypeName(
  dt: DamageType,
  short = false,
  lang: Language = getLang(),
): string {
  return t(`${short ? 'dmgShort' : 'dmg'}.${dt}`, undefined, lang);
}

export function getRaceName(race: CreatureRace, lang: Language = getLang()): string {
  return t(`race.${race}`, undefined, lang);
}

export function getThemeName(theme: BattlefieldTheme, lang: Language = getLang()): string {
  return t(`theme.${theme}`, undefined, lang);
}

export function getStageText(
  stage: ActStageDef,
  lang: Language = getLang(),
): { name: string; story: string; storyPages: string[]; endStory: string } {
  if (stage.id > 0) {
    return getCampaignStageText(stage.id, lang);
  }
  return {
    name: stage.name,
    story: stage.story,
    storyPages: stage.storyPages.length > 0 ? stage.storyPages : [stage.story],
    endStory: stage.endStory,
  };
}

export function getBoosterSetText(
  setMeta: BoosterSetMeta,
  lang: Language = getLang(),
): { title: string; subtitle: string } {
  if (setMeta.id === 'prime') {
    return {
      title: t('shop.setPrimeTitle', undefined, lang),
      subtitle: t('shop.setPrimeSub', undefined, lang),
    };
  }
  if (setMeta.id === 'expansion1') {
    return {
      title: t('shop.setExpTitle', undefined, lang),
      subtitle: t('shop.setExpSub', undefined, lang),
    };
  }
  return {
    title: t('shop.setMythicTitle', undefined, lang),
    subtitle: t('shop.setMythicSub', undefined, lang),
  };
}

export function getBoosterPackName(
  pack: BoosterPackDef,
  lang: Language = getLang(),
  creatureName?: string,
): string {
  if (pack.format === 'special') {
    const fallback = pack.name.replace(/^Gói\s+/i, '');
    return t('pack.dailyPrefix', { name: creatureName ?? fallback }, lang);
  }
  const suffix = pack.id.replace(/^(prime|expansion1|mythic)_/, '');
  const key = `pack.${suffix}`;
  const dict = lang === 'en' ? UI_EN : UI_VI;
  return dict[key] ?? pack.name;
}

export function syncDocumentTitle(lang: Language = getLang()): void {
  if (typeof document === 'undefined') return;
  document.title = t('app.title', undefined, lang);
  if (document.documentElement) {
    document.documentElement.lang = lang;
  }
}

syncDocumentTitle();
subscribeSettings((s) => syncDocumentTitle(s.language));
