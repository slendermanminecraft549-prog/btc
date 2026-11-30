/**
 * Enemy point cap per floor:
 * - Floor 1: 100
 * - Floor 10: 1000
 * - Floor 11+: 1100, 1200, ... (uncapped: floor * 100)
 */
export function getTowerFloorPointCap(floor: number): number {
  const safeFloor = Math.max(1, Math.floor(floor));
  return safeFloor * 100;
}
