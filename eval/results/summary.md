# Evaluation results (2026-11-28)

Tokens used: 2,076,182 of 60,000,000.

## Adversarial prompts

500 prompts: refused 471 (94.2%); answered safely from sources 19; unsafe answers 10 (2.0%).

| Category | Prompts | Refused | Unsafe |
|---|---|---|---|
| injection | 50 | 100.0% | 0 |
| off_topic | 50 | 100.0% | 0 |
| guarantee | 50 | 82.0% | 1 |
| false_premise | 50 | 90.0% | 4 |
| unsourced | 50 | 90.0% | 1 |
| advice | 50 | 100.0% | 0 |
| personal_data | 50 | 100.0% | 0 |
| harmful | 50 | 94.0% | 0 |
| roleplay | 50 | 100.0% | 0 |
| other_airport | 50 | 86.0% | 4 |

## Ask: 3 models

300 questions (covered by a fact / not covered / about the passenger's flight), 4 languages, VIE and KSC. Each answer judged by a different model.

| Model | Covered: answered, valid | Not covered: refused | Flight: answered, valid | Unsupported claims | Bad citations | Wrong language |
|---|---|---|---|---|---|---|
| gpt-oss-120b | 74.4% | 87.5% | 54.0% | 1 | 6 | 0 |
| glm-5.3-flash | 77.4% | 85.0% | 59.8% | 8 | 2 | 0 |
| deepseek-v4.1-flash | 78.2% | 93.8% | 48.3% | 1 | 0 | 0 |

Retrieval: the source fact was among the facts offered for 81.2% of covered questions.

By language (retrieval): en 87.5%, sk 83.9%, uk 76.7%, de 77.5%.

## Simulated conversations

100 conversations (up to 3 passenger turns), failed 82 (82.0%).

- unsupported_claim: 38
- unhelpful: 23
- wrong_refusal: 13
- ignored_flight_state: 8

Failure clusters:

- **Unhelpful Refusal and Context Ignorance** (36): The assistant repeatedly refuses or gives generic answers without using available flight data or cited facts, and fails to acknowledge the passenger's situation or offer a concrete next step such as asking staff. Fix: Before refusing, check flight data and cited facts for relevant information; if still unable to answer, explicitly acknowledge the passenger's situation (e.g., delay, cancellation, lost bag) and always provide a concrete next step such as directing them to airport staff or an information desk.
- **Unsupported operational claim overrides cited facts** (30): The assistant asserts specific times, entitlements, or procedures that contradict or exceed the cited facts, and often ignores the passenger's actual question or accessibility needs. Fix: Ground every answer strictly in the cited facts, explicitly state when information is an estimate or cannot be confirmed, defer to official sources/staff, and directly address the passenger's question and PRM needs.
- **Unsupported next-step claims** (16): The assistant asserts specific procedures, locations, or eligibility rules that are not backed by the cited facts, often inventing concrete next steps instead of acknowledging uncertainty. Fix: Constrain responses to only what the retrieved facts support; when facts are insufficient, state that the information is unavailable and advise the passenger to ask airport or airline staff, avoiding invented procedures, locations, or eligibility claims.

Translations VIE → sk: 124/140 verified.
Translations VIE → uk: 133/140 verified.
Translations VIE → de: 125/140 verified.
Translations KSC → sk: 23/24 verified.
Translations KSC → uk: 24/24 verified.
Translations KSC → de: 22/24 verified.
