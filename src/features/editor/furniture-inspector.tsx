import { useState } from 'react';
import { Copy, RotateCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fromMeters, toMeters, type Unit } from '@/features/projects/model';
import { normalizeRotation, type FurnitureItem } from '@/lib/furniture';
import type { EditCommand } from '@/lib/floor-plan';
export function FurnitureInspector({
  item,
  unit,
  onEdit,
  onDuplicate,
}: {
  item: FurnitureItem;
  unit: Unit;
  onEdit: (command: EditCommand) => boolean;
  onDuplicate: (item: FurnitureItem) => void;
}) {
  const [name, setName] = useState(item.name);
  const [x, setX] = useState(
    String(Number(fromMeters(item.xM, unit).toFixed(6))),
  );
  const [y, setY] = useState(
    String(Number(fromMeters(item.yM, unit).toFixed(6))),
  );
  const [width, setWidth] = useState(
    String(Number(fromMeters(item.widthM, unit).toFixed(6))),
  );
  const [depth, setDepth] = useState(
    String(Number(fromMeters(item.depthM, unit).toFixed(6))),
  );
  const [height, setHeight] = useState(
    String(Number(fromMeters(item.heightM, unit).toFixed(6))),
  );
  const [rotation, setRotation] = useState(String(item.rotationDeg));
  const [color, setColor] = useState(item.color);
  const fields = [
    { label: `Centre X (${unit})`, value: x, set: setX },
    { label: `Centre Y (${unit})`, value: y, set: setY },
    { label: `Furniture width (${unit})`, value: width, set: setWidth },
    { label: `Furniture depth (${unit})`, value: depth, set: setDepth },
    { label: `Furniture height (${unit})`, value: height, set: setHeight },
  ];
  return (
    <section className="furniture-properties">
      <h3>Furniture properties</h3>
      <label>
        <input
          type="checkbox"
          checked={item.locked ?? false}
          onChange={(event) =>
            onEdit({
              type: 'put-furniture',
              item: { ...item, locked: event.target.checked },
            })
          }
        />
        Lock position for optimization
      </label>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onEdit({
            type: 'put-furniture',
            item: {
              ...item,
              name: name.trim(),
              xM: toMeters(Number(x), unit),
              yM: toMeters(Number(y), unit),
              widthM: toMeters(Number(width), unit),
              depthM: toMeters(Number(depth), unit),
              heightM: toMeters(Number(height), unit),
              rotationDeg: Number(rotation),
              color,
            },
          });
        }}
      >
        <label>
          Furniture name
          <input
            required
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <div className="inspector-fields">
          {fields.map((field) => (
            <label key={field.label}>
              {field.label}
              <input
                required
                type="number"
                step="any"
                value={field.value}
                onChange={(event) => field.set(event.target.value)}
              />
            </label>
          ))}
          <label>
            Rotation (degrees)
            <input
              required
              type="number"
              step="any"
              value={rotation}
              onChange={(event) => setRotation(event.target.value)}
            />
          </label>
        </div>
        <label>
          Furniture colour
          <input
            type="color"
            value={color}
            onChange={(event) => setColor(event.target.value)}
          />
        </label>
        <p className="editor-hint">
          Apply these properties before saving the floor plan.
        </p>
        <Button type="submit" variant="outline" size="sm">
          Apply furniture
        </Button>
      </form>
      <div className="furniture-property-actions">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            onEdit({
              type: 'put-furniture',
              item: {
                ...item,
                rotationDeg: normalizeRotation(item.rotationDeg + 90),
              },
            })
          }
        >
          <RotateCw />
          Rotate 90°
        </Button>
        <Button variant="outline" size="sm" onClick={() => onDuplicate(item)}>
          <Copy />
          Duplicate furniture
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onEdit({ type: 'delete-furniture', id: item.id })}
        >
          <Trash2 />
          Remove furniture
        </Button>
      </div>
      <p className="editor-hint">
        Positions refer to the furniture centre. Resizing keeps that centre
        fixed. Height is saved metadata; this is a top view.
      </p>
    </section>
  );
}
