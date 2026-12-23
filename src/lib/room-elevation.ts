export const DEFAULT_ROOM_HEIGHT_M = 2.7;
export function roomHeight(room: { heightM?: number }): number {
  return room.heightM ?? DEFAULT_ROOM_HEIGHT_M;
}
export function validRoomHeight(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 2 &&
    value <= 6
  );
}
export function openingElevation(
  height: number,
  opening: { kind: 'door' | 'window'; heightM?: number; sillHeightM?: number },
): { bottomM: number; heightM: number; topM: number } {
  const bottomM =
    opening.kind === 'door'
      ? 0
      : (opening.sillHeightM ?? Math.min(0.9, height * 0.35));
  const heightM =
    opening.heightM ??
    Math.min(opening.kind === 'door' ? 2.1 : 1.2, height - bottomM - 0.1);
  return { bottomM, heightM, topM: bottomM + heightM };
}
