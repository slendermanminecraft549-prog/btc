import type { Language } from '../shared/settings';
import {
  ALL_DAMAGE_TYPES,
  type AuraSpec,
  type DamageMap,
  type EquipmentDef,
  type OnAttackTriggerSpec,
  type SpellSpec,
} from '../shared/types';
import { getDamageTypeName, getLang, getRaceName } from './index';
import {
  formatBattleEventLabel,
  formatOnDeathText,
  formatOnKillText,
  formatOnStartText,
  formatTimedText,
} from './itemEffectText';
import { ITEM_NAMES_VI_PART1 } from './itemNames1.vi';
import { ITEM_NAMES_VI_PART2 } from './itemNames2.vi';

export { formatBattleEventLabel };

export const ITEM_NAMES_VI: Record<string, string> = {
  ...ITEM_NAMES_VI_PART1,
  ...ITEM_NAMES_VI_PART2,
};

export function getItemName(item: EquipmentDef, lang: Language = getLang()): string {
  if (lang === 'vi') return ITEM_NAMES_VI[item.id] ?? item.name;
  return item.name;
}

function fmtDmgMap(map: DamageMap | undefined, lang: Language, isAtk: boolean): string[] {
  if (!map) return [];
  const out: string[] = [];
  for (const dt of ALL_DAMAGE_TYPES) {
    const v = map[dt];
    if (!v) continue;
    const sign = v > 0 ? '+' : '';
    const dn = getDamageTypeName(dt, false, lang);
    const lbl = lang === 'vi' ? (isAtk ? 'Công' : 'Kháng') : isAtk ? 'ATK' : 'Res';
    out.push(`${sign}${v} ${lbl} ${dn}`);
  }
  return out;
}

export function formatSpellLabel(
  spell: SpellSpec,
  castSec?: number,
  lang: Language = getLang(),
): string {
  const sec = castSec ?? 0;
  const dt = spell.damageType ? getDamageTypeName(spell.damageType, false, lang) : '';
  const p = spell.power;
  const p2 = spell.secondaryPower ?? 0;
  if (lang === 'en') {
    const hdr = sec > 0 ? `Cast ${sec}s: ` : '';
    switch (spell.kind) {
      case 'single': return `${hdr}${p} ${dt} DMG`;
      case 'frontline': return spell.attacks ? `${hdr}7×1 Multi-Element DMG (Frontline)` : `${hdr}${p} ${dt} DMG (Frontline)`;
      case 'first_3_lines': return `${hdr}${p} ${dt} DMG (First 3 Lines)`;
      case 'full_line': return `${hdr}${p} ${dt} DMG (Full Line)`;
      case 'melee': return `${hdr}${p} ${dt} DMG (Melee)`;
      case 'all_enemies': return `${hdr}${p} ${dt} DMG (All Enemies)`;
      case 'all_units': return `${hdr}${p} ${dt} DMG (ALL Units)`;
      case 'all_non_undead_dmg': return `${hdr}${p} ${dt} DMG (All Living)`;
      case 'heal_squad_def': return `${hdr}+${p} DEF (Squad)`;
      case 'heal_squad_single': return `${hdr}+${p} DEF Squad & ${p2} ${dt} DMG`;
      case 'heal_all_non_undead_single': return `${hdr}+${p} DEF Living & ${p2} ${dt} DMG`;
      case 'buff_squad_atk_single': return `${hdr}+${p} ${dt} ATK Squad & ${p2} ${dt} DMG`;
      case 'raise_undead_single': return `${hdr}Raise Undead & ${p2} ${dt} DMG`;
      case 'morph_demon': return `${hdr}Morph Demon Warrior`;
      case 'morph_squad_demon': return `${hdr}Morph Squad to Demons`;
    }
  }
  const hdr = sec > 0 ? `Niệm ${sec}s: ` : '';
  switch (spell.kind) {
    case 'single': return `${hdr}${p} ST ${dt} (1 mục tiêu)`;
    case 'frontline': return spell.attacks ? `${hdr}7×1 ST Đa Hệ (Tuyến đầu)` : `${hdr}${p} ST ${dt} (Tuyến đầu)`;
    case 'first_3_lines': return `${hdr}${p} ST ${dt} (3 hàng đầu)`;
    case 'full_line': return `${hdr}${p} ST ${dt} (Cả hàng dọc)`;
    case 'melee': return `${hdr}${p} ST ${dt} (Vùng cận chiến)`;
    case 'all_enemies': return `${hdr}${p} ST ${dt} (Toàn bộ địch)`;
    case 'all_units': return `${hdr}${p} ST ${dt} (MỌI đơn vị)`;
    case 'all_non_undead_dmg': return `${hdr}${p} ST ${dt} (Sinh vật sống)`;
    case 'heal_squad_def': return `${hdr}+${p} Thủ (Đội)`;
    case 'heal_squad_single': return `${hdr}+${p} Thủ Đội & ${p2} ST ${dt}`;
    case 'heal_all_non_undead_single': return `${hdr}+${p} Thủ Sinh vật sống & ${p2} ST ${dt}`;
    case 'buff_squad_atk_single': return `${hdr}+${p} Công ${dt} Đội & ${p2} ST ${dt}`;
    case 'raise_undead_single': return `${hdr}Triệu hồi Xác Sống & ${p2} ST ${dt}`;
    case 'morph_demon': return `${hdr}Biến thành Chiến Binh Quỷ`;
    case 'morph_squad_demon': return `${hdr}Biến cả Đội thành Ác Quỷ`;
  }
}

