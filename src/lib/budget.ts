import { furnitureCatalog, type FurnitureItem } from './furniture';
import { type Budget } from './money';
export {
  currencies,
  defaultBudget,
  validMoney,
  validBudget,
  parseMoney,
  money,
  type Budget,
} from './money';
export function budgetSummary(items: readonly FurnitureItem[], budget: Budget) {
  const categories = new Map<string, number>();
  let totalCents = 0,
    unpriced = 0;
  for (const item of items) {
    const category =
      furnitureCatalog.find((entry) => entry.id === item.catalogId)?.category ??
      'Other';
    const price = item.priceCents ?? 0;
    totalCents += price;
    if (item.priceCents === undefined) unpriced++;
    categories.set(category, (categories.get(category) ?? 0) + price);
  }
  return {
    totalCents,
    unpriced,
    remainingCents:
      budget.limitCents === null ? null : budget.limitCents - totalCents,
    categories: [...categories]
      .map(([name, cents]) => ({ name, cents }))
      .sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name)),
  };
}
