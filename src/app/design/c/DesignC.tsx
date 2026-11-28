"use client";
import { Preview } from "../Preview";
import { Flap, useStatusChange } from "../Flap";
import { FLIGHT, STEPS, CHANGE, NAV } from "../mock";
import { Icon, type IconName } from "@/components/Icon";
import s from "./c.module.css";

export function DesignC({ fontClass }: { fontClass: string }) {
  return (
    <Preview
      id="c"
      name="C · Airside"
      idea="Seen from above, the passenger's day is a runway and a taxiway. The flight header is a strip of asphalt with threshold bars, wide painted designators and a centreline that fills as the day progresses. Changes appear as airfield signs. The plan is the taxiway: a centreline with edge lights, and the current step is a holding-position marking that says NOW. One accent, taxiway-edge blue, marks where you are. Sources are small airfield information signs."
      fonts="Archivo, expanded width (display, numerals) + Public Sans (text), both SIL OFL"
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
      <span className={s.word}>
        Ask the <b>Airport</b>
      </span>
      <button className={s.pill}>
        <Icon name="globe" size={16} /> EN
      </button>
      <button className={s.pill} aria-label="Theme">
        <Icon name="sun" size={16} />
      </button>
    </header>
  );
}

function Sign({ label, time }: { label: string; time?: string }) {
  return (
    <span className={s.sign}>
      <span className={s.signI} aria-hidden>
        i
      </span>
      <span className={s.signText}>{label}</span>
      {time ? <span className={s.signTime}>Updated {time}</span> : null}
    </span>
  );
}

function Threshold() {
  return (
    <span className={s.threshold} aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

function Start() {
  return (
    <main className={s.main}>
      <div className={s.heroBlock}>
        <Threshold />
        <h1 className={s.hero}>
          Door
          <br />
          to gate.
        </h1>
        <p className={s.lead}>A step-by-step plan for your first flight. It moves when your flight does, and every fact shows where it came from.</p>
      </div>

      <p className={s.label}>Which airport are you flying from?</p>
      <div className={s.ends}>
        {[
          ["VIE", "Vienna"],
          ["KSC", "Košice"],
        ].map(([c, city], i) => (
          <button key={c} className={`${s.end} ${i === 1 ? s.endOn : ""}`} aria-pressed={i === 1}>
            <Threshold />
            <span className={s.endCode}>{c}</span>
            <span className={s.endCity}>{city}</span>
          </button>
        ))}
      </div>

      <button className={s.primary}>
        <Icon name="upload" size={24} />
        <span>
          <b>Add your boarding pass</b>
          <small>PDF from the airline email</small>
        </span>
        <Icon name="chevron" size={22} />
      </button>
      <div className={s.secondary}>
        <button className={s.ghost}>
          <Icon name="keyboard" size={20} /> Type flight number
        </button>
        <button className={s.ghost}>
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
  const changed = time === FLIGHT.estimated;
  return (
    <main className={s.main}>
      <article className={s.runway} aria-label={`Flight ${FLIGHT.number}`}>
        <div className={s.rwTop}>
          <span className={s.flightNo}>{FLIGHT.number}</span>
          <span className={s.airline}>{FLIGHT.airline}</span>
        </div>
        <div className={s.rwRoute}>
          <span className={s.des}>{FLIGHT.from.code}</span>
          <span className={s.centre} aria-hidden>
            <span className={s.centreDone} />
            <span className={s.centrePlane}>
              <Icon name="plane" size={18} />
            </span>
          </span>
          <span className={s.des}>{FLIGHT.to.code}</span>
        </div>
        <div className={s.rwCities}>
          <span>{FLIGHT.from.city}</span>
          <span>{FLIGHT.to.city}</span>
        </div>
        <div className={s.rwData}>
          <div>
            <span className={s.k}>Departs</span>
            <span className={`${s.v} ${changed ? s.vChanged : ""}`}>
              <Flap value={time} cell={s.flapCell} flipping={s.flipping} />
            </span>
            {changed ? <span className={s.was}>was {FLIGHT.scheduled}</span> : null}
          </div>
          <div className={s.gate}>
            <span className={s.k}>Gate</span>
            <span className={s.gateSign}>{FLIGHT.gate}</span>
          </div>
        </div>
        {changed ? (
          <div className={s.hold} role="status">
            <Icon name="clock" size={18} />
            <span>Delayed +{FLIGHT.delay} min</span>
          </div>
        ) : null}
        <div className={s.rwFoot}>
          <Sign label={FLIGHT.source} time={FLIGHT.updated} />
        </div>
      </article>

      <section className={s.notice} role="status">
        <h2>{CHANGE.title}</h2>
        <p>{CHANGE.body}</p>
        <p className={s.rights}>
          <Icon name="law" size={16} /> {CHANGE.rights} <a>{CHANGE.article}</a>
        </p>
      </section>

      <label className={s.toggle}>
        <span className={s.switch} aria-hidden />
        <Icon name="wheelchair" size={20} /> I use a wheelchair or need assistance
      </label>

      <h2 className={s.h2}>Your taxi route</h2>
      <ol className={s.taxi}>
        {STEPS.map((st) => (
          <li key={st.id} className={`${s.st} ${s[st.state]}`}>
            <span className={s.light} aria-hidden />
            <div className={s.stBody}>
              {st.state === "now" ? (
                <div className={s.holdMark} aria-hidden>
                  <span />
                  <b>Now</b>
                  <span />
                </div>
              ) : null}
              <div className={s.stTop}>
                <span className={s.stIcon} aria-hidden>
                  <Icon name={st.icon as IconName} size={st.state === "now" ? 24 : 18} />
                </span>
                <span className={s.stTitle}>{st.title}</span>
                <span className={s.stTime}>{st.time}</span>
              </div>
              {st.state === "next" ? <span className={s.nextTag}>Next</span> : null}
              {st.state === "now" || st.state === "next" ? (
                <>
                  <p className={s.stText}>{st.body}</p>
                  <Sign label={st.source} />
                </>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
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
