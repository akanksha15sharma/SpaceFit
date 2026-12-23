/** Minimal PDF 1.4 writer for paginated text and a single JPEG, without a large PDF dependency. */
const encode = (text: string) => new TextEncoder().encode(text);
function ascii(text: string) {
  return text
    .normalize('NFKD')
    .replace(/[^\x20-\x7e]/g, '?')
    .replace(/[\\()]/g, '\\$&');
}
function concatenate(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(
    parts.reduce((total, p) => total + p.length, 0),
  );
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}
function stream(bytes: Uint8Array, dictionary = '') {
  return concatenate([
    encode(`<< /Length ${bytes.length} ${dictionary} >>\nstream\n`),
    bytes,
    encode('\nendstream'),
  ]);
}
function document(objects: Uint8Array[]): Blob {
  const pieces = [encode('%PDF-1.4\n%SpaceFit\n')];
  const offsets = [0];
  let length = pieces[0]!.length;
  objects.forEach((object, i) => {
    offsets.push(length);
    const piece = concatenate([
      encode(`${i + 1} 0 obj\n`),
      object,
      encode('\nendobj\n'),
    ]);
    pieces.push(piece);
    length += piece.length;
  });
  const xref = length;
  pieces.push(
    encode(
      `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
        .slice(1)
        .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
        .join(
          '',
        )}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`,
    ),
  );
  return new Blob([concatenate(pieces)], { type: 'application/pdf' });
}
export function textPdf(title: string, lines: string[]): Blob {
  const wrapped = lines.flatMap((line) => {
    const chunks: string[] = [];
    let rest = line;
    while (rest.length > 92) {
      let split = rest.lastIndexOf(' ', 92);
      if (split < 25) split = 92;
      chunks.push(rest.slice(0, split));
      rest = rest.slice(split).trimStart();
    }
    return [...chunks, rest];
  });
  const pages: string[][] = [];
  for (let i = 0; i < Math.max(1, wrapped.length); i += 43)
    pages.push(wrapped.slice(i, i + 43));
  const objects = [
    encode('<< /Type /Catalog /Pages 2 0 R >>'),
    encode(
      `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`,
    ),
    encode('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'),
  ];
  pages.forEach((page, index) => {
    const content = `BT /F1 16 Tf 44 795 Td (${ascii(title.slice(0, 80))}) Tj /F1 10 Tf 0 -30 Td 16 TL ${page.map((line) => `(${ascii(line)}) Tj T*`).join('\n')} ET\nBT /F1 9 Tf 44 28 Td (SpaceFit | Page ${index + 1} of ${pages.length}) Tj ET`;
    const contentId = objects.length + 2;
    objects.push(
      encode(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`,
      ),
      stream(encode(content)),
    );
  });
  return document(objects);
}
export function imagePdf(
  title: string,
  jpeg: Uint8Array,
  width: number,
  height: number,
): Blob {
  const scale = Math.min(507 / width, 700 / height),
    w = width * scale,
    h = height * scale;
  return document([
    encode('<< /Type /Catalog /Pages 2 0 R >>'),
    encode('<< /Type /Pages /Count 1 /Kids [4 0 R] >>'),
    encode('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'),
    encode(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> /XObject << /Im1 6 0 R >> >> /Contents 5 0 R >>',
    ),
    stream(
      encode(
        `BT /F1 14 Tf 44 795 Td (${ascii(title.slice(0, 80))}) Tj ET\nq ${w.toFixed(3)} 0 0 ${h.toFixed(3)} ${((595 - w) / 2).toFixed(3)} ${(760 - h).toFixed(3)} cm /Im1 Do Q\nBT /F1 9 Tf 44 28 Td (SpaceFit | Planning illustration - not a construction drawing) Tj ET`,
      ),
    ),
    stream(
      jpeg,
      `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
    ),
  ]);
}
export async function canvasBlob(
  canvas: HTMLCanvasElement,
  type = 'image/png',
): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error('Could not encode this image.')),
      type,
      0.94,
    ),
  );
}
export async function canvasPdf(canvas: HTMLCanvasElement, title: string) {
  const jpeg = await canvasBlob(canvas, 'image/jpeg');
  return imagePdf(
    title,
    new Uint8Array(await jpeg.arrayBuffer()),
    canvas.width,
    canvas.height,
  );
}
