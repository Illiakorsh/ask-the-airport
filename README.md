# Ask the Airport

**Hackathon 2026, Challenge 6.** A mobile-first web app that guides a first-time flyer from their front door to the gate, and re-plans when the flight changes.

> "How might we help passengers understand their options and make informed decisions when airport information is unfamiliar, unclear or changing?"

![Ask the Airport on a phone: personal timeline for flight XY123](docs/screenshot.png)

## The passenger problem

Someone who has never been in an airport does not know what happens in which order, how long it takes, or what to do when the screen suddenly says *Delayed* or *Cancelled*. Airport websites are written for people who already know. Information desks are overloaded exactly when things go wrong, and the passenger may not speak the local language.

## What becomes clearer for the passenger

1. **What to do next.** A personal timeline counted back from departure: leave home, arrive, check-in / bag drop, security, passport control (only if the route leaves Schengen), walk to gate, boarding, gate closes. The current step is highlighted from the device clock; every step has a one-sentence instruction and a "What happens here?" explanation.
2. **Where each fact comes from.** Flight status carries its source and an "updated HH:MM" stamp. Airport facts carry a source chip with the page and retrieval date. Passenger rights cite the article of the EU regulation, with the verbatim text one tap away. Times we estimate ourselves are labelled as estimates.
3. **Honest uncertainty.** When the flight is delayed or cancelled, the timeline is replaced by "what to do now" and what you *may* be entitled to, with conditions. When we do not know something (common at Košice), the app says so and helps you ask staff instead of guessing.

## Features

| # | Feature | Status |
|---|---------|--------|
| 1 | Ticket in (PDF or typed), personal timeline out | done |
| 2 | Flight status: `scenario` (recorded) and `live` (AeroDataBox) providers | done |
| 3 | Disruption re-planning with EU 261/2004 and 1107/2006 rights, accessibility toggle | done |
| 4 | Ask the airport: sourced Q&A with citations | in progress |
| 5 | Talk to staff (German / Slovak, speech in and out) | planned |

## Run it

```bash
cp .env.example .env.local   # fill in LLM_BASE_URL and LLM_API_KEY (team key)
npm install
npm run dev                  # http://localhost:3000
```

Open `http://localhost:3000/?demo=1` to show the hidden demo control (scenario steps and a clock offset). `?demo=0` hides it again. See [docs/DEMO.md](docs/DEMO.md) for the 5-minute stage script.

Checks: `npx tsc --noEmit` and `npm run build`. Deploys to Vercel with zero config (set the same env variables there).

### Environment

| Variable | Needed for |
|---|---|
| `LLM_BASE_URL`, `LLM_API_KEY` | Ticket parsing, Q&A, translation (OpenAI-compatible endpoint from the organizers). Without them, tickets are parsed with patterns only. |
| `AERODATABOX_RAPIDAPI_KEY` | Live flight status. Without it, real flights show "no live status" and a link to the official departures board. |
| `LIVE_STATUS_IN_DEV` | Set to `1` to let a local server spend live-status quota. Off by default. |

Model names live in one place: `src/lib/llm.ts` (`MODELS`). `scripts/llm-bench.mjs` times the chat models on the ticket prompt; `glm-5.3-flash` with `reasoning_effort: "low"` was fastest with valid JSON (about 250 ms), so it parses tickets, and `gpt-oss-120b` writes answers.

### Live flight status

`src/lib/flight/` defines a `FlightProvider` interface with two implementations:

- **`scenario`** replays `data/scenarios/demo.json` (on time, delayed 50 min, gate change, cancelled). It is used for the sample flight `XY123` and whenever the demo control is on. It is never presented as live: the status chip says "Demo scenario (recorded, not live)".
- **`live`** uses **AeroDataBox** (RapidAPI, Basic plan). The plan has 400 units a month and a status call costs 2, so the app caches each flight for 10 minutes on the server, shared by all users; polls every 60 s only while a live flight is open in a visible tab; never calls the API from local dev, local `next start` or tests; and on quota or network errors shows "Live status unavailable" with the time of the last successful update.

We checked the airports' own boards first. Vienna has a JSON departures feed, but its website terms prohibit automated access. Košice's site blocks automated requests. Neither is used.

### Privacy

The ticket PDF is read in memory in `/api/ticket`; nothing is written to disk or logged, and the passenger name and booking reference are never extracted. The extracted flight details stay in the browser's local storage until the passenger taps "Remove this flight".

## Sources and attributions

| Source | Used for | URL | Licence / terms |
|---|---|---|---|
| Regulation (EC) No 261/2004 | Delay and cancellation rights, cited per article | https://eur-lex.europa.eu/eli/reg/2004/261/oj | © European Union, https://eur-lex.europa.eu. Reuse authorised with acknowledgement (Commission Decision 2011/833/EU). Only the Official Journal is authentic. Text retrieved 2026-11-28 via the EU Publications Office (Cellar). |
| Regulation (EC) No 1107/2006 | Rights of disabled persons and persons with reduced mobility | https://eur-lex.europa.eu/eli/reg/2006/1107/oj | As above. |
| AeroDataBox | Live flight status (when a key is configured) | https://aerodatabox.com | Basic plan: non-commercial use, attribution required. Credited next to the flight status. |
| Vienna Airport website and *Vienna Airport Guide 2026* (PDF) | Airport facts for Vienna in `data/airports/vie/` (135 facts, retrieved 2026-11-28), each linking the exact page it came from | https://www.viennaairport.com | © Flughafen Wien AG, all rights reserved; see [terms of use](https://www.viennaairport.com/en/website_terms_of_use) and [imprint](https://www.viennaairport.com/en/imprint). **Note:** the terms prohibit automated reading of the site and reuse of its texts needs the operator's consent. Our facts are short paraphrases with attribution, not copied text; we have not yet obtained that consent and will remove the data if Flughafen Wien AG objects. |
| Košice Airport website | Departures board link only; no facts collected (site refuses automated access) | https://www.airportkosice.sk | — |
| Atkinson Hyperlegible Next | Typeface | https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next | SIL Open Font License 1.1 |

All icons were drawn for this project. Airport coordinates in `src/lib/geo.ts` are approximate and used only to decide Schengen exit and EU 261 distance bands. Step durations in the timeline are our own planning estimates and are labelled as such in the app.

Information in this app is not legal advice.
