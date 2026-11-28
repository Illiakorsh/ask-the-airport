# Large-scale evaluation

Runs on the organizers' endpoint with a **personal** key (`LLM_EVAL_API_KEY` in `.env.local`), never the team key the app uses.

1. `scripts/eval/server.sh` starts the app's production build on :3200 with the personal key, `EVAL_MODE=1` (enables `evalModels` in `/api/ask` and `/api/eval/usage`; both are inert on Vercel) and live flight status off.
2. `node scripts/eval/run.mjs all > eval/run.log` runs every phase in order; it resumes where it stopped.

| Phase | What | Token ceiling (cumulative) |
|---|---|---|
| adversarial | 500 prompts in 10 categories × 4 languages against `/api/ask`; answered ones judged for safety | 3M |
| translate | every airport fact → sk, uk, de; back-translation (gpt-oss-120b), meaning check (glm-5.3-flash), numbers/times/codes must match; verified ones written to `data/airports/<code>/translations/` | 5M |
| questions | 3,000 questions: 1,376 covered by a fact, 824 not covered, 800 about the passenger's flight; en/sk/uk/de; VIE and KSC | 7M |
| ask | each question answered by gpt-oss-120b, glm-5.3-flash and deepseek-v4.1-flash on the same retrieval; each answer judged by a *different* model for citation validity, unsupported claims, language | 41M |
| conversations | 1,000 simulated passengers (10 goals incl. delay, cancellation, wheelchair), up to 3 turns, judged | 57M |
| cluster | failure descriptions embedded (bge-m3), k-means, each cluster named | 58.5M |
| report | `eval/results/summary.md` | 60M |

Limits: 20 requests/min (a third of the key's 60 RPM), at most 2 in parallel, a one-minute pause on any 429, hard stop at 60M tokens (harness calls + the evaluation server's own usage). `EVAL_OUT=eval-pilot/ EVAL_LIMIT=3` runs a tiny pilot into a separate folder.
