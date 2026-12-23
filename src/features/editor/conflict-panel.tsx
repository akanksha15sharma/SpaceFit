import { conflictDescription, entityName } from './conflict-description';
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ScanSearch } from 'lucide-react';
import { formatLength, type Room, type Unit } from '@/features/projects/model';
import { type FloorPlan } from '@/lib/floor-plan';
import type {
  CollisionOptions,
  Conflict,
  EntityRef,
} from '@/lib/collision/engine';
export function ConflictPanel({
  conflicts,
  room,
  plan,
  unit,
  options,
  onOptions,
  onFocus,
  previewing,
}: {
  conflicts: Conflict[];
  room: Room;
  plan: FloorPlan;
  unit: Unit;
  options: CollisionOptions;
  onOptions: (options: CollisionOptions) => void;
  onFocus: (ref: EntityRef) => void;
  previewing: boolean;
}) {
  const [limit, setLimit] = useState(30);
  const [filter, setFilter] = useState('all');
  const errors = conflicts.filter((item) => item.severity === 'error').length;
  const filtered = conflicts.filter(
    (item) => filter === 'all' || item.severity === filter,
  );
  return (
    <section
      id="placement-checks"
      className="conflict-panel"
      aria-label="Placement checks"
    >
      <div className="conflict-panel-header">
        <div>
          <h2>
            {conflicts.length ? (
              <AlertTriangle size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            Placement checks
          </h2>
          <p role="status" aria-live={previewing ? 'off' : 'polite'}>
            {previewing ? 'Live preview · ' : ''}
            {conflicts.length
              ? `${errors} overlaps or obstructions · ${conflicts.length - errors} planning warnings`
              : 'No conflicts found under these checks.'}
          </p>
        </div>
        <div className="conflict-settings">
          <label>
            Minimum furniture gap
            <select
              value={options.clearanceM}
              onChange={(event) =>
                onOptions({
                  ...options,
                  clearanceM: Number(event.target.value),
                })
              }
            >
              {[0, 0.3, 0.6, 0.9, 1.2].map((value) => (
                <option value={value} key={value}>
                  {value === 0 ? 'Off' : formatLength(value, unit)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Door approach per side
            <select
              value={options.doorApproachM}
              onChange={(event) =>
                onOptions({
                  ...options,
                  doorApproachM: Number(event.target.value),
                })
              }
            >
              {[0, 0.3, 0.6, 0.9].map((value) => (
                <option value={value} key={value}>
                  {formatLength(value, unit)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {conflicts.length > 0 && (
        <>
          <div className="conflict-list-heading">
            <span>
              <i className="conflict-dot error" />
              Overlap / obstruction <i className="conflict-dot warning" />
              Clearance / wall join
            </span>
            <label>
              <span className="sr-only">Filter placement warnings</span>
              <select
                value={filter}
                onChange={(event) => {
                  setFilter(event.target.value);
                  setLimit(30);
                }}
              >
                <option value="all">All checks ({conflicts.length})</option>
                <option value="error">
                  Overlaps & obstructions ({errors})
                </option>
                <option value="warning">
                  Planning warnings ({conflicts.length - errors})
                </option>
              </select>
            </label>
          </div>
          <ul className="conflict-list">
            {filtered.slice(0, limit).map((conflict) => {
              const description = conflictDescription(
                conflict,
                room,
                plan,
                unit,
              );
              return (
                <li
                  key={conflict.id}
                  className={`conflict-item ${conflict.severity}`}
                >
                  <div>
                    <span className="conflict-kind">{description.title}</span>
                    <p>{description.message}</p>
                    <span className="conflict-action">
                      {description.action}
                    </span>
                  </div>
                  <div className="conflict-focus">
                    {conflict.entities.map((ref) => (
                      <button
                        key={`${ref.kind}:${ref.id}`}
                        type="button"
                        onClick={() => onFocus(ref)}
                        aria-label={`Inspect ${entityName(ref, room, plan)}`}
                      >
                        <ScanSearch size={12} />
                        {entityName(ref, room, plan)}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
          {filtered.length > limit && (
            <button
              type="button"
              className="conflict-show-more"
              onClick={() => setLimit(limit + 30)}
            >
              Show 30 more · {filtered.length - limit} remaining
            </button>
          )}
        </>
      )}
      <p className="conflict-note">
        Checks are advisory and do not block saving. Rugs are excluded from
        furniture spacing and door obstruction checks. The gap target is a
        planning preference, not a building-code rule.
      </p>
    </section>
  );
}
