import { FurnitureThumbnail } from '@/components/furniture-thumbnail';
import { useState } from 'react';
import { Armchair, Plus, Search, GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { furnitureCatalog, type CatalogEntry } from '@/lib/furniture';
import { formatLength, type Unit } from '@/features/projects/model';
export const furnitureDragType = 'application/x-spacefit-furniture';
export function FurnitureCatalog({
  unit,
  disabled,
  onAdd,
}: {
  unit: Unit;
  disabled: boolean;
  onAdd: (entry: CatalogEntry) => void;
}) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const entries = furnitureCatalog.filter(
    (entry) =>
      (category === 'All' || entry.category === category) &&
      entry.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section className="furniture-catalog" aria-label="Furniture catalog">
      <div className="furniture-catalog-header">
        <div>
          <h2>
            <Armchair size={19} />
            Furniture library
          </h2>
          <p>Drag onto the plan, or add to the room centre.</p>
        </div>
        <div className="furniture-catalog-filters">
          <label>
            <span className="sr-only">Search furniture</span>
            <Search size={13} />
            <input
              type="search"
              placeholder="Find a piece…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label>
            <span className="sr-only">Furniture category</span>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              {[
                'All',
                'Living',
                'Bedroom',
                'Dining',
                'Office',
                'Storage',
                'Decor',
              ].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="furniture-catalog-cards">
        {entries.map((entry) => (
          <article
            key={entry.id}
            className="furniture-catalog-card"
            draggable={!disabled}
            onDragStart={(event) => {
              if (disabled) {
                event.preventDefault();
                return;
              }
              event.dataTransfer.setData(furnitureDragType, entry.id);
              event.dataTransfer.effectAllowed = 'copy';
            }}
          >
            <span className="furniture-drag-hint" aria-hidden="true">
              <GripVertical size={12} />
            </span>
            <FurnitureThumbnail kind={entry.kind} color={entry.color} />
            <span className="furniture-category-label">{entry.category}</span>
            <h3>{entry.name}</h3>
            <p>
              {formatLength(entry.widthM, unit)} ×{' '}
              {formatLength(entry.depthM, unit)}
            </p>
            <Button
              size="sm"
              variant="outline"
              disabled={disabled}
              onClick={() => onAdd(entry)}
              aria-label={`Add ${entry.name}`}
            >
              <Plus />
              Add to room
            </Button>
          </article>
        ))}
      </div>
      {entries.length === 0 && (
        <p className="furniture-empty">
          No pieces match your search. Try a different name or category.
        </p>
      )}
      <p className="furniture-catalog-note">
        Typical planning sizes, not product specifications. Width × depth; edit
        dimensions after placing.
      </p>
    </section>
  );
}
