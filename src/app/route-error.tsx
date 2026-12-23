import { useRouteError } from 'react-router-dom';
import { Button } from '@/components/ui/button';
export function RouteError() {
  const error = useRouteError();
  console.error(error);
  return (
    <div className="empty-state">
      <h1>Something interrupted your visit.</h1>
      <p>Reload the page to return to your workspace.</p>
      <Button onClick={() => window.location.reload()}>Reload workspace</Button>
    </div>
  );
}
