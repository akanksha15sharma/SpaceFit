import { Component, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
/** Keep the editor's draft mounted when a lazy renderer chunk cannot load after a deployment. */
export class ViewerLoadBoundary extends Component<
  { children: ReactNode; onBack: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="empty-state" role="alert">
        <h2>The 3D viewer could not load.</h2>
        <p>
          Return to 2D to save or export your current work. Then reload the page
          to retry the latest viewer.
        </p>
        <Button onClick={this.props.onBack}>Continue in 2D</Button>
      </section>
    );
  }
}
