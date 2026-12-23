import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { URL } from 'node:url';
import { JSDOM } from 'jsdom';
import { log } from 'node:console';
const root = new URL('../', import.meta.url),
  dist = new URL('dist/', root);
const config = JSON.parse(await readFile(new URL('vercel.json', root), 'utf8'));
assert.equal(config.framework, 'vite');
assert.equal(config.outputDirectory, 'dist');
assert.equal(config.installCommand, 'npm ci');
assert.equal(config.buildCommand, 'npm run build');
const destinations = [
  '/workspace',
  '/projects',
  '/projects/project/rooms/room/edit',
  '/library',
  '/guide',
  '/settings',
];
const matches = (source, path) =>
  source.endsWith('/:path*')
    ? path === source.slice(0, -'/:path*'.length) ||
      path.startsWith(source.slice(0, -'/:path*'.length) + '/')
    : path === source;
for (const route of destinations)
  assert.ok(
    config.rewrites.some(
      (rule) =>
        matches(rule.source, route) && rule.destination === '/index.html',
    ),
    `Missing SPA rewrite for ${route}`,
  );
assert.ok(
  !config.rewrites.some((rule) => matches(rule.source, '/assets/missing.js')),
  'Missing assets must not become HTML',
);
for (const route of destinations)
  assert.ok(
    config.headers.some(
      (rule) =>
        matches(rule.source, route) &&
        rule.headers.some(
          (header) =>
            header.key === 'X-Robots-Tag' && header.value.includes('noindex'),
        ),
    ),
    `Application route should be noindex: ${route}`,
  );
const globalHeaders = config.headers.find(
  (rule) => rule.source === '/(.*)',
).headers;
for (const key of [
  'X-Content-Type-Options',
  'Content-Security-Policy',
  'Referrer-Policy',
])
  assert.ok(globalHeaders.some((header) => header.key === key));
const csp = globalHeaders.find(
  (h) => h.key === 'Content-Security-Policy',
).value;
assert.ok(csp.includes("worker-src 'self'"));
assert.ok(csp.includes('https://images.unsplash.com'));
assert.ok(!csp.includes("'unsafe-eval'"));
const html = await readFile(new URL('index.html', dist), 'utf8');
const dom = new JSDOM(html);
const doc = dom.window.document;
assert.ok(doc.title.includes('SpaceFit'));
assert.ok(
  doc.querySelector('meta[name=description]')?.content.includes('2D and 3D'),
);
for (const property of [
  'og:title',
  'og:description',
  'og:image',
  'og:image:alt',
])
  assert.ok(doc.querySelector(`meta[property="${property}"]`)?.content);
assert.equal(
  doc.querySelector('meta[name="twitter:card"]')?.content,
  'summary_large_image',
);
const origin = doc.querySelector('link[rel="canonical"]')?.href;
const robots = await readFile(new URL('robots.txt', dist), 'utf8');
if (origin) {
  assert.equal(new URL(origin).pathname, '/');
  assert.equal(
    doc.querySelector('meta[property="og:image"]').content,
    new URL('social-preview.png', origin).href,
  );
}
if (doc.querySelector('meta[name=robots]').content === 'index,follow') {
  assert.ok(origin, 'Indexable production builds require a canonical origin');
  assert.ok(robots.includes(`Sitemap: ${origin}sitemap.xml`));
  const sitemap = await readFile(new URL('sitemap.xml', dist), 'utf8');
  assert.ok(sitemap.includes(`<loc>${origin}</loc>`));
  assert.ok(!sitemap.includes('/projects'));
} else assert.ok(robots.includes('Disallow: /'));
for (const name of [
  'favicon.svg',
  'favicon.ico',
  'apple-touch-icon.png',
  'social-preview.png',
])
  assert.ok(
    (await stat(new URL(name, dist))).size > 100,
    `Missing public asset ${name}`,
  );
const png = await readFile(new URL('social-preview.png', dist));
assert.equal(png.readUInt32BE(16), 1200);
assert.equal(png.readUInt32BE(20), 630);
assert.ok(!/%VITE_|example\.com/.test(html));
dom.window.close();
log(
  `Deployment checks passed: SPA rewrites, application noindex, response policy, metadata and branding assets. Canonical origin: ${origin ?? 'not configured (non-indexable local build)'}`,
);
