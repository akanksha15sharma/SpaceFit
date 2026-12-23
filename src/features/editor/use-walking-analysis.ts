import { useEffect, useMemo, useRef, useState } from 'react';
import type { Room } from '@/features/projects/model';
import { emptyPlan } from '@/lib/floor-plan';
import type { WalkingOptions, WalkingResult } from '@/lib/walking/types';
import { startWalkingJob } from './walking-worker-client';
export interface WalkingState {
  status: 'idle' | 'pending' | 'ready' | 'error';
  result: WalkingResult | null;
  error: string | null;
}
export function useWalkingAnalysis(
  room: Room,
  options: WalkingOptions,
  enabled: boolean,
  retry: number,
): WalkingState {
  const key = useMemo(
    () => JSON.stringify({ room, options, retry }),
    [room, options, retry],
  );
  const id = useRef(0);
  const [state, setState] = useState<WalkingState & { key: string }>({
    key: '',
    status: 'idle',
    result: null,
    error: null,
  });
  useEffect(() => {
    if (!enabled) return;
    let cancel: (() => void) | undefined;
    let cancelled = false;
    const timer = setTimeout(() => {
      setState({ key, status: 'pending', result: null, error: null });
      cancel = startWalkingJob(
        {
          type: 'analyse',
          id: ++id.current,
          room: {
            widthM: room.widthM,
            lengthM: room.lengthM,
            ...(room.heightM !== undefined ? { heightM: room.heightM } : {}),
          },
          plan: room.layout ?? emptyPlan(),
          options,
        },
        (result) => {
          if (!cancelled)
            setState({ key, status: 'ready', result, error: null });
        },
        (error) => {
          if (!cancelled)
            setState({ key, status: 'error', result: null, error });
        },
      );
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      cancel?.();
    };
  }, [enabled, key, room, options]);
  if (!enabled) return { status: 'idle', result: null, error: null };
  if (state.key !== key)
    return { status: 'pending', result: null, error: null };
  return state;
}
