import Phaser from 'phaser';
import {
  attachResponsiveViewport,
  computePhysicalViewport,
  installHiDpiTextFactory,
} from './rendering/ViewportManager';
import { ArmyFormationScene } from './scenes/ArmyFormationScene';
import { BattleFieldScene } from './scenes/BattleFieldScene';
import { BattleSelectionScene } from './scenes/BattleSelectionScene';
import { BoosterShopScene } from './scenes/BoosterShopScene';
import { BootScene } from './scenes/BootScene';
import { CampaignScene } from './scenes/CampaignScene';
import { CollectionScene } from './scenes/CollectionScene';
import { EndActScene } from './scenes/EndActScene';
import { FlagScene } from './scenes/FlagScene';
import { StoryScene } from './scenes/StoryScene';
import { SurvivalSelectScene } from './scenes/SurvivalSelectScene';
import { TitleScene } from './scenes/TitleScene';
import { UnitCreationScene } from './scenes/UnitCreationScene';

installHiDpiTextFactory();
const initVp = computePhysicalViewport();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: initVp.physW,
  height: initVp.physH,
  backgroundColor: '#120e0c',
  render: {
    antialias: true,
    antialiasGL: true,
    roundPixels: false,
    powerPreference: 'high-performance',
  },
  scale: {
    mode: Phaser.Scale.NONE,
  },
  scene: [
    BootScene,
    TitleScene,
    CampaignScene,
    StoryScene,
    EndActScene,
    ArmyFormationScene,
    UnitCreationScene,
    FlagScene,
    CollectionScene,
    BoosterShopScene,
    SurvivalSelectScene,
    BattleSelectionScene,
    BattleFieldScene,
  ],
};

const game = new Phaser.Game(config);
attachResponsiveViewport(game);
