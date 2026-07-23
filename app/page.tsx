import Link from "next/link";
import { getCurrentHost } from "@/lib/cw/server";
import { getMlbProvider } from "@/lib/mlb/providers";
import type { LiveGameState } from "@/lib/mlb/types";

interface LiveCard {
  sport: string;
  event: string;
  score: string;
  time: string;
  status: string;
  accent: string;
  href?: string;
}

const liveNowWithoutBaseball: LiveCard[] = [
  { sport: "FIFA World Cup", event: "Portugal vs Spain", score: "1 - 0", time: "32'", status: "LIVE", accent: "global" },
  { sport: "NBA", event: "Lakers vs Heat", score: "78 - 74", time: "3rd QTR", status: "LIVE", accent: "orange" },
  { sport: "Barrel Racing", event: "Sammy’s Oklahoma Run", score: "4 Runs Left", time: "Cowgirl Event", status: "LIVE", accent: "western" },
  { sport: "Formula 1", event: "Austrian GP", score: "Lap 42/71", time: "Live Timing", status: "LIVE", accent: "red" },
];

function inningLabel(state: LiveGameState) {
  const situation = state.situation;
  if (!situation) return state.game.stateLabel;
  return `${situation.half === "top" ? "Top" : "Bottom"} ${situation.inning}`;
}

function toBaseballCard(state: LiveGameState): LiveCard {
  return {
    sport: "MLB",
    event: `${state.game.awayTeam.abbreviation} vs ${state.game.homeTeam.abbreviation}`,
    score: `${state.score.away} - ${state.score.home}`,
    time: inningLabel(state),
    status: state.game.state === "live" ? "LIVE" : state.game.stateLabel.toUpperCase(),
    accent: "blue",
    href: `/rooms/mlb/${encodeURIComponent(state.game.id)}`,
  };
}

const upcoming = [
  ["Tonight", "PBR Unleash The Beast", "Nashville, TN"],
  ["Tonight", "UFC Fight Night", "Main card countdown"],
  ["Tomorrow", "Wimbledon Quarterfinals", "Centre Court"],
  ["Saturday", "Cowboys vs Steelers", "NFL Preseason"],
  ["Sunday", "Genesis Scottish Open", "PGA Tour"],
];

const experiences = [
  ["Lemon Family World Cup", "18 members", "LIVE"],
  ["Sammy’s Barrel Racing Season", "Family room", "LIVE"],
  ["NFL Pick’em 2025", "24 members", "UPCOMING"],
  ["Fantasy Golf Weekend", "8 members", "LIVE"],
];

export default async function Home() {
  const host = await getCurrentHost();
  const baseballState = await getMlbProvider().getGame(
    "cw-mlb-20260722-bos-nyy",
    { atSeconds: 0 },
  );
  const liveNow = [
    liveNowWithoutBaseball[0],
    ...(baseballState ? [toBaseballCard(baseballState)] : []),
    ...liveNowWithoutBaseball.slice(1),
  ];

  return (
    <main className="app">
      <aside className="sidebar">
        <div className="brand">
          <b>CW</b><span>LIVE</span>
          <small>Corby’s Workshop</small>
        </div>

        <nav>
          <Link className="active" href="/">Home</Link>
          <Link href="/rooms/mlb/cw-mlb-20260722-bos-nyy">Live Now</Link>
          <Link href={host ? "/experiences" : "/sign-in?next=/experiences"}>My Experiences</Link>
          <Link href={host ? "/experiences/new" : "/sign-in?next=/experiences/new"}>Create MLB Room</Link>
        </nav>

        <Link className="create" href={host ? "/experiences/new" : "/sign-in?next=/experiences/new"}>
          ＋ Create Experience
        </Link>
      </aside>

      <section className="main">
        <header className="topbar">
          <input placeholder="Search sports, events, riders, teams, players..." />
          <div className="user">
            {host ? (
              <Link href="/experiences"><b>{host.name}</b><span>Host</span></Link>
            ) : (
              <Link href="/sign-in"><b>Sign in</b><span>Host access</span></Link>
            )}
          </div>
        </header>

        <section className="hero">
          <div>
            <p className="eyebrow">AI SPORTS EXPERIENCE PLATFORM</p>
            <h1>Every sport. Every event. One room for your people.</h1>
            <p className="lede">
              Create private live sports experiences, invite anyone, track picks,
              chat live, and let AI run the big moments.
            </p>
            <div className="actions">
              <Link className="primaryAction" href={host ? "/experiences/new" : "/sign-in?next=/experiences/new"}>Create Experience</Link>
              <Link className="secondary primaryAction" href="/rooms/mlb/cw-mlb-20260722-bos-nyy">Explore Live</Link>
            </div>
          </div>

          <aside className="aiCard">
            <b>AI HOST</b>
            <h3>Good afternoon, Corbin.</h3>
            <p>Sammy’s barrel race is live. Portugal just scored. Five players still need picks.</p>
            <button>Ask anything</button>
          </aside>
        </section>

        <div className="sectionTitle">
          <h2>🔥 Live Now</h2>
          <a>View all live →</a>
        </div>

        <section className="liveGrid">
          {liveNow.map((item) => (
            <article className={`eventCard ${item.accent}`} key={item.event}>
              <span>{item.status}</span>
              <small>{item.sport}</small>
              <h3>{item.event}</h3>
              <strong>{item.score}</strong>
              <p>{item.time}</p>
              {item.href ? (
                <a className="eventButton" href={item.href}>Open Event</a>
              ) : (
                <button>Open Event</button>
              )}
            </article>
          ))}
        </section>

        <div className="sectionTitle">
          <h2>📅 Coming Up Next</h2>
          <a>Full calendar →</a>
        </div>

        <section className="upcoming">
          {upcoming.map((item) => (
            <article key={item[1]}>
              <small>{item[0]}</small>
              <b>{item[1]}</b>
              <p>{item[2]}</p>
            </article>
          ))}
        </section>

        <div className="sectionTitle">
          <h2>🏆 Your Experiences</h2>
          <a>View all →</a>
        </div>

        <section className="experienceGrid">
          {experiences.map((item) => (
            <article key={item[0]}>
              <h3>{item[0]}</h3>
              <p>{item[1]}</p>
              <span>{item[2]}</span>
            </article>
          ))}
        </section>
      </section>

      <aside className="rightPanel">
        <section className="panel">
          <h2>🤖 AI Assistant</h2>
          <p><b>Portugal scored.</b><br />Your pick is currently winning.</p>
          <p><b>Sammy runs soon.</b><br />Barrel race is live in Oklahoma City.</p>
          <p><b>Reminder ready.</b><br />Five people still need to pick.</p>
          <button>Send Reminder</button>
        </section>

        <section className="panel">
          <h2>📊 Quick Stats</h2>
          <div className="stats">
            <div><b>6</b><span>Live</span></div>
            <div><b>48</b><span>Wins</span></div>
            <div><b>72%</b><span>Accuracy</span></div>
          </div>
        </section>
      </aside>
    </main>
  );
}
