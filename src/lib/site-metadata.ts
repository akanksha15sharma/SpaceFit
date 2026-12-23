export const siteTitle = 'SpaceFit — Interior Planning, 2D & 3D Room Design';
export const siteDescription =
  'Plan measured rooms in 2D and 3D, optimize furniture layouts, analyze walking space and manage your budget. Save locally and export portable project backups.';
export function normalizeSiteUrl(value: string): string {
  const url = new URL(value);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw new Error(
      'VITE_SITE_URL must be an HTTP(S) origin without a path, credentials, query or fragment.',
    );
  return url.origin;
}
export function resolveSiteOrigin(
  explicit: string | undefined,
  productionHost: string | undefined,
): string {
  if (explicit?.trim()) return normalizeSiteUrl(explicit.trim());
  return productionHost ? normalizeSiteUrl(`https://${productionHost}`) : '';
}
export const applicationPaths = [
  '/workspace',
  '/projects',
  '/library',
  '/guide',
  '/settings',
] as const;
export function routeMetadata(pathname: string) {
  if (pathname === '/')
    return { title: siteTitle, description: siteDescription, landing: true };
  const route = pathname.split('/')[1];
  const titles: Record<string, string> = {
    workspace: 'Workspace',
    projects: pathname === '/projects' ? 'My spaces' : 'Room editor',
    library: 'Design library',
    guide: 'Planning guide',
    settings: 'Workspace settings',
  };
  return {
    title: `${titles[route ?? ''] ?? 'Page not found'} | SpaceFit`,
    description: siteDescription,
    landing: false,
  };
}
