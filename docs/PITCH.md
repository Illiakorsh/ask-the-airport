# Pitch: 3 minutes

Spoken outline for the pitch. It is separate from the [5-minute stage demo](DEMO.md): the pitch explains *why*, the demo shows *how*. If both happen in one slot, the pitch's "what becomes clearer" part can point at the live app instead of describing it.

Timings are cumulative. Say the words in **bold**; the rest is guidance.

---

## 0:00–0:35 · The passenger situation

**"Meet Jana. She is 68, flying for the first time, from Košice to London to see her grandchild. She uses a wheelchair."**

- She doesn't know what happens in which order: check-in, security, passport control, gate. Nobody has told her how early to leave home.
- The airport website is written for people who already know how airports work.
- Then the screen says **Cancelled**. The information desk has a queue. Staff speak Slovak; she doesn't.

**"The brief asks: how might we help passengers understand their options when airport information is unfamiliar, unclear or changing? Jana's day is exactly that."**

## 0:35–1:05 · The uncertainty we address

Three questions a first-time flyer keeps asking:

1. **"What do I do now?"** Next step, and when.
2. **"Can I trust this?"** Where does this information come from, and is it current?
3. **"What if it goes wrong?"** Delay, cancellation, nobody who speaks my language.

**"Most tools answer with more information. We answer with the next step, its source, and an honest 'I don't know, ask staff' when we don't know."**

## 1:05–2:05 · What becomes clearer for the passenger

- **One plan, counted back from departure.** Ticket in, timeline out: leave home, arrive, check in, security, passport control only if the route leaves Schengen, gate. The current step is highlighted like an airport sign. Travel time from her location or typed address, by car, taxi, walking, or public transport from official city links.
- **Every fact shows its source and time.** Flight status says where it came from and when it was updated. Airport facts carry a source chip with the page and date. Our own estimates are labelled as estimates.
- **When the plan breaks, she gets "what to do now".** Delay or cancellation replaces the timeline with concrete steps and what she *may* be entitled to under EU Regulation 261/2004 and 1107/2006, each with its conditions and the article, one tap from the official text. With the accessibility toggle on, assistance comes first.
- **Any European airport, honestly labelled.** Vienna and Košice get the full guide with checked airport facts; the other 525 airports with scheduled flights get a basic guide: plan, status, rights, travel time, map and talk to staff, and Ask answers only about her flight, never about an airport we have not checked.
- **The screen in front of her counts.** If the app has no gate, she types what the departure screen says or photographs it; the photo is read on her phone, never uploaded, and she confirms the result.
- **Honest uncertainty, and a way to a person.** If our sources don't cover a question, the app says so and turns her question into a polite Slovak or German sentence, shows it large, speaks it, then translates the staff member's answer back, keeping gate and desk numbers exact. If the answer is just "over there", it says it's unclear and suggests asking staff to point.

## 2:05–2:40 · Evidence

- **Answers only with a source:** on our labelled question set, Vienna 12 of 12 covered questions answered with a valid citation and 8 of 8 uncovered questions refused; Košice 4 of 4 and 6 of 6. *(README → Evidence; `scripts/retrieval-check.mjs`)*
- **Flight questions only where we have no airport facts:** Prague test, 3 of 3 flight questions answered, 4 of 4 airport questions refused. *(`scripts/basic-ask-check.mjs`)*
- **Fast enough to use at a counter:** staff replies translate in about 0.15–0.4 seconds to first text.
- **Real, cited data:** 140 Vienna facts from the airport's own pages, Košice facts read from the airport's own website plus bus and fares from the city transport operator, EU law from EUR-Lex.
- *(If the user test has run, one line: "In our test, N people found X in Y seconds with the app versus Z with the airport website." Otherwise skip; don't claim it.)*

## 2:40–3:00 · Close

**"Jana always knows her next step, can see where every fact comes from, and when we don't know, we help her ask a person instead of guessing. Ask the Airport: the airport that answers back, honestly."**

---

### Do and don't

- Do say "may be entitled", never "you will get compensation".
- Do call the demo flight a recorded scenario if asked; it is labelled that way in the app.
- Don't claim Košice lacks any service: we only lack verified data for it.
- Don't show live status for a real flight on stage; it spends the monthly API quota and may not change on cue.
