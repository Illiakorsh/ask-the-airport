# Airport knowledge base

Every `*.json` file in `data/airports/<code>/` that has a `facts` array is loaded by the app: by the Ask tab (retrieval), and, when a fact has `hints`, by the timeline and the delay/cancellation screen. `poi.json` (map points, generated) and the `link` objects in `transit-links.json` (public transport planning) have their own shapes.

## Adding facts (including hand-collected ones)

Create a file such as `data/airports/ksc/manual-2026-11.json`:

```json
{
  "airport": "KSC",
  "topic": "assistance",
  "facts": [
    {
      "id": "ksc-assistance-contact",
      "text": "One self-contained sentence in plain English, only what the source states.",
      "source_url": "https://www.airportkosice.sk/…exact page…",
      "source_name": "Košice Airport – Page title",
      "retrieved_at": "2026-11-28",
      "lang": "sk",
      "original": "Original sentence when the source is not English",
      "collected": "manual",
      "hints": ["assistance"]
    }
  ]
}
```

- `id` must be unique across the airport; start it with the airport code.
- `retrieved_at` is the date you read the page (YYYY-MM-DD). It is shown on every source chip.
- `collected`: `"manual"` for facts copied by a person from the page, so it is clear how they were gathered.
- `hints` (optional) puts the fact on screens beyond Ask:
  - `assistance`: the assistance step and the "Assistance contact" card on the disruption screen
  - `info`: the "Where to go" card on the disruption screen (information desk, airline desks)
  - `arrive`, `checkin`, `security`, `passport`, `walk_gate`: the "What happens here?" panel of that timeline step

Then run:

```bash
node scripts/check-facts.mjs                                  # schema and duplicate-id check
node --env-file=.env.local scripts/retrieval-check.mjs        # answered vs refused, per airport
```

The app reads the files at runtime, so a redeploy is enough; no code change is needed.
