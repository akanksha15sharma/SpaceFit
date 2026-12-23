import { Group, Rect, Line, Ellipse, Text, Circle } from 'react-konva';
import type Konva from 'konva';
import {
  furnitureCorners,
  halfExtents,
  normalizeRotation,
  positionFurniture,
  resizeFurnitureFromCorner,
  type FurnitureItem,
} from '@/lib/furniture';
import { formatLength, type Room, type Unit } from '@/features/projects/model';
import type { EditCommand } from '@/lib/floor-plan';
interface Props {
  item: FurnitureItem;
  room: Room;
  unit: Unit;
  selected: boolean;
  editable: boolean;
  pixel: number;
  step: number | undefined;
  onSelect: () => void;
  onEdit: (command: EditCommand) => boolean;
  onError: (message: string) => void;
  severity: 'error' | 'warning' | undefined;
  onPreview: (command: EditCommand | null) => void;
}
export function FurnitureNode({
  item,
  room,
  unit,
  selected,
  editable,
  pixel,
  step,
  onSelect,
  onEdit,
  onError,
  severity,
  onPreview,
}: Props) {
  const w = item.widthM,
    d = item.depthM;
  const outline =
    severity === 'error'
      ? '#bd604b'
      : severity === 'warning'
        ? '#b48b42'
        : selected
          ? '#bc874a'
          : '#7f8b70';
  const corners = furnitureCorners(item);
  const corner = corners[2]!;
  const angle = (item.rotationDeg * Math.PI) / 180;
  const handleDistance = d / 2 + 28 * pixel;
  const rotationPoint = {
    x: item.xM + Math.sin(angle) * handleDistance,
    y: item.yM - Math.cos(angle) * handleDistance,
  };
  const rotate = (p: { x: number; y: number }) => {
    let rotationDeg = normalizeRotation(
      (Math.atan2(p.y - item.yM, p.x - item.xM) * 180) / Math.PI + 90,
    );
    if (step !== undefined)
      rotationDeg = normalizeRotation(Math.round(rotationDeg / 15) * 15);
    return { ...item, rotationDeg };
  };
  return (
    <>
      <Group
        x={item.xM}
        y={item.yM}
        rotation={item.rotationDeg}
        draggable={editable}
        onClick={(event) => {
          event.cancelBubble = editable;
          if (editable) onSelect();
        }}
        onTap={(event) => {
          event.cancelBubble = editable;
          if (editable) onSelect();
        }}
        onDragStart={(event) => {
          onPreview(null);
          event.cancelBubble = true;
          onSelect();
        }}
        onDragMove={(event: Konva.KonvaEventObject<DragEvent>) => {
          event.cancelBubble = true;
          try {
            const candidate = positionFurniture(
              item,
              event.target.position(),
              room,
              step,
            );
            event.target.position({ x: candidate.xM, y: candidate.yM });
            onPreview({ type: 'put-furniture', item: candidate });
          } catch {
            onPreview(null);
          }
        }}
        onDragEnd={(event: Konva.KonvaEventObject<DragEvent>) => {
          onPreview(null);
          event.cancelBubble = true;
          try {
            const candidate = positionFurniture(
              item,
              event.target.position(),
              room,
              step,
            );
            const accepted = onEdit({ type: 'put-furniture', item: candidate });
            event.target.position(
              accepted
                ? { x: candidate.xM, y: candidate.yM }
                : { x: item.xM, y: item.yM },
            );
          } catch (error) {
            event.target.position({ x: item.xM, y: item.yM });
            onError(
              error instanceof Error
                ? error.message
                : 'Could not move furniture.',
            );
          }
        }}
      >
        <Rect
          x={-w / 2}
          y={-d / 2}
          width={w}
          height={d}
          cornerRadius={Math.min(w, d) * 0.06}
          fill={item.color}
          opacity={item.kind === 'rug' ? 0.6 : 1}
          stroke={outline}
          strokeWidth={severity ? 3 * pixel : selected ? 2 * pixel : pixel}
        />
        {(item.kind === 'sofa' || item.kind === 'armchair') && (
          <Group listening={false}>
            <Rect
              x={-w / 2 + 0.03}
              y={-d / 2 + 0.03}
              width={w - 0.06}
              height={d * 0.18}
              fill="#ffffff44"
              cornerRadius={0.04}
            />
            <Line
              points={[-w * 0.4, -d * 0.25, -w * 0.4, d * 0.4]}
              stroke={outline}
              strokeWidth={pixel}
            />
            <Line
              points={[w * 0.4, -d * 0.25, w * 0.4, d * 0.4]}
              stroke={outline}
              strokeWidth={pixel}
            />
            {item.kind === 'sofa' &&
              [-1, 1].map((sign) => (
                <Line
                  key={sign}
                  points={[(sign * w) / 6, -d * 0.25, (sign * w) / 6, d * 0.4]}
                  stroke={outline}
                  strokeWidth={pixel}
                />
              ))}
          </Group>
        )}
        {item.kind === 'bed' && (
          <Group listening={false}>
            <Rect
              x={-w / 2}
              y={-d / 2}
              width={w}
              height={d * 0.08}
              fill="#9c977f"
            />
            <Rect
              x={-w * 0.4}
              y={-d * 0.35}
              width={w * 0.35}
              height={d * 0.17}
              cornerRadius={0.04}
              fill="#f9f6ed"
            />
            <Rect
              x={w * 0.05}
              y={-d * 0.35}
              width={w * 0.35}
              height={d * 0.17}
              cornerRadius={0.04}
              fill="#f9f6ed"
            />
            <Line
              points={[-w / 2, -d * 0.07, w / 2, -d * 0.07]}
              stroke={outline}
              strokeWidth={pixel}
            />
          </Group>
        )}
        {item.kind === 'chair' && (
          <Rect
            listening={false}
            x={-w * 0.4}
            y={-d * 0.45}
            width={w * 0.8}
            height={d * 0.2}
            cornerRadius={0.05}
            fill="#ffffff55"
          />
        )}
        {item.kind === 'desk' && (
          <Rect
            listening={false}
            x={-w * 0.15}
            y={-d * 0.4}
            width={w * 0.3}
            height={d * 0.35}
            fill="#dce5d7"
            stroke={outline}
            strokeWidth={pixel}
          />
        )}
        {item.kind === 'storage' && (
          <Line
            listening={false}
            points={[0, -d / 2, 0, d / 2]}
            stroke={outline}
            strokeWidth={pixel}
          />
        )}
        {item.kind === 'plant' && (
          <Group listening={false}>
            <Ellipse
              radiusX={w * 0.35}
              radiusY={d * 0.18}
              fill="#69885a"
              rotation={35}
            />
            <Ellipse
              radiusX={w * 0.35}
              radiusY={d * 0.18}
              fill="#7e9b69"
              rotation={-40}
            />
          </Group>
        )}
        {item.kind === 'rug' && (
          <Rect
            listening={false}
            x={-w * 0.43}
            y={-d * 0.43}
            width={w * 0.86}
            height={d * 0.86}
            stroke={outline}
            strokeWidth={pixel}
            dash={[4 * pixel, 4 * pixel]}
          />
        )}
        {severity && (
          <Text
            x={-w / 2 + 4 * pixel}
            y={-d / 2 + 4 * pixel}
            text="!"
            fontSize={14 * pixel}
            fill={outline}
            listening={false}
          />
        )}
        {selected && (
          <Rect
            listening={false}
            x={-w / 2 - 4 * pixel}
            y={-d / 2 - 4 * pixel}
            width={w + 8 * pixel}
            height={d + 8 * pixel}
            stroke="#bc874a"
            strokeWidth={pixel}
            dash={[4 * pixel, 3 * pixel]}
          />
        )}
      </Group>
      {selected && editable && (
        <>
          <Line
            points={[item.xM, item.yM, rotationPoint.x, rotationPoint.y]}
            stroke="#b18b50"
            strokeWidth={pixel}
            listening={false}
          />
          <Circle
            x={corner.x}
            y={corner.y}
            radius={6 * pixel}
            fill="white"
            stroke="#bc874a"
            strokeWidth={2 * pixel}
            draggable
            onDragMove={(event) => {
              event.cancelBubble = true;
              onPreview({
                type: 'put-furniture',
                item: resizeFurnitureFromCorner(
                  item,
                  event.target.position(),
                  step,
                ),
              });
            }}
            onDragEnd={(event) => {
              onPreview(null);
              event.cancelBubble = true;
              const candidate = resizeFurnitureFromCorner(
                item,
                event.target.position(),
                step,
              );
              const accepted = onEdit({
                type: 'put-furniture',
                item: candidate,
              });
              event.target.position(
                accepted ? furnitureCorners(candidate)[2]! : corner,
              );
            }}
          />
          <Circle
            x={rotationPoint.x}
            y={rotationPoint.y}
            radius={6 * pixel}
            fill="#bc874a"
            stroke="white"
            strokeWidth={pixel}
            draggable
            onDragMove={(event) => {
              event.cancelBubble = true;
              onPreview({
                type: 'put-furniture',
                item: rotate(event.target.position()),
              });
            }}
            onDragEnd={(event) => {
              onPreview(null);
              event.cancelBubble = true;
              const candidate = rotate(event.target.position());
              const accepted = onEdit({
                type: 'put-furniture',
                item: candidate,
              });
              const radians =
                ((accepted ? candidate.rotationDeg : item.rotationDeg) *
                  Math.PI) /
                180;
              event.target.position({
                x: item.xM + Math.sin(radians) * handleDistance,
                y: item.yM - Math.cos(radians) * handleDistance,
              });
            }}
          />
          <Text
            x={item.xM - 110 * pixel}
            y={item.yM + halfExtents(item).y + 12 * pixel}
            width={220 * pixel}
            align="center"
            fontSize={10 * pixel}
            fill="#79562f"
            text={`${item.name} · ${formatLength(w, unit)} × ${formatLength(d, unit)}`}
            listening={false}
          />
        </>
      )}
    </>
  );
}
