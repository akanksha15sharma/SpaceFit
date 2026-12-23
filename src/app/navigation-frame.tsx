import { Outlet, useNavigation } from 'react-router-dom';
import { DocumentMetadata } from './document-metadata';
export function NavigationFrame() {
  const navigation = useNavigation();
  return (
    <>
      <DocumentMetadata />
      {navigation.state !== 'idle' && (
        <div className="route-progress" role="status">
          Opening page…
        </div>
      )}
      <Outlet />
    </>
  );
}
