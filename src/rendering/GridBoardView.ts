import Phaser from 'phaser';
import type { ActStageDef } from '../shared/types';
import { initialSquadPosition } from '../simulation/squads/BattleSquadSim';
import {
  CASE_H,
  CASE_W,
  GRID_COLS,
  GRID_ORIGIN_X,
  GRID_ORIGIN_Y,
  GRID_ROWS,
} from '../simulation/units/GridActor';
import { STAGE_THEME_BG_KEY, SWF_BACKGROUNDS, UI_FONT } from './SwfAssetCatalog';
import { drawFullBleedBackground } from './ViewportManager';

export const WORLD_WIDTH = 800;

export class GridBoardView {
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, stage: ActStageDef) {
    this.scene = scene;
    this.drawSwfBackdropAndGrid(stage);
  }

  private drawSwfBackdropAndGrid(stage: ActStageDef): void {
    const preferred = stage.bgKey && stage.bgKey in SWF_BACKGROUNDS ? stage.bgKey : STAGE_THEME_BG_KEY[stage.theme];
    drawFullBleedBackground(this.scene, preferred, 0x1b1611, 0.04);

    const g = this.scene.add.graphics().setDepth(2);
    const gridW = GRID_COLS * CASE_W;
    const gridH = GRID_ROWS * CASE_H;

    for (let sq = 0; sq < 5; sq += 1) {
      const pPos = initialSquadPosition('player', sq);
      const px = GRID_ORIGIN_X + pPos * CASE_W;
      g.fillStyle(0x1f5bbf, 0.14);
      g.fillRect(px, GRID_ORIGIN_Y, 3 * CASE_W, gridH);
      g.lineStyle(1, 0x99ccff, 0.36);
      g.strokeRect(px, GRID_ORIGIN_Y, 3 * CASE_W, gridH);

      const sqLabelX = px + 1.5 * CASE_W;
      const sqLabelY = GRID_ORIGIN_Y - 14;
      g.fillStyle(0x16110e, 0.72);
      g.fillRoundedRect(sqLabelX - 16, sqLabelY - 8, 32, 15, 4);
      this.scene.add
        .text(sqLabelX, sqLabelY, `SQ${sq + 1}`, {
          fontFamily: UI_FONT,
          fontSize: '9.5px',
          fontStyle: 'bold',
          color: '#e8f3ff',
          stroke: '#0d0805',
          strokeThickness: 2,
        })
        .setOrigin(0.5)
        .setDepth(5);

      const ePos = initialSquadPosition('enemy', sq);
      const ex = GRID_ORIGIN_X + ePos * CASE_W;
      g.fillStyle(0xc42d27, 0.14);
      g.fillRect(ex, GRID_ORIGIN_Y, 3 * CASE_W, gridH);
      g.lineStyle(1, 0xffa399, 0.32);
      g.strokeRect(ex, GRID_ORIGIN_Y, 3 * CASE_W, gridH);
    }

    g.lineStyle(1, 0xfff3d9, 0.14);
    for (let c = 0; c <= GRID_COLS; c += 1) {
      const gx = GRID_ORIGIN_X + c * CASE_W;
      g.lineBetween(gx, GRID_ORIGIN_Y, gx, GRID_ORIGIN_Y + gridH);
    }
    for (let r = 0; r <= GRID_ROWS; r += 1) {
      const gy = GRID_ORIGIN_Y + r * CASE_H;
      g.lineBetween(GRID_ORIGIN_X, gy, GRID_ORIGIN_X + gridW, gy);
    }

    g.lineStyle(1.5, 0xd4ad5e, 0.65);
    g.strokeRect(GRID_ORIGIN_X, GRID_ORIGIN_Y, gridW, gridH);
  }

  public panBy(_dx: number): void {
    // Full-screen single-stage 46x6 view needs no horizontal camera scroll
  }

  public updateCamera(_dt: number, _focusX: number): void {
    // Camera centered via ViewportManager
  }
}
