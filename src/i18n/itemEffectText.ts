import type { Language } from '../shared/settings';
import type { EquipmentDef } from '../shared/types';
import { getDamageTypeName, getLang, getRaceName } from './index';

export function formatOnStartText(kind: NonNullable<EquipmentDef['onStart']>, lang: Language): string {
  const vi = lang === 'vi';
  const map: Record<NonNullable<EquipmentDef['onStart']>, [string, string]> = {
    tuloran_plate: ['• Đầu trận: +1 Thủ cho mỗi quân Người phe ta', '• Battle Start: +1 DEF per allied Human'],
    ancient_blade: ['• Đầu trận: +2 Công Chém mỗi quân Thần Thoại phe ta', '• Battle Start: +2 Slash ATK per allied Mythic'],
    ancient_armor: ['• Đầu trận: +2 Thủ mỗi quân Thần Thoại phe ta', '• Battle Start: +2 DEF per allied Mythic'],
    rampager_armor: ['• Đầu trận: +1 Thủ cho mỗi quân địch trên sân', '• Battle Start: +1 DEF per enemy unit'],
    yasur_mythic: ['• Đầu trận & khi gọi Xác Sống: +1 Thủ & +1 Công Tối', '• Start & on Raise: +1 DEF & +1 Dark ATK per Undead'],
    aodan_mythic: ['• Đầu trận: mọi Golem sống thêm +30s & +2 Công Nổ', '• Battle Start: all Golems +30s lifespan'],
    insectoid_queen_armor: ['• Đầu trận: giảm 5s thời gian ấu trùng Côn Trùng nở', '• Battle Start: Insectoid larva hatches 5s faster'],
  };
  return map[kind][vi ? 0 : 1];
}

export function formatTimedText(sec: number, kind: string, amt: number | undefined, lang: Language): string {
  const vi = lang === 'vi';
  const a = amt ?? 1;
  switch (kind) {
    case 'larva_morph': return vi ? `• Ở dạng ấu trùng trong ${sec}s đầu` : `• Starts in larva form for ${sec}s`;
    case 'self_destruct': return vi ? `• Tự hủy sau ${sec}s` : `• Dies after ${sec}s`;
    case 'recover_self_def': return vi ? `• Hồi +${a} Thủ mỗi ${sec}s` : `• Recovers ${a} DEF every ${sec}s`;
    case 'gain_self_def': return vi ? `• Tăng +${a} Thủ mỗi ${sec}s` : `• Gains +${a} DEF every ${sec}s`;
    case 'army_lose_def': return vi ? `• Hào quang: toàn quân ta mất ${a} Thủ mỗi ${sec}s` : `• Aura: your army loses ${a} DEF every ${sec}s`;
    case 'vermin_lose_def': return vi ? `• Hào quang: mọi Chuột Quái mất ${a} Thủ mỗi ${sec}s` : `• Aura: all Vermin lose ${a} DEF every ${sec}s`;
    case 'army_poison_dmg': return vi ? `• Hào quang: toàn quân ta nhận ${a} ST Độc mỗi ${sec}s` : `• Aura: deals ${a} Poison DMG to your army every ${sec}s`;
    case 'army_gain_def': return vi ? `• Mỗi ${sec}s: toàn quân ta nhận +${a} Thủ` : `• Every ${sec}s: your army gains +${a} DEF`;
    case 'all_fire_dmg': return vi ? `• Mỗi ${sec}s: gây ${a} ST Lửa cho MỌI đơn vị` : `• Every ${sec}s: deals ${a} Fire DMG to ALL units`;
    case 'zamaroth_sword': return vi ? `• Mỗi ${sec}s: Ác Quỷ +${a} Công Tối, non-Demon nhận ${a} ST Tối` : `• Every ${sec}s: Demons +${a} Dark ATK, others take ${a} Dark DMG`;
    default: return '';
  }
}

