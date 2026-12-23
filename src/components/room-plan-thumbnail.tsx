import { useId } from 'react';
import type { Room } from '@/features/projects/model';
import { emptyPlan, getWalls, pointAt, wallSegments } from '@/lib/floor-plan';
import { furnitureCorners } from '@/lib/furniture';
export function RoomPlanThumbnail({
  room,
  label,
}: {
  room: Room;
  label?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const plan = room.layout ?? emptyPlan();
  const walls = getWalls(room, plan);
  return (
    <svg
      viewBox={`-.3 -.3 ${room.widthM + 0.6} ${room.lengthM + 0.6}`}
      role="img"
      aria-label={label ?? `${room.name} floor plan`}
      className="room-plan-thumbnail"
    >
      <defs>
        <pattern
          id={`${id}-grid`}
          width=".5"
          height=".5"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M.5 0H0V.5"
            fill="none"
            stroke="#dce5d2"
            strokeWidth=".012"
          />
        </pattern>
      </defs>
      <rect width={room.widthM} height={room.lengthM} fill="#faf7ea" />
      <rect
        width={room.widthM}
        height={room.lengthM}
        fill={`url(#${id}-grid)`}
      />
      {[...(plan.furniture ?? [])]
        .sort((a, b) => Number(b.kind === 'rug') - Number(a.kind === 'rug'))
        .map((item) => (
          <polygon
            key={item.id}
            points={furnitureCorners(item)
              .map((p) => `${p.x},${p.y}`)
              .join(' ')}
            fill={item.color}
            stroke="#718166"
            strokeWidth=".025"
          />
        ))}
      {walls.flatMap((wall) =>
        wallSegments(wall, plan.openings).map(([a, b], index) => (
          <line
            key={`${wall.id}-${index}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="#6b805e"
            strokeWidth={wall.thicknessM}
            strokeLinecap="square"
          />
        )),
      )}
      {plan.openings.map((opening) => {
        const wall = walls.find((w) => w.id === opening.wallId);
        if (!wall) return null;
        const a = pointAt(wall, opening.offsetM),
          b = pointAt(wall, opening.offsetM + opening.widthM);
        return (
          <line
            key={opening.id}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={opening.kind === 'window' ? '#71a4ac' : '#b58b4e'}
            strokeWidth=".075"
          />
        );
      })}
    </svg>
  );
}
