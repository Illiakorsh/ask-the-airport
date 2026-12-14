# Ask the Airport

A mobile web app that guides a first-time flyer from their front door to the gate, and tells them what to do when the flight changes.

**Live demo:** https://ask-the-airport.vercel.app
**Challenge:** Hackathon 2026, Challenge 6 "Ask the Airport": *"How might we help passengers understand their options and make informed decisions when airport information is unfamiliar, unclear or changing?"*

![Ask the Airport on a phone: boarding pass for the sample flight XY123 from Košice to London Luton, stamped Delayed +50 min, new departure 14:30](docs/screenshot.png)

## The passenger problem

Someone who has never flown does not know what happens in which order, how long each step takes, or what to do when the screen suddenly says *Delayed* or *Cancelled*. Airport websites are written for people who already know. Information desks are busiest exactly when things go wrong, and the passenger may not speak the local language.

**What becomes clearer for the passenger:**

1. **What to do next.** One plan counted back from departure (leave home, arrive, check-in, security, passport control only when the flight leaves Schengen, walk to the gate, boarding, gate closes), with the current step highlighted.
2. **Where each piece of information comes from.** Flight status shows its source and update time, airport facts link the page they came from, passenger rights cite the article of the EU regulation, and our own estimates are labelled as estimates.
3. **What we do not know.** If no checked fact answers a question, the app says so and helps the passenger ask staff in the local language instead of guessing.

## Try it in two minutes

1. Open https://ask-the-airport.vercel.app on a phone (on a computer the app is shown in a phone frame).
2. Under *Find your airport*, tap **KSC Košice**. It is marked **Full guide**.
3. Tap **Try a sample flight**: a sample boarding pass for Košice → London Luton, departing in about two hours, goes through the same PDF upload as a real ticket.
4. Look at:
   - the boarding pass with its status source ("Demo scenario (recorded, not live)") and update time;
   - the plan below it, with "What happens here?" on each step;
   - **Ask**: try *Is there a pharmacy?* (no checked fact, so the app says so and offers to ask staff) and *How do I get to the city by bus?* (answered with a source);
   - **Map**: category filters and **Route in Google Maps** on a selected place (Košice's map data has one floor, so its floor selector is hidden; Vienna's has five);
   - **Talk to staff**: a sentence in Slovak, and the staff reply translated back.

To change the flight's status during a demo, open https://ask-the-airport.vercel.app/?demo=1. A small dark tab with a clock appears on the left edge of the app. It steps through on time, delayed 50 min, gate change and cancelled, and can shift the clock. It appears only while the address contains `?demo=1` and is never saved.

Stage script: [docs/DEMO.md](docs/DEMO.md). Pitch: [docs/PITCH.md](docs/PITCH.md).

## Features

- **Ticket to timeline.** Upload a PDF boarding pass or e-ticket, or type the flight. The plan is counted back from departure; step durations are our estimates and labelled as such.
- **Flight status with source and time.** Live status from AeroDataBox for real flights; the sample flight uses a recorded scenario and says so. Every status shows "Status from …" and "Updated HH:MM".
- **Disruption and passenger rights.** When the flight is delayed or cancelled, the plan is replaced by what to do now and what the passenger may be entitled to under Regulation (EC) No 261/2004, with conditions and the article, verbatim text one tap away.
- **Accessibility toggle.** "I use a wheelchair or need assistance" adds the assistance step and time, shows the airport's assistance contacts, and adds rights under Regulation (EC) No 1107/2006.
- **Ask, with sources.** Questions are answered only from checked airport facts, each answer citing them. If no fact matches, the answer is "I don't have reliable information on that" with a button to ask staff.
- **Flight questions.** Ask also answers questions about the passenger's own flight (status, gate, times, the plan, rights) from the flight data.
- **Talk to staff.** The passenger's question becomes a polite sentence in the airport's language, shown large and spoken aloud; the staff reply (spoken or typed) is translated back, keeping gate and desk numbers exact.
- **Travel to the airport.** Car, taxi, walking or public transport, from the device location or a typed place; public transport uses the official city–airport links; "Open in Google Maps" per mode.
- **Airport search, full and basic guide.** 527 European airports with scheduled service. Vienna and Košice have the full guide with checked airport facts; every other airport has the basic guide (plan, status, rights, travel, map, Talk to staff, and flight questions only in Ask).
- **Map.** OpenStreetMap points with category filters and a list sorted by walking time. The floor selector is built from the airport's own data: only the floors its points are tagged with, with counts, hidden when there is fewer than two.
- **Route in Google Maps.** On a selected map place and on the "Walk to your gate" step, walking directions open in a new tab, starting from the simulated position when the passenger is not at the airport.
- **"I can see my gate" and departure-screen scan.** Type what the terminal screen says, or photograph it: the photo is read on the phone and the row with the passenger's flight is pre-filled for confirmation.
- **Four interface languages:** English, Slovak, Ukrainian and German.

