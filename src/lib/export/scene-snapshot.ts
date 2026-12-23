import type { Camera, Scene, WebGLRenderer } from 'three';
export interface SnapshotRenderer {
  gl: Pick<WebGLRenderer, 'getContext' | 'render' | 'domElement'>;
  scene: Scene;
  camera: Camera;
}
/** Render and copy in one synchronous task, before WebGL discards its default drawing buffer. */
export function captureScene(
  current: SnapshotRenderer | null,
): HTMLCanvasElement {
  if (!current || current.gl.getContext().isContextLost())
    throw new Error('The 3D view is unavailable. Retry 3D before exporting.');
  current.gl.render(current.scene, current.camera);
  const copy = document.createElement('canvas');
  copy.width = current.gl.domElement.width;
  copy.height = current.gl.domElement.height;
  const context = copy.getContext('2d');
  if (!context) throw new Error('Snapshot export is unavailable.');
  context.drawImage(current.gl.domElement, 0, 0);
  return copy;
}
