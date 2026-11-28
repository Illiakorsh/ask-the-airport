# Stage demo: 5 minutes

Uses the `scenario` provider, so nothing depends on a real flight or on venue Wi-Fi quality beyond loading the app.

## Before you go on stage

1. Open the deployed app on the demo phone with **`?demo=1`** at the end of the URL (for example `https://<app>.vercel.app/?demo=1`). A small dark tab with a clock appears on the left edge of the screen: that is the hidden demo control. It is there only while the address has `?demo=1`; opening the app without it is normal mode.
2. If a flight is already loaded, tap the back arrow in the header (or **Change flight** at the bottom of the plan) and confirm.
3. Open the demo control and tap **Reset**. Close it.
4. Language: **English**. Airport: tap the **KSC Košice** chip under *Find your airport* (it shows **Full guide**). Accessibility toggle: off.
5. Mirror the phone to the projector. On desktop, the app is a centred phone-width column.

### Device for the staff conversation

Run the Talk to staff part in **Chrome on Android or desktop Chrome**. Firefox has no speech recognition (the microphone button is hidden there, staff can only type), and the system voices on Linux are low quality. The app picks the best installed voice for Slovak or German; if the device has none, the Play button is hidden and the large on-screen sentence is the way to communicate.

## Script

| Time | Say | Do |
|---|---|---|
| 0:00 | "Jana has never flown. Her flight leaves Košice for London in about two and a half hours." | Show the home screen. |
| 0:20 | "She adds her boarding pass. It's read in memory and never stored, and we don't even read her name." | Tap **Try a sample flight** (generates a sample boarding-pass PDF with today's date and sends it through the same upload pipeline). On a laptop you can instead tap **Add your ticket (PDF)** and pick a downloaded `/api/demo-ticket` PDF. |
| 0:40 | "She gets one plan, counted back from departure. The step she should do now is the raised card with the red marker, and the flight itself is her boarding pass. London is outside Schengen, so passport control is in the plan." | Scroll the timeline. Tap **What happens here?** on *Security check*. |
| 1:10 | "Every fact says where it comes from and when. The flight status says it's a recorded demo scenario, with an updated time. Times we estimate ourselves are labelled as estimates." | Point at the printed source tag at the bottom of the boarding pass ("Status from … · Updated HH:MM"). |
| 1:30 | "Now the flight is delayed." | Demo control → **2. Delayed 50 min**, close it. Banner appears; the pass gets a red **Delayed +50 min** stamp and the departure time flips to the new one. |
| 1:45 | "The app doesn't just show red. It tells her what to do, and it's honest: at 50 minutes she isn't entitled to meals yet. For a 1,571 km flight that starts at 3 hours, and here's the article of the law." | Scroll to *What you may be entitled to*; tap **Reg. 261/2004 · Article 6** to show the verbatim text. Tap **Show my updated plan**. |
| 2:15 | "Gate change." | Demo control → **3. Gate change**. Banner: gate 4 (was 2); a blue **Gate changed → 4** stamp appears and the gate number flips. |
| 2:30 | "And now the hard case from the brief: the flight is cancelled and Jana uses a wheelchair." | Demo control → **4. Cancelled** (the pass is stamped **Cancelled**). Turn on **I use a wheelchair or need assistance**. |
| 2:45 | "First step: tell any staff member; the airline must give her priority. Her choice of refund or new flight, meals, hotel, compensation, each with its conditions and the article. Under *Assistance contact* the app shows what Košice Airport's own website says: go to the check-in staff, who help with everything until boarding and bring a free wheelchair to the aircraft. The site lists no separate assistance phone number, and the app says exactly that instead of making one up." | Scroll through *What to do now*, *Assistance contact* (three cards, each tagged *Košice Airport – Assistance services*), rights cards. |
| 3:20 | "She has a question that nothing in our checked Košice facts answers." | Tab **Ask** → type *Is there a pharmacy?* → "I don't have reliable information on that", with **Ask staff in Slovak** (and a *Show on map* link to pharmacies from community map data, marked as not checked by the airport). |
| 3:50 | "So we help her ask a person." | Tap **Ask staff in Slovak**. The sentence appears large in Slovak; tap **Play aloud**. Then **Listen to staff reply** (or let staff type) → translated into English. |
| 4:30 | Close: "Jana always knows the next step, sees where every fact comes from, and gets 'ask staff' instead of a guess." | Switch language to Українська to show the UI and answers follow the passenger. |

> **Note for whoever updates this script:** 2:45 and 3:20 match the hand-collected Košice facts in `data/airports/ksc/` (read from the airport website on 2026-11-28). If facts are added or changed, re-run `node scripts/check-facts.mjs` and `node scripts/retrieval-check.mjs <dev URL>`, check that the 3:20 question is still one the facts don't cover, and reword both lines to match what the app then says.

## If something goes wrong

- **No network for the LLM:** the sample ticket is still parsed by pattern matching; Ask shows matching facts verbatim; Talk to staff offers ready-made Slovak phrases.
- **Microphone not supported** (e.g. Firefox): the mic button is hidden; staff type the reply.
- **Wrong time of day:** the sample ticket always departs ~2.5 h after it is generated. The demo control's **clock offset** slider shifts the app's clock to show later steps highlighted.
