"use client";
import { Preview } from "../Preview";
import { Flap, useStatusChange } from "../Flap";
import { FLIGHT, STEPS, CHANGE, NAV } from "../mock";
import { Icon, type IconName } from "@/components/Icon";
import s from "./a.module.css";

export function DesignA({ fontClass }: { fontClass: string }) {
  return (
    <Preview
      id="a"
      name="A · Boarding pass"
      idea="The flight is a paper object you hold: a boarding pass with a tear-off stub, the route printed large, a flight path from origin to destination, and changes arriving as a red airline stamp. The timeline is the dotted flight path continued down the page. Sources are printed like the small print on a ticket stub, but legible."
      fonts="Bricolage Grotesque (display, numerals) + Atkinson Hyperlegible Next (text), both SIL OFL"
      render={(screen, dark, replay) => (
        <div className={`${s.root} ${fontClass} ${dark ? s.dark : ""}`}>
          <AppBar />
          {screen === "start" ? <Start /> : <Trip replay={replay} />}
          <Nav active={screen === "start" ? 0 : 0} />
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

function SourceTag({ label, time }: { label: string; time?: string }) {
  return (
    <span className={s.tag}>
      <Icon name="clock" size={13} />
      <span>{label}</span>
      {time ? <b>Updated {time}</b> : null}
    </span>
  );
}

function Start() {
  return (
    <main className={s.main}>
      <p className={s.kicker}>First flight? Start here.</p>
      <h1 className={s.hero}>
        From your front door <em>to the gate.</em>
      </h1>
      <p className={s.lead}>A step-by-step plan that moves when your flight does. Every fact shows where it came from.</p>

      <p className={s.label}>Which airport are you flying from?</p>
      <div className={s.airports}>
        {[
          ["VIE", "Vienna", "Schwechat"],
          ["KSC", "Košice", "Barca"],
        ].map(([c, city, sub], i) => (
          <button key={c} className={`${s.airport} ${i === 1 ? s.airportOn : ""}`} aria-pressed={i === 1}>
            <span className={s.airportCode}>{c}</span>
            <span className={s.airportCity}>{city}</span>
            <span className={s.airportSub}>{sub}</span>
          </button>
        ))}
      </div>

      <button className={s.passBtn}>
        <span className={s.passBtnMain}>
          <Icon name="upload" size={26} />
          <span>
            <b>Add your boarding pass</b>
            <small>PDF from the airline email</small>
          </span>
        </span>
        <span className={s.passBtnStub}>
          <Icon name="chevron" size={22} />
        </span>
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
      {/* The hero object: a boarding pass */}
      <article className={s.pass} aria-label={`Flight ${FLIGHT.number}, ${FLIGHT.from.city} to ${FLIGHT.to.city}`}>
        <div className={s.passHead}>
          <span>{FLIGHT.airline} · Boarding pass</span>
          <span className={s.flightNo}>{FLIGHT.number}</span>
        </div>
        <div className={s.route}>
          <div>
            <div className={s.iata}>{FLIGHT.from.code}</div>
            <div className={s.city}>{FLIGHT.from.city}</div>
          </div>
          <div className={s.path} aria-hidden>
            <span className={s.pathLine} />
            <span className={s.pathPlane}>
              <Icon name="plane" size={20} />
            </span>
          </div>
          <div className={s.right}>
            <div className={s.iata}>{FLIGHT.to.code}</div>
            <div className={s.city}>{FLIGHT.to.city}</div>
          </div>
        </div>
        {changed ? (
          <div className={s.stamp} role="status">
            <Icon name="clock" size={16} /> Delayed +{FLIGHT.delay} min
          </div>
        ) : null}
        <div className={s.perf} aria-hidden />
        <div className={s.stub}>
          <div className={s.field}>
            <span className={s.fieldLabel}>Departs</span>
            <span className={s.fieldValue}>
              {changed ? <s className={s.was}>{FLIGHT.scheduled}</s> : null}
              <span className={changed ? s.newTime : ""}>
                <Flap value={time} cell={s.flapCell} flipping={s.flapping} />
              </span>
            </span>
          </div>
          <div className={`${s.field} ${s.gateField}`}>
            <span className={s.fieldLabel}>Gate</span>
            <span className={s.fieldValue}>{FLIGHT.gate}</span>
          </div>
          <div className={s.field}>
            <span className={s.fieldLabel}>Boarding</span>
            <span className={s.fieldValue}>{changed ? FLIGHT.boarding : "18:25"}</span>
          </div>
        </div>
        <div className={s.passFoot}>
          <SourceTag label={FLIGHT.source} time={FLIGHT.updated} />
        </div>
      </article>

      <section className={s.notice} role="status">
        <h2>{CHANGE.title}</h2>
        <p>{CHANGE.body}</p>
        <p className={s.rights}>
          <Icon name="law" size={16} /> {CHANGE.rights} <span className={s.article}>{CHANGE.article}</span>
        </p>
      </section>

      <label className={s.toggle}>
        <span className={s.switch} aria-hidden />
        <Icon name="wheelchair" size={20} /> I use a wheelchair or need assistance
      </label>

      <h2 className={s.h2}>Your journey</h2>
      <ol className={s.journey}>
        {STEPS.map((st) => (
          <li key={st.id} className={`${s.step} ${s[st.state]}`}>
            <span className={s.node} aria-hidden>
              {st.state === "done" ? <Icon name="check" size={18} /> : <Icon name={st.icon as IconName} size={st.state === "now" ? 22 : 18} />}
            </span>
            <div className={s.stepBody}>
              <div className={s.stepTop}>
                <span className={s.stepTitle}>{st.title}</span>
                <span className={s.stepTime}>{st.time}</span>
              </div>
              {st.state === "now" ? <span className={s.nowBadge}>Now</span> : st.state === "next" ? <span className={s.nextBadge}>Next</span> : null}
              {st.state === "now" || st.state === "next" ? (
                <>
                  <p className={s.stepText}>{st.body}</p>
                  <SourceTag label={st.source} />
                </>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
}

function Nav({ active }: { active: number }) {
  const icons: IconName[] = ["plane", "chat", "map", "people"];
  return (
    <nav className={s.nav}>
      {NAV.map((n, i) => (
        <button key={n} className={i === active ? s.navOn : ""} aria-current={i === active ? "page" : undefined}>
          <Icon name={icons[i]} size={22} />
          {n}
        </button>
      ))}
    </nav>
  );
}
