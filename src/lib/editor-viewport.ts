/** Canvas pixels are presentation state; room coordinates remain in metres. */
export function editorCanvasSize(
  availableWidth: number,
  viewportHeight: number,
) {
  const width = Math.max(160, Math.round(availableWidth));
  const height =
    width < 700
      ? Math.min(660, Math.max(460, Math.round(viewportHeight * 0.64)))
      : Math.min(960, Math.max(560, Math.round(viewportHeight - 230)));
  return { width, height };
}