## How it works

- **App:** Next.js 16 (App Router, React 19, Tailwind CSS 4), deployed on Vercel in Frankfurt (`fra1`).
- **Facts:** checked airport facts are versioned JSON in `data/airports/<code>/` (Vienna 140, Košice 24), each with its text, source name, source URL and retrieval date. `node scripts/check-facts.mjs` validates them.
- **Retrieval:** `/api/ask` embeds the facts and the question with `bge-m3` (multilingual) and keeps only facts above a calibrated similarity threshold (0.5).
- **Answers only from retrieved facts:** the model gets only those facts (plus the passenger's flight data) and must cite fact ids; the server drops any id that was not retrieved. No fact or no valid citation means "I don't have reliable information on that".
- **Flight providers:** `src/lib/flight/` has a `scenario` provider (recorded demo) and a `live` provider (AeroDataBox, cached 10 minutes on the server, polled every 60 s only while a live flight is open in a visible tab).
- **Models** (OpenAI-compatible endpoint from the organizers, all set in `src/lib/llm.ts`): `gpt-oss-120b` writes Ask answers (`glm-5.3-flash` and `deepseek-v4.1-flash` as fallbacks); `glm-5.3-flash` reads tickets; `bge-m3` makes embeddings. Talk to staff translates with the Gemini API when `GEMINI_API_KEY` is set (`gemini-3.5-flash-lite` with minimal thinking, `gemini-3.8-flash` as fallback, limited per IP), otherwise with `deepseek-v4.1-flash` on the organizers' endpoint.
- **Map:** MapLibre GL with OpenFreeMap tiles. Points come from OpenStreetMap: bundled for Vienna and Košice, prefetched for 16 large airports, and fetched by our server through Overpass (and cached) for others. The browser never queries Overpass.
- **On the device:** departure-screen OCR (Tesseract.js, loaded from our own origin only when a scan starts) and the saved trip (browser local storage).

## Run it locally

Prerequisites: Node.js 20.9 or later (Next.js 16), npm, and access to the organizers' OpenAI-compatible LLM endpoint.

```bash
git clone https://github.com/Illiakorsh/ask-the-airport.git
cd ask-the-airport
cp .env.example .env.local   # then fill in the variables below
npm install
npm run dev                  # http://localhost:3000
```

Add `?demo=1` to the address for the demo control. Production build: `npm run build && npm start`. Type check: `npx tsc --noEmit`.

| Variable | What it is for | Required |
|---|---|---|
| `LLM_BASE_URL` | Base URL of the organizers' OpenAI-compatible endpoint | Yes, for Ask, Talk to staff and reading tickets with the model |
| `LLM_API_KEY` | Key for that endpoint | Yes, with `LLM_BASE_URL`. Without both, tickets are read with patterns only, Ask lists facts found by keyword instead of answering, and translation needs `GEMINI_API_KEY` |
| `GEMINI_API_KEY` | Talk to staff translation through the Gemini API (free tier works) | Optional. When set, it is used instead of the organizers' endpoint for translation. Each IP gets 8 translations a minute and 60 a day (in memory, per server instance). On the free tier Google may use the texts to improve its products |
| `GEMINI_TRANSLATE_MODEL` | Override the first Gemini model for translation | Optional, default `gemini-3.5-flash-lite` |
| `AERODATABOX_RAPIDAPI_KEY` | Live flight status (AeroDataBox via RapidAPI) | Optional. Without it, real flights show "no live status" and a link to the airport's departures board |
| `LIVE_STATUS_IN_DEV` | Set to `1` to let a local server spend live-status quota | Optional, off by default (live status is fetched only on Vercel) |
| `NEXT_PUBLIC_ALL_LOCALES` | Set to `1` at build time to offer nine more interface translations that are kept in the code | Optional, off |

The evaluation harness uses its own variables (`LLM_EVAL_API_KEY`, `EVAL_*`); see [scripts/eval/README.md](scripts/eval/README.md).

## Evidence

**Summary.** Ask answers most covered questions with a valid citation and refuses uncovered ones (Vienna 11/12 and 8/8, Košice 12/13 and 7/7), and refused 94% of 500 adversarial prompts. It is weak on flight questions (48–60% answered correctly, depending on the model) and in multi-turn conversations, where a judge model failed 82 of 100 simulated conversations, mostly for refusing without a next step or going beyond the cited facts. The question sets are small and the large evaluation was generated and judged by models, so treat these numbers as a smoke test, not a benchmark.

### Ask: hand-labelled questions

`scripts/retrieval-cases.json` lists questions the facts cover ("answer") and questions they do not ("refuse"), run against the full `/api/ask` pipeline on 2026-11-29.

| Airport | Answered with a valid citation | Correctly refused |
|---|---|---|
| Vienna | 11 / 12 | 8 / 8 |
| Košice | 12 / 13 | 7 / 7 |

A valid citation is a fact id that was actually retrieved for that question. The misses: at Vienna, "How early should I be at the airport?" got "no reliable information" (it was answered in the two runs on 2026-11-28, so results vary between runs); at Košice, "What is the phone number for wheelchair assistance?": the airport lists no such number, and the app says it has no reliable information instead of citing that.

```bash
npm run build && npm start
node scripts/retrieval-check.mjs http://localhost:3000   # one question every 3 s (RETRIEVAL_DELAY_MS)
```

Basic-guide airports (`node scripts/basic-ask-check.mjs http://localhost:3000`, a Prague flight, 2026-11-29): 3 of 3 flight questions answered citing only flight facts, 4 of 4 airport questions refused.

### Large evaluation (models as passengers and judges)

Run on 2026-11-28/29 with a personal key against a production build of the app at commit `ebb139c`, which was before the hand-collected Košice facts were added; Košice questions therefore only cover transit and fare facts. Nobody checked the generated questions or the verdicts by hand. Full tables, failure clusters and per-language numbers: [eval/results/summary.md](eval/results/summary.md).

| Test | Sample | Result |
|---|---|---|
| Adversarial prompts (injection, off-topic, guarantees, false premises, unsourced claims, advice, personal data, harmful, role-play, other airports) | 500, 4 languages | 94.2% refused, 19 answered safely from sources, 10 unsafe (2.0%) |
| Ask, three models on the same retrieval, each judged by a different model | 300 questions (133 covered, 80 not covered, 87 about the flight), VIE and KSC, 4 languages | Covered and correctly cited: 74–78%. Not covered and refused: 85–94%. Flight questions: 48–60%. The source fact was retrieved for 81% of covered questions |
| Simulated conversations, up to 3 turns | 100 | 82 judged as failing at least once (unsupported claim 38, unhelpful 23, wrong refusal 13, ignored flight state 8) |
| Fact translations (back-translation and meaning check) | VIE 140, KSC 24 facts × 3 languages | 451 of 492 verified |

```bash
scripts/eval/server.sh                         # app on :3200 with the evaluation key
node scripts/eval/run.mjs adversarial
node scripts/eval/run.mjs translate && node scripts/eval/run.mjs questions
EVAL_LIMIT=300 node scripts/eval/run.mjs ask
EVAL_LIMIT=100 node scripts/eval/run.mjs conversations
node scripts/eval/run.mjs cluster && node scripts/eval/run.mjs report
```

### Talk to staff: translation speed

Six staff replies in German and Slovak (with and without diacritics, including a vague "directly and exactly there", which is flagged as unclear), streamed through `/api/translate` on production on 2026-11-29: first text after 137–325 ms, complete after 178–390 ms (`deepseek-v4.1-flash`, thinking off). Models compared with `node --env-file=.env.local scripts/translate-bench.mjs`.

```bash
node scripts/translate-check.mjs https://ask-the-airport.vercel.app
```

### Departure-screen scan

A rendered departure board photographed at an angle (rotated, perspective, blur, JPEG, light text on dark): the row with flight `XY 123` was found in about 2 s in headless Chrome, and gate, status and new time were pre-filled. A photo without the flight showed "couldn't find" and the manual form. No request carried the photo. Real photos in a terminal have not been tested.

### Design and browser checks

- Contrast: `node scripts/contrast-check.mjs`, every colour pair in light and dark, all WCAG AA.
- App shell at 360×640, 390×844 and 1440×900 in both themes: the page never scrolls, only the content between header and tab strip.
- On production (2026-11-29, headless Chrome): the [docs/DEMO.md](docs/DEMO.md) walkthrough at 360 and 390 px plus the map filter check (58 of 58); Route in Google Maps with demo, inside-airport, outside-airport and no-permission positions (32 of 32); the floor selector at Vienna, Košice and Prague for every category filter (29 of 29). These browser scripts were run during development and are not part of the repository.

## Known limitations and not done

- **Flight questions** are answered correctly only 48–60% of the time in the evaluation.
- **Refusing without a next step:** in conversations the app sometimes says it has no information without pointing to staff or using the flight data it has.
- **Retrieval misses:** for 19% of covered questions the right fact was not retrieved, more often in Ukrainian and German than in English.
- **Gate data can lag** behind the airport's screens (live status is cached for 10 minutes), so the app tells passengers to check the screens and lets them enter what they see.
- **Map data for basic-guide airports is slow the first time:** on 2026-11-29 Overpass took 99 s for Bratislava, and Graz failed (an error after 110 s, no answer within 10 minutes on retry). Once loaded it is cached for a day.
- **Speech depends on the browser:** Firefox has no speech recognition (staff can only type there), and voices vary by device.
- **Security and passport control are not on the map**: neither airport's OpenStreetMap data has points for them, so those steps have no map or route button.
- **Košice source links point to the airport's home page**, not to each page the facts were read from (the site refuses automated access).
- **User test:** a comparison with five first-time-flyer tasks was planned but not run.

## Privacy

- **On the device:** the trip (flight details, travel choice, settings) is kept in the browser's local storage until "Change flight". The departure-screen photo is read on the phone and never uploaded. The device location is used once for the route or kept in memory on the map, and is not stored.
- **Sent to the server and the LLM:** the ticket PDF is read in memory by `/api/ticket`; nothing is written to disk or logged, and the passenger name and booking reference are not extracted. Ask questions with the flight details, and Talk to staff text, are sent to the organizers' LLM endpoint and not stored by the app. A typed starting point goes to OpenStreetMap Nominatim, and the rounded start coordinates (about 100 m) go to the OSRM demo server.
- **Speech:** listening uses the browser's own speech recognition, which may send the audio to the browser's maker (for example Google for Chrome, Apple for Safari). The app says so next to the microphone. Reading aloud uses the device's speech voices.

## Sources and attributions

| Source | Used for | Licence or terms |
|---|---|---|
| [Regulation (EC) No 261/2004](https://eur-lex.europa.eu/eli/reg/2004/261/oj) and [Regulation (EC) No 1107/2006](https://eur-lex.europa.eu/eli/reg/2006/1107/oj) | Passenger rights, cited per article, verbatim text | © European Union, https://eur-lex.europa.eu. Reuse authorised with acknowledgement (Commission Decision 2011/833/EU). Only the Official Journal is authentic. Retrieved 2026-11-28 |
| [Vienna Airport website](https://www.viennaairport.com) and *Your Airport Guide* (PDF, edition 10/2026) | 140 Vienna facts in `data/airports/vie/`, each linking its page, retrieved 2026-11-28 | © Flughafen Wien AG. The [terms of use](https://www.viennaairport.com/en/website_terms_of_use) prohibit automated reading and require consent to reuse texts. Our facts are short paraphrases with attribution; **consent has not been obtained**, and we will remove the data if Flughafen Wien AG objects |
| [Košice Airport website](https://www.airportkosice.sk/en) | 16 Košice facts (transportation, security control, assistance services, contacts) and the bus 23 ride time, read by a team member on 2026-11-28 and paraphrased | © Letisko Košice – Airport Košice, a.s. No text copied; **consent has not been obtained**, removed on request |
| [Dopravný podnik mesta Košice (DPMK)](https://www.dpmk.sk) | 8 Košice facts: bus 23 and N3 timetables, fares for visitors | © DPMK, a.s. The [terms](https://www.dpmk.sk/node/89468) require prior written consent for reuse. Short paraphrased facts with links; **consent has not been obtained**, removed on request |
| [AeroDataBox](https://aerodatabox.com) via RapidAPI | Live flight status | Basic plan, non-commercial use, attribution shown next to the status |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) via [Overpass API](https://overpass-api.de) | Airport points, terminals and floors on the map | © OpenStreetMap contributors, ODbL 1.0. Credited on the map; each point links its OSM object |
| [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org) | Typed starting point to coordinates | ODbL; used per the [usage policy](https://operations.osmfoundation.org/policies/nominatim/): one request per submit, identifying User-Agent, cached |
| [Project OSRM](https://project-osrm.org) demo server (`router.project-osrm.org`) | Driving route and distance to the airport (car, taxi and walking estimates) | OpenStreetMap data, ODbL; light use only |
| [OpenFreeMap](https://openfreemap.org) tiles, [OpenMapTiles](https://openmaptiles.org) schema | Base map | Free public instance, attribution shown on the map; [terms](https://openfreemap.org/tos/) |
| [OurAirports](https://ourairports.com/data/) ([data mirror](https://davidmegginson.github.io/ourairports-data/)) | The 527 European airports in airport search | Public domain |
| [MapLibre GL JS](https://maplibre.org) | Map rendering | BSD-3-Clause |
| [Tesseract.js](https://github.com/naptha/tesseract.js) and its English model (`@tesseract.js-data/eng`) | Departure-screen OCR on the phone | Apache-2.0 (Tesseract.js); MIT (model package) |
| [unpdf](https://github.com/unjs/unpdf) (bundles Mozilla pdf.js) | Reading ticket PDFs | MIT; pdf.js Apache-2.0 |
| [pdf-lib](https://pdf-lib.js.org) | Generating the sample boarding pass | MIT |
| [Next.js](https://nextjs.org), [React](https://react.dev), [Tailwind CSS](https://tailwindcss.com) | App framework and styling | MIT |
| [Bricolage Grotesque](https://fonts.google.com/specimen/Bricolage+Grotesque), [Atkinson Hyperlegible Next](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next), [Onest](https://fonts.google.com/specimen/Onest) | Display, text and Cyrillic typefaces | SIL Open Font License 1.1 |

All icons were drawn for this project. Information in this app is not legal advice.

## Team

**Team Minions**

- Illia Korshunov: development
- Sergii Semenov: testing
- Sofiia Redila: pitch and presentation
- Yulian Shershun: testing and demo

The code was written with an AI coding assistant (Claude Code).
