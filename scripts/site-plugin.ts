import type { Plugin } from 'vite';
import {
  applicationPaths,
  siteDescription,
  siteTitle,
} from '../src/lib/site-metadata';
export function siteMetadataPlugin(origin: string, indexable: boolean): Plugin {
  const robots = `User-agent: *\n${indexable ? applicationPaths.map((path) => `Disallow: ${path}`).join('\n') : 'Disallow: /'}\n${origin && indexable ? `Sitemap: ${origin}/sitemap.xml\n` : ''}`;
  return {
    name: 'spacefit-site-metadata',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: {
            name: 'robots',
            content: indexable ? 'index,follow' : 'noindex,nofollow',
          },
          injectTo: 'head',
        },
        {
          tag: 'meta',
          attrs: { property: 'og:title', content: siteTitle },
          injectTo: 'head',
        },
        {
          tag: 'meta',
          attrs: { property: 'og:description', content: siteDescription },
          injectTo: 'head',
        },
        {
          tag: 'meta',
          attrs: {
            property: 'og:image',
            content: origin
              ? `${origin}/social-preview.png`
              : '/social-preview.png',
          },
          injectTo: 'head',
        },
        {
          tag: 'meta',
          attrs: { name: 'twitter:title', content: siteTitle },
          injectTo: 'head',
        },
        {
          tag: 'meta',
          attrs: { name: 'twitter:description', content: siteDescription },
          injectTo: 'head',
        },
        {
          tag: 'meta',
          attrs: {
            name: 'twitter:image',
            content: origin
              ? `${origin}/social-preview.png`
              : '/social-preview.png',
          },
          injectTo: 'head',
        },
        ...(origin
          ? [
              {
                tag: 'link',
                attrs: { rel: 'canonical', href: `${origin}/` },
                injectTo: 'head' as const,
              },
              {
                tag: 'meta',
                attrs: { property: 'og:url', content: `${origin}/` },
                injectTo: 'head' as const,
              },
            ]
          : []),
      ];
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots });
      if (origin && indexable)
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin.replace(/&/g, '&amp;').replace(/</g, '&lt;')}/</loc></url></urlset>\n`,
        });
    },
  };
}
