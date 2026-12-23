import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ArrowRight,
  MoveUpRight,
  Scan,
  Layers3,
  Sparkles,
  Ruler,
  Compass,
  BookOpen,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { templates } from '@/features/projects/model';
export function RoomTemplates() {
  return (
    <div className="room-grid">
      {Object.entries(templates)
        .filter(([key]) => key !== 'custom')
        .map(([key, template]) => (
          <article className="room-card template-card" key={key}>
            <div className="template-footprint" aria-hidden="true">
              <svg viewBox="0 0 180 120">
                <rect
                  x="30"
                  y="18"
                  width={template.widthM * 22}
                  height={template.lengthM * 19}
                  rx="3"
                  fill="#e6dfcf"
                  stroke="#708563"
                  strokeWidth="3"
                />
                <path d="M45 18h30" stroke="#81b2bc" strokeWidth="4" />
              </svg>
            </div>
            <div className="room-body">
              <span className="room-type">ROOM TEMPLATE</span>
              <h3>{template.label}</h3>
              <p>
                {template.widthM.toFixed(1)} × {template.lengthM.toFixed(1)} m ·{' '}
                {(template.widthM * template.lengthM).toFixed(1)} m²
              </p>
              <Link to="/projects" className="quiet-link">
                Create a room <ArrowRight size={15} />
              </Link>
            </div>
          </article>
        ))}
    </div>
  );
}
export function Overview() {
  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow">A FRESH PERSPECTIVE</div>
          <h1>Make room for better living.</h1>
          <p>
            A thoughtful space starts with a little possibility. Find yours.
          </p>
        </div>
        <span className="date-chip">
          <Compass size={15} /> Your space, reimagined
        </span>
      </section>
      <section className="hero">
        <div className="hero-copy">
          <span className="hero-kicker">
            <span /> BIG IDEAS. BETTER SPACES.
          </span>
          <h2>
            A place for everything.
            <br />
            More space for you.
          </h2>
          <p>
            Bring your ideas into focus. A calmer home, a smarter layout, a
            space that feels like you.
          </p>
          <Button asChild className="hero-button">
            <Link to="/projects">
              Explore your workspace <ArrowUpRight />
            </Link>
          </Button>
          <span className="hero-footnote">
            Your next chapter starts with a plan.
          </span>
        </div>
        <div
          className="hero-visual"
          role="img"
          aria-label="Sunlit living room with natural materials and a soft neutral palette"
        >
          <div className="visual-caption">
            <span className="caption-icon">
              <Scan size={20} />
            </span>
            <div>
              <strong>Small changes. Big possibilities.</strong>
              <span>Thoughtfully designed around you.</span>
            </div>
          </div>
          <div className="visual-index">01 / THE CONSIDERED HOME</div>
        </div>
      </section>
      <section className="steps" aria-label="The planning journey">
        <div>
          <span className="step-icon">
            <Ruler size={21} />
          </span>
          <div>
            <h3>Start with your space</h3>
            <p>Every dimension has potential.</p>
          </div>
          <span className="step-number">01</span>
        </div>
        <div>
          <span className="step-icon">
            <Layers3 size={21} />
          </span>
          <div>
            <h3>Explore the possibilities</h3>
            <p>Find the layout that fits your life.</p>
          </div>
          <span className="step-number">02</span>
        </div>
        <div>
          <span className="step-icon">
            <Sparkles size={21} />
          </span>
          <div>
            <h3>Make it feel like home</h3>
            <p>Bring your personal touch.</p>
          </div>
          <span className="step-number">03</span>
        </div>
      </section>
      <section className="inspiration">
        <div className="section-heading">
          <div>
            <div className="eyebrow">A MEASURED START</div>
            <h2>
              Start with a room template<span>.</span>
            </h2>
            <p>Choose a template in New project, or enter custom dimensions.</p>
          </div>
          <Button asChild variant="ghost">
            <Link to="/library">
              Explore library <ArrowRight />
            </Link>
          </Button>
        </div>
        <RoomTemplates />
      </section>
      <section className="bottom-note">
        <span className="note-icon">
          <BookOpen size={23} />
        </span>
        <div>
          <h3>Thoughtful by design. Built one step at a time.</h3>
          <p>
            Arrange furniture, inspect walking routes, compare optimized layouts
            and track your budget. Export a JSON backup to keep a portable copy
            of your work.
          </p>
        </div>
        <Link to="/guide" aria-label="Read about the SpaceFit approach">
          <MoveUpRight size={23} />
        </Link>
      </section>
    </>
  );
}
