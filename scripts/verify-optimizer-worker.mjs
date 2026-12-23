import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { Worker } from 'node:worker_threads';
import { URL } from 'node:url';
import { setTimeout, clearTimeout } from 'node:timers';
import { log } from 'node:console';
const assets = new URL('../dist/assets/', import.meta.url);
const files = (await readdir(assets)).filter((file) =>
  /^optimizer\.worker-.*\.js$/.test(file),
);
assert.equal(files.length, 1, 'Build before verifying the optimizer worker.');
const bootstrap = `const {parentPort}=require('node:worker_threads');globalThis.postMessage=message=>parentPort.postMessage(message);parentPort.on('message',data=>globalThis.onmessage({data}));import(${JSON.stringify(new URL(files[0], assets).href)}).then(()=>parentPort.postMessage({ready:true}));`;
const worker = new Worker(bootstrap, { eval: true });
let timeout;
const furniture = {
  id: 'a',
  catalogId: 'sofa-three',
  name: 'Sofa',
  kind: 'sofa',
  xM: 3,
  yM: 2,
  widthM: 2.2,
  depthM: 0.95,
  heightM: 0.85,
  rotationDeg: 0,
  color: '#a6b493',
  priceCents: 12995,
};
const plan = {
  version: 1,
  boundaryThicknessM: 0.15,
  partitions: [],
  openings: [],
  furniture: [furniture, { ...furniture, id: 'b' }],
};
const options = {
  seed: 42,
  iterations: 12,
  alternatives: 3,
  walking: { widthM: 0.6, cellSizeM: 0.2, start: { kind: 'auto' }, goal: null },
  weights: { collisions: 0.5, space: 0.2, access: 0.3 },
};
try {
  await new Promise((resolve, reject) => {
    timeout = setTimeout(
      () => reject(new Error('Optimizer worker timed out.')),
      30000,
    );
    worker.on('error', reject);
    worker.on('message', (data) => {
      try {
        if (data.ready) {
          worker.postMessage({
            id: 1,
            room: { widthM: 6, lengthM: 4 },
            plan,
            options,
          });
          return;
        }
        assert.equal(data.error, undefined);
        assert.equal(data.id, 1);
        assert.ok(data.result.layouts.length > 0);
        for (const layout of data.result.layouts) {
          assert.ok(layout.score.total > data.result.baseline.score.total);
          assert.ok(
            layout.score.hardConflicts <=
              data.result.baseline.score.hardConflicts,
          );
          assert.equal(layout.furniture.length, 2);
          assert.ok(
            layout.furniture.every((item) => item.priceCents === 12995),
          );
        }
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  });
  log(
    'Production optimizer worker passed: ranked improvements preserve furniture and budget properties.',
  );
} finally {
  clearTimeout(timeout);
  await worker.terminate();
}
