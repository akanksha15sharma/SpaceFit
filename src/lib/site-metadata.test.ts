import { describe, expect, it } from 'vitest';
import {
  normalizeSiteUrl,
  resolveSiteOrigin,
  routeMetadata,
} from './site-metadata';
describe('public metadata configuration', () => {
  it('uses explicit or Vercel production origins without inventing a domain', () => {
    expect(resolveSiteOrigin(undefined, undefined)).toBe('');
    expect(resolveSiteOrigin('', 'spacefit.vercel.app')).toBe(
      'https://spacefit.vercel.app',
    );
    expect(
      resolveSiteOrigin('https://spacefit.test/', 'spacefit.vercel.app'),
    ).toBe('https://spacefit.test');
  });
  it('rejects unsafe or ambiguous canonical origins', () => {
    for (const value of [
      'javascript:alert(1)',
      'https://user:pass@spacefit.test',
      'https://spacefit.test/app',
      'https://spacefit.test?ref=1',
      'https://spacefit.test/#foo',
    ])
      expect(() => normalizeSiteUrl(value)).toThrow();
  });
  it('does not put project identifiers or names in document titles', () => {
    expect(
      routeMetadata('/projects/private-id/rooms/room-id/edit'),
    ).toMatchObject({ title: 'Room editor | SpaceFit', landing: false });
    expect(routeMetadata('/').landing).toBe(true);
    expect(routeMetadata('/missing').title).toBe('Page not found | SpaceFit');
  });
});
