import { Line, Text } from 'react-konva';
import type { Conflict } from '@/lib/collision/engine';
import { formatLength, type Unit } from '@/features/projects/model';
export function CollisionOverlay({
  conflicts,
  pixel,
  unit,
}: {
  conflicts: Conflict[];
  pixel: number;
  unit: Unit;
}) {
  const doors = new Map<string, Conflict>();
  for (const conflict of conflicts)
    if (conflict.kind === 'door-blocked')
      doors.set(conflict.entities[0].id, conflict);
  return (
    <>
      {[...doors.values()].flatMap((conflict) =>
        (conflict.zones ?? []).map((polygon, index) => (
          <Line
            key={`${conflict.id}-${index}`}
            closed
            points={polygon.flatMap((p) => [p.x, p.y])}
            fill={index === 0 ? 'rgba(196,91,66,0.12)' : 'rgba(196,91,66,0.06)'}
            stroke="#c46b52"
            strokeWidth={pixel}
            dash={[5 * pixel, 3 * pixel]}
            listening={false}
          />
        )),
      )}
      {conflicts
        .filter((item) => item.kind === 'clearance')
        .slice(0, 100)
        .map((conflict) => {
          if (!conflict.closest) return null;
          const [a, b] = conflict.closest;
          return (
            <Line
              key={conflict.id}
              points={[a.x, a.y, b.x, b.y]}
              stroke="#b99046"
              strokeWidth={2 * pixel}
              dash={[4 * pixel, 3 * pixel]}
              listening={false}
            />
          );
        })}
      {conflicts
        .filter((item) => item.kind === 'clearance' && (item.gapM ?? 0) > 0.02)
        .slice(0, 100)
        .map((conflict) => {
          if (!conflict.closest) return null;
          const [a, b] = conflict.closest;
          return (
            <Text
              key={`label-${conflict.id}`}
              x={(a.x + b.x) / 2 - 35 * pixel}
              y={(a.y + b.y) / 2 - 13 * pixel}
              width={70 * pixel}
              align="center"
              text={formatLength(conflict.gapM ?? 0, unit)}
              fontSize={9 * pixel}
              fill="#79562f"
              listening={false}
            />
          );
        })}
    </>
  );
}
