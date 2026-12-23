import { expect, it } from 'vitest';
import { editorCanvasSize } from './editor-viewport';
import { fitView, worldToScreen } from './floor-plan';
it('uses viewport height for a larger canvas without growing beyond practical limits', () => {
  expect(editorCanvasSize(1200, 1080)).toEqual({ width: 1200, height: 850 });
  expect(editorCanvasSize(1200, 3000).height).toBe(960);
  expect(editorCanvasSize(380, 844)).toEqual({ width: 380, height: 540 });
  expect(editorCanvasSize(0, 0)).toEqual({ width: 160, height: 460 });
});
it('fits a 100 metre room even on a narrow canvas with intact metre-to-pixel proportions', () => {
  const room = { widthM: 100, lengthM: 100 };
  const size = editorCanvasSize(240, 700);
  const view = fitView(room, size.width, size.height);
  const top = worldToScreen({ x: 0, y: 0 }, view),
    bottom = worldToScreen({ x: 100, y: 100 }, view);
  expect(top.x).toBeGreaterThanOrEqual(49);
  expect(bottom.x).toBeLessThanOrEqual(size.width - 49);
  expect(top.y).toBeGreaterThan(0);
  expect(bottom.y).toBeLessThan(size.height);
  expect(bottom.x - top.x).toBeCloseTo(bottom.y - top.y);
});
