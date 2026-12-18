import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, FormEvent, MouseEvent as ReactMouseEvent } from "react";

type Theme = "dark" | "light";
type Room = {
  id: string;
  name: string;
  detail: string;
  game: string;
  people: number;
  capacity: number;
  kind: "Gaming" | "Chill";
  accent: string;
};

const rooms: Room[] = [
  { id: "1", name: "After hours", detail: "A few rounds, no pressure. Good people, better comms.", game: "VALORANT", people: 4, capacity: 12, kind: "Gaming", accent: "violet" },
  { id: "2", name: "Just talk", detail: "No agenda tonight. Come hang for a while.", game: "OPEN ROOM", people: 2, capacity: 8, kind: "Chill", accent: "peach" },
  { id: "3", name: "The lobby", detail: "Building worlds and looking for one more.", game: "MINECRAFT", people: 5, capacity: 12, kind: "Gaming", accent: "lime" },
  { id: "4", name: "Late night radio", detail: "Music talk, random stories, zero rush.", game: "OPEN ROOM", people: 3, capacity: 8, kind: "Chill", accent: "blue" },
];


const artworks = [
  { title: "The Great Wave off Kanagawa", artist: "Katsushika Hokusai", date: "c. 1831", src: "https://commons.wikimedia.org/wiki/Special:FilePath/The_Great_Wave_off_Kanagawa.png?width=1600" },
  { title: "Mona Lisa", artist: "Leonardo da Vinci", date: "c. 1503–1519", src: "https://commons.wikimedia.org/wiki/Special:FilePath/Mona_Lisa.jpg?width=1600" },
  { title: "The Starry Night", artist: "Vincent van Gogh", date: "1889", src: "https://commons.wikimedia.org/wiki/Special:FilePath/Vincent_van_Gogh_Starry_Night.jpg?width=1600" },
  { title: "Girl with a Pearl Earring", artist: "Johannes Vermeer", date: "c. 1665", src: "https://commons.wikimedia.org/wiki/Special:FilePath/Girl_with_a_Pearl_Earring.jpg?width=1600" },
];

