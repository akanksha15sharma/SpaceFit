import { Reveal } from '@/components/reveal';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Armchair,
  ArrowUpRight,
  ArrowRight,
  MoveUpRight,
  Menu,
  X,
  Ruler,
  Layers3,
  Leaf,
  Plus,
  Minus,
  ScanLine,
  Footprints,
  Wallet,
  LockKeyhole,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RoomPreview } from './room-preview';
import './landing.css';
const inspiration = [
  {
    title: 'Room to slow down.',
    category: 'THE LIVING ROOM',
    image: 'photo-1600210492486-724fe5c67fb0',
    description: 'A warm living room with neutral seating and natural light',
  },
  {
    title: 'Your everyday escape.',
    category: 'THE BEDROOM',
    image: 'photo-1611892440504-42a792e24d32',
    description: 'A restful bedroom with layered neutral textiles',
  },
  {
    title: 'Space for a little focus.',
    category: 'THE HOME OFFICE',
    image: 'photo-1497366811353-6870744d04b2',
    description: 'An airy workspace with plants and natural materials',
  },
];
const questions = [
  {
    question: 'What can I do with SpaceFit today?',
    answer:
      'Create measured rooms, edit a 2D floor plan, place furniture and explore it in 3D. Check collisions and walking routes, compare optimized layouts, track a budget and export plans, snapshots or project backups.',
  },
  {
    question: 'Does the preview use my real room dimensions?',
    answer:
      'The preview uses fixed sample dimensions and illustrative furniture. Create rooms with your own dimensions and save projects in the workspace. The saved-room editor also supports furniture placement and editing. Live placement checks flag overlaps, blocked doors, and furniture gaps. Walking-space analysis maps reachable floor and routes in the workspace.',
  },
  {
    question: 'Are these AI-generated layouts?',
    answer:
      'The landing preview is an illustrative demonstration. In saved rooms, the optimizer uses seeded heuristic search and collision, space and walking-access scores to suggest alternatives while respecting locked furniture. No AI service is connected.',
  },
  {
    question: 'Do I need to create an account?',
    answer:
      'No account is needed. This frontend runs in your browser. Projects and rooms are saved locally in IndexedDB. Display preferences use local storage. No room data is uploaded.',
  },
];
export function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="landing">
      <a className="skip-link" href="#landing-main">
        Skip to content
      </a>
      <header className="landing-header landing-container">
        <Link to="/" className="landing-brand" aria-label="SpaceFit home">
          <span>
            <Armchair size={23} />
          </span>
          spacefit<span className="logo-period">.</span>
        </Link>
        <nav
          id="landing-navigation"
          className={menuOpen ? 'landing-nav expanded' : 'landing-nav'}
          aria-label="Landing navigation"
        >
          <a href="#approach" onClick={() => setMenuOpen(false)}>
            The approach
          </a>
          <a href="#preview" onClick={() => setMenuOpen(false)}>
            Try the planner
          </a>
          <a href="#inspiration" onClick={() => setMenuOpen(false)}>
            Inspiration
          </a>
        </nav>
        <Button asChild className="landing-nav-cta">
          <Link to="/workspace">
            Enter workspace <ArrowUpRight />
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="landing-menu-button"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="landing-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X /> : <Menu />}
        </Button>
      </header>
      <main id="landing-main" className="landing-main">
        <section className="landing-hero landing-container">
          <div className="landing-hero-copy">
            <span className="landing-eyebrow">
              <span className="landing-green-dot" /> A LITTLE SPACE. A LOT OF
              POSSIBILITY.
            </span>
            <h1>
              Your space.
              <br />
              <em>Reimagined.</em>
            </h1>
            <p>
              Turn the room you have into the space you love. Plan in 2D,
              explore in 3D, and find a layout that feels just right.
            </p>
            <div className="landing-hero-actions">
              <Button asChild>
                <a href="#preview">
                  Explore the planner <ArrowUpRight />
                </a>
              </Button>
              <a className="quiet-link" href="#approach">
                See how it works <ArrowRight size={16} />
              </a>
            </div>
            <div className="hero-small-note">
              <span className="note-line" /> No account. No downloads. Just a
              little possibility.
            </div>
          </div>
          <div className="landing-hero-photo">
            <img
              src="https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1500&q=85"
              width={1500}
              height={1200}
              referrerPolicy="no-referrer"
              alt="Sunlit living room with sculptural furniture, natural wood, and a warm neutral palette"
              fetchPriority="high"
            />
            <span className="photo-corner-label">
              A NEW PERSPECTIVE ON HOME
            </span>
            <div className="photo-floating-card">
              <span>
                <Layers3 size={21} />
              </span>
              <div>
                <strong>Good design starts with a plan.</strong>
                <p>Real dimensions. Beautiful possibilities.</p>
              </div>
              <MoveUpRight size={20} />
            </div>
            <span className="hero-photo-number">
              01 / WARM, CONSIDERED LIVING
            </span>
            <a className="hero-preview-link" href="#preview">
              <span>
                <Layers3 size={18} />
                SEE IT BEFORE YOU MOVE IT
              </span>
              <strong>
                Try an interactive room <ArrowUpRight size={18} />
              </strong>
            </a>
          </div>
          <div className="hero-vertical-label">
            DESIGNED AROUND YOUR EVERYDAY
          </div>
        </section>
        <div className="landing-values landing-container">
          <span>
            Better spaces begin with
            <br />
            <strong>a different perspective.</strong>
          </span>
          <span>
            <Ruler size={21} /> Every corner considered
          </span>
          <span>
            <Layers3 size={21} /> Possibilities, made visible
          </span>
          <span>
            <Leaf size={21} /> A home that feels like you
          </span>
        </div>
        <section id="approach" className="landing-approach landing-container">
          <div className="landing-section-intro">
            <div>
              <span className="landing-eyebrow">
                GOOD DESIGN STARTS WITH YOU
              </span>
              <h2>
                A little intention.
                <br />A whole new feeling.
              </h2>
            </div>
            <p>
              You don’t always need more space. Sometimes, you just need to see
              it differently. Start with dimensions, then explore a layout.
            </p>
          </div>
          <div className="approach-cards">
            {[
              {
                icon: Ruler,
                title: 'Start where you are.',
                copy: 'Your room. Your routines. Your wishlist. Great spaces begin by understanding what matters to you.',
              },
              {
                icon: Layers3,
                title: 'Explore what could be.',
                copy: 'Compare a few possibilities. Open up a corner. Find a layout that gives your everyday a little more flow.',
              },
              {
                icon: Leaf,
                title: 'Make room for you.',
                copy: 'Bring together comfort, function, and the details you love. Because a beautiful room should feel like your room.',
              },
            ].map(({ icon: Icon, title, copy }, index) => (
              <article key={title}>
                <div>
                  <span className="approach-icon">
                    <Icon size={25} />
                  </span>
                  <span className="approach-index">0{index + 1}</span>
                </div>
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </section>
        <Reveal className="landing-container bento-intro">
          <div className="landing-section-intro">
            <div>
              <span className="landing-eyebrow">
                LESS GUESSWORK. MORE GOOD LIVING.
              </span>
              <h2>
                Thoughtful tools.
                <br />
                <em>Beautifully connected.</em>
              </h2>
            </div>
            <p>
              From the first measurement to the final finishing touch, give
              every decision a little more clarity.
            </p>
          </div>
          <div className="feature-bento">
            <article className="bento-feature bento-feature-main">
              <span className="bento-icon">
                <ScanLine />
              </span>
              <h3>
                Every corner,
                <br />
                considered.
              </h3>
              <p>
                Draw a measured plan, place furniture and explore the same room
                in three dimensions.
              </p>
              <a href="#preview">
                Meet your next layout <ArrowUpRight size={17} />
              </a>
              <div className="bento-plan" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </div>
            </article>
            <article className="bento-feature">
              <span className="bento-icon">
                <Footprints />
              </span>
              <h3>Room to move.</h3>
              <p>
                See clear walking routes, catch tight corners and let your room
                breathe.
              </p>
              <div className="bento-path" aria-hidden="true">
                <span />
                <i />
                <span />
              </div>
            </article>
            <article className="bento-feature bento-feature-dark">
              <span className="bento-icon">
                <Wallet />
              </span>
              <h3>A little more clarity.</h3>
              <p>
                Bring your furniture, budget and space insights together in one
                considered plan.
              </p>
              <Link to="/projects">
                Create your first space <ArrowUpRight size={17} />
              </Link>
            </article>
            <article className="bento-feature bento-feature-wide">
              <span className="bento-icon">
                <LockKeyhole />
              </span>
              <div>
                <h3>Your ideas stay yours.</h3>
                <p>
                  Save projects in your browser. Export a portable backup
                  whenever you need one.
                </p>
              </div>
              <span className="bento-local">
                <span className="online-dot" />
                LOCAL BY DESIGN
              </span>
            </article>
          </div>
        </Reveal>
        <Reveal>
          <RoomPreview />
        </Reveal>
        <Reveal>
          <section
            id="inspiration"
            className="landing-inspiration landing-container"
          >
            <div className="landing-section-intro">
              <div>
                <span className="landing-eyebrow">THE INSPIRATION EDIT</span>
                <h2>
                  Imagine the everyday,
                  <br />
                  <em>a little differently.</em>
                </h2>
              </div>
              <Link to="/library" className="quiet-link">
                Visit the design library <ArrowUpRight size={17} />
              </Link>
            </div>
            <div className="landing-inspiration-grid">
              {inspiration.map((item) => (
                <Link
                  to="/library"
                  className="inspiration-tile"
                  key={item.title}
                >
                  <div>
                    <img
                      loading="lazy"
                      decoding="async"
                      width={900}
                      height={700}
                      referrerPolicy="no-referrer"
                      src={`https://images.unsplash.com/${item.image}?auto=format&fit=crop&w=900&q=85`}
                      alt={item.description}
                    />
                    <span className="tile-arrow">
                      <ArrowUpRight size={22} />
                    </span>
                  </div>
                  <span>{item.category}</span>
                  <h3>{item.title}</h3>
                </Link>
              ))}
            </div>
          </section>
        </Reveal>
        <section className="landing-faq landing-container">
          <div>
            <span className="landing-eyebrow">A FEW THINGS TO KNOW</span>
            <h2>
              A little clarity.
              <br />
              Before you begin.
            </h2>
            <p>
              Plan confidently with clear dimensions, local storage and portable
              backups.
            </p>
          </div>
          <div>
            {questions.map((item) => (
              <details key={item.question}>
                <summary>
                  {item.question}
                  <Plus size={17} className="faq-plus" />
                  <Minus size={17} className="faq-minus" />
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="landing-final-cta landing-container">
          <span className="landing-eyebrow">
            YOUR NEXT CHAPTER STARTS AT HOME
          </span>
          <h2>
            Same space.
            <br />
            <em>A whole new possibility.</em>
          </h2>
          <p>Let’s see what your space could become.</p>
          <Button asChild>
            <Link to="/projects">
              Plan your room <ArrowUpRight />
            </Link>
          </Button>
          <span className="cta-decoration" aria-hidden="true">
            ✳
          </span>
        </section>
      </main>
      <footer className="landing-footer landing-container">
        <Link to="/" className="landing-brand">
          <span>
            <Armchair size={20} />
          </span>
          spacefit.
        </Link>
        <p>Made for the way you live.</p>
        <div>
          <Link to="/guide">Our approach</Link>
          <Link to="/workspace">
            Workspace <ArrowUpRight size={13} />
          </Link>
          <span>© {new Date().getFullYear()} SpaceFit</span>
        </div>
      </footer>
    </div>
  );
}
