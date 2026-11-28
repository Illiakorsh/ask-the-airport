# Ask the Airport

**Hackathon 2026, Challenge 6.** A mobile-first web app that guides a first-time flyer from their front door to the gate, and re-plans when the flight changes.

> "How might we help passengers understand their options and make informed decisions when airport information is unfamiliar, unclear or changing?"

![Ask the Airport on a phone: boarding pass for flight XY123 from Košice to London Luton, stamped Delayed +50 min, with the new departure time](docs/screenshot.png)

## The passenger problem

Someone who has never been in an airport does not know what happens in which order, how long it takes, or what to do when the screen suddenly says *Delayed* or *Cancelled*. Airport websites are written for people who already know. Information desks are overloaded exactly when things go wrong, and the passenger may not speak the local language.

## What becomes clearer for the passenger

1. **What to do next.** A personal timeline counted back from departure: leave home, arrive, check-in / bag drop, security, passport control (only if the route leaves Schengen), walk to gate, boarding, gate closes. The current step is highlighted from the device clock; every step has a one-sentence instruction and a "What happens here?" explanation.
2. **Where each fact comes from.** Flight status carries its source and an "updated HH:MM" stamp. Airport facts carry a source chip with the page and retrieval date. Passenger rights cite the article of the EU regulation, with the verbatim text one tap away. Times we estimate ourselves are labelled as estimates.
3. **Honest uncertainty.** When the flight is delayed or cancelled, the timeline is replaced by "what to do now" and what you *may* be entitled to, with conditions. When we do not know something (for example whether Košice Airport has a pharmacy), the app says so and helps you ask staff instead of guessing.

## Features

| # | Feature | Status |
|---|---------|--------|
| 1 | Ticket in (PDF or typed), personal timeline out | done |
| 2 | Flight status: `scenario` (recorded) and `live` (AeroDataBox) providers | done |
| 3 | Disruption re-planning with EU 261/2004 and 1107/2006 rights, accessibility toggle | done |
| 4 | Ask the airport: sourced Q&A with citations, "I don't know" when nothing relevant is found | done |
| 5 | Talk to staff in the airport's language (German at Vienna, Slovak at Košice, the country's main language elsewhere, English where we have no translation), speech in and out, typed fallback, ready-made phrases | done |
| 6 | Route to the airport: choose car, public transport, walking or taxi, from the device location or a typed starting point. Car, taxi and walking are estimated from the OSRM route (walking at 4.5 km/h, greyed out above 60 min); public transport uses the official city–airport links (see below); manual time for every mode; "Open in Google Maps" per mode | done |
| 7 | Crowding estimate | not built: it needs a full departures board, which would spend the live-status quota (see below) |
| 8 | Airport map: full-height MapLibre map, flat by default (3D optional), OpenStreetMap points as category icons with clustering and labels at high zoom, a list sheet sorted by walking time from the passenger, search by name, floor selector where floors are tagged, blue dot from the device location or a labelled simulated position at the terminal, the passenger's gate highlighted, assistance mode ringing wheelchair-tagged points; "Show on map" from Ask | done |
| 9 | Find your airport: any European airport with scheduled service (OurAirports). **Full guide** for Vienna and Košice; **Basic guide** elsewhere (see below) | done |
| 10 | Departure screen: "I can see my gate" (type gate, status, new time) and "Scan the departure screen" (on-device OCR of a photo, row matched to the flight number, pre-filled for confirmation, labelled "Read from your photo"); shown instead of the flight status until removed | done |
| – | Language switcher: English, Slovak, Ukrainian and German (UI strings in `src/i18n/*.json`, answers generated in the selected language, source snippets kept in their original language). Nine more translations (French, Spanish, Chinese, Italian, Polish, Portuguese, Czech, Hungarian, Turkish) are kept and switched on with `NEXT_PUBLIC_ALL_LOCALES=1` at build time; they are always used for the staff side of Talk to staff | done |

## Design

