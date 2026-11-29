export type FlagLayer = 'fond' | 'symbole2' | 'symbole1';

export type FlagUnlockKind = 'starter' | 'campaign' | 'survival' | 'collection';

export interface FlagPartDef {
  id: number;
  key: string;
  layer: FlagLayer;
  visualFrame: number;
  unlockKind: FlagUnlockKind;
  unlockReq: number;
}

export interface PlayerFlagConfig {
  fondId: number;
  symbole2Id: number | null;
  symbole1Id: number | null;
  fondTint: string | null;
  symbole2Tint: string | null;
  symbole1Tint: string | null;
}

export type CraftTier = 'common' | 'uncommon' | 'rare' | 'legendary';
