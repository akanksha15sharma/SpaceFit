import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { emptyPlan, type EditCommand } from '@/lib/floor-plan';
import {
  defaultOptimizerOptions,
  validateAlternative,
  type OptimizationResult,
  type LayoutCandidate,
} from '@/lib/optimizer/engine';
import type { Room } from '@/features/projects/model';
import { furnitureCorners } from '@/lib/furniture';
function Preview({
  room,
  items,
  label,
}: {
  room: Room;
  items: LayoutCandidate['furniture'];
  label: string;
}) {
  return (
    <figure>
      <figcaption>{label}</figcaption>
      <svg
        viewBox={`-.1 -.1 ${room.widthM + 0.2} ${room.lengthM + 0.2}`}
        role="img"
        aria-label={label}
        style={{ width: '100%', height: 150, background: '#edf1e6' }}
      >
        <rect
          width={room.widthM}
          height={room.lengthM}
          fill="#faf7ef"
          stroke="#839476"
          strokeWidth=".04"
        />
        {room.layout?.partitions.map((w) => (
          <line
            key={w.id}
            x1={w.start.x}
            y1={w.start.y}
            x2={w.end.x}
            y2={w.end.y}
            stroke="#607356"
            strokeWidth={w.thicknessM}
          />
        ))}
        {items.map((item) => (
          <polygon
            key={item.id}
            points={furnitureCorners(item)
              .map((p) => `${p.x},${p.y}`)
              .join(' ')}
            fill={item.color}
            stroke={item.locked ? '#b57b37' : '#718765'}
            strokeWidth=".025"
          />
        ))}
      </svg>
    </figure>
  );
}
export function OptimizerPanel({
  room,
  onApply,
  disabled,
}: {
  room: Room;
  onApply: (command: EditCommand) => boolean;
  disabled: boolean;
}) {
  const [state, setState] = useState<{
    key: string;
    result: OptimizationResult | null;
    error: string | null;
    running: boolean;
  }>({ key: '', result: null, error: null, running: false });
  const [seed, setSeed] = useState(42);
  const [priority, setPriority] = useState('balanced');
  const job = useRef<{
    worker: Worker;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const epoch = useRef(0);
  const invalidate = useCallback(() => {
    epoch.current++;
  }, []);
  const key = JSON.stringify({ room, seed, priority });
  const currentKey = useRef(key);
  useEffect(() => {
    currentKey.current = key;
    return () => {
      invalidate();
      if (job.current) {
        clearTimeout(job.current.timer);
        job.current.worker.terminate();
        job.current = null;
      }
    };
  }, [key, invalidate]);
  function stop() {
    epoch.current++;
    if (job.current) {
      clearTimeout(job.current.timer);
      job.current.worker.terminate();
      job.current = null;
    }
    setState((s) => ({ ...s, running: false }));
  }
  function run() {
    stop();
    const id = ++epoch.current;
    setState({ key, result: null, error: null, running: true });
    try {
      const worker = new Worker(
        new URL('./optimizer.worker.ts', import.meta.url),
        { type: 'module' },
      );
      const fail = (error: string) => {
        if (epoch.current !== id) return;
        stop();
        setState({ key, result: null, error, running: false });
      };
      const timer = setTimeout(
        () => fail('Optimization timed out. Try fewer pieces.'),
        30000,
      );
      job.current = { worker, timer };
      worker.onerror = () =>
        fail('Optimization worker failed. Your room is unchanged.');
      worker.onmessageerror = () =>
        fail('Could not read optimization results.');
      worker.onmessage = (event) => {
        if (
          epoch.current !== id ||
          event.data.id !== id ||
          currentKey.current !== key
        )
          return;
        if (event.data.error) {
          fail(event.data.error);
          return;
        }
        clearTimeout(timer);
        worker.terminate();
        job.current = null;
        setState({
          key,
          result: event.data.result,
          error: null,
          running: false,
        });
      };
      worker.postMessage({
        id,
        room,
        plan: room.layout ?? emptyPlan(),
        options: {
          ...defaultOptimizerOptions,
          seed,
          weights:
            priority === 'access'
              ? { collisions: 0.5, space: 0.1, access: 0.4 }
              : priority === 'space'
                ? { collisions: 0.5, space: 0.4, access: 0.1 }
                : defaultOptimizerOptions.weights,
        },
      });
    } catch {
      stop();
      setState({
        key,
        result: null,
        error: 'Web Workers are unavailable. Editing remains available.',
        running: false,
      });
    }
  }
  const result = state.key === key ? state.result : null;
  return (
    <section className="walking-panel" aria-label="Automatic layout optimizer">
      <div className="walking-heading">
        <div>
          <h2>Automatic layout optimizer</h2>
          <p>
            Generate alternatives without moving locked furniture. Results are
            suggestions, not guaranteed optima.
          </p>
        </div>
        <Button
          disabled={disabled || (state.running && state.key === key)}
          onClick={run}
        >
          Generate layouts
        </Button>
      </div>
      <div className="walking-controls">
        <label>
          Search seed
          <input
            type="number"
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value))}
          />
        </label>
        <label>
          Scoring priority
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            <option value="balanced">Balanced</option>
            <option value="access">Walking access</option>
            <option value="space">Usable floor</option>
          </select>
        </label>
        <span>
          {(room.layout?.furniture ?? []).filter((i) => i.locked).length} locked
          pieces
        </span>
      </div>
      {state.running && state.key === key && (
        <p role="status">
          Searching in a Web Worker… <button onClick={stop}>Cancel</button>
        </p>
      )}
      {state.key === key && state.error && <p role="alert">{state.error}</p>}
      {state.result && state.key !== key && (
        <p>
          Room or search settings changed. Generate fresh alternatives before
          applying.
        </p>
      )}
      {result && (
        <>
          <p>
            Original score: {result.baseline.score.total.toFixed(1)}/100 ·{' '}
            {result.evaluations} layouts evaluated. Scores are relative to the
            selected weights and a conservative 15 cm walking grid.
          </p>
          {result.layouts.length === 0 && (
            <p>
              No improved, distinct alternatives found. Unlock furniture or try
              another seed.
            </p>
          )}
          <div className="walking-findings">
            {result.layouts.map((layout, index) => (
              <article
                key={layout.id}
                style={{
                  border: '1px solid #dde5d3',
                  padding: 16,
                  borderRadius: 8,
                }}
              >
                <h3>
                  #{index + 1} · {layout.score.total.toFixed(1)}/100
                </h3>
                <p>
                  Conflicts: {layout.score.hardConflicts} · clear floor:{' '}
                  {layout.score.qualifiedAreaM2.toFixed(2)} m² · reachable:{' '}
                  {layout.score.reachableAreaM2.toFixed(2)} m²
                </p>
                <p>
                  Collision score {(layout.score.collisions * 100).toFixed(0)} ·
                  space {(layout.score.space * 100).toFixed(0)} · access{' '}
                  {(layout.score.access * 100).toFixed(0)}
                </p>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 10,
                  }}
                >
                  <Preview
                    room={room}
                    items={result.baseline.furniture}
                    label="Before layout"
                  />
                  <Preview
                    room={room}
                    items={layout.furniture}
                    label="Suggested layout"
                  />
                </div>
                <Button
                  disabled={disabled}
                  onClick={() => {
                    if (currentKey.current !== state.key) return;
                    try {
                      validateAlternative(
                        room.layout ?? emptyPlan(),
                        layout.furniture,
                      );
                      onApply({
                        type: 'apply-layout',
                        furniture: layout.furniture,
                      });
                    } catch (error) {
                      setState((s) => ({
                        ...s,
                        error:
                          error instanceof Error
                            ? error.message
                            : 'Could not apply layout.',
                      }));
                    }
                  }}
                >
                  Apply layout {index + 1}
                </Button>
              </article>
            ))}
          </div>
        </>
      )}
      <p className="walking-footnote">
        Usable space means clearance-qualified floor, not empty area: relocating
        fixed-size furniture cannot increase its intrinsic unoccupied footprint.
        Walking score uses the largest connected region, not a certified entry
        route. Apply is one undoable edit; save the floor plan to persist it.
      </p>
    </section>
  );
}
