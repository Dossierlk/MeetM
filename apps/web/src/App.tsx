import PartyRoom from "./PartyRoom";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, FormEvent, MouseEvent as ReactMouseEvent } from "react";

type Room = {
  id: string;
  name: string;
  game?: string;
  participantCount: number;
  capacity: number;
  visibility: "public" | "private";
  status: "active" | "ending";
  kind: "Gaming" | "Chill";
  accent: string;
};
const API_BASE = (import.meta.env.VITE_API_URL ?? "/api").replace(/\/$/, "");
const roomAccent = ["violet", "peach", "lime", "blue"] as const;


const artworks = [
  { title: "The Rocky Mountains, Lander's Peak", artist: "Albert Bierstadt", date: "1863", src: "https://collectionapi.metmuseum.org/api/collection/v1/iiif/10154/34358/main-image" },
  { title: "The Oxbow", artist: "Thomas Cole", date: "1836", src: "https://collectionapi.metmuseum.org/api/collection/v1/iiif/10497/1655152/main-image" },
  { title: "The Veteran in a New Field", artist: "Winslow Homer", date: "1865", src: "https://collectionapi.metmuseum.org/api/collection/v1/iiif/11145/33116/main-image" },
  { title: "Washington Crossing the Delaware", artist: "Emanuel Leutze", date: "1851", src: "https://collectionapi.metmuseum.org/api/collection/v1/iiif/11417/42494/main-image" },
  { title: "The Harvesters", artist: "Pieter Bruegel the Elder", date: "1565", src: "https://collectionapi.metmuseum.org/api/collection/v1/iiif/435809/794356/main-image" },
  { title: "The Meeting of Abraham and Melchizedek", artist: "Peter Paul Rubens", date: "c. 1626", src: "https://api.nga.gov/iiif/5b1fe0fa-1bad-4820-a77e-586d8cfcd481/full/%21800%2C800/0/default.jpg" },
  { title: "The Fall of Phaeton", artist: "Peter Paul Rubens", date: "c. 1604–1608", src: "https://api.nga.gov/iiif/14bd56b4-0967-4c9c-9869-4c7e0fe4d823/full/%21800%2C800/0/default.jpg" },
];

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

