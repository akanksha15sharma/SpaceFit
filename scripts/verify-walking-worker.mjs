import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { Worker } from 'node:worker_threads';
import { clearTimeout, setTimeout } from 'node:timers';
import { URL } from 'node:url';
import { log } from 'node:console';

const assets = new URL('../dist/assets/', import.meta.url);
const entries = (await readdir(assets)).filter((file) =>
  /^walking\.worker-.*\.js$/.test(file),
);
assert.equal(
  entries.length,
  1,
  'Build the application before checking its worker.',
);
const bundleUrl = new URL(entries[0], assets).href;
// Adapt browser messaging only. The engine and worker entry are the actual production bundle.
const bootstrap = `
  const { parentPort } = require('node:worker_threads');
  globalThis.postMessage = (message, transfer) => parentPort.postMessage(message, transfer);
  parentPort.on('message', data => globalThis.onmessage({ data }));
  import(${JSON.stringify(bundleUrl)}).then(
    () => parentPort.postMessage({ type: 'ready' }),
    error => parentPort.postMessage({ type: 'load-error', error: error.message })
  );
`;
const worker = new Worker(bootstrap, { eval: true });
const room = { widthM: 6, lengthM: 4 };
const plan = {
  version: 1,
  boundaryThicknessM: 0.15,
  partitions: [
    {
      id: 'partition',
      start: { x: 3, y: 0 },
      end: { x: 3, y: 4 },
      thicknessM: 0.15,
    },
  ],
  openings: [
    {
      id: 'door',
      wallId: 'partition',
      kind: 'door',
      offsetM: 1.4,
      widthM: 1.2,
      hinge: 'start',
    },
  ],
  furniture: [],
};
const request = (id, widthM) => ({
  type: 'analyse',
  id,
  room,
  plan,
  options: {
    widthM,
    cellSizeM: 0.05,
    start: { kind: 'point', point: { x: 1, y: 2 } },
    goal: { x: 5, y: 2 },
  },
});
let timeout;
try {
  await new Promise((resolve, reject) => {
    timeout = setTimeout(
      () => reject(new Error('Production worker timed out.')),
      30000,
    );
    worker.on('error', reject);
    worker.on('message', (message) => {
      try {
        if (message.type === 'ready') {
          worker.postMessage(request(1, 0.6));
          return;
        }
        if (message.type !== 'result')
          throw new Error(message.error ?? 'Unexpected worker response.');
        assert.ok(ArrayBuffer.isView(message.result.states));
        assert.ok(message.result.states.length > 0);
        if (message.id === 1) {
          assert.equal(message.result.routeStatus, 'found');
          assert.ok(message.result.path.length >= 4);
          assert.equal(message.result.inaccessibleCount, 0);
          worker.postMessage(request(2, 1.5));
        } else {
          assert.equal(message.id, 2);
          assert.equal(message.result.routeStatus, 'unreachable');
          assert.equal(message.result.inaccessibleCount, 1);
          assert.ok(
            message.result.narrowPassages.some(
              (passage) => passage.kind === 'door',
            ),
          );
          resolve();
        }
      } catch (error) {
        reject(error);
      }
    });
  });
  log(
    'Production walking worker passed: narrow walker routes, wide walker is blocked, typed-array results transferred.',
  );
} finally {
  clearTimeout(timeout);
  await worker.terminate();
}
