import { describe, expect, it } from 'vitest';
import { ALL_EQUIPMENT } from '../src/data/itemsExtra.data';
import {
  ARTILLERY_VEC_MAP,
  buildAllItemIconSvgList,
  buildRequiredRigSvgList,
  itemIconUrl,
  rigPartUrl,
} from '../src/rendering/SwfAssetCatalog';

interface FsApi {
  existsSync(p: string): boolean;
  readFileSync(p: string, enc: 'utf-8'): string;
}

declare const process: {
  cwd(): string;
  getBuiltinModule(id: string): FsApi;
};

const fs = process.getBuiltinModule('node:fs');
const publicFile = (rel: string): string => `${process.cwd()}/public/${rel.replace(/^\/+/, '')}`;

function countBrokenFillSubpaths(svgText: string): number {
  let broken = 0;
  const pathRegex = /d="([^"]+)"\s+fill="(?!none)/g;
  let m: RegExpExecArray | null;
  while ((m = pathRegex.exec(svgText)) !== null) {
    const subpaths = m[1].split('Z');
    for (const rawSub of subpaths) {
      const sub = rawSub.trim();
      if (!sub) continue;
      const cmds = sub.match(/[MLQ][^MLQZ]+/g) ?? [];
      if (cmds.length === 0) continue;
      if (cmds.length === 1 || (cmds.length === 2 && cmds[1].startsWith('L'))) {
        broken += 1;
        continue;
      }
      const firstCmd = cmds[0];
      const lastCmd = cmds[cmds.length - 1];
      if (!firstCmd || !lastCmd) continue;
      const m0 = /^M([-\d.]+),([-\d.]+)/.exec(firstCmd.trim());
      const m1 = /([-\d.]+),([-\d.]+)$/.exec(lastCmd.trim());
      if (m0 && m1) {
        if (Math.abs(Number(m0[1]) - Number(m1[1])) > 0.06 || Math.abs(Number(m0[2]) - Number(m1[2])) > 0.06) {
          broken += 1;
        }
      }
    }
  }
  return broken;
}

describe('SWF 1:1 Item & Rig Visual Integrity', () => {
  it('exports valid, unbroken SVG icons with rarity glow for all 344 items', () => {
    expect(ALL_EQUIPMENT.length).toBe(344);
    for (const item of ALL_EQUIPMENT) {
      const vf = item.visualFrame ?? 2;
      const absPath = publicFile(itemIconUrl(item.slot, vf));
      expect(fs.existsSync(absPath), `Missing icon SVG for ${item.id}`).toBe(true);
      const svg = fs.readFileSync(absPath, 'utf-8');
      expect(svg, `Empty icon SVG for ${item.id}`).toContain('<path');
      expect(svg, `Missing viewBox for ${item.id}`).toContain('viewBox="');
      expect(countBrokenFillSubpaths(svg), `Broken subpaths in ${item.id}`).toBe(0);
    }
  });

  it('preserves SWF gradients and 45-deg weapon orientation in item icons', () => {
    const ancient = fs.readFileSync(publicFile(itemIconUrl('armor', 73)), 'utf-8');
    const moon = fs.readFileSync(publicFile(itemIconUrl('armor', 84)), 'utf-8');
    expect(ancient).toMatch(/<(linear|radial)Gradient/);
    expect(moon).toMatch(/<(linear|radial)Gradient/);

    const pike = fs.readFileSync(publicFile(itemIconUrl('weapon', 14)), 'utf-8');
    const vbMatch = /viewBox="[-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+)"/.exec(pike);
    expect(vbMatch).not.toBeNull();
    const w = Number(vbMatch![1]);
    const h = Number(vbMatch![2]);
    expect(Math.abs(w / h - 1)).toBeLessThan(0.5);
  });

  it('provides matching rig parts, SWF arrow frame 99, and mounted weapon clips', () => {
    const rigData = JSON.parse(fs.readFileSync(publicFile('assets/rig_data.json'), 'utf-8')) as {
      animations: Record<string, unknown[][]>;
      parts: Record<string, Record<string, [number, number, number, number]>>;
    };

    // Exact SWF UnitView::ARROW_FRAME = 100 (1-based) -> 0-based frame 99
    const arrowMeta = rigData.parts.ASSET_WEAPON?.['99'];
    expect(arrowMeta).toBeDefined();
    expect(arrowMeta![2]).toBeLessThan(15);
    expect(arrowMeta![3]).toBeLessThan(30);
    expect(fs.existsSync(publicFile(rigPartUrl('ASSET_WEAPON', 99)))).toBe(true);

    const requiredBoot = buildRequiredRigSvgList();
    expect(requiredBoot.find((e) => e.key === 'vec_proj_arrow')?.url).toBe('assets/rig_parts/ASSET_WEAPON/f099.svg');

    for (const clip of ['idle_bow_horse', 'attack_bow_horse', 'idle_bow_boar', 'attack_bow_boar']) {
      expect(rigData.animations[clip]?.length ?? 0).toBeGreaterThan(0);
    }

    for (const item of ALL_EQUIPMENT) {
      if (item.weaponKind === 'artillery') continue;
      const vf = item.visualFrame ?? 2;
      if (item.slot === 'creature') {
        expect(rigData.parts.ASSET_BODY?.[String(vf)], `Missing ASSET_BODY for ${item.id}`).toBeDefined();
      } else if (item.slot === 'weapon') {
        const partSlot = item.weaponKind === 'bow' ? 'ASSET_SHIELD' : 'ASSET_WEAPON';
        expect(rigData.parts[partSlot]?.[String(vf)], `Missing ${partSlot} for ${item.id}`).toBeDefined();
      } else if (item.slot === 'shield') {
        expect(rigData.parts.ASSET_SHIELD?.[String(vf)], `Missing ASSET_SHIELD for ${item.id}`).toBeDefined();
      } else if (item.mountVisual === 'horse') {
        expect(rigData.parts.ASSET_HORSE_BODY?.[String(vf)], `Missing ASSET_HORSE_BODY for ${item.id}`).toBeDefined();
      } else if (item.mountVisual === 'boar') {
        expect(rigData.parts.ASSET_ANIMAL_BODY?.[String(vf)], `Missing ASSET_ANIMAL_BODY for ${item.id}`).toBeDefined();
      }
    }

    for (const vec of Object.values(ARTILLERY_VEC_MAP)) {
      const p = publicFile(vec.url);
      expect(fs.existsSync(p), `Missing artillery vector ${vec.url}`).toBe(true);
      expect(countBrokenFillSubpaths(fs.readFileSync(p, 'utf-8'))).toBe(0);
    }
  });

  it('preloads all 344 item icons at boot and removes circle placeholders from EquipmentIcon', () => {
    const icons = buildAllItemIconSvgList();
    expect(icons.length).toBe(344);
    for (const entry of icons) {
      expect(fs.existsSync(publicFile(entry.url)), `Missing preloaded icon ${entry.url}`).toBe(true);
    }
    const eqIconSrc = fs.readFileSync(`${process.cwd()}/src/rendering/EquipmentIcon.ts`, 'utf-8');
    expect(eqIconSrc).not.toContain('.circle(');
  });
});
