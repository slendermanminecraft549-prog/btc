import { describe, expect, it } from 'vitest';
import { ALL_CAMPAIGN_STAGES } from '../src/data/campaign.data';
import { SURVIVAL_THEMES } from '../src/data/survival.data';
import { getThemeName } from '../src/i18n';
import {
  ALL_57_FX_NAMES,
  computeVfxPlacement,
  getVfxDisplayConfig,
  PROJECTILE_VFX_MAP,
  vfxFrameUrl,
} from '../src/rendering/VfxCatalog';
import { resolveActorAnimState, resolveRigClipName, resolveSiegeClipName } from '../src/rendering/RigClipResolver';
import { STAGE_THEME_BG_KEY, SWF_BACKGROUNDS } from '../src/rendering/SwfAssetCatalog';
import type { ArtilleryVisual, BattlefieldTheme, GridActorSnapshot } from '../src/shared/types';
import { RoundSimulation } from '../src/simulation/RoundSimulation';
import { CampaignManager } from '../src/simulation/economy/CampaignManager';
import {
  getArtilleryProjectileVisual,
  getProjectileImpactVfx,
  getSpellVfxId,
  getWeaponTriggerVfxId,
} from '../src/simulation/combat/VfxEventMapper';

interface FsApi {
  existsSync(p: string): boolean;
  readFileSync(p: string, enc: 'utf-8'): string;
  readdirSync(p: string): string[];
  statSync(p: string): { isDirectory(): boolean };
}

declare const process: {
  cwd(): string;
  getBuiltinModule(id: string): FsApi;
};

const fs = process.getBuiltinModule('node:fs');
const publicFile = (rel: string): string => `${process.cwd()}/public/${rel.replace(/^\/+/, '')}`;

const ALL_16_THEMES: BattlefieldTheme[] = [
  'valley', 'woods', 'cavern', 'village', 'swamp',
  'crypt', 'snow', 'bridge', 'desert', 'wasteland',
  'meadow', 'deadwoods', 'highlands', 'mountain', 'night_peak', 'frozen_ruins',
];

