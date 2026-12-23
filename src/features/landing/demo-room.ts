import type { Room } from '@/features/projects/model';
import { templates } from '@/features/projects/model';
import { emptyPlan } from '@/lib/floor-plan';
import {
  furnitureCatalog,
  positionFurniture,
  type FurnitureItem,
} from '@/lib/furniture';
export type PreviewRoomKind = 'living' | 'bedroom' | 'office';
/** Deterministic demonstration data, never sent to the project repository. */
export function createPreviewRoom(
  kind: PreviewRoomKind,
  layout: 'open' | 'cozy',
  rotated: boolean,
): Room {
  const template = templates[kind];
  const room: Room = {
    id: `preview-${kind}`,
    name: template.label,
    kind,
    widthM: template.widthM,
    lengthM: template.lengthM,
    heightM: 2.7,
  };
  const piece = (
    catalogId: string,
    id: string,
    x: number,
    y: number,
    rotationDeg = 0,
  ): FurnitureItem => {
    const entry = furnitureCatalog.find((item) => item.id === catalogId)!;
    return positionFurniture(
      {
        id,
        catalogId,
        name: entry.name,
        kind: entry.kind,
        widthM: entry.widthM,
        depthM: entry.depthM,
        heightM: entry.heightM,
        color: entry.color,
        rotationDeg,
        xM: 0,
        yM: 0,
      },
      { x, y },
      room,
    );
  };
  const mainId =
    kind === 'bedroom'
      ? 'queen-bed'
      : kind === 'office'
        ? 'writing-desk'
        : 'sofa-three';
  const main = piece(
    mainId,
    'demo-main',
    room.widthM * (layout === 'cozy' ? 0.65 : 0.5),
    room.lengthM * (layout === 'cozy' ? 0.58 : 0.38),
    rotated ? 90 : 0,
  );
  const rug = {
    ...piece('rug', 'demo-rug', room.widthM / 2, room.lengthM / 2),
    widthM: Math.min(2.4, room.widthM - 0.6),
    depthM: Math.min(2.5, room.lengthM - 0.6),
  };
  return {
    ...room,
    layout: {
      ...emptyPlan(),
      openings: [
        {
          id: 'demo-entry',
          wallId: 'west',
          kind: 'door',
          offsetM: 0.45,
          widthM: 0.9,
          hinge: 'start',
        },
        {
          id: 'demo-window',
          wallId: 'north',
          kind: 'window',
          offsetM: room.widthM * 0.35,
          widthM: 1.4,
          hinge: 'start',
        },
      ],
      furniture: [
        rug,
        main,
        piece('plant', 'demo-plant', room.widthM - 0.5, room.lengthM - 0.5),
      ],
    },
  };
}
