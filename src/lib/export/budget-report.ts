import type { Room } from '@/features/projects/model';
import { budgetSummary, defaultBudget } from '../budget';
export function budgetReport(room: Room) {
  const budget = room.layout?.budget ?? defaultBudget;
  const items = room.layout?.furniture ?? [];
  return {
    format: 'spacefit-budget',
    version: 1,
    generatedAt: new Date().toISOString(),
    room: room.name,
    currency: budget.currency,
    limitCents: budget.limitCents,
    ...budgetSummary(items, budget),
    items: items.map((item) => ({
      id: item.id,
      name: item.name,
      catalogId: item.catalogId,
      priceCents: item.priceCents ?? null,
    })),
    note: 'Per-piece estimates. Unpriced pieces are excluded. No tax, shipping, installation or currency conversion.',
  };
}
export function budgetReportLines(room: Room): string[] {
  const report = budgetReport(room);
  // Currency codes remain readable in the PDF's built-in Latin font.
  const amount = (cents: number) =>
    `${report.currency} ${(cents / 100).toFixed(2)}`;
  return [
    `Room: ${report.room}`,
    `Generated: ${report.generatedAt}`,
    `Currency: ${report.currency}`,
    '',
    `Subtotal: ${amount(report.totalCents)}`,
    `Limit: ${report.limitCents === null ? 'Not set' : amount(report.limitCents)}`,
    `Remaining (negative = over budget): ${report.remainingCents === null ? 'Not set' : amount(report.remainingCents)}`,
    `Unpriced pieces: ${report.unpriced}`,
    '',
    'CATEGORY BREAKDOWN',
    ...report.categories.map((c) => `${c.name}: ${amount(c.cents)}`),
    '',
    'ITEMIZED FURNITURE',
    ...report.items.map(
      (i) =>
        `${i.name}: ${i.priceCents === null ? 'Unpriced' : amount(i.priceCents)}`,
    ),
    '',
    report.note,
    'Names outside the built-in PDF character set are transliterated or shown as ?. JSON preserves all characters.',
  ];
}
