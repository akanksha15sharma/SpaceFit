import { useState, type FormEvent } from 'react';
import { Footprints, Crosshair, RotateCcw, ScanSearch } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  fromMeters,
  toMeters,
  formatLength,
  type Room,
  type Unit,
} from '@/features/projects/model';
import { boundaryIds, getWalls, type Point } from '@/lib/floor-plan';
import type { WalkingOptions } from '@/lib/walking/types';
import type { WalkingState } from './use-walking-analysis';
import type { WalkingHeatmap } from './walking-overlay';
const startMessages: Record<string, string> = {
  blocked:
    'The start cell cannot fit this walking width. Choose a clearer point or refine the grid.',
  outside: 'The start is outside the room. Choose an interior point.',
  'no-space':
    'No floor cells can fit this width at the current grid resolution. Try a smaller width or a finer grid.',
  'door-missing': 'This entry door no longer exists. Choose another start.',
  'entry-blocked':
    'The entry approach is obstructed. Move the obstruction or choose another entry.',
  'entry-too-narrow':
    'The selected door is narrower than the required width. Widen it or choose another entry.',
};
const routeMessages: Record<string, string> = {
  'not-requested': 'Pick a destination to calculate a path.',
  found: 'A shortest clearance-safe grid path was found.',
  unreachable:
    'No route connects these points at this width. Check disconnected areas or narrow passages.',
  'start-invalid': 'Choose a valid start before calculating a route.',
  'goal-blocked':
    'The destination cell cannot fit this width. Move it to a clearer point or refine the grid.',
  'goal-outside': 'The destination is outside the room.',
};
interface Props {
  room: Room;
  unit: Unit;
  enabled: boolean;
  onEnabled: (value: boolean) => void;
  options: WalkingOptions;
  onOptions: (options: WalkingOptions) => void;
  state: WalkingState;
  mode: WalkingHeatmap;
  onMode: (value: WalkingHeatmap) => void;
  showHeatmap: boolean;
  onHeatmap: (value: boolean) => void;
  showPath: boolean;
  onPath: (value: boolean) => void;
  onPick: (target: 'start' | 'goal') => void;
  onFocus: (point: Point) => void;
  onRetry: () => void;
  previewing: boolean;
}
function PointForm({
  target,
  unit,
  point,
  onPoint,
}: {
  target: 'start' | 'goal';
  unit: Unit;
  point: Point | null;
  onPoint: (point: Point) => void;
}) {
  const [x, setX] = useState(
    point ? String(Number(fromMeters(point.x, unit).toFixed(4))) : '',
  );
  const [y, setY] = useState(
    point ? String(Number(fromMeters(point.y, unit).toFixed(4))) : '',
  );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onPoint({ x: toMeters(Number(x), unit), y: toMeters(Number(y), unit) });
  };
  return (
    <form className="walking-point-form" onSubmit={submit}>
      <label>
        {target === 'start' ? 'Start' : 'Destination'} X ({unit})
        <input
          type="number"
          required
          step="any"
          value={x}
          onChange={(event) => setX(event.target.value)}
        />
      </label>
      <label>
        {target === 'start' ? 'Start' : 'Destination'} Y ({unit})
        <input
          type="number"
          required
          step="any"
          value={y}
          onChange={(event) => setY(event.target.value)}
        />
      </label>
      <Button type="submit" variant="outline" size="sm">
        Set {target === 'start' ? 'start' : 'destination'}
      </Button>
    </form>
  );
}
export function WalkingPanel({
  room,
  unit,
  enabled,
  onEnabled,
  options,
  onOptions,
  state,
  mode,
  onMode,
  showHeatmap,
  onHeatmap,
  showPath,
  onPath,
  onPick,
  onFocus,
  onRetry,
  previewing,
}: Props) {
  const result = state.result;
  const plan = room.layout;
  const doors =
    plan?.openings.filter((opening) => opening.kind === 'door') ?? [];
  const origin =
    options.start.kind === 'auto'
      ? 'auto'
      : options.start.kind === 'point'
        ? 'point'
        : `${options.start.id}|${options.start.side}`;
  const gridSize = (value: number) =>
    `${Number(fromMeters(value, unit).toFixed(unit === 'm' ? 3 : 4))} ${unit}`;
  const area = (value: number | null) =>
    value === null
      ? '—'
      : `${(value / (unit === 'ft' ? 0.09290304 : 1)).toFixed(2)} ${unit === 'ft' ? 'ft²' : 'm²'}`;
  return (
    <section
      className="walking-panel"
      id="walking-analysis"
      aria-label="Walking-space analysis"
    >
      <div className="walking-heading">
        <div>
          <h2>
            <Footprints size={19} />
            Walking-space analysis
          </h2>
          <p>
            Explore room connectivity with a circular walker and configurable
            width.
          </p>
        </div>
        <Button
          variant={enabled ? 'outline' : 'default'}
          size="sm"
          onClick={() => onEnabled(!enabled)}
        >
          {enabled ? 'Disable analysis' : 'Enable walking analysis'}
        </Button>
      </div>
      {enabled && (
        <>
          <div className="walking-controls">
            <label>
              Walking clearance width
              <select
                value={options.widthM}
                onChange={(event) =>
                  onOptions({ ...options, widthM: Number(event.target.value) })
                }
              >
                {[0.3, 0.45, 0.6, 0.75, 0.9, 1.2, 1.5].map((width) => (
                  <option value={width} key={width}>
                    {formatLength(width, unit)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Analysis grid
              <select
                value={options.cellSizeM}
                onChange={(event) =>
                  onOptions({
                    ...options,
                    cellSizeM: Number(event.target.value),
                  })
                }
              >
                {[0.025, 0.05, 0.1, 0.2].map((size) => (
                  <option value={size} key={size}>
                    {gridSize(size)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Walking origin
              <select
                value={origin}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === 'auto')
                    onOptions({ ...options, start: { kind: 'auto' } });
                  else if (value === 'point')
                    onOptions({
                      ...options,
                      start: {
                        kind: 'point',
                        point: { x: room.widthM / 2, y: room.lengthM / 2 },
                      },
                    });
                  else {
                    const [id, side] = value.split('|');
                    if (id)
                      onOptions({
                        ...options,
                        start: {
                          kind: 'door',
                          id,
                          side: side === '-1' ? -1 : 1,
                        },
                      });
                  }
                }}
              >
                <option value="auto">Auto · largest clear region</option>
                <option value="point">Custom start point</option>
                {doors.flatMap((door, index) => {
                  const wall = getWalls(room, plan!).find(
                    (wall) => wall.id === door.wallId,
                  );
                  const perimeter =
                    wall && boundaryIds.some((id) => id === wall.id);
                  return [
                    <option key={`${door.id}|1`} value={`${door.id}|1`}>
                      Door {index + 1}
                      {perimeter ? ' · inside' : ' · side A'}
                    </option>,
                    ...(!perimeter
                      ? [
                          <option key={`${door.id}|-1`} value={`${door.id}|-1`}>
                            Door {index + 1} · side B
                          </option>,
                        ]
                      : []),
                  ];
                })}
              </select>
            </label>
            <div className="walking-pick-controls">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPick('start')}
              >
                <Crosshair />
                Pick start
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPick('goal')}
              >
                <Crosshair />
                Pick destination
              </Button>
            </div>
          </div>
          <div className="walking-display-controls">
            <label>
              <input
                type="checkbox"
                checked={showHeatmap}
                onChange={(event) => onHeatmap(event.target.checked)}
              />
              Heatmap
            </label>
            <label>
              Map view
              <select
                value={mode}
                onChange={(event) =>
                  onMode(event.target.value as WalkingHeatmap)
                }
              >
                <option value="accessibility">Reachability</option>
                <option value="clearance">Clearance width</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={showPath}
                onChange={(event) => onPath(event.target.checked)}
              />
              Walking path
            </label>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOptions({ ...options, goal: null })}
            >
              Clear destination
            </Button>
            <Button variant="ghost" size="sm" onClick={onRetry}>
              <RotateCcw />
              Recalculate
            </Button>
          </div>
          <details className="walking-coordinate-details">
            <summary>Set exact start and destination coordinates</summary>
            <PointForm
              key={`start-${unit}-${JSON.stringify(options.start)}`}
              target="start"
              unit={unit}
              point={
                options.start.kind === 'point' ? options.start.point : null
              }
              onPoint={(point) =>
                onOptions({ ...options, start: { kind: 'point', point } })
              }
            />
            <PointForm
              key={`goal-${unit}-${JSON.stringify(options.goal)}`}
              target="goal"
              unit={unit}
              point={options.goal}
              onPoint={(point) => onOptions({ ...options, goal: point })}
            />
          </details>
          <p className="walking-status" role="status">
            {previewing
              ? 'Live drag: walking overlay is paused until the edit completes.'
              : state.status === 'pending'
                ? 'Calculating walking space in a Web Worker…'
                : state.status === 'ready'
                  ? 'Walking analysis is up to date.'
                  : state.status === 'error'
                    ? 'Walking analysis could not complete.'
                    : 'Waiting to analyse.'}
          </p>
          {state.error && (
            <p className="walking-error" role="alert">
              {state.error}
            </p>
          )}
          {result && (
            <>
              <div className="walking-metrics">
                <div>
                  <span>Reachable floor</span>
                  <strong>{area(result.reachableAreaM2)}</strong>
                </div>
                <div>
                  <span>Clearance-qualified floor</span>
                  <strong>{area(result.walkableAreaM2)}</strong>
                </div>
                <div>
                  <span>Disconnected floor</span>
                  <strong>{area(result.unreachableAreaM2)}</strong>
                </div>
                <div>
                  <span>Below clearance width</span>
                  <strong>
                    {area(
                      Math.max(0, result.freeAreaM2 - result.walkableAreaM2),
                    )}
                  </strong>
                </div>
                <div>
                  <span>Unobstructed floor</span>
                  <strong>{area(result.freeAreaM2)}</strong>
                </div>
                <div>
                  <span>Path length</span>
                  <strong>
                    {result.distanceM === null
                      ? '—'
                      : formatLength(result.distanceM, unit)}
                  </strong>
                </div>
              </div>
              <div className="walking-legend">
                <span>
                  <i className="reachable" />
                  {mode === 'clearance' ? 'More clearance' : 'Reachable'}
                </span>
                <span>
                  <i
                    className={mode === 'clearance' ? 'tight' : 'disconnected'}
                  />
                  {mode === 'clearance'
                    ? 'Less clearance'
                    : result.reachableAreaM2 === null
                      ? 'Clear · no valid start'
                      : 'Disconnected'}
                </span>
                <span>
                  <i className="tight" />
                  Insufficient width / narrow candidates
                </span>
              </div>
              <p className="walking-result-note">
                Estimated grid-cell area available to the walker's centre.{' '}
                {options.start.kind === 'auto'
                  ? 'Auto starts in the largest clear region; this does not establish access from an entry door.'
                  : ''}{' '}
                Grid: {gridSize(result.grid.cellSizeM)} · {result.grid.cols} ×{' '}
                {result.grid.rows} cells · {Math.round(result.elapsedMs)} ms
                worker time.
              </p>
              {result.grid.cellSizeM !== result.requestedCellSizeM && (
                <p className="walking-error">
                  The grid was automatically coarsened to stay within 60,000
                  cells. Marginal passages may be conservatively rejected.
                </p>
              )}
              {startMessages[result.startStatus] && (
                <p className="walking-error">
                  {startMessages[result.startStatus]}
                </p>
              )}
              <p
                className={`walking-route-message ${result.routeStatus === 'found' ? 'found' : ''}`}
              >
                {routeMessages[result.routeStatus]}
              </p>
              <div className="walking-findings">
                <div>
                  <h3>Narrow passage candidates ({result.narrowCount})</h3>
                  {result.narrowPassages.length === 0 ? (
                    <p>
                      No narrow passage candidates detected at this resolution.
                    </p>
                  ) : (
                    <ul>
                      {result.narrowPassages.slice(0, 8).map((passage) => (
                        <li key={passage.id}>
                          <div>
                            <strong>
                              {passage.kind === 'door'
                                ? 'Door opening'
                                : 'Grid bottleneck candidate'}
                            </strong>
                            <p>
                              {passage.kind === 'door'
                                ? 'Opening width'
                                : 'Conservative grid width'}
                              : {formatLength(passage.widthM, unit)}. Widen the
                              opening or move nearby furniture; refine the grid
                              to confirm.
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label="Focus narrow passage"
                            onClick={() => onFocus(passage.point)}
                          >
                            <ScanSearch size={16} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3>
                    Disconnected clear regions ({result.inaccessibleCount})
                  </h3>
                  {result.startPoint && result.reachableAreaM2 !== null ? (
                    result.inaccessibleCount === 0 ? (
                      <p>
                        All clearance-qualified cells connect to this start.
                      </p>
                    ) : (
                      <ul>
                        {result.regions.slice(0, 8).map((region) => (
                          <li key={region.id}>
                            <div>
                              <strong>
                                {area(region.areaM2)} disconnected
                              </strong>
                              <p>
                                Check a narrow opening, a partition, or
                                furniture blocking the connection.
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label="Focus disconnected region"
                              onClick={() => onFocus(region.point)}
                            >
                              <ScanSearch size={16} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )
                  ) : (
                    <p>
                      Select a valid start to classify disconnected regions.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
          <p className="walking-footnote">
            Conservative 2D grid estimate, not accessibility certification.
            Doors are treated as open apertures and rugs as walkable. Diagonal
            corner-cutting is prohibited. Results update after applied edits;
            analysis settings and endpoints are session-only.
          </p>
        </>
      )}
      {!enabled && (
        <p className="walking-footnote">
          Enable worker-based analysis to calculate reachable floor, narrow
          passage candidates, and shortest grid paths without changing your
          saved room.
        </p>
      )}
    </section>
  );
}