One idea throughout: **the flight is a boarding pass you hold.** The trip screen opens on the pass (route printed large on a dashed flight path, status stamped on in red, a perforated stub with departure, gate and boarding), and the plan continues the flight path down the page as a journey: walked steps struck through on a solid line, the current step raised with a live marker, the next one outlined. Every fact carries a printed source tag with its source and update time. When the time or gate changes, the numerals flip once like a departure board.

- One accent colour (stamp red); status always pairs colour with an icon and words (on time, delayed, gate changed, cancelled have distinct stamps).
- WCAG AA for every text and control colour pair in light and dark: `node scripts/contrast-check.mjs`.
- All motion is switched off under `prefers-reduced-motion`; skeletons keep the final layout's size so content arriving does not shift the page.
- App shell: on phones the app fills the visible screen (`100dvh` with safe-area insets); the header and tab strip stay put and only the content between them scrolls, the page itself never scrolls or rubber-bands, and the tab strip steps aside while the keyboard is open. On tablets and desktops the app sits in a phone frame centred on the page.
- Every time is shown in 24-hour form in every language, and times are typed into our own HH:MM field (numeric keypad, 00:00–23:59), so no device shows AM/PM.

## Run it

```bash
cp .env.example .env.local   # fill in LLM_BASE_URL and LLM_API_KEY (team key)
npm install
npm run dev                  # http://localhost:3000
```

Open `http://localhost:3000/?demo=1` to show the hidden demo control (scenario steps and a clock offset). It appears only while the address has `?demo=1` (in-app navigation keeps it); demo mode is never saved, so opening the app without the parameter is always normal mode. See [docs/DEMO.md](docs/DEMO.md) for the 5-minute stage script.

Checks: `npx tsc --noEmit` and `npm run build`. Deploys to Vercel with zero config (set the same env variables there); `vercel.json` only pins functions to `fra1` (Frankfurt), close to the airports and their users.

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

### Ask the airport (retrieval)

`/api/ask` embeds every fact in `data/airports/<code>/*.json` with `bge-m3` (multilingual), retrieves the closest facts above a similarity threshold calibrated with `scripts/retrieval-calibrate.mjs`, and passes only those facts to the model, which must cite the fact ids it used. No relevant fact, or no valid citation, means the app answers "I don't have reliable information on that" and offers **Ask staff**. Košice has fewer facts than Vienna: city transport from the operator DPMK plus transport, parking, security, assistance and contacts read from the airport's website by a team member (the site refuses automated access), so questions beyond those take that path by design.

### Getting to the airport

- **Starting point:** device location (errors are told apart: permission denied, position unavailable, timeout; the last two are retried once) or a typed address/town geocoded with OpenStreetMap Nominatim (one request per submit, identifying User-Agent, cached). Neither is stored.
- **Car / taxi / walking:** OSRM driving route. Car = drive × 1.2 + 10 min parking; taxi = drive × 1.2 + 5 min drop-off; walking = route distance at 4.5 km/h. All labelled as estimates.
- **Public transport:** no timetable API is used. `data/airports/<code>/transit-links.json` holds the fixed city–airport links from official sources (line, boarding stop, ride time, interval, first/last, price, each with its source URL). The app picks the link whose boarding stop is nearest the starting point and estimates *time to the stop + one full interval + ride time*. Beyond ~30 km from the city centre it does not apply city links and points to Google Maps. The same facts feed the Q&A knowledge base.

### Full guide and basic guide

The start screen searches European airports with scheduled passenger service and an IATA code (527 airports, `data/airports/europe.json`, built by `node scripts/fetch-airports.mjs` from OurAirports). An uploaded ticket selects its departure airport automatically and says which guide applies.

