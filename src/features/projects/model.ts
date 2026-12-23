import { validRoomHeight } from '@/lib/room-elevation';
import { planError, type FloorPlan } from '@/lib/floor-plan';
export type Unit = 'm' | 'ft';
export type RoomKind = 'living' | 'bedroom' | 'office' | 'custom';
export interface Room {
  id: string;
  name: string;
  kind: RoomKind;
  widthM: number;
  lengthM: number;
  heightM?: number;
  layout?: FloorPlan;
}
export interface Project {
  id: string;
  schemaVersion: 1;
  revision: number;
  name: string;
  unit: Unit;
  rooms: Room[];
  createdAt: string;
  updatedAt: string;
}
export const templates: Record<
  RoomKind,
  { label: string; widthM: number; lengthM: number }
> = {
  living: { label: 'Living room', widthM: 5.4, lengthM: 4.2 },
  bedroom: { label: 'Bedroom', widthM: 4.2, lengthM: 3.6 },
  office: { label: 'Home office', widthM: 3.6, lengthM: 3.2 },
  custom: { label: 'Custom room', widthM: 4, lengthM: 4 },
};
export function toMeters(value: number, unit: Unit) {
  return unit === 'ft' ? value * 0.3048 : value;
}
export function fromMeters(value: number, unit: Unit) {
  return unit === 'ft' ? value / 0.3048 : value;
}
export function formatLength(value: number, unit: Unit) {
  return `${fromMeters(value, unit).toFixed(2)} ${unit}`;
}
export function validName(name: string) {
  return name.trim().length > 0 && name.length <= 80;
}
export function validDimension(value: number) {
  return Number.isFinite(value) && value >= 0.5 && value <= 100;
}
export function makeRoom(
  name: string,
  kind: RoomKind,
  width: number,
  length: number,
  unit: Unit,
): Room {
  const widthM = toMeters(width, unit);
  const lengthM = toMeters(length, unit);
  if (!validName(name))
    throw new Error('Use a room name between 1 and 80 characters.');
  if (!validDimension(widthM) || !validDimension(lengthM))
    throw new Error(
      'Each dimension must be between 0.5 and 100 metres (1.65–328.08 feet).',
    );
  return { id: crypto.randomUUID(), name: name.trim(), kind, widthM, lengthM };
}
export function makeProject(name: string, unit: Unit, room: Room): Project {
  if (!validName(name))
    throw new Error('Use a project name between 1 and 80 characters.');
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    schemaVersion: 1,
    revision: 0,
    name: name.trim(),
    unit,
    rooms: [room],
    createdAt: now,
    updatedAt: now,
  };
}
export function duplicateProject(project: Project): Project {
  const now = new Date().toISOString();
  return {
    ...project,
    id: crypto.randomUUID(),
    revision: 0,
    name: `${project.name.slice(0, 73)} (copy)`,
    rooms: project.rooms.map((room) => ({
      ...structuredClone(room),
      id: crypto.randomUUID(),
    })),
    createdAt: now,
    updatedAt: now,
  };
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
export function isProject(value: unknown): value is Project {
  if (!isRecord(value)) return false;
  const roomIds = new Set<unknown>();
  return (
    typeof value.id === 'string' &&
    validName(value.id) &&
    value.schemaVersion === 1 &&
    typeof value.revision === 'number' &&
    Number.isSafeInteger(value.revision) &&
    value.revision >= 0 &&
    typeof value.name === 'string' &&
    validName(value.name) &&
    (value.unit === 'm' || value.unit === 'ft') &&
    typeof value.createdAt === 'string' &&
    Number.isFinite(Date.parse(value.createdAt)) &&
    typeof value.updatedAt === 'string' &&
    Number.isFinite(Date.parse(value.updatedAt)) &&
    Array.isArray(value.rooms) &&
    value.rooms.every((room: unknown) => {
      if (!isRecord(room) || roomIds.has(room.id)) return false;
      roomIds.add(room.id);
      return (
        typeof room.id === 'string' &&
        validName(room.id) &&
        typeof room.name === 'string' &&
        validName(room.name) &&
        typeof room.kind === 'string' &&
        Object.hasOwn(templates, room.kind) &&
        typeof room.widthM === 'number' &&
        validDimension(room.widthM) &&
        typeof room.lengthM === 'number' &&
        validDimension(room.lengthM) &&
        (room.heightM === undefined || validRoomHeight(room.heightM)) &&
        (room.layout === undefined ||
          planError(
            {
              widthM: room.widthM,
              lengthM: room.lengthM,
              ...(typeof room.heightM === 'number'
                ? { heightM: room.heightM }
                : {}),
            },
            room.layout,
          ) === null)
      );
    })
  );
}
