import type { Room, Unit } from '@/features/projects/model';
import { formatLength } from '@/features/projects/model';
import { emptyPlan, getWalls, pointAt, wallSegments } from '../floor-plan';
import { furnitureCorners } from '../furniture';
/** Standalone scene rendering excludes selection/heatmaps and ignores interactive pan/zoom. */
export function renderPlanImage(room: Room, unit: Unit): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1600 / room.widthM, 1400 / room.lengthM);
  const left = 95,
    top = 110;
  canvas.width = Math.ceil(room.widthM * scale + 190);
  canvas.height = Math.ceil(room.lengthM * scale + 210);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas export is unavailable on this device.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#26362f';
  ctx.font = 'bold 23px sans-serif';
  ctx.fillText(`SpaceFit | ${room.name}`, 32, 38, canvas.width - 64);
  ctx.font = '15px sans-serif';
  ctx.fillText(
    `${formatLength(room.widthM, unit)} x ${formatLength(room.lengthM, unit)} | North up | Current draft`,
    32,
    67,
  );
  ctx.save();
  ctx.translate(left, top);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#f6f4ed';
  ctx.fillRect(0, 0, room.widthM, room.lengthM);
  const plan = room.layout ?? emptyPlan();
  for (const item of [...(plan.furniture ?? [])].sort(
    (a, b) => Number(b.kind === 'rug') - Number(a.kind === 'rug'),
  )) {
    const corners = furnitureCorners(item);
    ctx.beginPath();
    corners.forEach((p, i) =>
      i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y),
    );
    ctx.closePath();
    ctx.fillStyle = item.color;
    ctx.fill();
    ctx.strokeStyle = '#65765d';
    ctx.lineWidth = 1 / scale;
    ctx.stroke();
    ctx.save();
    ctx.translate(item.xM, item.yM);
    ctx.rotate((item.rotationDeg * Math.PI) / 180);
    ctx.fillStyle = '#26362f';
    ctx.textAlign = 'center';
    ctx.font = `${Math.max(9, Math.min(15, (item.widthM * scale) / 10)) / scale}px sans-serif`;
    ctx.fillText(item.name, 0, 0, item.widthM * 0.9);
    ctx.restore();
  }
  for (const wall of getWalls(room, plan)) {
    ctx.lineWidth = wall.thicknessM;
    ctx.strokeStyle = '#4b5c49';
    for (const [a, b] of wallSegments(wall, plan.openings)) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (const o of plan.openings.filter((o) => o.wallId === wall.id)) {
      const a = pointAt(wall, o.offsetM),
        b = pointAt(wall, o.offsetM + o.widthM);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = o.kind === 'window' ? '#60a4b4' : '#b47b36';
      ctx.lineWidth = (o.kind === 'window' ? 4 : 2) / scale;
      ctx.stroke();
      if (o.kind === 'door') {
        const hinge = o.hinge === 'start' ? a : b,
          edge = o.hinge === 'start' ? b : a,
          angle = Math.atan2(edge.y - hinge.y, edge.x - hinge.x),
          swing = o.hinge === 'start' ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(hinge.x, hinge.y);
        ctx.lineTo(
          hinge.x + Math.cos(angle + (swing * Math.PI) / 2) * o.widthM,
          hinge.y + Math.sin(angle + (swing * Math.PI) / 2) * o.widthM,
        );
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(
          hinge.x,
          hinge.y,
          o.widthM,
          angle,
          angle + (swing * Math.PI) / 2,
          swing < 0,
        );
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  ctx.fillStyle = '#26362f';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    formatLength(room.widthM, unit),
    left + (room.widthM * scale) / 2,
    top + room.lengthM * scale + 42,
  );
  ctx.save();
  ctx.translate(35, top + (room.lengthM * scale) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(formatLength(room.lengthM, unit), 0, 0);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.font = '12px sans-serif';
  ctx.fillText(
    'Orange: doors | Blue: windows | Planning illustration, not a construction drawing',
    32,
    canvas.height - 22,
  );
  return canvas;
}
