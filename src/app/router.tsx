import { RouteError } from './route-error';
import { NavigationFrame } from './navigation-frame';
import { createBrowserRouter, Link } from 'react-router-dom';
import { Layout } from './layout';
import { Landing } from '@/features/landing/landing';
import { Overview } from '@/features/workspace/overview';
import { Button } from '@/components/ui/button';
export const router = createBrowserRouter([
  {
    element: <NavigationFrame />,
    hydrateFallbackElement: (
      <p className="app-loading" role="status">
        Opening SpaceFit…
      </p>
    ),
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Landing />, errorElement: <RouteError /> },
      {
        element: <Layout />,
        errorElement: <RouteError />,
        children: [
          { path: 'workspace', element: <Overview /> },
          {
            path: 'projects',
            lazy: async () => ({
              Component: (await import('@/features/projects/project-workspace'))
                .ProjectWorkspace,
            }),
          },
          {
            path: 'projects/:projectId/rooms/:roomId/edit',
            lazy: async () => ({
              Component: (await import('@/features/editor/floor-plan-editor'))
                .FloorPlanEditor,
            }),
          },
          {
            path: 'library',
            lazy: async () => ({
              Component: (await import('@/features/library/design-library'))
                .DesignLibrary,
            }),
          },
          {
            path: 'settings',
            lazy: async () => ({
              Component: (await import('@/features/settings/settings'))
                .Settings,
            }),
          },
          {
            path: 'guide',
            lazy: async () => ({ Component: (await import('./guide')).Guide }),
          },
          {
            path: '*',
            element: (
              <div className="empty-state">
                <span className="eyebrow">404 · OFF THE FLOOR PLAN</span>
                <h1>This space doesn’t exist.</h1>
                <p>Let’s get you back to familiar ground.</p>
                <Button asChild>
                  <Link to="/">Back to overview</Link>
                </Button>
              </div>
            ),
          },
        ],
      },
    ],
  },
]);
