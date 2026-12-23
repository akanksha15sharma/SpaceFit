import { expect, it } from 'vitest';
import { planError } from '@/lib/floor-plan';
import { furnitureCatalog } from '@/lib/furniture';
import { createPreviewRoom } from './demo-room';
it('creates valid deterministic rooms for every preview mode without mutating catalog definitions', () => {
  const catalog = structuredClone(furnitureCatalog);
  for (const kind of ['living', 'bedroom', 'office'] as const)
    for (const layout of ['open', 'cozy'] as const)
      for (const rotated of [false, true]) {
        const room = createPreviewRoom(kind, layout, rotated);
        expect(planError(room, room.layout)).toBeNull();
        expect(createPreviewRoom(kind, layout, rotated)).toEqual(room);
        expect(
          room.layout?.furniture?.find((item) => item.id === 'demo-main')
            ?.rotationDeg,
        ).toBe(rotated ? 90 : 0);
      }
  expect(furnitureCatalog).toEqual(catalog);
});
