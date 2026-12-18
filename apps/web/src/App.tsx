import { useEffect, useState } from "react";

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
    // Storage unavailable (private mode, blocked): fall back to default.
  }
  return "dark";
}

function App() {
  const [theme, setTheme] = useState<Theme>(readInitialTheme);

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
            onClick={() => setTheme(nextTheme)}
            aria-label={`Switch to ${nextTheme} theme`}
          >
            {theme === "dark" ? "Light" : "Dark"}
          </button>
          <button type="button" className="button button-primary">
            Create party
          </button>
        </div>
      </header>

      <main className="container">
        <section className="intro">
          <h1>Public rooms</h1>
          <p>Join a voice room with people who want the same thing. No account needed.</p>
        </section>

        <section aria-labelledby="rooms-title">
          <div className="list-header">
            <h2 id="rooms-title">Live now</h2>
            <span className="live-count">
              <span className="live-dot" aria-hidden="true" /> {rooms.length} rooms
            </span>
          </div>

          <ul className="room-list">
            {rooms.map((room) => (
              <li className="room-card" key={room.id}>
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
                <button type="button" className="button button-secondary">
                  Request to join
                </button>
              </li>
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
