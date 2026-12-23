import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeProject, makeRoom } from '@/features/projects/model';
import { emptyPlan } from '@/lib/floor-plan';
import { createFurniture, furnitureCatalog } from '@/lib/furniture';
import { parseProjectBackup } from '@/lib/project-transfer';
import { renderPlanImage } from '@/lib/export/plan-image';
import { canvasBlob, canvasPdf } from '@/lib/export/pdf';
import { ExportPanel } from './export-panel';
vi.mock('@/lib/export/plan-image', () => ({
  renderPlanImage: vi.fn(() => document.createElement('canvas')),
}));
vi.mock('@/lib/export/pdf', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/export/pdf')>()),
  canvasBlob: vi.fn(async () => new Blob(['png'], { type: 'image/png' })),
  canvasPdf: vi.fn(async () => new Blob(['pdf'], { type: 'application/pdf' })),
}));
const saved = makeRoom('Studio', 'custom', 6, 5, 'm');
const project = makeProject('Home', 'm', saved);
const draft = {
  ...saved,
  layout: {
    ...emptyPlan(),
    budget: { currency: 'USD' as const, limitCents: 10000 },
    furniture: [
      {
        ...createFurniture(furnitureCatalog[0]!, { x: 2, y: 2 }, saved),
        priceCents: 12345,
      },
    ],
  },
};
let blobs: Blob[] = [];
let downloads: string[] = [];
beforeEach(() => {
  blobs = [];
  downloads = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  vi.stubGlobal(
    'URL',
    Object.assign(class extends URL {}, {
      createObjectURL: vi.fn((blob: Blob) => {
        blobs.push(blob);
        return 'blob:test';
      }),
      revokeObjectURL: vi.fn(),
    }),
  );
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
function blobText(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });
}
async function choose(format: string) {
  const user = userEvent.setup();
  await user.selectOptions(screen.getByLabelText('Export format'), format);
  await user.click(screen.getByRole('button', { name: 'Download export' }));
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('Download prepared:'),
  );
}
describe('editor exports', () => {
  it('backs up the whole project including the unsaved room and budget', async () => {
    render(<ExportPanel project={project} room={draft} disabled={false} />);
    await userEvent.click(screen.getByText('Export & backup'));
    await choose('project-json');
    expect(parseProjectBackup(await blobText(blobs[0]!)).rooms[0]).toEqual(
      draft,
    );
    expect(project.rooms[0]).toEqual(saved);
    expect(downloads[0]).toBe('Home.spacefit.json');
  });
  it('downloads budget JSON and searchable PDF with current totals', async () => {
    render(<ExportPanel project={project} room={draft} disabled={false} />);
    await userEvent.click(screen.getByText('Export & backup'));
    await choose('budget-json');
    expect(JSON.parse(await blobText(blobs[0]!))).toMatchObject({
      totalCents: 12345,
      remainingCents: -2345,
    });
    await choose('budget-pdf');
    expect(blobs[1]!.type).toBe('application/pdf');
    expect(await blobText(blobs[1]!)).toContain('USD 123.45');
  });
  it('routes PNG and PDF floor plans to the full-room renderer', async () => {
    render(<ExportPanel project={project} room={draft} disabled={false} />);
    await userEvent.click(screen.getByText('Export & backup'));
    await choose('plan-png');
    expect(renderPlanImage).toHaveBeenCalledWith(draft, 'm');
    expect(canvasBlob).toHaveBeenCalled();
    expect(downloads[0]).toBe('Studio-floor-plan.png');
    await choose('plan-pdf');
    expect(canvasPdf).toHaveBeenCalled();
    expect(downloads[1]).toBe('Studio-floor-plan.pdf');
  });
  it('shows export failures and prevents exporting transient previews', async () => {
    const { rerender } = render(
      <ExportPanel project={project} room={draft} disabled />,
    );
    await userEvent.click(screen.getByText('Export & backup'));
    expect(
      screen.getByRole('button', { name: 'Download export' }),
    ).toBeDisabled();
    rerender(<ExportPanel project={project} room={draft} disabled={false} />);
    vi.mocked(renderPlanImage).mockImplementationOnce(() => {
      throw new Error('Canvas export unavailable');
    });
    await userEvent.click(
      screen.getByRole('button', { name: 'Download export' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Canvas export unavailable',
    );
    expect(downloads).toHaveLength(0);
  });
});
