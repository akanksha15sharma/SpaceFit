import { editorCanvasSize } from '@/lib/editor-viewport';
import { WalkingOverlay, type WalkingHeatmap } from './walking-overlay';
import type { WalkingResult } from '@/lib/walking/types';
import type { Conflict } from '@/lib/collision/engine';
import { CollisionOverlay } from './collision-overlay';
import {
  furnitureCatalog,
  clientToFurniturePoint,
  positionFurniture,
  normalizeRotation,
  type CatalogEntry,
} from '@/lib/furniture';
import { FurnitureNode } from './furniture-node';
import { furnitureDragType } from './furniture-catalog';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Stage,
  Layer,
  Line,
  Rect,
  Circle,
  Text,
  Group,
  Shape,
} from 'react-konva';
import type Konva from 'konva';
import {
  distance,
  getWalls,
  pointAt,
  projectOffset,
  screenToWorld,
  snap,
  snapPoint,
  wallSegments,
  zoomAt,
  type EditCommand,
  type FloorPlan,
  type Opening,
  type Point,
  type Viewport,
  type Wall,
} from '@/lib/floor-plan';
import { formatLength, type Room, type Unit } from '@/features/projects/model';
export type Tool =
  'select' | 'pan' | 'wall' | 'door' | 'window' | 'walk-start' | 'walk-goal';
