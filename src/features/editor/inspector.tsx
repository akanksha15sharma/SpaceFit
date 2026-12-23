import { roomHeight, openingElevation } from '@/lib/room-elevation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  boundaryIds,
  distance,
  type EditCommand,
  type FloorPlan,
  type Opening,
  type Wall,
} from '@/lib/floor-plan';
import {
  fromMeters,
  toMeters,
  type Room,
  type Unit,
} from '@/features/projects/model';
function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        required
        step="any"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
interface Base {
  unit: Unit;
  onEdit: (command: EditCommand) => boolean;
}
export function RoomInspector({
  room,
  plan,
  unit,
  onEdit,
}: { room: Room; plan: FloorPlan } & Base) {
  const [width, setWidth] = useState(String(fromMeters(room.widthM, unit)));
  const [length, setLength] = useState(String(fromMeters(room.lengthM, unit)));
  const [height, setHeight] = useState(
    String(fromMeters(roomHeight(room), unit)),
  );
  const [thickness, setThickness] = useState(
    String(fromMeters(plan.boundaryThicknessM, unit)),
  );
  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onEdit({
            type: 'resize',
            widthM: toMeters(Number(width), unit),
            lengthM: toMeters(Number(length), unit),
            heightM: toMeters(Number(height), unit),
          });
        }}
      >
        <h3>Room dimensions</h3>
        <div className="inspector-fields">
          <NumberField
            label={`Width (${unit})`}
            value={width}
            onChange={setWidth}
          />
          <NumberField
            label={`Length (${unit})`}
            value={length}
            onChange={setLength}
          />
        </div>
        <NumberField
          label={`Room height (${unit})`}
          value={height}
          onChange={setHeight}
        />
        <Button variant="outline" size="sm" type="submit">
          Apply dimensions
        </Button>
      </form>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onEdit({
            type: 'boundary-thickness',
            value: toMeters(Number(thickness), unit),
          });
        }}
      >
        <NumberField
          label={`Perimeter thickness (${unit})`}
          value={thickness}
          onChange={setThickness}
        />
        <Button variant="outline" size="sm" type="submit">
          Apply thickness
        </Button>
      </form>
      <p className="editor-hint">
        Dimensions are measured along the perimeter wall centre lines. Resize is
        rejected if it would exclude a partition or opening.
      </p>
    </>
  );
}
export function WallInspector({ wall, unit, onEdit }: { wall: Wall } & Base) {
  const [x1, setX1] = useState(String(fromMeters(wall.start.x, unit)));
  const [y1, setY1] = useState(String(fromMeters(wall.start.y, unit)));
  const [x2, setX2] = useState(String(fromMeters(wall.end.x, unit)));
  const [y2, setY2] = useState(String(fromMeters(wall.end.y, unit)));
  const [thickness, setThickness] = useState(
    String(fromMeters(wall.thicknessM, unit)),
  );
  const boundary = boundaryIds.some((id) => id === wall.id);
  return (
    <section>
      <h3>
        {boundary
          ? `${wall.id[0]?.toUpperCase()}${wall.id.slice(1)} perimeter wall`
          : 'Partition wall'}
      </h3>
      <p className="editor-hint">
        {fromMeters(distance(wall.start, wall.end), unit).toFixed(2)} {unit}{' '}
        long
      </p>
      {boundary ? (
        <p className="editor-hint">
          Edit room dimensions and perimeter thickness below. The rectangular
          perimeter stays connected.
        </p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onEdit({
              type: 'put-wall',
              wall: {
                ...wall,
                start: {
                  x: toMeters(Number(x1), unit),
                  y: toMeters(Number(y1), unit),
                },
                end: {
                  x: toMeters(Number(x2), unit),
                  y: toMeters(Number(y2), unit),
                },
                thicknessM: toMeters(Number(thickness), unit),
              },
            });
          }}
        >
          <div className="inspector-fields">
            <NumberField
              label={`Start X (${unit})`}
              value={x1}
              onChange={setX1}
            />
            <NumberField
              label={`Start Y (${unit})`}
              value={y1}
              onChange={setY1}
            />
            <NumberField
              label={`End X (${unit})`}
              value={x2}
              onChange={setX2}
            />
            <NumberField
              label={`End Y (${unit})`}
              value={y2}
              onChange={setY2}
            />
          </div>
          <NumberField
            label={`Wall thickness (${unit})`}
            value={thickness}
            onChange={setThickness}
          />
          <Button type="submit" variant="outline" size="sm">
            Apply wall
          </Button>
          <p className="editor-hint">
            Removing a partition also removes the doors and windows attached to
            it.
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onEdit({ type: 'delete-wall', id: wall.id })}
          >
            Remove partition
          </Button>
        </form>
      )}
    </section>
  );
}
export function OpeningInspector({
  opening,
  walls,
  roomHeightM,
  unit,
  onEdit,
}: { opening: Opening; walls: Wall[]; roomHeightM: number } & Base) {
  const [wallId, setWallId] = useState(opening.wallId);
  const [offset, setOffset] = useState(
    String(fromMeters(opening.offsetM, unit)),
  );
  const [width, setWidth] = useState(String(fromMeters(opening.widthM, unit)));
  const [hinge, setHinge] = useState(opening.hinge);
  const elevation = openingElevation(roomHeightM, opening);
  const [height, setHeight] = useState(
    String(fromMeters(elevation.heightM, unit)),
  );
  const [sill, setSill] = useState(String(fromMeters(elevation.bottomM, unit)));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onEdit({
      type: 'put-opening',
      opening: {
        ...opening,
        wallId,
        offsetM: toMeters(Number(offset), unit),
        widthM: toMeters(Number(width), unit),
        hinge,
        heightM: toMeters(Number(height), unit),
        sillHeightM:
          opening.kind === 'window' ? toMeters(Number(sill), unit) : 0,
      },
    });
  };
  return (
    <form onSubmit={submit}>
      <h3>{opening.kind === 'door' ? 'Door' : 'Window'} properties</h3>
      <label>
        Attached wall
        <select
          value={wallId}
          onChange={(event) => setWallId(event.target.value)}
        >
          {walls.map((wall, index) => (
            <option key={wall.id} value={wall.id}>
              {index < 4 ? wall.id : `Partition ${index - 3}`}
            </option>
          ))}
        </select>
      </label>
      <NumberField
        label={`Offset from wall start (${unit})`}
        value={offset}
        onChange={setOffset}
      />
      <NumberField
        label={`Opening width (${unit})`}
        value={width}
        onChange={setWidth}
      />
      <NumberField
        label={`Opening height (${unit})`}
        value={height}
        onChange={setHeight}
      />
      {opening.kind === 'window' && (
        <NumberField
          label={`Window sill height (${unit})`}
          value={sill}
          onChange={setSill}
        />
      )}
      {opening.kind === 'door' && (
        <label>
          Hinge
          <select
            value={hinge}
            onChange={(event) =>
              setHinge(event.target.value as Opening['hinge'])
            }
          >
            <option value="start">Start of opening</option>
            <option value="end">End of opening</option>
          </select>
        </label>
      )}
      <Button type="submit" variant="outline" size="sm">
        Apply opening
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onEdit({ type: 'delete-opening', id: opening.id })}
      >
        Remove {opening.kind}
      </Button>
    </form>
  );
}
