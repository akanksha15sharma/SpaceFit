import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FurnitureThumbnail } from '@/components/furniture-thumbnail';
import { furnitureCatalog } from '@/lib/furniture';
import { formatLength, type Unit } from '@/features/projects/model';
import { useWorkspaceStore } from '@/features/workspace/workspace-store';
import './library.css';
export function DesignLibrary() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [unit, setUnit] = useState<Unit>('m');
  const compact = useWorkspaceStore((s) => s.compactCards);
  const entries = furnitureCatalog.filter(
    (entry) =>
      (category === 'All' || entry.category === category) &&
      entry.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow">MEASURE BEFORE YOU MOVE</div>
          <h1>Design library</h1>
          <p>
            Browse the furniture available in your room editor. Dimensions are
            editable planning sizes.
          </p>
        </div>
        <Button asChild>
          <Link to="/projects">
            Open your projects <ArrowUpRight />
          </Link>
        </Button>
      </section>
      <section aria-label="Furniture catalog" className="design-library">
        <div className="library-filters">
          <label>
            <Search size={16} aria-hidden="true" />
            Search furniture
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            Furniture category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {[
                'All',
                ...new Set(furnitureCatalog.map((entry) => entry.category)),
              ].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Dimension units
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as Unit)}
            >
              <option value="m">Metres</option>
              <option value="ft">Feet</option>
            </select>
          </label>
        </div>
        <p role="status">
          {entries.length} {entries.length === 1 ? 'piece' : 'pieces'} available
        </p>
        <div className={`library-grid ${compact ? 'compact' : ''}`}>
          {entries.map((entry) => (
            <article className="library-piece" key={entry.id}>
              <FurnitureThumbnail kind={entry.kind} color={entry.color} />
              <span>{entry.category}</span>
              <h2>{entry.name}</h2>
              <p>
                {formatLength(entry.widthM, unit)} wide ×{' '}
                {formatLength(entry.depthM, unit)} deep
              </p>
              <p>{formatLength(entry.heightM, unit)} high</p>
              <details className="library-details">
                <summary>Planning details</summary>
                <p>
                  Place this piece from the Furniture panel in a saved room.
                  Adjust its dimensions, finish and rotation to suit your space.
                </p>
                <Link to="/projects">
                  Choose a room <ArrowUpRight size={13} />
                </Link>
              </details>
            </article>
          ))}
        </div>
        {entries.length === 0 && (
          <div className="empty-state">
            <h2>No furniture matches.</h2>
            <p>Try a different search or category.</p>
            <Button
              variant="outline"
              onClick={() => {
                setQuery('');
                setCategory('All');
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
        <p className="preview-note">
          Open a saved room to place these pieces. Prices are entered per piece
          in the budget planner; this catalog is not a retailer or manufacturer
          specification.
        </p>
      </section>
    </>
  );
}