export type Selection = {
  kind: 'wall' | 'opening' | 'furniture';
  id: string;
} | null;
interface Props {
  room: Room;
  plan: FloorPlan;
  unit: Unit;
  view: Viewport;
  onView: (view: Viewport) => void;
  tool: Tool;
  selection: Selection;
  onSelect: (value: Selection) => void;
  step: number;
  snapping: boolean;
  onEdit: (command: EditCommand) => boolean;
  onFurnitureDrop: (entry: CatalogEntry, point: Point) => void;
  onError: (message: string) => void;
  disabled: boolean;
  conflicts?: Conflict[];
  onPreview?: (command: EditCommand | null) => void;
  walkingResult?: WalkingResult | null;
  walkingMode?: WalkingHeatmap;
  showWalkingHeatmap?: boolean;
  showWalkingPath?: boolean;
  walkingWidthM?: number;
  onWalkPoint?: (target: 'start' | 'goal', point: Point) => void;
  onSize: (size: { width: number; height: number }) => void;
}
export function PlanCanvas({
  room,
  plan,
  unit,
  view,
  onView,
  tool,
  selection,
  onSelect,
  step,
  snapping,
  onEdit,
  onSize,
  onFurnitureDrop,
  onError,
  disabled,
  walkingResult = null,
  walkingMode = 'accessibility',
  showWalkingHeatmap = true,
  showWalkingPath = true,
  walkingWidthM = 0.6,
  onWalkPoint = () => {},
  conflicts = [],
  onPreview = () => {},
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const stage = useRef<Konva.Stage>(null);
  const [size, setSize] = useState({ width: 800, height: 700 });
  const [start, setStart] = useState<Point | null>(null);
  const [dropActive, setDropActive] = useState(false);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => {
      const next = editorCanvasSize(
        element.getBoundingClientRect().width || 800,
        window.innerHeight,
      );
      setSize((previous) =>
        previous.width === next.width && previous.height === next.height
          ? previous
          : next,
      );
      onSize(next);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [onSize]);
  const levels = useMemo(() => {
    const result = new Map<string, Conflict['severity']>();
    for (const conflict of conflicts)
      for (const ref of conflict.entities) {
        const key = `${ref.kind}:${ref.id}`;
        if (result.get(key) !== 'error') result.set(key, conflict.severity);
      }
    return result;
  }, [conflicts]);
  const walls = getWalls(room, plan);
  const pixel = 1 / view.scale;
  const editable = tool === 'select' && !disabled;
  const pointer = () => {
    const p = stage.current?.getPointerPosition();
    return p ? screenToWorld(p, view) : null;
  };
  const quantize = (p: Point) => (snapping ? snapPoint(p, step) : p);
  function chooseWall(wall: Wall) {
    if (disabled) return;
    if (tool === 'door' || tool === 'window') {
      const p = pointer();
      if (!p) return;
      const length = distance(wall.start, wall.end);
      const width = Math.min(tool === 'door' ? 0.9 : 1.2, length);
      let offset = Math.max(
        0,
        Math.min(length - width, projectOffset(wall, p) - width / 2),
      );
      if (snapping)
        offset = Math.max(0, Math.min(length - width, snap(offset, step)));
      const opening: Opening = {
        id: crypto.randomUUID(),
        wallId: wall.id,
        kind: tool,
        offsetM: offset,
        widthM: width,
        hinge: 'start',
      };
      if (onEdit({ type: 'put-opening', opening }))
        onSelect({ kind: 'opening', id: opening.id });
    } else if (editable) onSelect({ kind: 'wall', id: wall.id });
  }
  function addWall() {
    if (tool !== 'wall' || disabled) return;
    const p = pointer();
    if (!p) return;
    const next = quantize(p);
    if (!start) {
      setStart(next);
      return;
    }
    const wall: Wall = {
      id: crypto.randomUUID(),
      start,
      end: next,
      thicknessM: 0.12,
    };
    if (onEdit({ type: 'put-wall', wall })) {
      setStart(null);
      onSelect({ kind: 'wall', id: wall.id });
    }
  }
  const gridStep = step * Math.max(1, Math.ceil(14 / (view.scale * step)));
  const grid: React.ReactNode[] = [];
  for (let x = 0; x <= room.widthM + 1e-7; x += gridStep)
    grid.push(
      <Line
        key={`x${x}`}
        points={[x, 0, x, room.lengthM]}
        stroke="#dfe6d9"
        strokeWidth={pixel}
        listening={false}
      />,
    );
  for (let y = 0; y <= room.lengthM + 1e-7; y += gridStep)
    grid.push(
      <Line
        key={`y${y}`}
        points={[0, y, room.widthM, y]}
        stroke="#dfe6d9"
        strokeWidth={pixel}
        listening={false}
      />,
    );
  const selectedWall =
    selection?.kind === 'wall'
      ? walls.find((w) => w.id === selection.id)
      : undefined;
  return (
    <div>
      <div
        ref={container}
        className={`plan-canvas tool-${tool} ${dropActive ? 'furniture-drop-active' : ''}`}
        tabIndex={0}
        onMouseDown={(event) => {
          if (event.target instanceof HTMLCanvasElement)
            event.currentTarget.focus({ preventScroll: true });
        }}
        onDragOver={(event) => {
          if (
            !disabled &&
            event.dataTransfer.types.includes(furnitureDragType)
          ) {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
            setDropActive(true);
          }
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setDropActive(false);
        }}
        onDrop={(event) => {
          setDropActive(false);
          const id = event.dataTransfer.getData(furnitureDragType);
          const entry = furnitureCatalog.find((item) => item.id === id);
          if (disabled || !entry) return;
          event.preventDefault();
          const bounds = event.currentTarget.getBoundingClientRect();
          onFurnitureDrop(
            entry,
            clientToFurniturePoint(
              { x: event.clientX, y: event.clientY },
              bounds,
              view,
            ),
          );
        }}
        onKeyDown={(event) => {
          if (!editable || selection?.kind !== 'furniture') return;
          const item = (plan.furniture ?? []).find(
            (item) => item.id === selection.id,
          );
          if (!item) return;
          if (event.key === 'Delete' || event.key === 'Backspace') {
            event.preventDefault();
            onEdit({ type: 'delete-furniture', id: item.id });
            return;
          }
          if (event.key.toLowerCase() === 'r') {
            event.preventDefault();
            onEdit({
              type: 'put-furniture',
              item: {
                ...item,
                rotationDeg: normalizeRotation(item.rotationDeg + 90),
              },
            });
            return;
          }
          const directions: Record<string, Point> = {
            ArrowLeft: { x: -1, y: 0 },
            ArrowRight: { x: 1, y: 0 },
            ArrowUp: { x: 0, y: -1 },
            ArrowDown: { x: 0, y: 1 },
          };
          const direction = directions[event.key];
          if (direction) {
            event.preventDefault();
            const increment = snapping ? step : 0.05;
            const candidate = positionFurniture(
              item,
              {
                x: item.xM + direction.x * increment,
                y: item.yM + direction.y * increment,
              },
              room,
              snapping ? step : undefined,
            );
            onEdit({ type: 'put-furniture', item: candidate });
          }
        }}
        role="group"
        aria-label="Interactive floor plan canvas"
        aria-describedby="canvas-help"
      >
        <Stage
          ref={stage}
          width={size.width}
          height={size.height}
          x={view.x}
          y={view.y}
          scaleX={view.scale}
          scaleY={view.scale}
          draggable={tool === 'pan'}
          onDragEnd={(event: Konva.KonvaEventObject<DragEvent>) => {
            if (event.target === stage.current)
              onView({ ...view, x: event.target.x(), y: event.target.y() });
          }}
          onWheel={(event: Konva.KonvaEventObject<WheelEvent>) => {
            event.evt.preventDefault();
            const p = stage.current?.getPointerPosition();
            if (p)
              onView(
                zoomAt(
                  view,
                  p,
                  view.scale * (event.evt.deltaY > 0 ? 0.9 : 1.1),
                ),
              );
          }}
          onClick={(event: Konva.KonvaEventObject<MouseEvent>) => {
            if (tool === 'walk-start' || tool === 'walk-goal') {
              const p = pointer();
              if (p) onWalkPoint(tool === 'walk-start' ? 'start' : 'goal', p);
            } else if (tool === 'wall') addWall();
            else if (editable && event.target === stage.current) onSelect(null);
          }}
          onTap={() => {
            if (tool === 'walk-start' || tool === 'walk-goal') {
              const p = pointer();
              if (p) onWalkPoint(tool === 'walk-start' ? 'start' : 'goal', p);
            } else if (tool === 'wall') addWall();
          }}
        >
          <Layer>
            <Rect
              x={0}
              y={0}
              width={room.widthM}
              height={room.lengthM}
              fill="#f5f2e9"
              shadowColor="#36503a"
              shadowBlur={22 * pixel}
              shadowOpacity={0.12}
              shadowOffsetY={6 * pixel}
              listening={false}
            />
            {grid}
            {walkingResult && (
              <WalkingOverlay
                layer="floor"
                result={walkingResult}
                mode={walkingMode}
                showHeatmap={showWalkingHeatmap}
                showPath={showWalkingPath}
                pixel={pixel}
                widthM={walkingWidthM}
              />
            )}
            <CollisionOverlay conflicts={conflicts} pixel={pixel} unit={unit} />
            {[
              ...(plan.furniture ?? []).filter((item) => item.kind === 'rug'),
              ...(plan.furniture ?? []).filter((item) => item.kind !== 'rug'),
            ].map((item) => (
              <FurnitureNode
                key={item.id}
                item={item}
                room={room}
                unit={unit}
                selected={
                  selection?.kind === 'furniture' && selection.id === item.id
                }
                editable={editable}
                pixel={pixel}
                step={snapping ? step : undefined}
                onSelect={() => onSelect({ kind: 'furniture', id: item.id })}
                onEdit={onEdit}
                onError={onError}
                severity={levels.get(`furniture:${item.id}`)}
                onPreview={onPreview}
              />
            ))}
            {walls.flatMap((wall) =>
              wallSegments(wall, plan.openings).map(([a, b], index) => (
                <Line
                  key={`${wall.id}-${index}`}
                  points={[a.x, a.y, b.x, b.y]}
                  stroke={
                    levels.get(`wall:${wall.id}`) === 'error'
                      ? '#bd604b'
                      : levels.get(`wall:${wall.id}`) === 'warning'
                        ? '#b48b42'
                        : selection?.kind === 'wall' && selection.id === wall.id
                          ? '#80965f'
                          : '#4e6558'
                  }
                  strokeWidth={wall.thicknessM}
                  hitStrokeWidth={Math.max(16 * pixel, wall.thicknessM)}
                  onClick={() => chooseWall(wall)}
                  onTap={() => chooseWall(wall)}
                />
              )),
            )}
            {plan.openings.map((opening) => {
              const wall = walls.find((w) => w.id === opening.wallId);
              if (!wall) return null;
              const p = pointAt(wall, opening.offsetM);
              const angle =
                (Math.atan2(
                  wall.end.y - wall.start.y,
                  wall.end.x - wall.start.x,
                ) *
                  180) /
                Math.PI;
              const selected =
                selection?.kind === 'opening' && selection.id === opening.id;
              const color =
                levels.get(`opening:${opening.id}`) === 'error'
                  ? '#bd604b'
                  : selected
                    ? '#bf8548'
                    : opening.kind === 'window'
                      ? '#6e9f9d'
                      : '#80965f';
              const hinge = opening.hinge === 'start' ? 0 : opening.widthM;
              return (
                <Group
                  key={opening.id}
                  x={p.x}
                  y={p.y}
                  rotation={angle}
                  draggable={editable}
                  onClick={() =>
                    editable && onSelect({ kind: 'opening', id: opening.id })
                  }
                  onTap={() =>
                    editable && onSelect({ kind: 'opening', id: opening.id })
                  }
                  onDragStart={(event: Konva.KonvaEventObject<DragEvent>) => {
                    onPreview(null);
                    event.cancelBubble = true;
                    onSelect({ kind: 'opening', id: opening.id });
                  }}
                  onDragMove={(event: Konva.KonvaEventObject<DragEvent>) => {
                    event.cancelBubble = true;
                    let offset = Math.max(
                      0,
                      Math.min(
                        distance(wall.start, wall.end) - opening.widthM,
                        projectOffset(wall, event.target.position()),
                      ),
                    );
                    if (snapping)
                      offset = Math.max(
                        0,
                        Math.min(
                          distance(wall.start, wall.end) - opening.widthM,
                          snap(offset, step),
                        ),
                      );
                    event.target.position(pointAt(wall, offset));
                    onPreview({
                      type: 'put-opening',
                      opening: { ...opening, offsetM: offset },
                    });
                  }}
                  onDragEnd={(event: Konva.KonvaEventObject<DragEvent>) => {
                    onPreview(null);
                    event.cancelBubble = true;
                    let offset = Math.max(
                      0,
                      Math.min(
                        distance(wall.start, wall.end) - opening.widthM,
                        projectOffset(wall, event.target.position()),
                      ),
                    );
                    if (snapping)
                      offset = Math.max(
                        0,
                        Math.min(
                          distance(wall.start, wall.end) - opening.widthM,
                          snap(offset, step),
                        ),
                      );
                    const next = { ...opening, offsetM: offset };
                    const ok = onEdit({ type: 'put-opening', opening: next });
                    event.target.position(
                      pointAt(wall, ok ? offset : opening.offsetM),
                    );
                  }}
                >
                  <Rect
                    x={0}
                    y={-Math.max(wall.thicknessM, 16 * pixel) / 2}
                    width={opening.widthM}
                    height={Math.max(wall.thicknessM, 16 * pixel)}
                    fill="rgba(255,255,255,0.01)"
                  />
                  <Line
                    points={[0, 0, opening.widthM, 0]}
                    stroke={color}
                    strokeWidth={3 * pixel}
                  />
                  {opening.kind === 'window' ? (
                    <Line
                      points={[
                        0,
                        wall.thicknessM / 3,
                        opening.widthM,
                        wall.thicknessM / 3,
                      ]}
                      stroke={color}
                      strokeWidth={2 * pixel}
                    />
                  ) : (
                    <>
                      <Line
                        points={[hinge, 0, hinge, opening.widthM]}
                        stroke={color}
                        strokeWidth={2 * pixel}
                      />
                      <Shape
                        listening={false}
                        stroke={color}
                        strokeWidth={pixel}
                        sceneFunc={(ctx: Konva.Context, shape: Konva.Shape) => {
                          ctx.beginPath();
                          ctx.arc(
                            hinge,
                            0,
                            opening.widthM,
                            opening.hinge === 'start' ? 0 : Math.PI / 2,
                            opening.hinge === 'start' ? Math.PI / 2 : Math.PI,
                          );
                          ctx.strokeShape(shape);
                        }}
                      />
                    </>
                  )}
                  <Text
                    x={0}
                    y={-22 * pixel}
                    text={`${opening.kind === 'door' ? 'D' : 'W'} ${formatLength(opening.widthM, unit)}`}
                    fontSize={10 * pixel}
                    fill={opening.kind === 'window' ? '#35675b' : '#79562f'}
                    listening={false}
                  />
                </Group>
              );
            })}
            {walkingResult && (
              <WalkingOverlay
                layer="annotations"
                result={walkingResult}
                mode={walkingMode}
                showHeatmap={showWalkingHeatmap}
                showPath={showWalkingPath}
                pixel={pixel}
                widthM={walkingWidthM}
              />
            )}
            <Text
              x={room.widthM / 2 - 60 * pixel}
              y={-36 * pixel}
              width={120 * pixel}
              align="center"
              text={formatLength(room.widthM, unit)}
              fontSize={12 * pixel}
              fill="#52634b"
              listening={false}
            />
            <Text
              x={room.widthM + 22 * pixel}
              y={room.lengthM / 2}
              text={formatLength(room.lengthM, unit)}
              fontSize={12 * pixel}
              rotation={90}
              fill="#52634b"
              listening={false}
            />
            {selectedWall && (
              <Text
                x={(selectedWall.start.x + selectedWall.end.x) / 2 + 12 * pixel}
                y={(selectedWall.start.y + selectedWall.end.y) / 2 + 12 * pixel}
                text={formatLength(
                  distance(selectedWall.start, selectedWall.end),
                  unit,
                )}
                fontSize={11 * pixel}
                fill="#52634b"
                listening={false}
              />
            )}
            {selectedWall &&
              editable &&
              !['north', 'east', 'south', 'west'].includes(selectedWall.id) &&
              (['start', 'end'] as const).map((endpoint) => (
                <Circle
                  key={endpoint}
                  x={selectedWall[endpoint].x}
                  y={selectedWall[endpoint].y}
                  radius={6 * pixel}
                  fill="white"
                  stroke="#6b8553"
                  strokeWidth={2 * pixel}
                  draggable
                  onDragMove={(event: Konva.KonvaEventObject<DragEvent>) => {
                    event.cancelBubble = true;
                    const next = quantize(event.target.position());
                    onPreview({
                      type: 'put-wall',
                      wall: { ...selectedWall, [endpoint]: next },
                    });
                  }}
                  onDragEnd={(event: Konva.KonvaEventObject<DragEvent>) => {
                    onPreview(null);
                    event.cancelBubble = true;
                    const next = quantize(event.target.position());
                    const ok = onEdit({
                      type: 'put-wall',
                      wall: { ...selectedWall, [endpoint]: next },
                    });
                    event.target.position(ok ? next : selectedWall[endpoint]);
                  }}
                />
              ))}
            {selectedWall &&
              editable &&
              (selectedWall.id === 'east' || selectedWall.id === 'south') && (
                <Circle
                  x={selectedWall.id === 'east' ? room.widthM : room.widthM / 2}
                  y={
                    selectedWall.id === 'south'
                      ? room.lengthM
                      : room.lengthM / 2
                  }
                  radius={7 * pixel}
                  fill="#fff"
                  stroke="#6b8553"
                  strokeWidth={2 * pixel}
                  draggable
                  onDragMove={(event: Konva.KonvaEventObject<DragEvent>) => {
                    event.cancelBubble = true;
                    const p = quantize(event.target.position());
                    onPreview({
                      type: 'resize',
                      widthM: selectedWall.id === 'east' ? p.x : room.widthM,
                      lengthM: selectedWall.id === 'south' ? p.y : room.lengthM,
                    });
                  }}
                  onDragEnd={(event: Konva.KonvaEventObject<DragEvent>) => {
                    onPreview(null);
                    event.cancelBubble = true;
                    const p = quantize(event.target.position());
                    onEdit({
                      type: 'resize',
                      widthM: selectedWall.id === 'east' ? p.x : room.widthM,
                      lengthM: selectedWall.id === 'south' ? p.y : room.lengthM,
                    });
                    event.target.position({
                      x:
                        selectedWall.id === 'east'
                          ? room.widthM
                          : room.widthM / 2,
                      y:
                        selectedWall.id === 'south'
                          ? room.lengthM
                          : room.lengthM / 2,
                    });
                  }}
                />
              )}
            {tool === 'wall' && start && (
              <Circle
                x={start.x}
                y={start.y}
                radius={5 * pixel}
                fill="#b18b50"
                listening={false}
              />
            )}
          </Layer>
        </Stage>
      </div>
      <p id="canvas-help" className="editor-hint">
        {tool === 'walk-start' || tool === 'walk-goal'
          ? `Click a point inside the room to set the walking ${tool === 'walk-start' ? 'start' : 'destination'}.`
          : tool === 'pan'
            ? 'Drag to pan. Use the wheel or zoom buttons to zoom.'
            : tool === 'wall'
              ? start
                ? 'Click the second endpoint. Cancel to restart.'
                : 'Click two points inside the room to add a partition.'
              : tool === 'door' || tool === 'window'
                ? `Click a wall to place a ${tool}.`
                : 'Select a wall, opening, or furniture piece. Drag furniture to move; its corner resizes and round handle rotates. Arrow keys move, R rotates, Delete removes selected furniture when this canvas is focused.'}{' '}
        {tool === 'wall' && start && (
          <button type="button" onClick={() => setStart(null)}>
            Cancel wall
          </button>
        )}
      </p>
    </div>
  );
}
