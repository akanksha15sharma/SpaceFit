import { useEditorViewport } from './use-editor-viewport';
import { ViewerLoadBoundary } from '@/features/viewer/viewer-load-boundary';
import { ExportPanel } from '@/features/transfer/export-panel';
import { AnalyticsDashboard } from '@/features/analytics/analytics-dashboard';
import { OptimizerPanel } from './optimizer-panel';
import { roomHeight } from '@/lib/room-elevation';
import { WalkingPanel } from './walking-panel';
import { useWalkingAnalysis } from './use-walking-analysis';
import { defaultWalkingOptions } from '@/lib/walking/types';
import type { WalkingHeatmap } from './walking-overlay';
import {
  detectConflicts,
  defaultCollisionOptions,
  type EntityRef,
} from '@/lib/collision/engine';
import { ConflictPanel } from './conflict-panel';
import { useEditPreview } from './use-edit-preview';
import { FurnitureCatalog } from './furniture-catalog';
import { FurnitureInspector } from './furniture-inspector';
import {
  createFurniture,
  duplicateFurniture,
  type CatalogEntry,
  type FurnitureItem,
} from '@/lib/furniture';
import type { Point } from '@/lib/floor-plan';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useBlocker, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize,
  MousePointer2,
  Hand,
  BrickWall,
  DoorOpen,
  RectangleHorizontal,
  Armchair,
  Footprints,
  Crosshair,
  Box,
  PanelsTopLeft,
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useProjectStore, revise } from '@/features/projects/project-store';
import {
  formatLength,
  type Project,
  type Room,
} from '@/features/projects/model';
import {
  commit,
  distance,
  editPlan,
  emptyPlan,
  getWalls,
  redo,
  undo,
  zoomAt,
  type EditCommand,
  type History,
} from '@/lib/floor-plan';
import { PlanCanvas, type Selection, type Tool } from './plan-canvas';
import { OpeningInspector, RoomInspector, WallInspector } from './inspector';
import './editor.css';
const RoomViewer3D = lazy(() => import('@/features/viewer/room-viewer-3d'));
const tools = [
  { id: 'select', label: 'Select', icon: MousePointer2 },
  { id: 'pan', label: 'Pan', icon: Hand },
  { id: 'wall', label: 'Wall', icon: BrickWall },
  { id: 'door', label: 'Door', icon: DoorOpen },
  { id: 'window', label: 'Window', icon: RectangleHorizontal },
] as const;
function EditorSession({ project, room }: { project: Project; room: Room }) {
  const [history, setHistory] = useState<History<Room>>({
    past: [],
    present: structuredClone(room),
    future: [],
  });
  const [base, setBase] = useState(project);
  const [savedRoom, setSavedRoom] = useState(room);
  const [selection, setSelection] = useState<Selection>(null);
  const [tool, setTool] = useState<Tool>('select');
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [snapping, setSnapping] = useState(true);
  const [step, setStep] = useState(0.1);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState('');
  const [catalogOpen, setCatalogOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const save = useProjectStore((s) => s.save);
  const busy = useProjectStore((s) => s.busy);
  const storageError = useProjectStore((s) => s.error);
  const { command: previewCommand, preview } = useEditPreview();
  const [collisionOptions, setCollisionOptions] = useState(
    defaultCollisionOptions,
  );
  const [walkingEnabled, setWalkingEnabled] = useState(false);
  const [walkingOptions, setWalkingOptions] = useState(defaultWalkingOptions);
  const [walkingRetry, setWalkingRetry] = useState(0);
  const [walkingMode, setWalkingMode] =
    useState<WalkingHeatmap>('accessibility');
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showPath, setShowPath] = useState(true);
  const draft = history.present;
  const { view, size, autoFit, setAutoFit, setView, onSize } =
    useEditorViewport(draft);
  const walking = useWalkingAnalysis(
    draft,
    walkingOptions,
    walkingEnabled,
    walkingRetry,
  );
  const plan = draft.layout ?? emptyPlan();
  const checkedRoom = useMemo(() => {
    if (!previewCommand) return draft;
    try {
      return editPlan(draft, previewCommand);
    } catch {
      return draft;
    }
  }, [draft, previewCommand]);
  const checkedPlan = useMemo(
    () => checkedRoom.layout ?? emptyPlan(),
    [checkedRoom],
  );
  const conflicts = useMemo(
    () => detectConflicts(checkedRoom, checkedPlan, collisionOptions),
    [checkedRoom, checkedPlan, collisionOptions],
  );
  const dirty = JSON.stringify(draft) !== JSON.stringify(savedRoom);
  const blocker = useBlocker(dirty || busy);
  useEffect(() => {
    if (!dirty && !busy) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty, busy]);
  function apply(command: EditCommand) {
    if (busy) return false;
    preview(null);
    try {
      const next = editPlan(draft, command);
      setHistory(commit(history, next));
      setError(null);
      setSaveMessage('');
      return true;
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Could not apply edit.',
      );
      return false;
    }
  }
  function addFurniture(
    entry: CatalogEntry,
    point: Point = { x: draft.widthM / 2, y: draft.lengthM / 2 },
  ) {
    if (busy) return;
    try {
      const item = createFurniture(
        entry,
        point,
        draft,
        snapping ? step : undefined,
      );
      if (apply({ type: 'put-furniture', item })) {
        setSelection({ kind: 'furniture', id: item.id });
        setTool('select');
      }
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Could not place furniture.',
      );
    }
  }
  function duplicateItem(item: FurnitureItem) {
    if (busy) return;
    try {
      const copy = duplicateFurniture(item, draft, snapping ? step : undefined);
      if (apply({ type: 'put-furniture', item: copy })) {
        setSelection({ kind: 'furniture', id: copy.id });
        setTool('select');
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Could not duplicate furniture.',
      );
    }
  }
  const selectedFurniture =
    selection?.kind === 'furniture'
      ? (plan.furniture ?? []).find((item) => item.id === selection.id)
      : undefined;
  async function persist() {
    if (!dirty || busy || previewCommand) return;
    const candidate = revise(base, {
      rooms: base.rooms.map((item) => (item.id === draft.id ? draft : item)),
    });
    const success = await save(candidate, base.revision);
    if (success) {
      setBase(candidate);
      setSavedRoom(structuredClone(draft));
      setSaveMessage('Floor plan saved in this browser.');
      setError(null);
    }
  }
  const walls = getWalls(draft, plan);
  const selectedWall =
    selection?.kind === 'wall'
      ? walls.find((w) => w.id === selection.id)
      : undefined;
  const selectedOpening =
    selection?.kind === 'opening'
      ? plan.openings.find((o) => o.id === selection.id)
      : undefined;
  const zoom = (factor: number) =>
    setView(
      zoomAt(
        view,
        { x: size.width / 2, y: size.height / 2 },
        view.scale * factor,
      ),
    );
  return (
    <>
      <section className="page-heading editor-heading">
        <div>
          <Link to="/projects" className="editor-back">
            <ArrowLeft size={13} />
            My spaces
          </Link>
          <div className="eyebrow">THE FLOOR PLAN STUDIO</div>
          <h1>{draft.name}</h1>
          <p>
            {base.name} · {formatLength(draft.widthM, base.unit)} ×{' '}
            {formatLength(draft.lengthM, base.unit)}
          </p>
        </div>
        <div className="editor-save">
          <span role="status">
            {busy
              ? 'Saving…'
              : previewCommand
                ? 'Previewing placement…'
                : dirty
                  ? 'Unsaved changes'
                  : saveMessage || 'All changes saved'}
          </span>
          <Button
            disabled={!dirty || busy || previewCommand !== null}
            onClick={() => void persist()}
          >
            <Save />
            Save floor plan
          </Button>
        </div>
      </section>
      {blocker.state === 'blocked' && (
        <div className="editor-warning" role="alert">
          <strong>
            {busy
              ? 'Wait for the save to finish.'
              : 'Leave with unsaved changes?'}
          </strong>
          <p>Your current draft will be lost if you leave.</p>
          <Button
            disabled={busy}
            variant="outline"
            onClick={() => blocker.proceed()}
          >
            Discard and leave
          </Button>
          <Button variant="ghost" onClick={() => blocker.reset()}>
            Keep editing
          </Button>
        </div>
      )}
      {(error || storageError) && (
        <p className="editor-warning" role="alert">
          {error || storageError}{' '}
          {storageError &&
            'Your draft is preserved. For a conflict, leave and reopen the editor to load the latest saved revision.'}
        </p>
      )}
      <ExportPanel
        project={base}
        room={draft}
        disabled={busy || previewCommand !== null}
      />
      <section className="editor-workbench">
        <div className="editor-toolbar">
          <div className="editor-tools" role="group" aria-label="Editor tools">
            {tools.map(({ id, label, icon: Icon }) => (
              <button
                type="button"
                key={id}
                aria-pressed={tool === id}
                title={label}
                disabled={busy || viewMode === '3d'}
                onClick={() => setTool(id)}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>
          <div className="editor-history">
            <div
              className="editor-view-switch"
              role="group"
              aria-label="Room view"
            >
              <button
                type="button"
                aria-pressed={viewMode === '2d'}
                onClick={() => {
                  preview(null);
                  setTool('select');
                  setViewMode('2d');
                }}
              >
                <PanelsTopLeft />
                2D plan
              </button>
              <button
                type="button"
                aria-pressed={viewMode === '3d'}
                onClick={() => {
                  preview(null);
                  setTool('select');
                  setViewMode('3d');
                }}
              >
                <Box />
                3D room
              </button>
            </div>
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={catalogOpen}
              aria-controls="furniture-library"
              onClick={() => setCatalogOpen(!catalogOpen)}
            >
              <Armchair />
              Furniture
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={inspectorOpen}
              aria-controls="room-properties"
              onClick={() => setInspectorOpen(!inspectorOpen)}
            >
              <SlidersHorizontal />
              Properties
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={walkingEnabled}
              onClick={() => setWalkingEnabled(!walkingEnabled)}
            >
              <Footprints />
              Walking space
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Undo"
              disabled={busy || !history.past.length}
              onClick={() => {
                preview(null);
                setHistory(undo(history));
                setError(null);
                setSaveMessage('');
              }}
            >
              <Undo2 />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Redo"
              disabled={busy || !history.future.length}
              onClick={() => {
                preview(null);
                setHistory(redo(history));
                setError(null);
                setSaveMessage('');
              }}
            >
              <Redo2 />
            </Button>
          </div>
        </div>
        <div
          className={`editor-body ${catalogOpen ? 'has-catalog' : ''} ${inspectorOpen ? 'has-inspector' : ''}`}
        >
          <aside
            id="furniture-library"
            className="editor-library"
            hidden={!catalogOpen}
            aria-label="Furniture panel"
          >
            <FurnitureCatalog
              unit={base.unit}
              disabled={busy}
              onAdd={addFurniture}
            />
          </aside>
          <div className="editor-drawing">
            {viewMode === '3d' ? (
              <ViewerLoadBoundary onBack={() => setViewMode('2d')}>
                <Suspense
                  fallback={
                    <p role="status" className="viewer-loading">
                      Loading 3D viewer…
                    </p>
                  }
                >
                  <RoomViewer3D
                    room={draft}
                    unit={base.unit}
                    selection={selection}
                    onSelect={setSelection}
                    onBack={() => setViewMode('2d')}
                  />
                </Suspense>
              </ViewerLoadBoundary>
            ) : (
              <>
                <div className="editor-view-controls">
                  <label>
                    <input
                      type="checkbox"
                      checked={snapping}
                      onChange={(event) => setSnapping(event.target.checked)}
                    />
                    Snap
                  </label>
                  <label>
                    Grid
                    <select
                      value={step}
                      onChange={(event) => setStep(Number(event.target.value))}
                    >
                      <option value={0.05}>5 cm</option>
                      <option value={0.1}>10 cm</option>
                      <option value={0.25}>25 cm</option>
                      <option value={0.5}>50 cm</option>
                    </select>
                  </label>
                  {walkingEnabled && (
                    <div className="walking-canvas-picks">
                      <Button
                        variant="outline"
                        size="sm"
                        aria-pressed={tool === 'walk-start'}
                        onClick={() => setTool('walk-start')}
                      >
                        <Crosshair />
                        Set walking start
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-pressed={tool === 'walk-goal'}
                        onClick={() => setTool('walk-goal')}
                      >
                        <Crosshair />
                        Set walking destination
                      </Button>
                      <a href="#walking-analysis">Analysis details</a>
                    </div>
                  )}
                  <div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Zoom out"
                      onClick={() => zoom(0.8)}
                    >
                      <ZoomOut />
                    </Button>
                    <span>
                      {Number(view.scale.toFixed(view.scale < 10 ? 1 : 0))} px/m
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Zoom in"
                      onClick={() => zoom(1.25)}
                    >
                      <ZoomIn />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Fit room"
                      aria-pressed={autoFit}
                      onClick={() => setAutoFit(true)}
                    >
                      <Maximize />
                    </Button>
                  </div>
                </div>
                <PlanCanvas
                  key={tool}
                  room={checkedRoom}
                  plan={checkedPlan}
                  unit={base.unit}
                  view={view}
                  onView={setView}
                  tool={tool}
                  selection={selection}
                  onSelect={setSelection}
                  step={step}
                  snapping={snapping}
                  onEdit={apply}
                  onSize={onSize}
                  onFurnitureDrop={addFurniture}
                  onError={setError}
                  disabled={busy}
                  conflicts={conflicts}
                  onPreview={preview}
                  walkingResult={previewCommand ? null : walking.result}
                  walkingMode={walkingMode}
                  showWalkingHeatmap={showHeatmap}
                  showWalkingPath={showPath}
                  walkingWidthM={walkingOptions.widthM}
                  onWalkPoint={(target, point) => {
                    setWalkingEnabled(true);
                    setWalkingOptions((current) =>
                      target === 'start'
                        ? { ...current, start: { kind: 'point', point } }
                        : { ...current, goal: point },
                    );
                    setTool('select');
                  }}
                />
                <div className="editor-canvas-footer">
                  <span>Origin (0, 0) · top left · metres</span>
                  {conflicts.length > 0 && (
                    <a
                      href="#placement-checks"
                      className="canvas-conflict-link"
                    >
                      {conflicts.length} placement issues · View checks
                    </a>
                  )}
                  <span>
                    {walls.length} walls · {plan.openings.length} openings ·{' '}
                    {(plan.furniture ?? []).length} pieces
                  </span>
                </div>
              </>
            )}
          </div>
          <aside
            id="room-properties"
            hidden={!inspectorOpen}
            className="editor-inspector"
            aria-label="Floor plan properties"
          >
            <fieldset disabled={busy}>
              {selectedFurniture && (
                <FurnitureInspector
                  key={JSON.stringify(selectedFurniture)}
                  item={selectedFurniture}
                  unit={base.unit}
                  onEdit={apply}
                  onDuplicate={duplicateItem}
                />
              )}
              {selectedOpening && (
                <OpeningInspector
                  key={JSON.stringify(selectedOpening)}
                  opening={selectedOpening}
                  roomHeightM={roomHeight(draft)}
                  walls={walls}
                  unit={base.unit}
                  onEdit={apply}
                />
              )}
              {selectedWall && (
                <WallInspector
                  key={JSON.stringify(selectedWall)}
                  wall={selectedWall}
                  unit={base.unit}
                  onEdit={apply}
                />
              )}
              <div className="editor-quick-add">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const wall = {
                      id: crypto.randomUUID(),
                      start: { x: draft.widthM * 0.25, y: draft.lengthM / 2 },
                      end: { x: draft.widthM * 0.75, y: draft.lengthM / 2 },
                      thicknessM: 0.12,
                    };
                    if (apply({ type: 'put-wall', wall }))
                      setSelection({ kind: 'wall', id: wall.id });
                  }}
                >
                  Add partition
                </Button>
                {selectedWall &&
                  (['door', 'window'] as const).map((kind) => (
                    <Button
                      key={kind}
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const length = distance(
                          selectedWall.start,
                          selectedWall.end,
                        );
                        const widthM = Math.min(
                          kind === 'door' ? 0.9 : 1.2,
                          length,
                        );
                        const opening = {
                          id: crypto.randomUUID(),
                          wallId: selectedWall.id,
                          kind,
                          offsetM: (length - widthM) / 2,
                          widthM,
                          hinge: 'start' as const,
                        };
                        if (apply({ type: 'put-opening', opening }))
                          setSelection({ kind: 'opening', id: opening.id });
                      }}
                    >
                      Add {kind}
                    </Button>
                  ))}
              </div>
              <RoomInspector
                key={`${draft.widthM}-${draft.lengthM}-${roomHeight(draft)}-${plan.boundaryThicknessM}`}
                room={draft}
                plan={plan}
                unit={base.unit}
                onEdit={apply}
              />
              <section className="editor-object-list">
                <h3>Objects</h3>
                {walls.map((wall, index) => (
                  <button
                    key={wall.id}
                    type="button"
                    onClick={() => {
                      setSelection({ kind: 'wall', id: wall.id });
                      setTool('select');
                    }}
                    aria-pressed={
                      selection?.kind === 'wall' && selection.id === wall.id
                    }
                  >
                    {index < 4 ? `${wall.id} wall` : `Partition ${index - 3}`}
                    <span>
                      {formatLength(distance(wall.start, wall.end), base.unit)}
                    </span>
                  </button>
                ))}
                {plan.openings.map((opening, index) => (
                  <button
                    type="button"
                    key={opening.id}
                    onClick={() => {
                      setSelection({ kind: 'opening', id: opening.id });
                      setTool('select');
                    }}
                    aria-pressed={
                      selection?.kind === 'opening' &&
                      selection.id === opening.id
                    }
                  >
                    {opening.kind} {index + 1}
                    <span>{formatLength(opening.widthM, base.unit)}</span>
                  </button>
                ))}
                {(plan.furniture ?? []).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelection({ kind: 'furniture', id: item.id });
                      setTool('select');
                    }}
                    aria-pressed={
                      selection?.kind === 'furniture' &&
                      selection.id === item.id
                    }
                  >
                    {item.name}
                    <span>{formatLength(item.widthM, base.unit)}</span>
                  </button>
                ))}
              </section>
              <p className="editor-hint">
                Perimeter walls remain rectangular. Partition intersections do
                not create automatic joins; door swing arcs are visual guides,
                door checks use the configured approach space and current hinge.
              </p>
            </fieldset>
          </aside>
        </div>
      </section>
      <div className="studio-insights-heading">
        <div>
          <span className="eyebrow">A LITTLE MORE CLARITY</span>
          <h2>Space intelligence</h2>
        </div>
        <p>
          Every insight updates with your room. Explore the details, then make
          your next move.
        </p>
      </div>
      <AnalyticsDashboard
        room={draft}
        savedRoom={savedRoom}
        onApply={apply}
        disabled={busy || previewCommand !== null}
      />
      <OptimizerPanel
        room={draft}
        onApply={apply}
        disabled={busy || previewCommand !== null}
      />
      <WalkingPanel
        room={draft}
        unit={base.unit}
        enabled={walkingEnabled}
        onEnabled={setWalkingEnabled}
        options={walkingOptions}
        onOptions={setWalkingOptions}
        state={walking}
        mode={walkingMode}
        onMode={setWalkingMode}
        showHeatmap={showHeatmap}
        onHeatmap={setShowHeatmap}
        showPath={showPath}
        onPath={setShowPath}
        onPick={(target) => {
          setWalkingEnabled(true);
          setViewMode('2d');
          setTool(target === 'start' ? 'walk-start' : 'walk-goal');
        }}
        onFocus={(point) =>
          setView({
            ...view,
            x: size.width / 2 - point.x * view.scale,
            y: size.height / 2 - point.y * view.scale,
          })
        }
        onRetry={() => setWalkingRetry((value) => value + 1)}
        previewing={previewCommand !== null}
      />
      <ConflictPanel
        conflicts={conflicts}
        room={checkedRoom}
        plan={checkedPlan}
        unit={base.unit}
        options={collisionOptions}
        onOptions={setCollisionOptions}
        previewing={previewCommand !== null}
        onFocus={(ref: EntityRef) => {
          setSelection(ref);
          setTool('select');
        }}
      />
    </>
  );
}
export function FloorPlanEditor() {
  const { projectId, roomId } = useParams();
  const { projects, status, load, busy, error } = useProjectStore();
  useEffect(() => {
    if (status === 'idle') void load();
  }, [status, load]);
  if (status === 'idle' || status === 'loading')
    return <p role="status">Opening saved floor plan…</p>;
  if (status === 'error')
    return (
      <div className="empty-state">
        <h1>Could not open your room.</h1>
        <p role="alert">{error}</p>
        <Button onClick={() => void load()} disabled={busy}>
          Retry
        </Button>
      </div>
    );
  const project = projects.find((item) => item.id === projectId);
  const room = project?.rooms.find((item) => item.id === roomId);
  if (!project || !room)
    return (
      <section className="empty-state">
        <h1>Room not found.</h1>
        <p>It may have been removed from this browser.</p>
        <Button asChild>
          <Link to="/projects">Back to my spaces</Link>
        </Button>
      </section>
    );
  return (
    <EditorSession
      key={`${project.id}-${room.id}`}
      project={project}
      room={room}
    />
  );
}