export function formatOnKillText(k: NonNullable<EquipmentDef['onKillEffect']>, lang: Language): string {
  const vi = lang === 'vi';
  const p: string[] = [];
  if (k.selfDefGain) p.push(vi ? `+${k.selfDefGain} Thủ bản thân` : `+${k.selfDefGain} DEF`);
  if (k.selfDefRecover) p.push(vi ? `hồi ${k.selfDefRecover} Thủ` : `recover ${k.selfDefRecover} DEF`);
  if (k.squadDefGain) p.push(vi ? `Đội +${k.squadDefGain} Thủ` : `Squad +${k.squadDefGain} DEF`);
  if (k.squadDefRecover) p.push(vi ? `Đội hồi ${k.squadDefRecover} Thủ` : `Squad recover ${k.squadDefRecover} DEF`);
  if (k.selfAtkGain) p.push(`+${k.selfAtkGain.amount} ${vi ? 'Công' : 'ATK'} ${getDamageTypeName(k.selfAtkGain.type, false, lang)}`);
  if (k.raiseUndead) p.push(vi ? 'triệu hồi 1 Xác Sống' : 'raises an Undead warrior');
  return `• ${vi ? 'Khi diệt địch' : 'On-Kill'}: ${p.join(', ')}`;
}

export function formatOnDeathText(d: NonNullable<EquipmentDef['onDeathEffect']>, lang: Language): string {
  const vi = lang === 'vi';
  const p: string[] = [];
  if (d.instantLoseBattle) return vi ? '• Khi tử trận: THUA NGAY trận đấu' : '• On-Death: Lose the battle instantly';
  if (d.explodePower && d.explodeDamageType) {
    const dn = getDamageTypeName(d.explodeDamageType, false, lang);
    p.push(vi ? `nổ ${d.explodePower} ST ${dn} bán kính ${d.explodeRadius ?? 1} ô` : `deals ${d.explodePower} ${dn} DMG (${d.explodeRadius ?? 1} case radius)`);
  }
  if (d.raiseCount) {
    const kind = d.raiseKind === 'demon_warrior' ? (vi ? 'Chiến Binh Quỷ' : 'Demon warrior') : d.raiseKind === 'immortal_warrior' ? (vi ? 'Chiến Binh Bất Tử' : 'Immortal warrior') : (vi ? 'Xác Sống' : 'Undead warrior');
    p.push(vi ? `sau ${d.raiseDelaySec ?? 4}s triệu hồi ${d.raiseCount} ${kind}` : `raises ${d.raiseCount} ${kind} ${d.raiseDelaySec ?? 4}s later`);
  }
  if (d.buffRace && d.buffDef) p.push(`${getRaceName(d.buffRace, lang)} +${d.buffDef} ${vi ? 'Thủ' : 'DEF'}`);
  if (d.buffRace && d.buffAtk) p.push(`${getRaceName(d.buffRace, lang)} +${d.buffAtk.amount} ${vi ? 'Công' : 'ATK'} ${getDamageTypeName(d.buffAtk.type, false, lang)}`);
  return `• ${vi ? 'Khi tử trận' : 'On-Death'}: ${p.join(', ')}`;
}

export function formatBattleEventLabel(rawLabel: string, lang: Language = getLang()): string {
  if (lang === 'vi') {
    const viExact: Record<string, string> = {
      'Chiến Binh Quỷ!': 'Chiến Binh Quỷ!',
      'Quỷ Trỗi Dậy!': 'Quỷ Trỗi Dậy!',
      'Bất Tử Trỗi Dậy!': 'Bất Tử Trỗi Dậy!',
      'Tử Linh Trỗi Dậy!': 'Xác Sống Trỗi Dậy!',
      'Côn Trùng Nở!': 'Côn Trùng Nở!',
    };
    return viExact[rawLabel] ?? rawLabel;
  }
  const enExact: Record<string, string> = {
    'Chiến Binh Quỷ!': 'Demon Warrior!',
    'Quỷ Trỗi Dậy!': 'Demon Risen!',
    'Bất Tử Trỗi Dậy!': 'Immortal Risen!',
    'Tử Linh Trỗi Dậy!': 'Undead Risen!',
    'Côn Trùng Nở!': 'Insectoid Hatched!',
  };
  return enExact[rawLabel] ?? rawLabel;
}
