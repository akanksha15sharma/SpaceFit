import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { routeMetadata } from '@/lib/site-metadata';
export function DocumentMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    const info = routeMetadata(pathname);
    document.title = info.title;
    const meta = (name: string, content: string, property = false) => {
      const attribute = property ? 'property' : 'name';
      let element = document.head.querySelector<HTMLMetaElement>(
        `meta[${attribute}="${name}"]`,
      );
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, name);
        document.head.append(element);
      }
      element.content = content;
    };
    meta('description', info.description);
    meta('og:title', info.title, true);
    meta('twitter:title', info.title);
    meta(
      'robots',
      info.landing && import.meta.env.VITE_SITE_INDEXABLE === 'true'
        ? 'index,follow'
        : 'noindex,nofollow',
    );
    const origin = import.meta.env.VITE_SITE_URL;
    const canonical = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (info.landing && origin) {
      const link = canonical ?? document.createElement('link');
      link.rel = 'canonical';
      link.href = `${origin}/`;
      if (!canonical) document.head.append(link);
      meta('og:url', `${origin}/`, true);
    } else {
      canonical?.remove();
      document.head.querySelector('meta[property="og:url"]')?.remove();
    }
  }, [pathname]);
  return null;
}
