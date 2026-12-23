import { URL } from 'node:url';
import { setTimeout, clearTimeout } from 'node:timers';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { Worker } from 'node:worker_threads';
import { log } from 'node:console';
const assets = new URL('../dist/assets/', import.meta.url);
const files = (await readdir(assets)).filter((file) =>
  /^analytics\.worker-.*\.js$/.test(file),
);
assert.equal(files.length, 1, 'Build first to generate the analytics worker.');
const bootstrap = `
const {parentPort}=require('node:worker_threads');
globalThis.postMessage=message=>parentPort.postMessage(message);
parentPort.on('message',data=>globalThis.onmessage({data}));
import(${JSON.stringify(new URL(files[0], assets).href)}).then(()=>parentPort.postMessage({ready:true}));
`;
const worker = new Worker(bootstrap, { eval: true });
let timeout;
try {
  await new Promise((resolve, reject) => {
    timeout = setTimeout(
      () => reject(new Error('Analytics worker timed out')),
      30000,
    );
    worker.on('error', reject);
    worker.on('message', (data) => {
      try {
        if (data.ready) {
          const room = {
            id: 'room',
            name: 'Room',
            kind: 'custom',
            widthM: 4,
            lengthM: 4,
            layout: {
              version: 1,
              boundaryThicknessM: 0.15,
              partitions: [],
              openings: [],
              furniture: [],
            },
          };
          worker.postMessage({ room, saved: room, widthM: 0.6 });
          return;
        }
        assert.equal(data.error, undefined);
        assert.equal(data.current.occupiedM2, 0);
        assert.ok(data.current.usablePct > 0 && data.current.usablePct < 100);
        assert.equal(data.current.accessibility, 100);
        assert.deepEqual(data.current, data.saved);
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  });
  log(
    'Production analytics worker passed: occupancy, clearance, connectivity and saved-layout comparison.',
  );
} finally {
  clearTimeout(timeout);
  await worker.terminate();
}
