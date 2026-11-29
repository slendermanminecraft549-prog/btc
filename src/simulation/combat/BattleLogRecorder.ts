import type { BattleEvent } from '../../shared/events';
import type { RoundSnapshot } from '../../shared/snapshotTypes';
import type { DamageType, Team, UnitLoadout } from '../../shared/types';

export type BattleLogCategory = 'system' | 'skill' | 'death' | 'damage';
export type BattleLogFilter = 'all' | BattleLogCategory;

export interface BattleLogEntry {
  seq: number;
  timeSec: number;
  category: BattleLogCategory;
  kind: 'battle_start' | 'wave_start' | 'spell_cast' | 'unit_raise' | 'actor_die' | 'damage' | 'recover' | 'battle_end';
  team?: Team;
  loadout?: UnitLoadout;
  amount?: number;
  damageType?: DamageType;
  isSpecial?: boolean;
  label?: string;
  raiseKind?: 'undead' | 'demon_warrior' | 'immortal_warrior';
  wave?: number;
  outcome?: 'victory' | 'defeat' | 'draw';
}

const MAX_LOG_ENTRIES = 300;

/** Records structured, UI-agnostic battle log entries from simulation events and snapshots. */
export class BattleLogRecorder {
  private entries: BattleLogEntry[] = [];
  private actorMeta = new Map<string, { team: Team; loadout: UnitLoadout }>();
  private nextSeq = 1;
  private started = false;
  private ended = false;

  public clear(): void {
    this.entries = [];
    this.actorMeta.clear();
    this.nextSeq = 1;
    this.started = false;
    this.ended = false;
  }

  public ingest(events: readonly BattleEvent[], snap: RoundSnapshot): void {
    for (const actor of snap.actors) {
      this.actorMeta.set(actor.id, { team: actor.team, loadout: actor.loadout });
    }

    if (!this.started && snap.phase === 'running') {
      this.started = true;
      this.push({
        timeSec: snap.elapsedSec,
        category: 'system',
        kind: 'battle_start',
      });
    }

    for (const ev of events) {
      this.recordEvent(ev, snap.elapsedSec);
    }

    if (!this.ended && (snap.phase === 'victory' || snap.phase === 'defeat' || snap.phase === 'draw')) {
      this.ended = true;
      this.push({
        timeSec: snap.elapsedSec,
        category: 'system',
        kind: 'battle_end',
        outcome: snap.phase,
      });
    }
  }

  public getEntries(filter: BattleLogFilter = 'all'): readonly BattleLogEntry[] {
    if (filter === 'all') return this.entries;
    return this.entries.filter((e) => e.category === filter);
  }

  private recordEvent(ev: BattleEvent, timeSec: number): void {
    switch (ev.type) {
      case 'wave_start':
        this.push({ timeSec, category: 'system', kind: 'wave_start', wave: ev.wave });
        return;
      case 'spell_cast': {
        const meta = this.actorMeta.get(ev.casterId);
        this.push({
          timeSec,
          category: 'skill',
          kind: 'spell_cast',
          team: ev.team,
          loadout: meta?.loadout,
          label: ev.label,
          damageType: ev.damageType,
        });
        return;
      }
      case 'unit_raise': {
        const meta = this.actorMeta.get(ev.actorId);
        this.push({
          timeSec,
          category: 'skill',
          kind: 'unit_raise',
          team: ev.team,
          raiseKind: ev.kind,
          loadout: meta?.loadout,
        });
        return;
      }
      case 'actor_die': {
        const meta = this.actorMeta.get(ev.actorId);
        this.push({
          timeSec,
          category: 'death',
          kind: 'actor_die',
          team: ev.team,
          loadout: ev.loadout ?? meta?.loadout,
        });
        return;
      }
      case 'def_damage': {
        if (ev.amount <= 0) return;
        const meta = this.actorMeta.get(ev.actorId);
        this.push({
          timeSec,
          category: 'damage',
          kind: 'damage',
          team: meta?.team,
          loadout: meta?.loadout,
          amount: Math.round(ev.amount),
          damageType: ev.damageType,
          isSpecial: ev.isSpecial,
        });
        return;
      }
      case 'def_recover': {
        if (ev.amount <= 0) return;
        const meta = this.actorMeta.get(ev.actorId);
        this.push({
          timeSec,
          category: 'damage',
          kind: 'recover',
          team: meta?.team,
          loadout: meta?.loadout,
          amount: Math.round(ev.amount),
        });
        return;
      }
      case 'battle_end':
        if (!this.ended) {
          this.ended = true;
          this.push({ timeSec, category: 'system', kind: 'battle_end', outcome: ev.outcome });
        }
        return;
      default:
        return;
    }
  }

  private push(entry: Omit<BattleLogEntry, 'seq'>): void {
    this.entries.push({ ...entry, seq: this.nextSeq++ });
    if (this.entries.length > MAX_LOG_ENTRIES) {
      this.entries.splice(0, this.entries.length - MAX_LOG_ENTRIES);
    }
  }
}