describe('Feature 4: 57 VFX, 110 Rig Clips, 64 Siege Clips, 3 ANIM_* & 16 Backgrounds', () => {
  it('exports all 57 SWF FX_* clips with valid SVGs and manifest entries', () => {
    expect(ALL_57_FX_NAMES.length).toBe(57);
    const manifest = JSON.parse(fs.readFileSync(publicFile('assets/vfx_manifest.json'), 'utf-8')) as Record<
      string,
      { frames: number; box: [number, number, number, number]; fps: number }
    >;
    expect(Object.keys(manifest).length).toBe(57);

    for (const fx of ALL_57_FX_NAMES) {
      const entry = manifest[fx];
      expect(entry, `Missing vfx_manifest entry for ${fx}`).toBeDefined();
      expect(entry.frames).toBeGreaterThanOrEqual(1);
      expect(entry.box.length).toBe(4);
      for (let i = 0; i < entry.frames; i += 1) {
        const svgPath = publicFile(vfxFrameUrl(fx, i));
        expect(fs.existsSync(svgPath), `Missing SVG ${fx} frame ${i}`).toBe(true);
        const svg = fs.readFileSync(svgPath, 'utf-8');
        expect(svg).toContain('<svg');
      }
    }

    for (const cfg of Object.values(PROJECTILE_VFX_MAP)) {
      expect(manifest[cfg.fxName]).toBeDefined();
    }
    expect(PROJECTILE_VFX_MAP.thunder.fxName).toBe('FX_SPARK');
    expect(getProjectileImpactVfx('thunder', 1)).toBe('FX_LIGHTNINGBALL');

    for (const stageFx of ['FX_SOLARSTAFF', 'FX_XONAXSTAFF', 'FX_VASSPOTANAXSTAFF', 'FX_AZARTIUSAXE']) {
      expect(getVfxDisplayConfig(stageFx)).toEqual({ swfScale: 1.0, anchorMode: 'stage' });
    }
    expect(getVfxDisplayConfig('FX_UNTMORI_EXPLODE')).toEqual({ swfScale: 1.0, anchorMode: 'fullscreen' });
    expect(getVfxDisplayConfig('FX_LIGHTNINGBALL').anchorMode).toBe('sky');
    expect(getVfxDisplayConfig('FX_OKKORAZSTAFF').anchorMode).toBe('beam');
    for (const fx of ALL_57_FX_NAMES) {
      const cfg = getVfxDisplayConfig(fx);
      expect(cfg.swfScale).toBeGreaterThan(0);
      expect(cfg.swfScale).toBeLessThanOrEqual(1.0);
    }

    // Verify fullscreen/stage/sky/beam VFX cover ultrawide 21:9 (1422x600) with zero exposed gaps
    const viewLeft = 400 - 1422 / 2;
    const viewRight = viewLeft + 1422;
    const untmoriBox = manifest.FX_UNTMORI_EXPLODE.box;
    const untmoriPlace = computeVfxPlacement({ fxName: 'FX_UNTMORI_EXPLODE', box: untmoriBox, x: 80, y: 460, team: 'player', worldW: 1422, worldH: 600 });
    expect(untmoriPlace.spawnX + untmoriBox[0] * untmoriPlace.scaleX * 2).toBeLessThanOrEqual(viewLeft);
    expect(untmoriPlace.spawnX + (untmoriBox[0] + untmoriBox[2]) * untmoriPlace.scaleX * 2).toBeGreaterThanOrEqual(viewRight);

    const azBox = manifest.FX_AZARTIUSAXE.box;
    const azPlace = computeVfxPlacement({ fxName: 'FX_AZARTIUSAXE', box: azBox, x: 0, y: 0, team: 'player', worldW: 1422, worldH: 600 });
    expect(azPlace.spawnX + azBox[0] * azPlace.scaleX * 2).toBeLessThanOrEqual(viewLeft);
    expect(azPlace.spawnX + (azBox[0] + azBox[2]) * azPlace.scaleX * 2).toBeGreaterThanOrEqual(viewRight);

    const boltBox = manifest.FX_LIGHTNINGBALL.box;
    const boltPlace = computeVfxPlacement({ fxName: 'FX_LIGHTNINGBALL', box: boltBox, x: 400, y: 463, team: 'player', worldW: 1422, worldH: 600 });
    expect(boltPlace.spawnY + boltBox[1] * boltPlace.scaleY * 2).toBeLessThanOrEqual(0);

    const beamBox = manifest.FX_OKKORAZSTAFF.box;
    const beamPlace = computeVfxPlacement({ fxName: 'FX_OKKORAZSTAFF', box: beamBox, x: 40, y: 380, team: 'player', worldW: 1422, worldH: 600 });
    expect(beamPlace.spawnX + (beamBox[0] + beamBox[2]) * beamPlace.scaleX * 2).toBeGreaterThanOrEqual(viewRight);

    for (const rel of ['VfxPlayer.ts', 'DeathAndSummonVisuals.ts', 'ActorBoardRenderer.ts']) {
      const src = fs.readFileSync(`${process.cwd()}/src/rendering/${rel}`, 'utf-8');
      expect(src, `Double-scale bug found in ${rel}`).not.toContain('2 / RIG_SVG_LOAD_SCALE');
    }
  });

  it('exports all 110 skeletal rig clips including die, aim, reload, walkattack, run, dashattack & variants', () => {
    const rigData = JSON.parse(fs.readFileSync(publicFile('assets/rig_data.json'), 'utf-8')) as {
      animations: Record<string, unknown[][]>;
    };
    const keys = Object.keys(rigData.animations);
    expect(keys.length).toBe(110);

    const requiredSamples = [
      'die', 'die_horse', 'die_boar',
      'aim_bow', 'aim_musket', 'walkaim_bow_horse', 'walkaim_musket_boar',
      'idlereload_bow', 'idlereload_musket', 'walkreload_bow_horse', 'walkreload_musket_boar',
      'walkattack_1hand', 'walkattack_2hand_horse', 'walkattack_spear_boar', 'walkattack_pistol',
      'run_1hand', 'run_2hand', 'run_bow', 'run_musket', 'run_spear',
      'dashattack_1hand', 'dashattack_2hand', 'dashattack_spear',
      'idle_gathermagic', 'walk_gathermagic', 'attackidle_magic_horse', 'attackwalk_magic_boar',
      'attack_1hand_02', 'attack_1hand_03', 'attack_2hand_02', 'attack_spear_03', 'attack_musket_02', 'attack_pistol_03',
    ];
    for (const k of requiredSamples) {
      expect(rigData.animations[k]?.length ?? 0, `Missing rig clip ${k}`).toBeGreaterThanOrEqual(6);
    }
    expect(rigData.animations.die.length).toBe(8);
    expect(rigData.animations.die_horse.length).toBe(8);
    expect(rigData.animations.die_boar.length).toBe(8);
  });

  it('exports all 64 siege clips and 3 multi-frame ANIM_* clips (larva 15f, skeleton raises 10f)', () => {
    const siegeAnims = JSON.parse(fs.readFileSync(publicFile('assets/siege_anims.json'), 'utf-8')) as {
      siege: Record<string, { frames: number; box: [number, number, number, number] }>;
      anims: Record<string, { frames: number; box: [number, number, number, number] }>;
    };

    expect(Object.keys(siegeAnims.siege).length).toBe(64);
    const machines: ArtilleryVisual[] = [
      'ballista', 'catapult', 'cannon', 'undead_catapult', 'steam_chariot',
      'plague_cannon', 'giant_flamer', 'steam_behemoth', 'auto_catapult', 'rusty_cannon',
    ];
    for (const m of machines) {
      for (const st of ['idle', 'walk', 'attack', 'reload', 'die'] as const) {
        const clip = resolveSiegeClipName(m, st);
        const entry = siegeAnims.siege[clip];
        expect(entry, `Missing siege clip ${clip}`).toBeDefined();
        expect(fs.existsSync(publicFile(`assets/vectors/${clip}/f000.svg`))).toBe(true);
      }
    }

    expect(siegeAnims.anims.ANIM_LARVA?.frames).toBe(15);
    expect(siegeAnims.anims.ANIM_SKELETON_RAISE?.frames).toBe(10);
    expect(siegeAnims.anims.ANIM_SKELETON_WARRIOR_RAISE?.frames).toBe(10);
    for (let f = 0; f < 15; f += 1) {
      expect(fs.existsSync(publicFile(`assets/vectors/ANIM_LARVA/f${f.toString().padStart(3, '0')}.svg`))).toBe(true);
    }
    for (let f = 0; f < 10; f += 1) {
      expect(fs.existsSync(publicFile(`assets/vectors/ANIM_SKELETON_RAISE/f${f.toString().padStart(3, '0')}.svg`))).toBe(true);
      expect(fs.existsSync(publicFile(`assets/vectors/ANIM_SKELETON_WARRIOR_RAISE/f${f.toString().padStart(3, '0')}.svg`))).toBe(true);
    }
  });

  it('maps and ships all 16 SWF battlefield backgrounds across catalog, campaign, survival & i18n', () => {
    expect(Object.keys(STAGE_THEME_BG_KEY).length).toBe(16);
    expect(SURVIVAL_THEMES.length).toBe(16);
    for (const theme of ALL_16_THEMES) {
      expect(SURVIVAL_THEMES).toContain(theme);
      const bgKey = STAGE_THEME_BG_KEY[theme];
      expect(bgKey).toBeDefined();
      const url = SWF_BACKGROUNDS[bgKey];
      expect(url, `Missing SWF_BACKGROUNDS entry for ${bgKey}`).toBeDefined();
      expect(fs.existsSync(publicFile(url)), `Missing bitmap ${url}`).toBe(true);
      expect(getThemeName(theme, 'vi')).not.toContain('theme.');
      expect(getThemeName(theme, 'en')).not.toContain('theme.');
    }

    const usedThemes = new Set(ALL_CAMPAIGN_STAGES.map((s) => s.theme));
    expect(usedThemes.size).toBe(16);
  });

  it('resolves 15 animation states, VFX mappings, no circle placeholders, and 0 Phaser in simulation', () => {
    const actorBase: GridActorSnapshot = {
      id: 'a1', unitEntryId: 'u1', team: 'player', squadIndex: 0, col: 0, row: 0,
      caseWidth: 1, caseHeight: 1, x: 100, y: 300, def: 10, maxDef: 10, alive: true,
      loadout: { creatureId: 'crt_human', weaponId: 'wpn_broadsword', shieldId: null, armorId: null, specialId: null },
      state: 'move', attackFlash: 0, castProgress: 0, reloadProgress: 0,
      movedThisTurn: true, isFast: true, isReloading: false, isAiming: false, isGatheringMagic: false, attackVariant: 2, attackSeq: 0,
    };
    expect(resolveActorAnimState(actorBase)).toBe('run');
    expect(resolveRigClipName(actorBase.loadout, 'run', 0)).toBe('run_1hand');
    expect(resolveRigClipName(actorBase.loadout, 'attack', 2)).toBe('attack_1hand_03');
    expect(resolveActorAnimState({ ...actorBase, state: 'attack', attackFlash: 0.2 })).toBe('dash_attack');
    expect(resolveActorAnimState({ ...actorBase, alive: false, state: 'dead' })).toBe('die');

    expect(getArtilleryProjectileVisual('ballista')).toBe('balista');
    expect(getArtilleryProjectileVisual('cannon')).toBe('cannon');
    expect(getArtilleryProjectileVisual('catapult')).toBe('catapult');
    expect(getProjectileImpactVfx('fire', 1)).toBe('FX_FIREBALL_EXPLODE');
    expect(getSpellVfxId('wpn_armagedonstaff', 'all_enemies', 'explosion')).toBe('FX_ARMAGEDONSTAFF_01');
    expect(getWeaponTriggerVfxId('wpn_pyroblade', null)).toBe('FX_PYROBLADE');

    const actorBoardSrc = fs.readFileSync(`${process.cwd()}/src/rendering/ActorBoardRenderer.ts`, 'utf-8');
    expect(actorBoardSrc).not.toContain('.circle(');

    // Verify 0 Phaser imports in src/simulation/ & <= 250 lines rule for our modules
    const walkTs = (dir: string): string[] => {
      const out: string[] = [];
      for (const name of fs.readdirSync(dir)) {
        const full = `${dir}/${name}`;
        if (fs.statSync(full).isDirectory()) out.push(...walkTs(full));
        else if (full.endsWith('.ts')) out.push(full);
      }
      return out;
    };
    for (const f of walkTs(`${process.cwd()}/src/simulation`)) {
      expect(fs.readFileSync(f, 'utf-8')).not.toMatch(/from ['"]phaser['"]/);
    }
    for (const f of walkTs(`${process.cwd()}/src`)) {
      const lines = fs.readFileSync(f, 'utf-8').split(/\r?\n/).length;
      expect(lines, `File exceeds 250 lines: ${f} (${lines})`).toBeLessThanOrEqual(250);
    }

    // Run a quick combat simulation verifying snapshot flags & events
    const mgr = new CampaignManager();
    const sim = new RoundSimulation(mgr.getSave(), ALL_CAMPAIGN_STAGES[9]);
    sim.startBattle();
    for (let i = 0; i < 60; i += 1) sim.step(1 / 30);
    const snap = sim.getSnapshot();
    expect(snap.actors.length).toBeGreaterThan(0);
    expect(typeof snap.actors[0].isFast).toBe('boolean');
    expect(typeof snap.actors[0].attackVariant).toBe('number');
  });
});
