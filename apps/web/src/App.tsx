import { useEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent as ReactMouseEvent } from "react";

type Theme = "dark" | "light";

const rooms = [
  { id: "1", name: "After hours", detail: "A few rounds, no pressure.", game: "Valorant", people: 4, capacity: 12 },
  { id: "2", name: "Just talk", detail: "No game, just conversation.", game: "Open room", people: 2, capacity: 12 },
  { id: "3", name: "The lobby", detail: "Looking for one more player.", game: "Minecraft", people: 5, capacity: 12 },
];

const THEME_KEY = "meetm-theme";

function readInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Storage unavailable: fall back to default.
  }
  return "dark";
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Reveal an element once it enters the viewport. */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      el.classList.add("is-in");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

/** Magnetic pull: the element drifts slightly toward the pointer. */
function magnetic(e: ReactMouseEvent<HTMLElement>) {
  if (prefersReducedMotion()) return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - (r.left + r.width / 2)) * 0.25;
  const y = (e.clientY - (r.top + r.height / 2)) * 0.35;
  el.style.setProperty("--mx", `${x}px`);
  el.style.setProperty("--my", `${y}px`);
}
function magneticReset(e: ReactMouseEvent<HTMLElement>) {
  e.currentTarget.style.setProperty("--mx", "0px");
  e.currentTarget.style.setProperty("--my", "0px");
}

/** Cursor spotlight: writes pointer position into CSS vars for the card glow. */
function spotlight(e: ReactMouseEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--sx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--sy", `${e.clientY - r.top}px`);
}

function HeadingWords({ text }: { text: string }) {
  return (
    <>
      {text.split(" ").map((word, i) => (
        <span className="word" key={i} style={{ "--i": i } as CSSProperties}>
          <span>{word}</span>
        </span>
      ))}
    </>
  );
}

function RoomCard({ room, index }: { room: (typeof rooms)[number]; index: number }) {
  const ref = useReveal<HTMLLIElement>();
  return (
    <li
      ref={ref}
      className="room-card reveal"
      style={{ "--d": `${index * 90}ms` } as CSSProperties}
      onMouseMove={spotlight}
    >
      <div className="room-info">
        <div className="room-meta">
          <span className="tag">{room.game}</span>
          <span className="room-people">
            {room.people} / {room.capacity}
          </span>
        </div>
        <h3>{room.name}</h3>
        <p>{room.detail}</p>
      </div>
      <button
        type="button"
        className="button button-secondary"
        onMouseMove={magnetic}
        onMouseLeave={magneticReset}
      >
        <span className="button-label">Request to join</span>
      </button>
    </li>
  );
}

function App() {
  const [theme, setTheme] = useState<Theme>(readInitialTheme);
  const introRef = useReveal<HTMLElement>();
  const listRef = useReveal<HTMLElement>();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      theme === "dark" ? "#0b0d10" : "#fafaf9",
    );
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore: theme still applies for this session.
    }
  }, [theme]);

  const nextTheme: Theme = theme === "dark" ? "light" : "dark";

  // Circular reveal from the toggle when the View Transitions API is available.
  const switchTheme = (e: ReactMouseEvent<HTMLButtonElement>) => {
    const apply = () => setTheme(nextTheme);
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    if (!doc.startViewTransition || prefersReducedMotion()) {
      apply();
      return;
    }
    const x = e.clientX;
    const y = e.clientY;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const transition = doc.startViewTransition(apply);
    transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 600, easing: "cubic-bezier(.2,.7,.2,1)", pseudoElement: "::view-transition-new(root)" },
      );
    });
  };

  return (
    <div className="site">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="MeetM home">
          meetm<span>.</span>
        </a>
        <div className="topbar-actions">
          <button
            type="button"
            className="theme-toggle"
            onClick={switchTheme}
            aria-label={`Switch to ${nextTheme} theme`}
          >
            {theme === "dark" ? "Light" : "Dark"}
          </button>
          <button
            type="button"
            className="button button-primary"
            onMouseMove={magnetic}
            onMouseLeave={magneticReset}
          >
            <span className="button-label">Create party</span>
          </button>
        </div>
      </header>

      <main className="container">
        <section ref={introRef} className="intro reveal">
          <h1 className="intro-title" aria-label="Public rooms">
            <HeadingWords text="Public rooms" />
          </h1>
          <p className="intro-sub">Join a voice room with people who want the same thing. No account needed.</p>
        </section>

        <section ref={listRef} className="rooms reveal" aria-labelledby="rooms-title">
          <div className="list-header">
            <h2 id="rooms-title">Live now</h2>
            <span className="live-count">
              <span className="live-dot" aria-hidden="true" /> {rooms.length} rooms
            </span>
          </div>

          <ul className="room-list">
            {rooms.map((room, i) => (
              <RoomCard key={room.id} room={room} index={i} />
            ))}
          </ul>
        </section>
      </main>

      <footer className="footer">
        <span>meetm.</span>
        <span>Make a little space for each other.</span>
      </footer>
    </div>
  );
}

export default App;