export function formatAuraLabel(aura: AuraSpec, lang: Language = getLang()): string {
  const scope =
    lang === 'vi'
      ? aura.target === 'self' ? 'Bản thân' : aura.target === 'squad' ? 'Đội' : aura.target === 'army' ? 'Quân ta' : aura.target === 'enemy_army' ? 'Quân địch' : 'Toàn sân'
      : aura.target === 'self' ? 'Self' : aura.target === 'squad' ? 'Squad' : aura.target === 'army' ? 'Army' : aura.target === 'enemy_army' ? 'Enemy Army' : 'All';
  const race = aura.raceFilter ? ` (${getRaceName(aura.raceFilter, lang)})` : '';
  const bits: string[] = [];
  if (aura.defBonus) bits.push(`${aura.defBonus > 0 ? '+' : ''}${aura.defBonus} ${lang === 'vi' ? 'Thủ' : 'DEF'}`);
  if (aura.atkType && aura.atkBonus) {
    bits.push(`+${aura.atkBonus} ${lang === 'vi' ? 'Công' : 'ATK'} ${getDamageTypeName(aura.atkType, false, lang)}`);
  }
  bits.push(...fmtDmgMap(aura.attacks, lang, true));
  bits.push(...fmtDmgMap(aura.resists, lang, false));
  if (aura.castTimeModSec) bits.push(`${aura.castTimeModSec > 0 ? '+' : ''}${aura.castTimeModSec}s ${lang === 'vi' ? 'Niệm' : 'Cast'}`);
  if (aura.reloadTimeModSec) bits.push(`${aura.reloadTimeModSec > 0 ? '+' : ''}${aura.reloadTimeModSec}s ${lang === 'vi' ? 'Nạp' : 'Reload'}`);
  if (aura.extraRaiseUndead) bits.push(lang === 'vi' ? '+1 Xác Sống khi triệu hồi' : '+1 Extra Undead on Raise');
  return `${scope}${race}: ${bits.join(', ')}`;
}

export function formatOnAttackLabel(tr: OnAttackTriggerSpec, lang: Language = getLang()): string {
  const dn = getDamageTypeName(tr.damageType, false, lang);
  if (lang === 'en') {
    return tr.meleeAoE
      ? `Every ${tr.everyNthAttack} ATK: ${tr.power} ${dn} DMG (Melee AoE)`
      : `Every ${tr.everyNthAttack} ATK: ${tr.power} ${dn} DMG (+${tr.behindCases} behind)`;
  }
  return tr.meleeAoE
    ? `Mỗi ${tr.everyNthAttack} đòn: ${tr.power} ST ${dn} (Vùng cận chiến)`
    : `Mỗi ${tr.everyNthAttack} đòn: ${tr.power} ST ${dn} (xuyên ${tr.behindCases} ô sau)`;
}

