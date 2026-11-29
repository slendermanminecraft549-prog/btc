import Phaser from 'phaser';

export function drawSpeakerIcon(
  scene: Phaser.Scene,
  x: number,
  y: number,
  isOn: boolean,
  color = 0xe6d8be,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  redrawSpeakerIcon(g, isOn, color);
  return g;
}

export function redrawSpeakerIcon(
  g: Phaser.GameObjects.Graphics,
  isOn: boolean,
  color = 0xe6d8be,
): void {
  g.clear();
  const c = isOn ? color : 0x8e867c;
  g.fillStyle(c, 1);
  // Speaker body + cone
  g.fillRect(-6, -2.5, 3, 5);
  g.fillTriangle(-3, -2.5, 2, -6, 2, 6);
  g.fillTriangle(-3, -2.5, -3, 2.5, 2, 6);

  if (isOn) {
    g.lineStyle(1.4, c, 0.95);
    g.beginPath();
    g.arc(2.5, 0, 3.2, -0.8, 0.8);
    g.strokePath();
    g.beginPath();
    g.arc(2.5, 0, 5.5, -0.75, 0.75);
    g.strokePath();
  } else {
    g.lineStyle(1.8, 0xe06055, 1);
    g.lineBetween(-6, 5.5, 6.5, -5.5);
  }
}

export function drawFullscreenIcon(
  scene: Phaser.Scene,
  x: number,
  y: number,
  color = 0xe6d8be,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  g.lineStyle(1.6, color, 1);
  const s = 5;
  const b = 3;
  // Top-left
  g.lineBetween(-s, -s + b, -s, -s);
  g.lineBetween(-s, -s, -s + b, -s);
  // Top-right
  g.lineBetween(s - b, -s, s, -s);
  g.lineBetween(s, -s, s, -s + b);
  // Bottom-left
  g.lineBetween(-s, s - b, -s, s);
  g.lineBetween(-s, s, -s + b, s);
  // Bottom-right
  g.lineBetween(s - b, s, s, s);
  g.lineBetween(s, s - b, s, s);
  return g;
}

export function drawLockIcon(
  scene: Phaser.Scene,
  x: number,
  y: number,
  color = 0xb59b72,
  scale = 1,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  g.setScale(scale);
  // Shackle
  g.lineStyle(1.6, color, 1);
  g.beginPath();
  g.arc(0, -2.2, 3.2, Math.PI, 0, false);
  g.strokePath();
  // Body
  g.fillStyle(color, 1);
  g.fillRoundedRect(-4.5, -1.5, 9, 7, 1.5);
  // Keyhole
  g.fillStyle(0x1b1510, 1);
  g.fillCircle(0, 1.4, 1.1);
  g.fillRect(-0.6, 1.8, 1.2, 2.1);
  return g;
}