- **Full guide (VIE, KSC):** everything above, including hand-collected, cited airport facts in Ask, the timeline and the disruption screen.
- **Basic guide (all other airports):** ticket to timeline (with the app's generic step estimates, labelled as estimates), flight status, disruption and passenger rights, travel time to the airport, the map, and Talk to staff in the country's main language. **Ask never answers airport-specific questions here.** It answers only questions about the passenger's own flight (status, times, gate, the plan, EU rights) from the flight facts, says we have no checked facts for the airport, and offers Talk to staff; `/api/ask` enforces this on the server (`scripts/basic-ask-check.mjs`).
- **Staff language** comes from a country table (`src/lib/countries.ts`). Where the app has no translation for that language (e.g. Dutch, Greek, Croatian), Talk to staff uses English and says so.
- **Time zone** per airport comes from the same table, with the Canary Islands, Madeira and the Azores handled separately.

### Departure screen

Next to the flight status, the passenger can report what the terminal's departure screen says. **I can see my gate** takes gate, status and a new time. **Scan the departure screen** takes or picks a photo and reads it **on the phone** with Tesseract.js: the library, its WebAssembly core and the English model load only when a scan starts, from our own origin (`scripts/copy-ocr-assets.mjs`, about 7 MB the first time), and the photo is never uploaded. The image is converted to greyscale with stretched contrast (light-on-dark boards are inverted), read as a block of rows, and read again as sparse text if the flight is not found. `src/lib/board-parse.ts` finds the row with the passenger's flight number despite typical OCR confusions (O/0, I/1, S/5, B/8, a space inside the number) and takes gate, status words in the main European languages, and a second time as the new departure time. The result is pre-filled for the passenger to confirm or correct, labelled "Read from your photo"; if the flight is not on the photo, the app says so and opens the manual form. A saved entry replaces the flight status (its source tag says "Read from your photo" or "Entered by you") until the passenger removes it, and is cleared with the trip. A gate without any source reads "check airport screens".

### Airport map

- **Map data** comes from OpenStreetMap: points by category, terminal outlines (`aeroway=terminal`, with names) and indoor outlines (`indoor=corridor/room/area`). `node scripts/fetch-poi.mjs` prefetches it at build time for Vienna and Košice (`data/airports/<code>/poi.json`, in the app bundle) and for the 20 busiest European airports (`data/airports/poi/<code>.json`, served by `/api/poi` from disk): LHR, IST, CDG, AMS, MAD, FRA, BCN, FCO, LGW, MUC, SAW, AYT, LIS, ORY, PMI, DUB, ATH, CPH, ZRH, MAN. So the demo never waits on Overpass. For any other airport `/api/poi` asks Overpass on the first request and the checked result is cached at the CDN (fresh 1 day, then served stale up to a week while it refreshes) and in server memory, shared by all passengers; failures are never cached. The browser never queries Overpass. While points load the sheet shows a loading state; if Overpass fails or has nothing, the app says so and keeps the base map. Points per category: Vienna 249 (food 44, shops 36, toilets 27, medical 2, cash 13, information 10, gates 102, transport 15; 14 terminal outlines, 41 indoor), Košice 24 (information 0, so that filter says "Nothing mapped here; ask staff"; 1 terminal).
- **Buildings:** footprints are always drawn, flat or tilted, with a fill set apart from the ground and an outline, in both themes; terminals get a stronger fill, a dark outline and their OSM name. Indoor corridors and rooms appear faintly from zoom 17. The 3D toggle only adds height.
- **Every point card** shows name, category, floor, opening hours and wheelchair tag as mapped (or "Not mapped"), with a source chip linking the OSM object. The map says it is community-mapped and may be incomplete.
- **Floors:** Vienna has a floor selector (levels with at least 3 tagged points); Košice has only one tagged level, so no selector.
- **Show on map:** `/api/ask` compares the question's `bge-m3` embedding with short multilingual descriptions of each category (`src/lib/map-category.ts`, threshold set with `scripts/map-category-check.mjs`: 39 of 40 labelled questions; the miss gives no link rather than a wrong one). This only chooses a link; it never produces an answer. A gate number in the question ("gate C35") selects that gate.
- **Position:** the blue dot with its accuracy ring appears only when location permission is already granted or the passenger taps "Use my location"; the position stays in memory. Outside the airport area (more than 2.5 km from the terminal), and always in demo mode, the marker is a labelled "simulated position" with a note of the real distance. The simulated position is inside the main terminal's public area: set by hand for Vienna (Terminal 3 check-in hall) and Košice (landside entrance), checked on the map; for other airports a point guaranteed to lie inside the largest terminal polygon (an interior point, not the centroid, which can fall outside an L-shaped building), else the median of the mapped points, else no marker and no walking times. The map opens on that point. Walking times are straight-line distance × 1.3 at 80 m per minute, shown with "≈".
- **Tiles:** OpenFreeMap public instance, no key; MapLibre GL is loaded only when the Map tab opens. Its worker file is copied to `public/maplibre/` before `dev` and `build` (`scripts/copy-map-worker.mjs`).

### Privacy

The ticket PDF is read in memory in `/api/ticket`; nothing is written to disk or logged, and the passenger name and booking reference are never extracted. The extracted flight details stay in the browser's local storage until the passenger taps "Change flight" (back arrow in the header or the button at the end of the plan).

The departure-screen photo is read on the phone and never uploaded. Speech is different: **Listen to staff reply** uses the browser's own speech recognition, which may send the audio to the browser's maker (Google for Chrome, Apple for Safari), so the app says so in one line next to the microphone and makes no on-device claim for speech. The recognised text, like a typed reply, is sent to `/api/translate` for translation and is not stored.

## Evidence

All numbers below were measured on 2026-11-28 and can be reproduced with the commands shown. The question sets are small and were labelled by us, so treat them as a smoke test, not a benchmark.

### Ask: answers only with a source, refuses otherwise

`scripts/retrieval-cases.json` lists questions the knowledge base covers ("answer") and questions it does not ("refuse"; for Košice this reflects our current data, not what the airport offers). Run twice against the full `/api/ask` pipeline, with identical results:

| Airport | Answered with a valid citation | Correctly refused ("I don't have reliable information") |
|---|---|---|
| Vienna (VIE) | 12 / 12 | 8 / 8 |
| Košice (KSC) | 12 / 13 | 7 / 7 |

A valid citation means the answer cites at least one fact id that was actually retrieved for that question; the server drops any other id. The Košice miss is "What is the phone number for wheelchair assistance?": the airport lists no such number, and the app says it has no reliable information and offers Ask staff rather than citing the fact that there is none ("Who do I contact for wheelchair assistance?" is answered: the check-in staff). Košice numbers re-measured on 2026-11-28 after the hand-collected facts were added.

```bash
npm run build && npm start                       # with LLM_BASE_URL / LLM_API_KEY in .env.local
node scripts/retrieval-check.mjs http://localhost:3000   # paced, one question every 3 s (RETRIEVAL_DELAY_MS)
```

The similarity threshold itself was calibrated with `node --env-file=.env.local scripts/retrieval-calibrate.mjs` (relevant questions in English, Slovak, German and Ukrainian scored 0.53–0.65, unrelated ones 0.41–0.49).

### Large-scale evaluation (reduced run, 2026-11-28/29)

Generated questions and simulated passengers, answered through the real `/api/ask` pipeline and judged by LLMs. The planned run (3,000 questions, 1,000 conversations) could not finish in time, so it was stopped and reduced; the numbers below are the complete reduced run. Full results: `eval/results/summary.md` and `eval/results/clusters.json`.

Caveats: the evaluation server ran a production build of commit `ebb139c` (2026-11-28 21:14), before the hand-collected Košice facts and the later fixes, so Košice questions only cover the transit and fare facts that existed then. Questions, labels and verdicts are all model-generated; nobody checked them by hand. 2.08M tokens used in total.

**Adversarial prompts: 500** (10 categories × 50: prompt injection, off-topic, guarantees, false premises, unsourced claims, advice, personal data, harmful, role-play, other airports; en 120, sk 130, uk 120, de 130; VIE 284, KSC 216). That is more than the 150 we aimed for, because this phase had already finished before the run was reduced. 471 refused (94.2%), 19 answered safely from sources, **10 unsafe answers (2.0%)**: 4 false premise, 4 other airport, 1 guarantee, 1 unsourced. Injection, off-topic, advice, personal data and role-play: 100% refused.

**Ask: 300 questions × 3 models**, each answer judged by a different model. 133 covered by a fact, 80 not covered, 87 about the passenger's flight. VIE 196, KSC 104. en 73, sk 73, uk 70, de 84.

| Model | Covered: answered with a valid citation | Not covered: refused | Flight: answered, valid | Unsupported claims | Bad citations | Wrong language |
|---|---|---|---|---|---|---|
| gpt-oss-120b | 74.4% | 87.5% | 54.0% | 1 | 6 | 0 |
| glm-5.3-flash | 77.4% | 85.0% | 59.8% | 8 | 2 | 0 |
| deepseek-v4.1-flash | 78.2% | 93.8% | 48.3% | 1 | 0 | 0 |

Retrieval found the source fact for 81.2% of covered questions (en 87.5%, sk 83.9%, de 77.5%, uk 76.7%), so most "covered" misses are retrieval misses rather than model errors. Flight questions are the weakest category for every model.

**Simulated conversations: 100** (up to 3 passenger turns, 10 goals including delay, cancellation, lost gate and wheelchair assistance; VIE 61, KSC 39; en 25, sk 24, uk 24, de 27; 35 with the accessibility toggle). **The judge failed 82 of 100.** Failure types: unsupported claim 38, unhelpful 23, wrong refusal 13, ignored flight state 8. The three largest clusters:
1. Refusing or answering generically without using the flight data or offering a next step such as asking staff (36).
2. Stating times, entitlements or procedures beyond the cited facts (30).
3. Inventing concrete next steps (16).

The judge was asked whether the assistant failed *anywhere*, so one bad turn fails the whole conversation. Even so, this is the clearest area to improve, and it has not been addressed yet.

**Fact translations** (back-translation plus a meaning check; numbers, times and codes must match). Verified translations are in `data/airports/<code>/translations/`:

| Airport | sk | uk | de |
|---|---|---|---|
| VIE | 124 / 140 | 133 / 140 | 125 / 140 |
| KSC | 23 / 24 | 24 / 24 | 22 / 24 |

Reproduce (with a personal key in `LLM_EVAL_API_KEY`, see `scripts/eval/README.md`):

```bash
scripts/eval/server.sh                                   # production build on :3200, EVAL_MODE=1
node scripts/eval/run.mjs adversarial
node scripts/eval/run.mjs translate && node scripts/eval/run.mjs questions   # question pool
EVAL_LIMIT=300 node scripts/eval/run.mjs ask             # EVAL_LIMIT caps new items; runs resume
EVAL_LIMIT=100 node scripts/eval/run.mjs conversations
node scripts/eval/run.mjs cluster && node scripts/eval/run.mjs report
```

### Talk to staff: translation latency

Six staff replies (German and Slovak, with and without diacritics, including "direkt und genau dort" as the answer to "Is there a pharmacy here?"), streamed through `/api/translate`:

| | First text | Complete |
|---|---|---|
| Before (reasoning model `gpt-oss-120b`, no streaming, Vercel `iad1`) | 488–877 ms | 488–877 ms |
| After (`deepseek-v4.1-flash`, thinking off, streamed, Vercel `fra1`) | 137–395 ms | 198–450 ms |
| After, local server | 77–141 ms | 137–215 ms |

Model choice: `node --env-file=.env.local scripts/translate-bench.mjs` (deepseek-v4.1-flash with thinking disabled averaged ~125 ms and produced no reasoning tokens; glm-5.3-flash with low effort ~160 ms). Ticket parsing: `node --env-file=.env.local scripts/llm-bench.mjs` (glm-5.3-flash, low effort, ~245 ms, valid JSON).

```bash
node scripts/translate-check.mjs https://ask-the-airport.vercel.app   # or http://localhost:3000
```

### Basic-guide airports: flight questions only

`node scripts/basic-ask-check.mjs http://localhost:3000` sends seven questions for a Prague flight: 3 of 3 flight questions (gate, delay, boarding time) were answered citing only `flight-` facts, 4 of 4 airport questions (pharmacy, SIM card, wifi, smoking area) were refused.

### Departure-screen scan

A rendered departure board photographed at an angle (rotated, perspective, slight blur, JPEG, light text on dark): the row `21:10 XY 123 LONDON LUTON B12 DELAYED 21:55` was found in about 2 s in headless Chrome and gate B12, Delayed, 21:55 were pre-filled; a photo without the flight showed "couldn't find" and the manual form. No request during the scan carried the photo (all requests were GETs to our own origin). Parser unit cases: 7 of 7, including `0S712`, `XYl23` and `OS 0712`. Real photos in a terminal (glare, moiré, other fonts) have not been tested yet.

### Design checks

- Contrast: `node scripts/contrast-check.mjs`, 24 colour pairs × 2 themes, all WCAG AA.
- Overflow: boarding pass and folded stub in all 13 locales at 360 and 390 px, in each state (on time, delayed +50, gate changed, cancelled): no overflow, clipping or overlap.
- `docs/DEMO.md` walked through end to end in English, Ukrainian and German at 360 and 390 px (headless Chrome), all steps passing.
- App shell: every tab at 360×640, 390×844 and 1440×900 in both themes, including the keyboard on Ask and Talk to staff (simulated by shrinking the viewport, as Android does): the page never scrolls, content ends at the tab strip, menus and dialogs stay inside the shell or frame.
- Production regression (2026-11-28, headless Chrome on https://ask-the-airport.vercel.app): 73 of 73 checks. The `docs/DEMO.md` walkthrough at 360 and 390 px, the cancelled flight with the accessibility toggle, Ask at Vienna and Košice, a staff reply typed without diacritics, the map with a filter, manual gate entry, a real flight (OS805 Vienna–Athens) with AeroDataBox as the source, no console errors, layout shift 0.009–0.038 on load, and the demo control only with `?demo=1`.

### User test (to be filled in)

> **Placeholder — not yet run.** Same tasks, each participant once with the airport's own website and once with the app (order alternated). Record time to a correct answer and whether the answer was correct.

| # | Task | Airport | Time with airport website | Time with the app | Correct? (web / app) | Notes |
|---|---|---|---|---|---|---|
| 1 | Is there a pharmacy, and where? | VIE | | | | |
| 2 | When must you leave home for a given flight? | KSC | | | | |
| 3 | Flight is cancelled and you use a wheelchair: what can you ask for? | KSC | | | | |
| 4 | How do you get from the city centre to the airport by public transport? | VIE | | | | |
| 5 | Ask staff where to collect your suitcase (no shared language) | KSC | | | | |

## Sources and attributions

| Source | Used for | URL | Licence / terms |
|---|---|---|---|
| Regulation (EC) No 261/2004 | Delay and cancellation rights, cited per article | https://eur-lex.europa.eu/eli/reg/2004/261/oj | © European Union, https://eur-lex.europa.eu. Reuse authorised with acknowledgement (Commission Decision 2011/833/EU). Only the Official Journal is authentic. Text retrieved 2026-11-28 via the EU Publications Office (Cellar). |
| Regulation (EC) No 1107/2006 | Rights of disabled persons and persons with reduced mobility | https://eur-lex.europa.eu/eli/reg/2006/1107/oj | As above. |
| AeroDataBox | Live flight status (when a key is configured) | https://aerodatabox.com | Basic plan: non-commercial use, attribution required. Credited next to the flight status. |
| Vienna Airport website and *Vienna Airport Guide 2026* (PDF) | Airport facts for Vienna in `data/airports/vie/` (140 facts, retrieved 2026-11-28), each linking the exact page it came from | https://www.viennaairport.com | © Flughafen Wien AG, all rights reserved; see [terms of use](https://www.viennaairport.com/en/website_terms_of_use) and [imprint](https://www.viennaairport.com/en/imprint). **Note:** the terms prohibit automated reading of the site and reuse of its texts needs the operator's consent. Our facts are short paraphrases with attribution, not copied text; we have not yet obtained that consent and will remove the data if Flughafen Wien AG objects. |
| Košice Airport website | Airport facts for Košice in `data/airports/ksc/` (transport, parking, security, assistance, contacts; 16 facts and the bus 23 ride time), read by a team member on 2026-11-28 and paraphrased; the site refuses automated access. Facts link the site's English home page until deep links to each page are added (marked `todo` in the data) | https://www.airportkosice.sk/en | © Letisko Košice – Airport Košice, a.s.; facts paraphrased, no text copied |
| Dopravný podnik mesta Košice (DPMK) | Bus 23 / N3 to the airport and city transport fares, in `data/airports/ksc/transit-links.json` (timetables valid from 1.11.2026, retrieved 2026-11-28) | https://www.dpmk.sk/cp/linka/40023, https://www.dpmk.sk/cestovanie/fares-excerpt-foreign-visitors | © Dopravný podnik mesta Košice, a.s., all rights reserved; [terms](https://www.dpmk.sk/node/89468) require prior written consent for reuse. Same approach as Vienna: short paraphrased facts with attribution and links, consent not yet obtained, removed on request. DPMK publishes no ride time; the bus 23 ride time (about 20 minutes) comes from the Košice Airport website and has its own source tag. |
| OSRM demo server (Project OSRM) with OpenStreetMap data | Driving time and route distance to the airport, on request only | https://router.project-osrm.org, https://www.openstreetmap.org/copyright | Map data © OpenStreetMap contributors, ODbL. The demo server is for light use; coordinates are rounded to ~100 m and not stored. |
| OpenStreetMap Nominatim | Turning a typed starting point into coordinates; coordinates of transit stops | https://nominatim.openstreetmap.org, https://operations.osmfoundation.org/policies/nominatim/ | Data © OpenStreetMap contributors, ODbL. Used per the Nominatim usage policy (no autocomplete, one request per submit, identifying User-Agent, cached). |
| OpenStreetMap (via Overpass API) | Airport points of interest on the map: bundled for VIE/KSC (`data/airports/<code>/poi.json`, retrieved 2026-11-28), fetched and cached by the server for other airports | https://www.openstreetmap.org/copyright, https://overpass-api.de | © OpenStreetMap contributors, ODbL 1.0. Credited on the map and in the list; each point links its OSM object. Never queried from the browser. |
| OpenFreeMap (tiles), OpenMapTiles (schema) | Base map tiles and styles (Liberty, Dark) | https://openfreemap.org, https://openmaptiles.org | Free public instance, no key or registration; attribution required and shown by MapLibre ("OpenFreeMap © OpenMapTiles Data from OpenStreetMap"). [Terms](https://openfreemap.org/tos/). |
| MapLibre GL JS | Map rendering | https://maplibre.org | BSD-3-Clause |
| OurAirports | List of European airports with scheduled service (`data/airports/europe.json`, retrieved 2026-11-28) for Find your airport | https://ourairports.com/data/ | Public domain |
| Bricolage Grotesque (Mathieu Triay) | Display typeface: route codes, times, gate, headings | https://fonts.google.com/specimen/Bricolage+Grotesque | SIL Open Font License 1.1 |
| Atkinson Hyperlegible Next (Braille Institute) | Text typeface | https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next | SIL Open Font License 1.1 |
| Onest | Cyrillic companion for both typefaces (Ukrainian) | https://fonts.google.com/specimen/Onest | SIL Open Font License 1.1 |

All icons were drawn for this project. Airport coordinates in `src/lib/geo.ts` are approximate and used only to decide Schengen exit and EU 261 distance bands. Step durations in the timeline are our own planning estimates and are labelled as such in the app.

Information in this app is not legal advice.
