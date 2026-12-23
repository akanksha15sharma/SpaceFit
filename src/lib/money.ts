export const currencies = ['USD', 'EUR', 'GBP', 'INR'] as const;
export interface Budget {
  currency: (typeof currencies)[number];
  limitCents: number | null;
}
export const defaultBudget: Budget = { currency: 'USD', limitCents: null };
export function validMoney(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= 100_000_000_000
  );
}
export function validBudget(value: unknown): value is Budget {
  if (typeof value !== 'object' || value === null) return false;
  const b = value as Budget;
  return (
    currencies.includes(b.currency) &&
    (b.limitCents === null || validMoney(b.limitCents))
  );
}
export function parseMoney(value: string): number | null {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) return null;
  const cents = Math.round(Number(value) * 100);
  return validMoney(cents) ? cents : null;
}
export function money(cents: number, currency: Budget['currency']) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
  }).format(cents / 100);
}
