import Phaser from 'phaser';
import { getEquipment } from '../data/itemsExtra.data';
import { t } from '../i18n';
import { getItemName } from '../i18n/itemFormatter';
import type { UnitLoadout } from '../shared/types';
import type { BattleLogEntry, BattleLogFilter, BattleLogRecorder } from '../simulation/combat/BattleLogRecorder';
import { createMedievalButton, drawParchmentPanel, type MedievalBtn } from './MedievalUi';
import { UI_FONT } from './SwfAssetCatalog';
import { fitTextToWidth, UI_THEME } from './UiTheme';
import { computePhysicalViewport } from './ViewportManager';

const PAGE_SIZE = 13;

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function resolveUnitName(loadout?: UnitLoadout): string {
  if (!loadout) return t('battle.logUnknownUnit');
  const def = getEquipment(loadout.creatureId);
  return def ? getItemName(def) : loadout.creatureId;
}

function teamLabel(team?: 'player' | 'enemy'): string {
  if (team === 'player') return t('battle.logTeamAlly');
  if (team === 'enemy') return t('battle.logTeamEnemy');
  return '';
}

function formatEntry(entry: BattleLogEntry): { text: string; color: string } {
  const ts = `[${formatTime(entry.timeSec)}]`;
  const side = teamLabel(entry.team);
  const unit = resolveUnitName(entry.loadout);

  switch (entry.kind) {
    case 'battle_start':
      return { text: `${ts} ${t('battle.logStart')}`, color: '#ffdf6b' };
    case 'wave_start':
      return { text: `${ts} ${t('battle.logWave', { wave: entry.wave ?? 1 })}`, color: '#ffdf6b' };
    case 'battle_end': {
      const resKey = entry.outcome === 'victory' ? 'battle.victory' : entry.outcome === 'draw' ? 'battle.draw' : 'battle.defeat';
      return { text: `${ts} ${t('battle.logEnd', { result: t(resKey) })}`, color: entry.outcome === 'victory' ? '#a8f5b8' : '#f26a5e' };
    }
    case 'spell_cast':
      return {
        text: `${ts} [${side}] ${t('battle.logSpell', { unit, spell: entry.label || 'Skill' })}`,
        color: entry.team === 'player' ? '#9fd3ff' : '#ffb0a8',
      };
    case 'unit_raise':
      return {
        text: `${ts} [${side}] ${t('battle.logRaise', { unit, kind: entry.raiseKind ?? 'unit' })}`,
        color: '#d8b4ff',
      };
    case 'actor_die':
      return {
        text: `${ts} [${side}] ${t('battle.logDie', { unit })}`,
        color: entry.team === 'player' ? '#ff9b9b' : '#c9f2a8',
      };
    case 'damage':
      return {
        text: `${ts} [${side}] ${t('battle.logDamage', { unit, amount: entry.amount ?? 0 })}`,
        color: entry.team === 'player' ? '#f5b79c' : '#d8e3f0',
      };
    case 'recover':
      return {
        text: `${ts} [${side}] ${t('battle.logRecover', { unit, amount: entry.amount ?? 0 })}`,
        color: '#9bf0b0',
      };
  }
}

