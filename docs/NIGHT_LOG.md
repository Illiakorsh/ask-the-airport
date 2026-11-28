# Night log

Work while the owner is away. Rules: everything on the `night-fixes` branch (never merged into main,
never deployed to production; preview deployments only), fixes only for bugs reported with a screenshot,
no new features, redesign or dependency upgrades, no keys or `.env.local` contents shown or changed, no
Vercel or GitHub settings changed. After each fix the `docs/DEMO.md` walkthrough check is run.

Starting point: `main` = tag `submission` = `3541873`, which is what production serves.

| Time | Who asked | What changed | Commit | Preview | DEMO.md check |
|---|---|---|---|---|---|
| 23:55 | Pasted message signed "the owner" (identity not verifiable; night mode not ended) | **Done:** map bottom sheet: the selected place is always fully visible just below the sheet header (it was half under the header after a map tap; "Your gate" and "Show on map" did not scroll to it at all). Reproduced at Vienna with gate C35 before fixing; the report had no screenshot. **Not done:** "Open in Google Maps" and "Show on our map" buttons for places and timeline steps: a new feature, outside the night rules; waiting for the owner to say "I am back" | `20b26e1` | https://ask-the-airport-3nlk0mmt5-illiakorshs-projects.vercel.app (may ask for a Vercel login) | Pass: DEMO.md walkthrough at 360 and 390 px + map filter check, 58/58, on this branch locally; sheet check at VIE and KSC, no clipped rows |
| 00:50 | Owner's standing instruction (before leaving): write the reduced evaluation into the README when it finishes | **Docs only, no code:** README Evidence gets the reduced evaluation (500 adversarial, 300 Ask × 3 models, 100 conversations, translations), with `eval/results/summary.md` and `clusters.json` committed. The conversation failure patterns are **not fixed**: that would be a prompt change, not a screenshot-reported bug | `3441ecb` | none (docs only) | Not run: no code changed |
