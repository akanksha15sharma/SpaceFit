import { useEffect, useState, type FormEvent } from 'react';
import type { Room } from '@/features/projects/model';
import { Button } from '@/components/ui/button';
import {
  budgetSummary,
  currencies,
  defaultBudget,
  money,
  parseMoney,
  type Budget,
} from '@/lib/budget';
import type { EditCommand } from '@/lib/floor-plan';
import type { SpaceSummary } from '@/lib/space-analytics';
import './analytics.css';
interface Analysis {
  current: SpaceSummary;
  saved: SpaceSummary;
}
function MoneyField({
  label,
  cents,
  onSave,
  disabled,
  optional = false,
}: {
  label: string;
  cents: number | undefined | null;
  onSave: (value: number | null) => void;
  disabled: boolean;
  optional?: boolean;
}) {
  const [value, setValue] = useState(
    cents == null ? '' : (cents / 100).toFixed(2),
  );
  const [error, setError] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = optional && value.trim() === '' ? null : parseMoney(value);
    if (parsed === null && !(optional && value.trim() === '')) {
      setError('Enter a non-negative amount with up to two decimals.');
      return;
    }
    setError('');
    onSave(parsed);
  }
  return (
    <form onSubmit={submit} className="budget-money-form">
      <label>
        {label}
        <input
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={disabled}
        />
      </label>
      <Button type="submit" variant="outline" size="sm" disabled={disabled}>
        Update
      </Button>
      {error && <span role="alert">{error}</span>}
    </form>
  );
}
export function AnalyticsDashboard({
  room,
  savedRoom,
  onApply,
  disabled,
}: {
  room: Room;
  savedRoom: Room;
  onApply: (command: EditCommand) => boolean;
  disabled: boolean;
}) {
  const budget = room.layout?.budget ?? defaultBudget;
  const items = room.layout?.furniture ?? [];
  const costs = budgetSummary(items, budget);
  const savedCosts = budgetSummary(
    savedRoom.layout?.furniture ?? [],
    savedRoom.layout?.budget ?? defaultBudget,
  );
  const [width, setWidth] = useState(0.6);
  const key = JSON.stringify({ room, savedRoom, width });
  const [state, setState] = useState<{
    key: string;
    result?: Analysis;
    error?: string;
  }>({ key: '' });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let worker: Worker | undefined;
    let cancelled = false;
    const timer = setTimeout(() => {
      try {
        worker = new Worker(new URL('./analytics.worker.ts', import.meta.url), {
          type: 'module',
        });
        worker.onmessage = ({
          data,
        }: MessageEvent<Analysis & { error?: string }>) => {
          if (cancelled) return;
          cancelled = true;
          clearTimeout(timeout);
          setState(
            data.error ? { key, error: data.error } : { key, result: data },
          );
          worker?.terminate();
        };
        worker.onerror = () => {
          if (cancelled) return;
          clearTimeout(timeout);
          if (!cancelled)
            setState({
              key,
              error: 'Space analysis failed. Retry to calculate again.',
            });
          cancelled = true;
          worker?.terminate();
        };
        worker.onmessageerror = () => {
          if (cancelled) return;
          clearTimeout(timeout);
          if (!cancelled)
            setState({ key, error: 'Could not read space analysis.' });
          cancelled = true;
          worker?.terminate();
        };
        worker.postMessage({ room, saved: savedRoom, widthM: width });
      } catch {
        clearTimeout(timeout);
        worker?.terminate();
        if (!cancelled)
          setState({
            key,
            error:
              'Web Workers are unavailable. Budget editing remains available.',
          });
        cancelled = true;
      }
    }, 180);
    const timeout = setTimeout(() => {
      if (!cancelled) {
        cancelled = true;
        worker?.terminate();
        setState({
          key,
          error: 'Space analysis timed out. Retry to calculate again.',
        });
      }
    }, 30000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(timeout);
      worker?.terminate();
    };
  }, [room, savedRoom, width, key, retry]);
  const result = state.key === key ? state.result : undefined;
  const error = state.key === key ? state.error : undefined;
  const setBudget = (next: Budget) =>
    onApply({ type: 'set-budget', budget: next });
  const fmt = (v: number | null | undefined) =>
    v == null ? '—' : `${v.toFixed(1)}%`;
  return (
    <section
      className="walking-panel analytics-dashboard"
      aria-label="Budget and space analytics"
    >
      <div className="walking-heading">
        <div>
          <h2>Budget & space insights</h2>
          <p>
            Plan your spend and compare this draft with the last saved layout.
          </p>
        </div>
        <span className="analytics-badge">Live room insights</span>
      </div>
      <div className="walking-controls">
        <label>
          Currency
          <select
            value={budget.currency}
            disabled={disabled}
            onChange={(e) =>
              setBudget({
                ...budget,
                currency: e.target.value as Budget['currency'],
              })
            }
          >
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <MoneyField
          key={`${budget.limitCents}-${budget.currency}`}
          label={`Room budget limit (${budget.currency}, blank for none)`}
          cents={budget.limitCents}
          optional
          onSave={(limitCents) => setBudget({ ...budget, limitCents })}
          disabled={disabled}
        />
        <label>
          Analytics walking width
          <select
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
          >
            {[0.45, 0.6, 0.9, 1.2].map((w) => (
              <option key={w} value={w}>
                {w.toFixed(2)} m
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="walking-footnote">
        Currency changes relabel amounts; no exchange conversion. Estimates
        exclude tax, shipping and installation. Save the floor plan to persist
        budget edits.
      </p>
      <div className="walking-metrics">
        <div>
          <span>Furniture subtotal</span>
          <strong>{money(costs.totalCents, budget.currency)}</strong>
        </div>
        <div>
          <span>
            {(costs.remainingCents ?? 0) < 0
              ? 'Over budget'
              : 'Budget remaining'}
          </span>
          <strong>
            {costs.remainingCents === null
              ? 'No limit'
              : money(Math.abs(costs.remainingCents), budget.currency)}
          </strong>
        </div>
        <div>
          <span>Unpriced pieces</span>
          <strong>{costs.unpriced}</strong>
        </div>
        <div>
          <span>Floor occupancy</span>
          <strong>{fmt(result?.current.occupancyPct)}</strong>
        </div>
        <div>
          <span>Usable floor</span>
          <strong>{fmt(result?.current.usablePct)}</strong>
        </div>
        <div>
          <span>Accessibility score</span>
          <strong>{fmt(result?.current.accessibility)}</strong>
        </div>
      </div>
      {budget.limitCents !== null && (
        <div className="budget-limit">
          <label>
            Budget used:{' '}
            {budget.limitCents === 0
              ? costs.totalCents > 0
                ? 'over zero limit'
                : 'zero limit'
              : `${((100 * costs.totalCents) / budget.limitCents).toFixed(1)}%`}
          </label>
          <progress
            aria-label="Budget used"
            max={Math.max(1, budget.limitCents)}
            value={Math.min(costs.totalCents, Math.max(1, budget.limitCents))}
          />
        </div>
      )}
      <div className="analytics-columns">
        <article>
          <h3>Expenses by category</h3>
          {costs.categories.length === 0 && (
            <p>Add furniture to start planning expenses.</p>
          )}
          {costs.categories.map((c) => (
            <div className="expense-category" key={c.name}>
              <div>
                <span>{c.name}</span>
                <strong>{money(c.cents, budget.currency)}</strong>
              </div>
              <progress
                aria-label={`${c.name} share of expenses`}
                max={Math.max(1, costs.totalCents)}
                value={c.cents}
              />
              <small>
                {costs.totalCents
                  ? ((100 * c.cents) / costs.totalCents).toFixed(1)
                  : '0'}
                % of priced subtotal
              </small>
            </div>
          ))}
        </article>
        <article>
          <h3>Furniture prices ({budget.currency})</h3>
          <p>
            Blank means unpriced; zero means free. Each piece has its own price.
          </p>
          <div className="budget-items">
            {items.map((item) => (
              <MoneyField
                key={`${item.id}-${item.priceCents}`}
                label={item.name}
                cents={item.priceCents}
                optional
                disabled={disabled}
                onSave={(value) => {
                  const updated = { ...item };
                  if (value === null) delete updated.priceCents;
                  else updated.priceCents = value;
                  onApply({ type: 'put-furniture', item: updated });
                }}
              />
            ))}
          </div>
        </article>
      </div>
      <h3>Layout comparison</h3>
      <div className="analytics-table">
        <table>
          <caption>
            Current draft versus last saved room · same walking width
          </caption>
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col">Last saved</th>
              <th scope="col">Current draft</th>
              <th scope="col">Change</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Furniture subtotal</th>
              <td>
                {money(
                  savedCosts.totalCents,
                  (savedRoom.layout?.budget ?? defaultBudget).currency,
                )}
              </td>
              <td>{money(costs.totalCents, budget.currency)}</td>
              <td>
                {budget.currency ===
                (savedRoom.layout?.budget ?? defaultBudget).currency
                  ? money(
                      costs.totalCents - savedCosts.totalCents,
                      budget.currency,
                    )
                  : 'Different currencies'}
              </td>
            </tr>
            {(['occupancyPct', 'usablePct', 'accessibility'] as const).map(
              (metric, index) => {
                const current = result?.current[metric],
                  saved = result?.saved[metric];
                return (
                  <tr key={metric}>
                    <th scope="row">
                      {
                        ['Floor occupancy', 'Usable floor', 'Accessibility'][
                          index
                        ]
                      }
                    </th>
                    <td>{fmt(saved)}</td>
                    <td>{fmt(current)}</td>
                    <td>
                      {current == null || saved == null
                        ? '—'
                        : `${current - saved >= 0 ? '+' : ''}${(current - saved).toFixed(1)} pp`}
                    </td>
                  </tr>
                );
              },
            )}
          </tbody>
        </table>
      </div>
      <p role="status">
        {error ??
          (result
            ? 'Space analytics are up to date.'
            : 'Calculating space analytics in a Web Worker…')}
      </p>
      {error && (
        <Button
          variant="outline"
          onClick={() => {
            setState({ key: '' });
            setRetry((r) => r + 1);
          }}
        >
          Retry space analytics
        </Button>
      )}
      <p className="walking-footnote">
        Occupancy estimates the union of furniture footprints, excluding rugs,
        using a bounded sample grid (nominally 5 cm). Usable floor is
        clearance-qualified area / room area. Accessibility is the largest
        connected clear region / all clearance-qualified area. Walking uses a
        conservative 10 cm grid, automatically coarsened for large rooms. These
        are planning estimates, not accessibility certification. Calculations
        update after committed edits, undo and redo; saving resets the
        comparison baseline.
      </p>
    </section>
  );
}