export function openBattleLogModal(
  scene: Phaser.Scene,
  recorder: BattleLogRecorder,
  onClose?: () => void,
): Phaser.GameObjects.Container {
  const vp = computePhysicalViewport();
  const modal = scene.add.container(0, 0).setDepth(880);
  const backdrop = scene.add.rectangle(400, 300, vp.worldW + 24, vp.worldH + 24, 0x070606, 0.72).setInteractive();
  const panel = drawParchmentPanel(scene, 400, 300, 660, 464, 0x1c1411, 0xb0884a, 0.98);
  const title = scene.add
    .text(400, 94, t('battle.logTitle'), {
      fontFamily: UI_FONT,
      fontSize: '20px',
      fontStyle: 'bold',
      color: UI_THEME.goldText,
    })
    .setOrigin(0.5);

  const listBox = drawParchmentPanel(scene, 400, 308, 616, 296, 0x130e0c, 0x7a6239, 0.96);
  modal.add([backdrop, panel, title, listBox]);

  let currentFilter: BattleLogFilter = 'all';
  let page = 0;

  const filterDefs: { id: BattleLogFilter; label: string; x: number }[] = [
    { id: 'all', label: t('battle.logFilterAll'), x: 168 },
    { id: 'skill', label: t('battle.logFilterSkill'), x: 320 },
    { id: 'death', label: t('battle.logFilterDeath'), x: 472 },
    { id: 'damage', label: t('battle.logFilterDamage'), x: 624 },
  ];

  const filterBtns = new Map<BattleLogFilter, MedievalBtn>();
  const rowTexts: Phaser.GameObjects.Text[] = [];
  for (let i = 0; i < PAGE_SIZE; i++) {
    const row = scene.add.text(108, 174 + i * 21, '', {
      fontFamily: UI_FONT,
      fontSize: '12px',
      color: '#efe3ce',
    });
    modal.add(row);
    rowTexts.push(row);
  }

  const emptyText = scene.add
    .text(400, 308, t('battle.logEmpty'), {
      fontFamily: UI_FONT,
      fontSize: '13px',
      color: UI_THEME.textMuted,
    })
    .setOrigin(0.5);
  const pageText = scene.add
    .text(244, 488, '', {
      fontFamily: UI_FONT,
      fontSize: '12px',
      color: UI_THEME.textPrimary,
    })
    .setOrigin(0.5);
  modal.add([emptyText, pageText]);

  const prevBtn = createMedievalButton(scene, 146, 488, 72, 30, '◀', () => {
    if (page > 0) {
      page--;
      renderList();
    }
  }, { variant: 'secondary', fontSize: '12px' });
  const nextBtn = createMedievalButton(scene, 342, 488, 72, 30, '▶', () => {
    page++;
    renderList();
  }, { variant: 'secondary', fontSize: '12px' });
  modal.add([prevBtn.container, nextBtn.container]);

  const renderList = (): void => {
    for (const [id, btn] of filterBtns) btn.setActive(id === currentFilter);
    const all = recorder.getEntries(currentFilter);
    const totalPages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
    page = Math.max(0, Math.min(page, totalPages - 1));

    const start = page * PAGE_SIZE;
    const reversed = all.slice().reverse().slice(start, start + PAGE_SIZE);
    emptyText.setVisible(reversed.length === 0);

    for (let i = 0; i < PAGE_SIZE; i++) {
      const entry = reversed[i];
      const row = rowTexts[i];
      if (!entry) {
        row.setText('');
        continue;
      }
      const formatted = formatEntry(entry);
      row.setColor(formatted.color);
      row.setText(formatted.text);
      fitTextToWidth(row, 584);
    }

    pageText.setText(t('battle.logPage', { cur: page + 1, max: totalPages, total: all.length }));
    prevBtn.setEnabled(page > 0);
    nextBtn.setEnabled(page < totalPages - 1);
  };

  for (const f of filterDefs) {
    const btn = createMedievalButton(scene, f.x, 134, 144, 28, f.label, () => {
      currentFilter = f.id;
      page = 0;
      renderList();
    }, { variant: 'tab', fontSize: '11.5px' });
    filterBtns.set(f.id, btn);
    modal.add(btn.container);
  }

  const closeModal = (): void => {
    scene.input.off('wheel', onWheel);
    modal.destroy(true);
    onClose?.();
  };

  const onWheel = (_p: Phaser.Input.Pointer, _objs: unknown[], _dx: number, dy: number): void => {
    if (dy > 0) page++;
    else if (dy < 0 && page > 0) page--;
    renderList();
  };
  scene.input.on('wheel', onWheel);

  const closeBtn = createMedievalButton(scene, 616, 488, 150, 34, t('unitinfo.close'), closeModal, {
    variant: 'primary',
    fontSize: '13px',
  });
  modal.add(closeBtn.container);

  renderList();
  return modal;
}
