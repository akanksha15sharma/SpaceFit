import { useCallback, useEffect, useRef, useState } from 'react';
import type { EditCommand } from '@/lib/floor-plan';
/** Pointer events can exceed display refresh rate; preview never enters document history. */
export function useEditPreview() {
  const [command, setCommand] = useState<EditCommand | null>(null);
  const pending = useRef<EditCommand | null>(null);
  const frame = useRef<number | null>(null);
  const preview = useCallback((next: EditCommand | null) => {
    pending.current = next;
    if (next === null) {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      setCommand(null);
      return;
    }
    if (frame.current === null)
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        setCommand(pending.current);
      });
  }, []);
  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );
  return { command, preview };
}
