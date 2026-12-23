import { describe, expect, it } from 'vitest';
import { imagePdf, textPdf } from './pdf';
import { budgetReport, budgetReportLines } from './budget-report';
import { emptyPlan } from '../floor-plan';
import { createFurniture, furnitureCatalog } from '../furniture';
import { makeRoom } from '@/features/projects/model';
async function pdfBytes(blob: Blob): Promise<Uint8Array> {
  // jsdom's Blob has FileReader but no arrayBuffer implementation.
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.readAsArrayBuffer(blob);
  });
}
async function checkXref(blob: Blob) {
  const bytes = await pdfBytes(blob);
  const text = new TextDecoder().decode(bytes);
  const offset = Number(text.match(/startxref\n(\d+)/)?.[1]);
  expect(new TextDecoder().decode(bytes.slice(offset, offset + 4))).toBe(
    'xref',
  );
  const records = text.slice(offset).split('\n').slice(3);
  let id = 1;
  for (const record of records) {
    if (!/^\d{10} 00000 n/.test(record)) break;
    const position = Number(record.slice(0, 10));
    expect(
      new TextDecoder().decode(bytes.slice(position, position + 20)),
    ).toMatch(new RegExp(`^${id++} 0 obj`));
  }
  return text;
}
describe('PDF and budget reports', () => {
  it('paginates searchable text with valid byte offsets and escaped PDF strings', async () => {
    const blob = textPdf(
      'Budget (room)',
      Array.from({ length: 100 }, (_, i) => `Item ${i} \\ (priced)`),
    );
    expect(blob.type).toBe('application/pdf');
    const text = await checkXref(blob);
    expect(text).toContain('/Count 3');
    expect(text).toContain('Budget \\(room\\)');
    expect(text).toContain('Page 3 of 3');
  });
  it('embeds binary JPEG bytes with valid offsets', async () => {
    const jpeg = new Uint8Array([255, 216, 255, 217]);
    const text = await checkXref(imagePdf('3D', jpeg, 800, 600));
    expect(text).toContain('/Filter /DCTDecode');
    expect(text).toContain('/Width 800 /Height 600');
  });
  it('includes item prices, categories and incomplete budget assumptions', () => {
    const room = makeRoom('Studio', 'custom', 6, 5, 'm');
    room.layout = {
      ...emptyPlan(),
      budget: { currency: 'USD', limitCents: 10000 },
      furniture: [
        {
          ...createFurniture(furnitureCatalog[0]!, { x: 2, y: 2 }, room),
          priceCents: 12999,
        },
        createFurniture(furnitureCatalog[1]!, { x: 4, y: 2 }, room),
      ],
    };
    expect(budgetReport(room)).toMatchObject({
      totalCents: 12999,
      remainingCents: -2999,
      unpriced: 1,
      currency: 'USD',
    });
    expect(budgetReportLines(room).join('\n')).toContain('USD 129.99');
    expect(budgetReportLines(room).join('\n')).toContain('Unpriced');
  });
});
