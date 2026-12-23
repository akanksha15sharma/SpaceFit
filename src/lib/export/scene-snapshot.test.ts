import { afterEach, expect, it, vi } from 'vitest';
import { captureScene, type SnapshotRenderer } from './scene-snapshot';
afterEach(() => vi.restoreAllMocks());
it('renders and synchronously copies the current camera at the renderer resolution', () => {
  const calls: string[] = [];
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 600;
  const drawImage = vi.fn(() => calls.push('copy'));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage,
  } as unknown as CanvasRenderingContext2D);
  const current = {
    gl: {
      getContext: () => ({ isContextLost: () => false }),
      render: vi.fn(() => calls.push('render')),
      domElement: canvas,
    },
    scene: {},
    camera: {},
  } as unknown as SnapshotRenderer;
  const captured = captureScene(current);
  expect(calls).toEqual(['render', 'copy']);
  expect(current.gl.render).toHaveBeenCalledWith(current.scene, current.camera);
  expect(captured.width).toBe(900);
  expect(captured.height).toBe(600);
  expect(drawImage).toHaveBeenCalledWith(canvas, 0, 0);
});
it('rejects missing or lost WebGL contexts before attempting a snapshot', () => {
  expect(() => captureScene(null)).toThrow(/unavailable/);
  const render = vi.fn();
  const lost = {
    gl: { getContext: () => ({ isContextLost: () => true }), render },
  } as unknown as SnapshotRenderer;
  expect(() => captureScene(lost)).toThrow(/Retry 3D/);
  expect(render).not.toHaveBeenCalled();
});
