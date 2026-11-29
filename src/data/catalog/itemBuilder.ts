import { ALL_DAMAGE_TYPES, type DamageMap, type EquipmentDef } from '../../shared/types';

export interface CompactItemSeed {
  id: string;
  swfId: number;
  vf: number;
  set: EquipmentDef['setType'];
  name: string;
  slot: EquipmentDef['slot'];
  rarity: EquipmentDef['rarity'];
  val: number;
  cost: number;
  def: number;
  wk?: EquipmentDef['weaponKind'];
  race?: EquipmentDef['race'];
  alsoHuman?: boolean;
  mythic?: boolean;
  atk?: DamageMap;
  res?: DamageMap;
  rng?: number;
  rld?: number;
  cast?: number;
  castRed?: number;
  lockShd?: boolean;
  lockAll?: boolean;
  w?: number;
  h?: number;
  spC?: number;
  spR?: number;
  mSplash?: boolean;
  selfDie?: boolean;
  recoil?: number;
  killDef?: number;
  killSqDef?: number;
  onAtk?: EquipmentDef['onAttackTrigger'];
  onStart?: EquipmentDef['onStart'];
  timed?: EquipmentDef['timedEffects'];
  onKill?: EquipmentDef['onKillEffect'];
  onDeath?: EquipmentDef['onDeathEffect'];
  dieSec?: number;
  regen10?: number;
  pierceBehind?: number;
  artVis?: EquipmentDef['artilleryVisual'];
  spell?: EquipmentDef['spell'];
  aura?: EquipmentDef['aura'];
  auras?: EquipmentDef['auras'];
  mount?: EquipmentDef['mountVisual'];
  col: number;
  acc?: number;
  desc: string;
}

function summarizeStats(s: CompactItemSeed): string {
  const parts: string[] = [];
  if (s.def !== 0) parts.push(`${s.def > 0 ? '+' : ''}${s.def} DEF`);
  if (s.atk) {
    for (const dt of ALL_DAMAGE_TYPES) {
      const v = s.atk[dt];
      if (v) parts.push(`+${v} ${dt[0].toUpperCase()}${dt.slice(1)} ATK`);
    }
  }
  if (s.res) {
    for (const dt of ALL_DAMAGE_TYPES) {
      const v = s.res[dt];
      if (v) parts.push(`${v > 0 ? '+' : ''}${v} ${dt[0].toUpperCase()}${dt.slice(1)} Res`);
    }
  }
  parts.push(`Value: ${s.val}p`);
  return parts.join(', ');
}

export function mkItem(s: CompactItemSeed): EquipmentDef {
  const cleanDesc = s.desc ? `${s.desc} (${summarizeStats(s)})` : summarizeStats(s);
  return {
    id: s.id,
    swfId: s.swfId,
    visualFrame: s.vf,
    setType: s.set,
    name: s.name,
    slot: s.slot,
    rarity: s.rarity,
    pointValue: s.val,
    goldCost: s.cost,
    weaponKind: s.wk,
    race: s.race,
    alsoHuman: s.alsoHuman,
    isMythic: s.mythic,
    defBonus: s.def,
    attacks: s.atk,
    resists: s.res,
    rangeCases: s.rng,
    reloadTimeSec: s.rld,
    castingTimeSec: s.cast,
    castTimeReductionSec: s.castRed,
    locksShield: s.lockShd,
    locksAllOthers: s.lockAll,
    caseWidth: s.w,
    caseHeight: s.h,
    splashCols: s.spC,
    splashRows: s.spR,
    meleeSplash: s.mSplash,
    selfDestructOnFire: s.selfDie,
    selfRecoilDmg: s.recoil,
    onKillDefBonus: s.killDef,
    onKillSquadDefBonus: s.killSqDef,
    onAttackTrigger: s.onAtk,
    onStart: s.onStart,
    timedEffects: s.timed,
    onKillEffect: s.onKill,
    onDeathEffect: s.onDeath,
    timedSelfDestructSec: s.dieSec,
    regenDefPer10Sec: s.regen10,
    pierceBehindCases: s.pierceBehind,
    artilleryVisual: s.artVis,
    spell: s.spell,
    aura: s.aura,
    auras: s.auras,
    mountVisual: s.mount,
    color: s.col,
    accent: s.acc,
    description: cleanDesc,
  };
}
