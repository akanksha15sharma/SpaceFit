import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { URL } from 'node:url';
import { log } from 'node:console';
const dist = new URL('../dist/', import.meta.url);
const manifest = JSON.parse(
  await readFile(new URL('.vite/manifest.json', dist), 'utf8'),
);
function staticDependencies(key, seen = new Set()) {
  if (seen.has(key)) return seen;
  seen.add(key);
  for (const imported of manifest[key]?.imports ?? [])
    staticDependencies(imported, seen);
  return seen;
}
const editorEntries = Object.entries(manifest).filter(
  ([, chunk]) => chunk.name === 'floor-plan-editor' && chunk.isDynamicEntry,
);
assert.equal(editorEntries.length, 1, 'Expected one lazy editor entry.');
for (const entry of [
  'index.html',
  'src/features/projects/project-workspace.tsx',
  'src/features/library/design-library.tsx',
  editorEntries[0][0],
]) {
  assert.ok(manifest[entry], `Missing build entry ${entry}`);
  for (const key of staticDependencies(entry))
    assert.ok(
      !/three-(core|renderer|react)/.test(manifest[key]?.file ?? key),
      `${entry} eagerly loads ${key}`,
    );
}
const viewer = staticDependencies('src/features/viewer/room-viewer-3d.tsx');
for (const part of ['three-core', 'three-renderer', 'three-react'])
  assert.ok(
    [...viewer].some((key) => (manifest[key]?.file ?? key).includes(part)),
    `Viewer does not include ${part}`,
  );
const assets = new URL('assets/', dist);
let largest = 0;
for (const name of await readdir(assets)) {
  if (!name.endsWith('.js')) continue;
  const bytes = (await stat(new URL(name, assets))).size;
  largest = Math.max(largest, bytes);
  assert.ok(
    bytes < 500000,
    `${name} exceeds the 500 kB chunk budget (${bytes})`,
  );
}
log(
  `Bundle checks passed: 3D stays lazy through 2D; largest JavaScript chunk ${(largest / 1000).toFixed(1)} kB.`,
);
