import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { fitView } from '@/lib/floor-plan';
import { useEditorViewport } from './use-editor-viewport';
it('fits resized canvases and room dimensions until the user chooses a manual view', () => {
  const room = { widthM: 6, lengthM: 4 };
  const initial = structuredClone(room);
  const { result, rerender } = renderHook((props) => useEditorViewport(props), {
    initialProps: room,
  });
  expect(result.current.view).toEqual(fitView(room, 800, 700));
  act(() => result.current.onSize({ width: 1200, height: 800 }));
  expect(result.current.view).toEqual(fitView(room, 1200, 800));
  rerender({ widthM: 12, lengthM: 8 });
  expect(result.current.view).toEqual(
    fitView({ widthM: 12, lengthM: 8 }, 1200, 800),
  );
  const manual = { x: -120, y: 32, scale: 85 };
  act(() => result.current.setView(manual));
  act(() => result.current.onSize({ width: 700, height: 600 }));
  expect(result.current.autoFit).toBe(false);
  expect(result.current.view).toEqual(manual);
  act(() => result.current.setAutoFit(true));
  expect(result.current.view).toEqual(
    fitView({ widthM: 12, lengthM: 8 }, 700, 600),
  );
  expect(room).toEqual(initial);
});
