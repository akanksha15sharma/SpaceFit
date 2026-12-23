import { useState } from 'react';
import { RotateCcw, MoveRight, Armchair, Ruler } from 'lucide-react';
import { Button } from '@/components/ui/button';
const rooms = {
  living: {
    label: 'Living room',
    dimensions: '5.4 × 4.2 m',
    furniture: 'Sofa',
    area: '22.7 m²',
  },
  bedroom: {
    label: 'Bedroom',
    dimensions: '4.2 × 3.6 m',
    furniture: 'Bed',
    area: '15.1 m²',
  },
  office: {
    label: 'Home office',
    dimensions: '3.6 × 3.2 m',
    furniture: 'Desk',
    area: '11.5 m²',
  },
} as const;
type Room = keyof typeof rooms;
export function RoomPreview() {
  const [room, setRoom] = useState<Room>('living');
  const [layout, setLayout] = useState<'open' | 'cozy'>('open');
  const [rotated, setRotated] = useState(false);
  const current = rooms[room];
  return (
    <section
      id="preview"
      className="landing-preview landing-container"
      aria-labelledby="preview-title"
    >
      <div className="landing-section-intro">
        <div>
          <span className="landing-eyebrow">
            LESS GUESSWORK. MORE POSSIBILITY.
          </span>
          <h2 id="preview-title">
            A fresh perspective.
            <br />
            Before you move a thing.
          </h2>
        </div>
        <p>
          Try a different room. Switch up the layout. See how a few thoughtful
          choices can change the whole picture.
        </p>
      </div>
      <div className="planner-demo">
        <div className="planner-controls">
          <span className="demo-label">
            <span /> INTERACTIVE CONCEPT
          </span>
          <h3>Your room, your rhythm.</h3>
          <p>Pick a starting point and make it your own.</p>
          <fieldset>
            <legend>01 / Choose a room</legend>
            <div className="room-options">
              {(Object.keys(rooms) as Room[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={room === key}
                  onClick={() => {
                    setRoom(key);
                    setRotated(false);
                  }}
                >
                  {rooms[key].label}
                  <MoveRight size={15} />
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>02 / Find your flow</legend>
            <div className="layout-options">
              <button
                type="button"
                aria-pressed={layout === 'open'}
                onClick={() => setLayout('open')}
              >
                Open & airy
              </button>
              <button
                type="button"
                aria-pressed={layout === 'cozy'}
                onClick={() => setLayout('cozy')}
              >
                Cozy & connected
              </button>
            </div>
          </fieldset>
          <p className="demo-disclaimer">
            Illustrative layouts, not measured plans or AI-generated
            recommendations.
          </p>
        </div>
        <div className="planner-canvas">
          <div className="canvas-toolbar">
            <span>
              <Ruler size={15} />
              {current.dimensions}
            </span>
            <span>
              TOP VIEW <span className="canvas-dot" />
            </span>
          </div>
          <div
            className={`floor-plan ${room} ${layout} ${rotated ? 'rotated' : ''}`}
            role="img"
            aria-label={`${current.label}, ${layout === 'open' ? 'open and airy' : 'cozy and connected'} layout, ${current.furniture.toLowerCase()} ${rotated ? 'rotated' : 'in original position'}`}
          >
            <span className="plan-window" />
            <span className="plan-rug" />
            <span className="plan-main">
              <span />
              {current.furniture}
            </span>
            <span className="plan-table" />
            <span className="plan-chair" />
            <span className="plan-plant">✳</span>
            <span className="plan-door" />
            <span className="dimension-horizontal">
              {current.dimensions.split(' × ')[0]} m
            </span>
          </div>
          <div className="canvas-bottom">
            <div aria-live="polite">
              <strong>{current.label}</strong>
              <span>
                {current.area} ·{' '}
                {layout === 'open' ? 'Open & airy' : 'Cozy & connected'}
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRotated((value) => !value)}
            >
              <RotateCcw />
              Rotate {current.furniture.toLowerCase()}
            </Button>
          </div>
        </div>
      </div>
      <div className="preview-footnote">
        <Armchair size={16} />
        <span>
          Create a project in the workspace to edit a measured room, place
          furniture and compare your own layouts.
        </span>
      </div>
    </section>
  );
}
