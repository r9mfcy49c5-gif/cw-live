const liveEvents = [
  ["LIVE", "FIFA", "Portugal vs Spain", "1 - 0", "32’"],
  ["LIVE", "MLB", "Yankees vs Red Sox", "6 - 5", "Top 8th"],
  ["LIVE", "Barrel Racing", "Sammy’s Oklahoma Run", "4 Runs Left", "OKC"],
  ["UPCOMING", "UFC", "Poirier vs Gaethje", "02:14:33", "Fight Night"],
];

const experiences = [
  ["Lemon Family World Cup", "18 members", "LIVE"],
  ["Sammy’s Barrel Racing Season", "Family room", "LIVE"],
  ["NFL Pick’em 2025", "24 members", "UPCOMING"],
  ["Fantasy Golf Weekend", "8 members", "LIVE"],
];

export default function Home() {
  return (
    <main className="app">
      <aside className="sidebar">
        <div className="scriptLogo">Corby’s Workshop LLC</div>
        <div className="tag">ENGINE BUILDERS</div>
        <nav>
          <b>Home</b>
          <span>Live Now</span>
          <span>My Experiences</span>
          <span>Invite Friends</span>
          <span>AI Host</span>
          <span>Settings</span>
        </nav>
        <button>Create Experience</button>
      </aside>

      <section className="center">
        <header className="top">
          <input placeholder="Search sports, riders, teams, events..." />
          <div><b>Corbin</b><span>Host</span></div>
        </header>

        <section className="hero">
          <p>AI SPORTS EXPERIENCE PLATFORM</p>
          <h1>Live sports rooms for every event worth sharing.</h1>
          <h2>Built by Engine Builders. Inspired by John Charles Lemon.</h2>
          <div className="actions">
            <button>Create Experience</button>
            <button className="dark">Explore Live</button>
          </div>
        </section>

        <h3>🔥 Live Now</h3>
        <section className="grid">
          {liveEvents.map((e) => (
            <article className="card" key={e[2]}>
              <small>{e[0]}</small>
              <b>{e[1]}</b>
              <h4>{e[2]}</h4>
              <strong>{e[3]}</strong>
              <span>{e[4]}</span>
            </article>
          ))}
        </section>

        <h3>🏆 Your Experiences</h3>
        <section className="experiences">
          {experiences.map((e) => (
            <article key={e[0]}>
              <h4>{e[0]}</h4>
              <p>{e[1]}</p>
              <span>{e[2]}</span>
            </article>
          ))}
        </section>
      </section>

      <aside className="right">
        <section>
          <h3>🤖 AI Host</h3>
          <p>Sammy’s barrel race is live.</p>
          <p>Portugal just scored.</p>
          <p>Five players still need picks.</p>
          <button>Send Reminder</button>
        </section>

        <section>
          <h3>⚙️ Engine Status</h3>
          <p>Sports Engine: Online</p>
          <p>Experience Engine: Online</p>
          <p>AI Engine: Warming up</p>
        </section>
      </aside>
    </main>
  );
}