export function getItemDescription(item: EquipmentDef, lang: Language = getLang()): string {
  const notes: string[] = [];
  const vi = lang === 'vi';

  if (item.isMythic) notes.push(vi ? '• Thần Thoại' : '• Mythic');
  if (item.race && item.slot === 'creature') {
    const rn = getRaceName(item.race, lang);
    notes.push(vi ? `• Chủng tộc: ${rn}` : `• Counts as ${rn}`);
  }
  if (item.alsoHuman) notes.push(vi ? '• Cũng tính là Người' : '• Also counts as Human');
  if (item.locksAllOthers) notes.push(vi ? '• Khóa mọi ô trang bị khác' : '• Locks all other slots');
  else if (item.locksShield) notes.push(vi ? '• Khóa ô Khiên' : '• Locks Shield slot');
  if ((item.caseWidth ?? 1) > 1 || (item.caseHeight ?? 1) > 1) {
    const cells = (item.caseWidth ?? 1) * (item.caseHeight ?? 1);
    notes.push(vi ? `• Chiếm ${cells} ô` : `• Uses ${cells} cases`);
  }
  if ((item.splashCols ?? 1) > 1 || (item.splashRows ?? 1) > 1) {
    const area = (item.splashCols ?? 1) * (item.splashRows ?? 1);
    notes.push(vi ? `• Sát thương lan ${area} ô` : `• Splash DMG on ${area} cases`);
  }
  if (item.reloadTimeSec) notes.push(vi ? `• Nạp đạn: ${item.reloadTimeSec}s` : `• Reload: ${item.reloadTimeSec}s`);
  if (item.castTimeReductionSec) {
    const r = item.castTimeReductionSec;
    notes.push(
      r > 0
        ? vi ? `• Giảm ${r}s thời gian niệm (tối thiểu 2s)` : `• Speeds up cast by ${r}s (min 2s)`
        : vi ? `• Tăng ${-r}s thời gian niệm` : `• Slows down cast by ${-r}s`,
    );
  }
  if (item.selfDestructOnFire) notes.push(vi ? '• Tự hủy sau khi bắn' : '• Destroys itself on firing');
  if (item.selfRecoilDmg) notes.push(vi ? `• Tự gây ${item.selfRecoilDmg} ST nổ cho bản thân` : `• Self-recoil ${item.selfRecoilDmg} DMG`);
  if (item.spell) notes.push(`• ${formatSpellLabel(item.spell, item.castingTimeSec, lang)}`);
  const auras = item.auras ?? (item.aura ? [item.aura] : []);
  for (const a of auras) notes.push(`• ${vi ? 'Hào quang' : 'Aura'} — ${formatAuraLabel(a, lang)}`);
  if (item.onAttackTrigger) notes.push(`• ${formatOnAttackLabel(item.onAttackTrigger, lang)}`);
  if (item.onStart) notes.push(formatOnStartText(item.onStart, lang));
  for (const te of item.timedEffects ?? []) notes.push(formatTimedText(te.everySec, te.kind, te.amount, lang));
  if (item.onKillEffect) notes.push(formatOnKillText(item.onKillEffect, lang));
  if (item.onDeathEffect) notes.push(formatOnDeathText(item.onDeathEffect, lang));

  const stats: string[] = [];
  if (item.defBonus !== 0) stats.push(`${item.defBonus > 0 ? '+' : ''}${item.defBonus} ${vi ? 'Thủ' : 'DEF'}`);
  stats.push(...fmtDmgMap(item.attacks, lang, true));
  stats.push(...fmtDmgMap(item.resists, lang, false));
  stats.push(vi ? `Điểm: ${item.pointValue}p` : `Value: ${item.pointValue}p`);

  return notes.length > 0 ? `${notes.join('. ')}. (${stats.join(', ')})` : stats.join(', ');
}