const THEME_KEY = "meetm-theme-v2";
function readInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* Storage can be unavailable in private browsing. */ }
  return "light";
}
const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      el.classList.add("is-in");
      return;
    }
    const io = new IntersectionObserver(([entry]) => {
      el.classList.toggle("is-in", entry.isIntersecting);
    }, { threshold: 0.16, rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

function magnetic(e: ReactMouseEvent<HTMLElement>) {
  if (prefersReducedMotion() || window.matchMedia("(pointer: coarse)").matches) return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${(e.clientX - (r.left + r.width / 2)) * 0.16}px`);
  el.style.setProperty("--my", `${(e.clientY - (r.top + r.height / 2)) * 0.2}px`);
}
function magneticReset(e: ReactMouseEvent<HTMLElement>) {
  e.currentTarget.style.setProperty("--mx", "0px");
  e.currentTarget.style.setProperty("--my", "0px");
}
function spotlight(e: ReactMouseEvent<HTMLElement>) {
  if (window.matchMedia("(pointer: coarse)").matches) return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--sx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--sy", `${e.clientY - r.top}px`);
}
function heroMotion(e: ReactMouseEvent<HTMLDivElement>) {
  if (window.matchMedia("(pointer: coarse)").matches || prefersReducedMotion()) return;
  const r = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5;
  const y = (e.clientY - r.top) / r.height - 0.5;
  e.currentTarget.style.setProperty("--hero-rx", `${-y * 5}deg`);
  e.currentTarget.style.setProperty("--hero-ry", `${x * 7}deg`);
}
function resetHeroMotion(e: ReactMouseEvent<HTMLDivElement>) {
  e.currentTarget.style.setProperty("--hero-rx", "0deg");
  e.currentTarget.style.setProperty("--hero-ry", "0deg");
}

function App() {
  const [isReady, setIsReady] = useState(false);
  const [loaderVisible, setLoaderVisible] = useState(true);
  const [theme, setTheme] = useState<Theme>(readInitialTheme);
  const [filter, setFilter] = useState("All rooms");
  const [activeMode, setActiveMode] = useState<"Meet" | "Talk" | "Play">("Talk");
  const [artwork] = useState(() => artworks[Math.floor(Math.random() * artworks.length)]);
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState<"create" | "join" | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [notice, setNotice] = useState("");
  const [partyName, setPartyName] = useState("");
  const [guestName, setGuestName] = useState("");
  const [partyType, setPartyType] = useState<"Public" | "Private">("Public");
  const [game, setGame] = useState("");
  const heroRef = useReveal<HTMLElement>();
  const roomsRef = useReveal<HTMLElement>();

  useEffect(() => {
    let frame = 0;
    let fontsReady = false;
    const startedAt = performance.now();
    document.fonts?.ready.then(() => { fontsReady = true; }).catch(() => { fontsReady = true; });
    const tick = (now: number) => {
      const elapsed = now - startedAt;
      if ((fontsReady && elapsed > 360) || elapsed > 1250) {
        setIsReady(true);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#000000" : "#ffffff");
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* Ignore unavailable storage. */ }
  }, [theme]);

  useEffect(() => {
    const targets = document.querySelectorAll<HTMLElement>(".room-card, .footer");
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      targets.forEach((target) => target.classList.add("scroll-in"));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle("scroll-in", entry.isIntersecting));
    }, { threshold: 0.12, rootMargin: "0px 0px -5% 0px" });
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [filter, query]);

  useEffect(() => {
    if (!modal) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setModal(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal]);

  const filteredRooms = useMemo(() => rooms.filter((room) => {
    const matchesFilter = filter === "All rooms" || room.kind === filter;
    const matchesQuery = `${room.name} ${room.game} ${room.detail}`.toLowerCase().includes(query.toLowerCase());
    return matchesFilter && matchesQuery;
  }), [filter, query]);

  const openJoin = (room: Room) => {
    setSelectedRoom(room);
    setGuestName("");
    setModal("join");
  };
  const closeModal = () => setModal(null);
  const activateMode = (mode: "Meet" | "Talk" | "Play") => {
    setActiveMode(mode);
    setTheme(mode === "Talk" ? "dark" : "light");
  };
  const switchTheme = (e: ReactMouseEvent<HTMLButtonElement>) => {
    const next = theme === "dark" ? "light" : "dark";
    const apply = () => setTheme(next);
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition || prefersReducedMotion()) { apply(); return; }
    const x = e.clientX, y = e.clientY;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const transition = doc.startViewTransition(apply);
    transition.ready.then(() => document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 620, easing: "cubic-bezier(.2,.7,.2,1)", pseudoElement: "::view-transition-new(root)" },
    ));
  };

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setModal(null);
    setNotice("Party creation preview only — room services aren't connected yet.");
  };
  const handleJoin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setModal(null);
    setNotice("Join request preview only — live room requests aren't connected yet.");
  };

  return (
    <div className={isReady ? "site-shell is-ready" : "site-shell is-loading"}>
      {loaderVisible && (
        <div
          className={isReady ? "site-loader loader-exit" : "site-loader"}
          role="status"
          aria-label={isReady ? "MeetM ready" : "Loading MeetM"}
          onAnimationEnd={(event) => {
            if (event.animationName === "loader-exit") setLoaderVisible(false);
          }}
        >
          <div className="loader-mark">meetm</div>
          <div className="loader-spinner" aria-hidden="true"><span /></div>
        </div>
      )}
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="MeetM home">Meet<span className="wordmark-comma">\'</span>M<span>✳</span></a>
        <nav className="main-nav" aria-label="Main navigation">
          <a href="#discover">Discover</a>
        </nav>
        <div className="topbar-actions">
          <button type="button" className="theme-toggle" onClick={switchTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
            <span className="theme-icon" aria-hidden="true">{theme === "dark" ? "☼" : "☾"}</span>
            <span>{theme === "dark" ? "Light" : "Dark"}</span>
          </button>
          <button type="button" className="button button-primary nav-create" onClick={() => setModal("create")} onMouseMove={magnetic} onMouseLeave={magneticReset}>
            <span>Create Party</span>
          </button>
        </div>
      </header>

      <main>
        <section ref={heroRef} className="hero reveal">
          <div className="hero-copy">
            <h1 className="hero-title" aria-label="Meet. Talk. Play.">
              {(["Meet", "Talk", "Play"] as const).map((mode) => (
                <button
                  type="button"
                  key={mode}
                  className={activeMode === mode ? "hero-word active" : "hero-word"}
                  aria-pressed={activeMode === mode}
                  onPointerEnter={() => activateMode(mode)}
                  onFocus={() => activateMode(mode)}
                  onClick={() => activateMode(mode)}
                >{mode}<span>.</span></button>
              ))}
            </h1>
            <p className="hero-description mode-description" aria-live="polite">
              {activeMode === "Meet" && "Find people, discover open rooms and make a new connection."}
              {activeMode === "Talk" && "Drop into a voice room for a casual call, a catch-up or a quiet chat."}
              {activeMode === "Play" && "Bring friends together while you play. No game required."}
            </p>
            <div className="hero-actions">
              <a className="text-link hero-open-link" href="#discover">Open rooms</a>
            </div>
          </div>
          <div className="hero-art-panel">
            <button type="button" className="button button-primary art-create" onClick={() => setModal("create")}>Create Party</button>
            <img
              className="hero-art-image"
              src={artwork.src}
              alt={`${artwork.title} by ${artwork.artist}`}
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
            <a className="button art-explore" href="#discover">Explore open rooms</a>
            <div className="art-credit"><span>*</span><span>{artwork.title} — {artwork.artist}, {artwork.date}</span></div>
          </div>
        </section>

        <section ref={roomsRef} className="discover-section reveal" id="discover">
          <div className="section-heading">
            <div><h2>Open <span>rooms.</span></h2></div>
          </div>
          <div className="room-toolbar">
            <div className="filter-tabs" role="group" aria-label="Filter rooms">
              {["All rooms", "Gaming", "Chill"].map((item) => <button type="button" key={item} className={filter === item ? "filter-tab active" : "filter-tab"} onClick={() => setFilter(item)}>{item}<span>{item === "All rooms" ? rooms.length : rooms.filter((r) => r.kind === item).length}</span></button>)}
            </div>
            <label className="search-box"><span aria-hidden="true">⌕</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a room..." aria-label="Search rooms" /><kbd>/</kbd></label>
          </div>
          <div className="room-list-heading"><span>ROOMS OPEN RIGHT NOW</span><span><i className="live-dot" /> {filteredRooms.length} SIGNALS FOUND</span></div>
          <div className="room-grid">
            {filteredRooms.map((room, index) => (
              <article className={`room-card room-${room.accent}`} key={room.id} style={{ "--delay": `${index * 90}ms` } as CSSProperties} onMouseMove={spotlight}>
                <div className="room-card-top"><span className="room-kind">{room.kind === "Gaming" ? "◈" : "◌"} &nbsp;{room.kind}</span><span className="room-number">0{index + 1} / 0{rooms.length}</span></div>
                <div className="room-visual"><div className="visual-rings"><span /><span /><span /></div><div className="visual-symbol">{room.kind === "Gaming" ? "⌘" : "〰"}</div><span className="visual-code">{room.game}</span></div>
                <div className="room-card-content"><div className="room-title-line"><h3>{room.name}</h3><span className="room-people">{String(room.people).padStart(2, "0")} <small>/ {String(room.capacity).padStart(2, "0")}</small></span></div><p>{room.detail}</p><div className="room-card-bottom"><span className="room-status"><i className="live-dot" /> OPEN TO JOIN</span><button type="button" className="join-button" onClick={() => openJoin(room)}>Request to join</button></div></div>
              </article>
            ))}
            {filteredRooms.length === 0 && <div className="empty-state"><span>∅</span><h3>No signals here.</h3><p>Try another search or switch the filter.</p><button className="text-link" onClick={() => { setQuery(""); setFilter("All rooms"); }}>Clear filters</button></div>}
          </div>
          <div className="discover-bottom"><span>DON'T SEE YOUR ROOM?</span><button type="button" onClick={() => setModal("create")}>Make your own</button></div>
        </section>

      </main>

      <footer className="footer"><a className="footer-logo" href="/">Meet<span className="wordmark-comma">\'</span>M<span>✳</span></a><span>A different way to meet.</span><a href="#discover">BACK TO TOP</a></footer>

      {notice && <div className="toast" role="status"><span>✳</span>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notice">×</button></div>}

      {modal && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
        <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
          <button className="dialog-close" type="button" onClick={closeModal} aria-label="Close dialog">×</button>
          <div className="eyebrow"><span className="eyebrow-line" /> {modal === "create" ? "MAKE A LITTLE SPACE" : "YOU'RE INVITED"}</div>
          <h2 id="dialog-title">{modal === "create" ? <>Start your<br /><em>own signal.</em></> : <>Join <em>{selectedRoom?.name}.</em></>}</h2>
          <p className="dialog-intro">{modal === "create" ? "Give your room a name. Your people will find their way in." : "Leave a name so the room knows who's dropping by."}</p>
          <form onSubmit={modal === "create" ? handleCreate : handleJoin}>
            {modal === "create" ? <>
              <label className="field-label">ROOM NAME<input required maxLength={36} value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="e.g. The midnight club" /></label>
              <label className="field-label">PLAYING SOMETHING? <span className="optional">OPTIONAL</span><input maxLength={40} value={game} onChange={(e) => setGame(e.target.value)} placeholder="Game or leave blank" /></label>
              <div className="field-label">WHO CAN FIND IT?<div className="privacy-options"><button type="button" className={partyType === "Public" ? "privacy-option selected" : "privacy-option"} onClick={() => setPartyType("Public")}><span>◉</span><b>Public</b><small>Visible to everyone</small></button><button type="button" className={partyType === "Private" ? "privacy-option selected" : "privacy-option"} onClick={() => setPartyType("Private")}><span>⌁</span><b>Private</b><small>Invite link only</small></button></div></div>
            </> : <label className="field-label">YOUR DISPLAY NAME<input required maxLength={24} value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="What should we call you?" autoFocus /></label>}
            <button className="button button-primary dialog-submit" type="submit">{modal === "create" ? "Continue to your party" : "Send join request"}</button>
            <p className="demo-note">Preview mode · Live rooms aren't connected yet.</p>
          </form>
        </section>
      </div>}
    </div>
  );
}

export default App;
