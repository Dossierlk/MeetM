const rooms = [
  { id: "01", name: "AFTER HOURS", detail: "A few rounds. No pressure.", game: "VALORANT", people: "04 / 12", tone: "violet" },
  { id: "02", name: "JUST TALK.", detail: "No game. Just conversations.", game: "OPEN ROOM", people: "02 / 12", tone: "blue" },
  { id: "03", name: "THE LOBBY", detail: "Looking for one more player.", game: "MINECRAFT", people: "05 / 12", tone: "orange" },
];

function App() {
  return (
    <main className="site-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="MeetM home">meet<span>M</span><i>.</i></a>
        <div className="topbar-note"><span className="pulse-dot" /> A SPACE TO CONNECT</div>
        <button className="menu-button" aria-label="Open menu">MENU <span>↗</span></button>
      </header>
      <section className="hero">
        <div className="hero-index"><span>001</span> / FIND YOUR FREQUENCY</div>
        <div className="hero-copy">
          <p className="eyebrow">NOT JUST ANOTHER ROOM.</p>
          <h1>Somewhere<br />to <em>connect.</em></h1>
          <div className="hero-aside">
            <p>Drop in with your people.<br />Stay for the conversation.</p>
            <button className="create-button" type="button"><span className="create-plus">＋</span><span>CREATE A PARTY</span><span className="create-arrow">↗</span></button>
          </div>
        </div>
        <div className="hero-mark" aria-hidden="true"><span>M</span><b>↗</b></div>
      </section>
      <section className="signal-section" aria-labelledby="signals-title">
        <div className="section-heading">
          <div><span className="eyebrow">THE SOCIAL FREQUENCY</span><h2 id="signals-title">Signals <i>around you.</i></h2></div>
          <div className="live-count"><span className="pulse-dot" /> LIVE <b>03</b> ROOMS</div>
        </div>
        <div className="room-list">
          {rooms.map((room) => (
            <article className={`room-row room-${room.tone}`} key={room.id}>
              <div className="room-number">{room.id}</div>
              <div className="room-main">
                <div className="room-meta"><span>{room.game}</span><span className="room-live"><i /> LIVE SIGNAL</span></div>
                <h3>{room.name}</h3><p>{room.detail}</p>
              </div>
              <div className="room-people"><strong>{room.people}</strong><span>IN THE ROOM</span></div>
              <button className="join-button" type="button">REQUEST <span>↗</span></button>
              <div className="room-orbit" aria-hidden="true"><span /><span /><span /></div>
            </article>
          ))}
        </div>
        <div className="list-footer"><span>END OF CURRENT SIGNALS</span><span>MORE PEOPLE, MORE POSSIBILITIES ↘</span></div>
      </section>
      <footer className="footer"><span>meetM<span className="footer-dot">.</span></span><span>MAKE A LITTLE SPACE FOR EACH OTHER.</span><span>© MEETM</span></footer>
    </main>
  );
}
export default App;
