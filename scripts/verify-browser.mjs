import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp, mkdir, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, extname, join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { setTimeout, clearTimeout } from 'node:timers';
import { setTimeout as delay } from 'node:timers/promises';
import { Buffer } from 'node:buffer';
import { log } from 'node:console';
import process from 'node:process';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const deployment = JSON.parse(
  await readFile(new URL('../vercel.json', import.meta.url), 'utf8'),
);
const policyHeaders = deployment.headers
  .find((rule) => rule.source === '/(.*)')
  .headers.map((header) => ({ name: header.key, value: header.value }));
const artifacts = await mkdtemp(join(tmpdir(), 'spacefit-browser-'));
const downloads = join(artifacts, 'downloads');
await mkdir(downloads);
const chrome = spawn(
  process.env.CHROME_BIN ?? '/usr/bin/google-chrome',
  [
    '--headless=new',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-default-browser-check',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--remote-debugging-pipe',
    `--user-data-dir=${join(artifacts, 'profile')}`,
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] },
);
let chromeErrors = '';
chrome.stderr.on('data', (bytes) => {
  chromeErrors += bytes.toString();
});
let sequence = 0,
  buffer = '';
const pending = new Map();
const events = [];
chrome.stdio[4].on('data', (bytes) => {
  buffer += bytes.toString();
  let split;
  while ((split = buffer.indexOf('\0')) >= 0) {
    const raw = buffer.slice(0, split);
    buffer = buffer.slice(split + 1);
    if (!raw) continue;
    const message = JSON.parse(raw);
    if (message.id) {
      const job = pending.get(message.id);
      if (job) {
        clearTimeout(job.timer);
        pending.delete(message.id);
        if (message.error) job.reject(new Error(JSON.stringify(message.error)));
        else job.resolve(message.result);
      }
    } else {
      events.push(message);
      if (message.method === 'Fetch.requestPaused') void fulfill(message);
    }
  }
});
let browserFailure = null;
function failBrowser(error) {
  browserFailure = new Error(`${error.message}\n${chromeErrors.slice(-2000)}`);
  for (const job of pending.values()) {
    clearTimeout(job.timer);
    job.reject(browserFailure);
  }
  pending.clear();
}
chrome.on('error', failBrowser);
chrome.on('exit', (code, signal) =>
  failBrowser(new Error(`Chrome exited (${code ?? signal}).`)),
);
chrome.stdio[3].on('error', failBrowser);
chrome.stdio[4].on('error', failBrowser);
function command(method, params = {}, sessionId) {
  if (browserFailure) return Promise.reject(browserFailure);
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(
        new Error(`CDP timed out: ${method}\n${chromeErrors.slice(-1000)}`),
      );
    }, 20000);
    pending.set(id, { resolve, reject, timer });
    chrome.stdio[3].write(
      JSON.stringify({
        id,
        method,
        params,
        ...(sessionId ? { sessionId } : {}),
      }) + '\0',
    );
  });
}
// Serve the production files through DevTools interception: no listening socket or external requests.
async function fulfill(message) {
  const { requestId, request } = message.params;
  try {
    const url = new URL(request.url);
    let body = Buffer.alloc(0),
      type = 'text/css',
      responseCode = 200;
    if (url.hostname === 'localhost') {
      let file = resolve(root, '.' + decodeURIComponent(url.pathname));
      if (!file.startsWith(root)) throw new Error('Invalid path');
      if (!extname(file)) file = join(root, 'index.html');
      body = await readFile(file);
      const types = {
        '.html': 'text/html',
        '.js': 'application/javascript',
        '.css': 'text/css',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
      };
      type = types[extname(file)] ?? 'application/octet-stream';
    }
    await command(
      'Fetch.fulfillRequest',
      {
        requestId,
        responseCode,
        responseHeaders: [
          { name: 'Content-Type', value: type },
          { name: 'Access-Control-Allow-Origin', value: '*' },
          ...policyHeaders,
        ],
        body: body.toString('base64'),
      },
      message.sessionId,
    );
  } catch {
    await command(
      'Fetch.fulfillRequest',
      { requestId: message.params.requestId, responseCode: 404 },
      message.sessionId,
    ).catch(() => {});
  }
}
let session;
const cdp = (method, params = {}) => command(method, params, session);
async function evaluate(expression) {
  const result = await cdp('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  });
  if (result.exceptionDetails)
    throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function waitFor(expression, label = expression, timeout = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(expression)) return;
    await delay(100);
  }
  throw new Error(
    `Browser condition timed out: ${label}\n${await evaluate('document.body.innerText.slice(-2500)')}`,
  );
}
async function button(name) {
  await evaluate(
    `(()=>{const b=[...document.querySelectorAll('button,a')].find(e=>(e.getAttribute('aria-label')||e.textContent.trim())===${JSON.stringify(name)});if(!b||b.disabled)throw Error('Button unavailable: '+${JSON.stringify(name)});b.click();})()`,
  );
}
async function field(label, value) {
  await evaluate(
    `(()=>{const l=[...document.querySelectorAll('label')].find(e=>e.textContent.trim().startsWith(${JSON.stringify(label)}));const e=l?.querySelector('input,select');if(!e)throw Error('Field missing: '+${JSON.stringify(label)});const proto=e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`,
  );
}
async function screenshot(name) {
  const { data } = await cdp('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  });
  await writeFile(join(artifacts, name), Buffer.from(data, 'base64'));
}
async function download(action, suffix) {
  const start = events.length;
  await action();
  let completed;
  for (let i = 0; i < 200; i++) {
    completed = events
      .slice(start)
      .find(
        (e) =>
          e.method === 'Browser.downloadProgress' &&
          e.params.state === 'completed',
      );
    if (completed) break;
    await delay(100);
  }
  assert.ok(completed, `Download did not complete: ${suffix}`);
  const began = events
    .slice(start)
    .find(
      (e) =>
        e.method === 'Browser.downloadWillBegin' &&
        e.params.guid === completed.params.guid,
    );
  assert.ok(began.params.suggestedFilename.endsWith(suffix));
  const path = join(downloads, began.params.suggestedFilename);
  const bytes = await readFile(path);
  assert.ok(bytes.length > 100);
  if (suffix.endsWith('.png')) {
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.ok(bytes.readUInt32BE(16) > 100);
  }
  if (suffix.endsWith('.pdf')) {
    assert.equal(bytes.subarray(0, 8).toString(), '%PDF-1.4');
    assert.ok(bytes.includes(Buffer.from('%%EOF')));
  }
  return { path, bytes };
}
async function upload(path) {
  const { root } = await cdp('DOM.getDocument');
  const { nodeId } = await cdp('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: 'input[type=file]',
  });
  await cdp('DOM.setFileInputFiles', { nodeId, files: [path] });
}
const checks = [];
try {
  await command('Browser.getVersion');
  const { targetId } = await command('Target.createTarget', {
    url: 'about:blank',
  });
  ({ sessionId: session } = await command('Target.attachToTarget', {
    targetId,
    flatten: true,
  }));
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('DOM.enable');
  await cdp('Fetch.enable', {
    patterns: [{ urlPattern: '*', requestStage: 'Request' }],
  });
  await command('Browser.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: downloads,
    eventsEnabled: true,
  });
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp('Page.navigate', { url: 'http://localhost/projects' });
  await waitFor(
    `!![...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='New project'&&!e.disabled)`,
  );
  await button('New project');
  await field('Project name', 'Browser Home');
  await field('Room name', 'Browser Studio');
  await button('Create project');
  await waitFor(`document.body.innerText.includes('Open floor plan')`);
  await button('Open floor plan');
  await waitFor(`!!document.querySelector('canvas')`);
  checks.push('Created and opened a room through the UI');
  assert.equal(
    await evaluate(
      `performance.getEntriesByType('resource').some(e=>/three-(core|renderer|react)-/.test(e.name))`,
    ),
    false,
    '3D modules loaded in 2D',
  );
  checks.push('3D runtime stays unloaded in 2D');
  await button('Add Three-seat sofa');
  await waitFor(`!!document.querySelector('.budget-items input')`);
  await field('Three-seat sofa', '129.95');
  await evaluate(`document.querySelector('.budget-items form button').click()`);
  await field('Room budget limit', '1000');
  await evaluate(
    `[...document.querySelectorAll('label')].find(e=>e.textContent.includes('Room budget limit')).closest('form').querySelector('button').click()`,
  );
  await waitFor(`document.body.innerText.includes('$129.95')`);
  await button('Save floor plan');
  await waitFor(
    `document.body.innerText.includes('Floor plan saved in this browser.')`,
  );
  await waitFor(
    `document.body.innerText.includes('Space analytics are up to date.')`,
  );
  checks.push('Furniture prices, budget, IndexedDB save and analytics worker');
  await evaluate(`document.querySelector('.transfer-panel summary').click()`);
  for (const [format, suffix] of [
    ['plan-png', 'floor-plan.png'],
    ['plan-pdf', 'floor-plan.pdf'],
    ['budget-pdf', 'budget.pdf'],
    ['budget-json', 'budget.json'],
    ['project-json', '.spacefit.json'],
  ]) {
    await field('Export format', format);
    const result = await download(() => button('Download export'), suffix);
    if (format === 'project-json') {
      const backup = JSON.parse(result.bytes.toString());
      assert.equal(
        backup.project.rooms[0].layout.furniture[0].priceCents,
        12995,
      );
      assert.equal(backup.project.rooms[0].layout.budget.limitCents, 100000);
    }
    if (format === 'budget-json')
      assert.equal(JSON.parse(result.bytes.toString()).totalCents, 12995);
    checks.push(`${format} download`);
  }
  await screenshot('desktop-editor.png');
  await button('3D room');
  await waitFor(
    `!![...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='3D snapshot PNG'&&!e.disabled)`,
    'WebGL viewer readiness',
  );
  // Wait for the scene's layout effects and demand frame, then capture actual pixels.
  await evaluate(
    `new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))`,
  );
  await download(() => button('3D snapshot PNG'), '3d-snapshot.png');
  await download(() => button('3D snapshot PDF'), '3d-snapshot.pdf');
  await screenshot('desktop-3d.png');
  checks.push('WebGL room and 3D PNG/PDF snapshots');
  await button('2D plan');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await evaluate(`window.scrollTo(0,0)`);
  await delay(250);
  const overflow = await evaluate(
    `({scroll:document.documentElement.scrollWidth,width:innerWidth})`,
  );
  assert.ok(
    overflow.scroll <= overflow.width + 1,
    `Mobile overflow: ${JSON.stringify(overflow)}`,
  );
  await screenshot('mobile-editor.png');
  await cdp('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Tab',
    code: 'Tab',
  });
  await evaluate(`document.querySelector('.transfer-panel summary').focus()`);
  const focus = await evaluate(
    `({tag:document.activeElement.tagName,outline:getComputedStyle(document.activeElement).outlineStyle})`,
  );
  assert.equal(focus.tag, 'SUMMARY');
  assert.notEqual(focus.outline, 'none');
  await cdp('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  });
  assert.equal(
    await evaluate(
      `getComputedStyle(document.querySelector('.transfer-content')).animationName`,
    ),
    'none',
  );
  checks.push('390px layout, keyboard focus and reduced motion');
  await cdp('Page.reload');
  await waitFor(`document.body.innerText.includes('$129.95')`);
  checks.push('Budget and furniture survive browser reload');
  await button('My spaces');
  await waitFor(`!!document.querySelector('input[type=file]')`);
  const invalid = join(artifacts, 'invalid.json');
  await writeFile(invalid, '{');
  await upload(invalid);
  await waitFor(
    `document.body.innerText.includes('This file is not valid JSON.')`,
  );
  checks.push('Invalid JSON rejected in browser');
  const files = await readdir(downloads);
  const backup = join(
    downloads,
    files.find((f) => f.endsWith('.spacefit.json')),
  );
  await upload(backup);
  await waitFor(`document.body.innerText.includes('Backup validated.')`);
  await button('Import as new project');
  await waitFor(
    `document.body.innerText.includes('Imported Browser Home as a new project.')`,
  );
  assert.equal(
    await evaluate(
      `document.querySelectorAll('nav[aria-label="Saved projects"] button').length`,
    ),
    2,
  );
  checks.push('JSON import creates a second saved project');
  await screenshot('mobile-import.png');
  const exceptions = events.filter(
    (e) => e.method === 'Runtime.exceptionThrown',
  );
  assert.deepEqual(exceptions, [], 'Uncaught browser exceptions');
  await writeFile(
    join(artifacts, 'results.json'),
    JSON.stringify(
      {
        checks,
        downloads: await readdir(downloads),
        uncaughtExceptions: exceptions.length,
      },
      null,
      2,
    ),
  );
  log(`Browser checks passed (${checks.length}). Artifacts: ${artifacts}`);
  checks.forEach((check) => log(`  ✓ ${check}`));
} catch (error) {
  if (session && !browserFailure)
    await screenshot('failure.png').catch(() => {});
  log(`Browser artifacts: ${artifacts}`);
  throw error;
} finally {
  for (const job of pending.values()) clearTimeout(job.timer);
  chrome.kill();
}
