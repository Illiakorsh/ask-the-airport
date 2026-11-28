"use client";
import { Preview } from "../Preview";
import { Flap, useStatusChange } from "../Flap";
import { FLIGHT, STEPS, CHANGE, NAV } from "../mock";
import { Icon, type IconName } from "@/components/Icon";
import s from "./b.module.css";

export function DesignB({ fontClass }: { fontClass: string }) {
  return (
    <Preview
      id="b"
      name="B · Departure board"
      idea="The app is a split-flap departure board you carry. Flight, time, gate and remarks sit in flap cells that physically flip when the airport changes something. The board stays black in both themes, like the real object; the page around it is terminal concrete by day and night hall after dark. The plan is a board too: one row per step, with DONE, NOW and NEXT in the remarks column. Sources sit in the board's footer strip."
      fonts="Barlow Condensed (display), IBM Plex Mono (board numerals), IBM Plex Sans (text), all SIL OFL"
      render={(screen, dark, replay) => (
        <div className={`${s.root} ${fontClass} ${dark ? s.dark : ""}`}>
          <AppBar />
          {screen === "start" ? <Start /> : <Trip replay={replay} />}
          <Nav />
        </div>
      )}
    />
  );
}

function AppBar() {
  return (
    <header className={s.bar}>
      <span className={s.mark} aria-hidden>
        <Icon name="plane" size={18} />
      </span>
      <span className={s.word}>Ask the Airport</span>
      <button className={s.pill}>
        <Icon name="globe" size={16} /> EN
      </button>
      <button className={s.pill} aria-label="Theme">
        <Icon name="sun" size={16} />
      </button>
    </header>
  );
}

function Cells({ text, wide }: { text: string; wide?: boolean }) {
  return (
    <span className={`${s.cells} ${wide ? s.wide : ""}`} aria-label={text} role="text">
      {text.split("").map((c, i) => (
        <span key={i} aria-hidden className={s.cell}>
          {c === " " ? " " : c}
        </span>
      ))}
    </span>
  );
}

function Strip({ label, time }: { label: string; time?: string }) {
  return (
    <div className={s.strip}>
      <span className={s.stripDot} aria-hidden />
      <span className={s.stripLabel}>Source</span>
      <span className={s.stripText}>{label}</span>
      {time ? <span className={s.stripTime}>Updated {time}</span> : null}
    </div>
  );
}

function Start() {
  return (
    <main className={s.main}>
      <section className={s.board} aria-label="Choose your airport">
        <div className={s.boardHead}>
          <span>
            <Icon name="plane" size={18} /> Departures
          </span>
          <span className={s.clock}>16:32</span>
        </div>
        <p className={s.boardTitle}>From your front door to the gate</p>
        <div className={s.colHead}>
          <span>From</span>
          <span>Airport</span>
          <span>Status</span>
        </div>
        {[
          ["VIE", "VIENNA", "SELECT"],
          ["KSC", "KOŠICE", "SELECTED"],
        ].map(([c, n, st], i) => (
          <button key={c} className={`${s.row} ${i === 1 ? s.rowOn : ""}`} aria-pressed={i === 1}>
            <Cells text={c} />
            <span className={s.rowName}>{n}</span>
            <span className={i === 1 ? s.remarkOn : s.remark}>{st}</span>
          </button>
        ))}
      </section>

      <p className={s.lead}>A step-by-step plan that moves when your flight does. Every fact shows where it came from.</p>

      <button className={s.primary}>
        <Icon name="upload" size={24} />
        <span>
          <b>Add your boarding pass</b>
          <small>PDF from the airline email</small>
        </span>
      </button>
      <div className={s.secondary}>
        <button className={s.plate}>
          <Icon name="keyboard" size={20} /> Type flight number
        </button>
        <button className={s.plate}>
          <Icon name="plane" size={20} /> Try a sample flight
        </button>
      </div>
      <p className={s.privacy}>
        <Icon name="lock" size={16} /> Your ticket is read in memory only. Nothing is stored or logged.
      </p>
    </main>
  );
}

function Trip({ replay }: { replay: number }) {
  const time = useStatusChange(FLIGHT.scheduled, FLIGHT.estimated, replay);
  const remark = useStatusChange("ON TIME   ", "DELAYED 50", replay);
  const changed = time === FLIGHT.estimated;
  return (
    <main className={s.main}>
      <section className={s.board} aria-label={`Flight ${FLIGHT.number}`}>
        <div className={s.boardHead}>
          <span>
            {FLIGHT.from.code} <Icon name="plane" size={16} /> {FLIGHT.to.code}
          </span>
          <span>{FLIGHT.to.city}</span>
        </div>
        <div className={s.hero}>
          <div className={s.heroCol}>
            <span className={s.k}>Flight</span>
            <Cells text={FLIGHT.number} />
          </div>
          <div className={s.heroCol}>
            <span className={s.k}>Gate</span>
            <Cells text={FLIGHT.gate} wide />
          </div>
        </div>
        <div className={s.hero}>
          <div className={s.heroCol}>
            <span className={s.k}>{changed ? `Was ${FLIGHT.scheduled} · Now` : "Departs"}</span>
            <span className={`${s.cells} ${s.big}`}>
              <Flap value={time} cell={s.cell} flipping={s.flipping} />
            </span>
          </div>
          <div className={s.heroCol}>
            <span className={s.k}>Remarks</span>
            <span className={`${s.cells} ${changed ? s.amber : s.green}`}>
              <Flap value={remark} cell={s.cell} flipping={s.flipping} />
            </span>
          </div>
        </div>
        <Strip label={FLIGHT.source} time={FLIGHT.updated} />
      </section>

      <section className={s.notice} role="status">
        <Icon name="clock" size={22} />
        <div>
          <h2>{CHANGE.title}</h2>
          <p>{CHANGE.body}</p>
          <p className={s.rights}>
            {CHANGE.rights} <a className={s.article}>{CHANGE.article}</a>
          </p>
        </div>
      </section>

      <label className={s.toggle}>
        <span className={s.switch} aria-hidden />
        <Icon name="wheelchair" size={20} /> I use a wheelchair or need assistance
      </label>

      <section className={s.plan}>
        <div className={s.planHead}>
          <h2>Your plan</h2>
          <span>Time · Step · Status</span>
        </div>
        <ol>
          {STEPS.map((st) => (
            <li key={st.id} className={`${s.prow} ${s[st.state]}`}>
              <span className={s.ptime}>{st.time}</span>
              <span className={s.picon} aria-hidden>
                <Icon name={st.icon as IconName} size={20} />
              </span>
              <span className={s.ptitle}>{st.title}</span>
              <span className={s.pstatus}>{st.state === "done" ? "Done" : st.state === "now" ? "Now" : st.state === "next" ? "Next" : ""}</span>
              {st.state === "now" || st.state === "next" ? (
                <div className={s.pmore}>
                  <p>{st.body}</p>
                  <Strip label={st.source} />
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}

function Nav() {
  const icons: IconName[] = ["plane", "chat", "map", "people"];
  return (
    <nav className={s.nav}>
      {NAV.map((n, i) => (
        <button key={n} className={i === 0 ? s.navOn : ""}>
          <Icon name={icons[i]} size={22} />
          {n}
        </button>
      ))}
    </nav>
  );
}
