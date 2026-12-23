import { useCallback, useState } from 'react';
import { fitView, type Dimensions, type Viewport } from '@/lib/floor-plan';
/** Framing stays out of the document; automatic fitting yields to intentional pan/zoom. */
export function useEditorViewport(room: Dimensions) {
  const [size, setSize] = useState({ width: 800, height: 700 });
  const [manualView, setManualView] = useState(() => fitView(room, 800, 700));
  const [autoFit, setAutoFit] = useState(true);
  const setView = useCallback((next: Viewport) => {
    setAutoFit(false);
    setManualView(next);
  }, []);
  const onSize = useCallback((next: { width: number; height: number }) => {
    setSize((previous) =>
      previous.width === next.width && previous.height === next.height
        ? previous
        : next,
    );
  }, []);
  return {
    size,
    view: autoFit ? fitView(room, size.width, size.height) : manualView,
    autoFit,
    setAutoFit,
    setView,
    onSize,
  };
}