function HomePage() {
  const [isReady, setIsReady] = useState(false);
  const [loaderVisible, setLoaderVisible] = useState(true);
  const [filter, setFilter] = useState("All rooms");
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState("");
  const [activeMode, setActiveMode] = useState<"Meet" | "Talk" | "Play">("Talk");
  // Fixed featured artwork: same image on every load and refresh.
  const artwork = artworks[1];
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState<"create" | "join" | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [notice, setNotice] = useState("");
  const [partyName, setPartyName] = useState("");
  const [hostName, setHostName] = useState("");
  const [guestName, setGuestName] = useState("");
  const [partyType, setPartyType] = useState<"Public" | "Private">("Public");
  const [game, setGame] = useState("");
  const heroRef = useReveal<HTMLElement>();
  const roomsRef = useReveal<HTMLElement>();

  const loadRooms = async () => {
    try {
      const response = await fetch(`${API_BASE}/rooms`, { cache: "no-store" });
      if (!response.ok) throw new Error("Rooms service is unavailable.");
      const data = await response.json() as Omit<Room, "kind" | "accent">[];
      setRooms(data.map((room, index) => ({
        ...room,
        kind: (room.game ? "Gaming" : "Chill") as Room["kind"],
        accent: roomAccent[index % roomAccent.length],
      })));
      setRoomsError("");
    } catch {
      setRoomsError("Can't connect to the rooms service right now.");
    } finally {
      setRoomsLoading(false);
    }
  };

  useEffect(() => {
    void loadRooms();
    const timer = window.setInterval(() => void loadRooms(), 8000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const checkPending = async () => {
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (!key || !key.startsWith("meetm:") || !key.endsWith(":pending")) continue;
        const roomId = key.slice(6, -8);
        try {
          const pending = JSON.parse(sessionStorage.getItem(key) ?? "{}") as { requestId?: string; requestToken?: string };
          if (!pending.requestId || !pending.requestToken) continue;
          const response = await fetch(`${API_BASE}/rooms/${roomId}/join/${pending.requestId}?token=${encodeURIComponent(pending.requestToken)}`, { cache: "no-store" });
          const status = await response.json();
          if (status.status === "approved" && status.participantToken) {
            sessionStorage.setItem(`meetm:${roomId}:participant`, status.participantToken);
            sessionStorage.removeItem(key);
            window.location.href = `/party/${roomId}`;
            return;
          }
          if (status.status === "rejected") {
            sessionStorage.removeItem(key);
            setNotice("The host declined the join request.");
          }
        } catch { /* A temporary network failure is retried on the next check. */ }
      }
    };
    void checkPending();
    const timer = window.setInterval(() => void checkPending(), 3000);
    return () => window.clearInterval(timer);
  }, []);

  // Always start at the top: no browser scroll restoration, and reset after the loader.
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  useEffect(() => {
    if (isReady && !window.location.hash) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [isReady]);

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
    document.documentElement.dataset.theme = "dark";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#000000");
  }, []);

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
    const matchesQuery = `${room.name} ${room.game ?? ""}`.toLowerCase().includes(query.toLowerCase());
    return matchesFilter && matchesQuery;
  }), [rooms, filter, query]);

  const openJoin = (room: Room) => {
    setSelectedRoom(room);
    setGuestName("");
    setModal("join");
  };
  const closeModal = () => setModal(null);
  const activateMode = (mode: "Meet" | "Talk" | "Play") => {
    setActiveMode(mode);
  };
  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const response = await fetch(`${API_BASE}/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: partyName, displayName: hostName, visibility: partyType.toLowerCase(), game, capacity: 8 }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Couldn't create the party.");
      sessionStorage.setItem(`meetm:${data.room.id}:participant`, data.participantToken);
      if (data.inviteCode) sessionStorage.setItem(`meetm:${data.room.id}:invite`, data.inviteCode);
      window.location.href = `/party/${data.room.id}`;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Couldn't create the party.");
    }
  };
  const handleJoin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedRoom) return;
    try {
      const response = await fetch(`${API_BASE}/rooms/${selectedRoom.id}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: guestName }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Couldn't send the join request.");
      sessionStorage.setItem(`meetm:${selectedRoom.id}:pending`, JSON.stringify({ requestId: data.requestId, requestToken: data.requestToken }));
      setModal(null);
      setNotice("Join request sent. Waiting for the host to approve.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Couldn't send the join request.");
    }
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
      <main>
        <section ref={heroRef} className="hero reveal">
          <div className="hero-art-panel">
            <img
              className="hero-art-image"
              src={artwork.src}
              alt={`${artwork.title} by ${artwork.artist}`}
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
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
              <div className="hero-cta-row">
                <button type="button" className="button button-primary art-create" onClick={() => setModal("create")}>Create Party</button>
                <a className="button art-explore" href="#discover">Explore open rooms</a>
              </div>
              <div className="art-credit"><span>*</span><span>{artwork.title} — {artwork.artist}, {artwork.date}</span></div>
            </div>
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
          <div className="room-list-heading"><span>ROOMS OPEN RIGHT NOW</span><span><i className="live-dot" /> {filteredRooms.length} LIVE ROOMS</span></div>
          <div className="room-grid">
            {roomsLoading && <div className="empty-state"><span>◌</span><h3>Finding open rooms.</h3><p>Connecting to the live room directory…</p></div>}
            {!roomsLoading && roomsError && <div className="empty-state"><span>!</span><h3>Rooms unavailable.</h3><p>{roomsError}</p><button className="text-link" onClick={() => { setRoomsLoading(true); void loadRooms(); }}>Try again</button></div>}
            {!roomsLoading && !roomsError && filteredRooms.map((room, index) => (
              <article className={`room-card room-${room.accent}`} key={room.id} style={{ "--delay": `${index * 90}ms` } as CSSProperties} onMouseMove={spotlight}>
                <div className="room-card-top"><span className="room-kind">{room.kind === "Gaming" ? "◈" : "◌"} &nbsp;{room.kind}</span><span className="room-number">0{index + 1} / 0{rooms.length}</span></div>
                <div className="room-visual"><div className="visual-rings"><span /><span /><span /></div><div className="visual-symbol">{room.kind === "Gaming" ? "⌘" : "〰"}</div><span className="visual-code">{room.game || "OPEN ROOM"}</span></div>
                <div className="room-card-content"><div className="room-title-line"><h3>{room.name}</h3><span className="room-people">{String(room.participantCount).padStart(2, "0")} <small>/ {String(room.capacity).padStart(2, "0")}</small></span></div><p>{room.visibility === "public" ? "A public room. Send a request to join the conversation." : "Private room"}</p><div className="room-card-bottom"><span className="room-status"><i className="live-dot" /> OPEN TO JOIN</span><button type="button" className="join-button" onClick={() => openJoin(room)}>Request to join</button></div></div>
              </article>
            ))}
            {!roomsLoading && !roomsError && filteredRooms.length === 0 && <div className="empty-state"><span>∅</span><h3>No open rooms yet.</h3><p>There aren't any public parties right now. Start one and invite people in.</p><button className="text-link" onClick={() => setModal("create")}>Create the first room</button></div>}
          </div>
          <div className="discover-bottom"><span>DON'T SEE YOUR ROOM?</span><button type="button" onClick={() => setModal("create")}>Make your own</button></div>
        </section>

      </main>

      <footer className="footer"><a className="footer-logo" href="/">Meet<span className="wordmark-comma">&#39;</span>M<span>✳</span></a><span>A different way to meet.</span><a href="#discover">BACK TO TOP</a></footer>

      {notice && <div className="toast" role="status"><span>✳</span>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notice">×</button></div>}

      {modal && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
        <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
          <button className="dialog-close" type="button" onClick={closeModal} aria-label="Close dialog">×</button>
          <div className="eyebrow"><span className="eyebrow-line" /> {modal === "create" ? "MAKE A LITTLE SPACE" : "YOU'RE INVITED"}</div>
          <h2 id="dialog-title">{modal === "create" ? <>Start your<br /><em>own signal.</em></> : <>Join <em>{selectedRoom?.name}.</em></>}</h2>
          <p className="dialog-intro">{modal === "create" ? "Give your room a name. Your people will find their way in." : "Leave a name so the room knows who's dropping by."}</p>
          <form onSubmit={modal === "create" ? handleCreate : handleJoin}>
            {modal === "create" ? <>
              <label className="field-label">YOUR DISPLAY NAME<input required maxLength={24} value={hostName} onChange={(e) => setHostName(e.target.value)} placeholder="What should we call you?" /></label>
              <label className="field-label">ROOM NAME<input required maxLength={36} value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="e.g. The midnight club" /></label>
              <label className="field-label">PLAYING SOMETHING? <span className="optional">OPTIONAL</span><input maxLength={40} value={game} onChange={(e) => setGame(e.target.value)} placeholder="Game or leave blank" /></label>
              <div className="field-label">WHO CAN FIND IT?<div className="privacy-options"><button type="button" className={partyType === "Public" ? "privacy-option selected" : "privacy-option"} onClick={() => setPartyType("Public")}><span>◉</span><b>Public</b><small>Visible to everyone</small></button><button type="button" className={partyType === "Private" ? "privacy-option selected" : "privacy-option"} onClick={() => setPartyType("Private")}><span>⌁</span><b>Private</b><small>Invite link only</small></button></div></div>
            </> : <label className="field-label">YOUR DISPLAY NAME<input required maxLength={24} value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="What should we call you?" autoFocus /></label>}
            <button className="button button-primary dialog-submit" type="submit">{modal === "create" ? "Continue to your party" : "Send join request"}</button>
            <p className="demo-note">Temporary guest identity · No account required.</p>
          </form>
        </section>
      </div>}
    </div>
  );
}

function App() {
  return window.location.pathname.startsWith("/party/") ? <PartyRoom /> : <HomePage />;
}

export default App;
