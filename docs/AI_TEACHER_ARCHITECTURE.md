# CLASSTI AI Teacher — Architecture

The AI Teacher is a module of the existing Classti platform, not a separate product stack. It reuses Classti's login,
roles, database, notifications, dashboard and parent app, and it lives in the `Learn` feature area of the API.

## 1. Components

```
 Parent app (Flutter)        Web: student class + dashboard (React)
        │  HTTPS (JWT, same Classti login)        │
        ▼                                        ▼
 ┌──────────────────────── GradeX API (ASP.NET Core 9, MediatR) ───────────────────────┐
 │ LearnController        LearnChildrenController     LearnAdminController             │
 │   live class            guardian reports            content, review, AI quality     │
 │        │                                                                            │
 │  Live class engine (LearnLiveHandlers)                                              │
 │   plan (LearnLivePlanner) → step → check → hint → reveal → summary                  │
 │   intents (continue, repeat, simpler, skip, answer, question)                       │
 │        │ every AI reply                                                             │
 │        ▼                                                                            │
 │  Verification gateway (LearnVerification)                                           │
 │   math recompute · no-leak · child safety · independent review → pass / retry / block│
 │        │                                                                            │
 │  AI adapters        ILearnAiClient (Gemini)   ILearnSpeechService (Gemini or Azure) │
 │  Student memory     progress, attempts, mastery, spaced review, live history        │
 │  Audit              LearnLiveTurns (transcript), LearnAiAudits (verification)       │
 └──────────────────────────────────────┬──────────────────────────────────────────────┘
                                        ▼
                          SQL Server (EF Core migrations, guarded steps)
```

## 2. The live class

- **Plan.** `LearnLivePlanner` turns the approved lesson into steps. Script scenes become explanation steps; quiz
  scenes and approved bank questions (one after every two teaching steps, at most four) become checks. Without a
  script, the steps come from the summary's sections.
- **Turn.** The client sends `{ kind, text, optionIndex }`. The engine classifies free text into an intent, grades
  answers deterministically (MCQ, true/false, numeric with tolerance; short answers by AI), and appends teacher turns.
- **State.** The step, the open question and its tries, counters, and the transcript are stored per class
  (`LearnLiveSessions`, `LearnLiveTurns`), so a class resumes after a reload within 6 hours.
- **Fallbacks.** Every AI moment has a deterministic fallback from the approved content: the reviewed hint, the
  model explanation, the step repeated, or a deterministic summary. A class can always finish without AI.

## 3. Verification gateway (zero-error layers)

| Layer | Implementation |
|---|---|
| 4 Deterministic | `LearnMathCheck` normalizes Arabic-Indic digits, ×, ÷, −, `\frac`, `\times`, `%` and thousands separators. It recomputes every purely numeric equality and leaves algebra alone (a variable or unit next to it). |
| 5 Pedagogical | While a question is open, a reply may not contain its answer (numbers compared numerically; text compared after Arabic normalization). Child safety: no links, e-mails, or requests for personal details. |
| 3 Independent | A second AI pass at temperature 0 with the approved lesson content. It is strict on correctness and fails closed. |
| 7 Gateway | A failed reply is regenerated once with the reasons, then blocked. The student hears an honest "I can't confirm this now; I've noted it for the teachers". |
| 8 Before output | Runs before the text is returned, so before any voice or board rendering. |
| 6 + 9 | Each reply is audited (`LearnAiAudits`): passed, repaired or blocked, with the checks that ran and the latency. Blocked replies keep their text for review (`GET api/LearnAdmin/ai-quality`). |
| 1 + 2 Grounding | Today: the lesson summary, objectives and the current board are the context. Next (phase 2): page-referenced chunks of approved source documents. |

## 4. Voice

- The client records 16 kHz mono PCM with voice activity detection: an adaptive noise floor, pre-roll, and an echo
  guard while the teacher speaks. It sends a WAV file and gets text back. The teacher's text is spoken by server TTS
  (cached 12 hours for everyone) or by the browser.
- **Barge-in:** the student's voice above the echo guard stops the teacher; their words become the next turn.
- **Phase 3 (realtime):** a WebSocket session streaming audio in and out, with partial transcripts, early TTS start
  and reconnect with the same class id. The provider is chosen after checking real support for Egyptian and Saudi Arabic.

## 5. Whiteboard

- Classti already has a synced Excalidraw board (`e-learning/live-classes/whiteboard`: LiveKit data channel, pages,
  lock, and a mobile viewer through a WebView).
- **Phase 5:** the AI teacher emits board tool calls, e.g. `write_text`, `write_math`, `draw_shape`, `plot`,
  `highlight` and `clear`. They are verified by the gateway, timed against the speech, and turned into Excalidraw
  elements by the client. The student draws on the same board, and a drawn or photographed answer is graded as an
  image answer.

## 6. Providers

- `ILearnAiClient` is implemented by `GeminiLearnAiClient`. The model is set by config (`Learn:Model`, then
  `GeminiSettings:Model`), with retries on transient errors.
- `ILearnSpeechService` is implemented by `LearnSpeechRouter`, which picks Azure or Gemini (`Learn:Speech:Provider`).
- **Phase 4 next:** an AI gateway with per-task routing (teach, review, grade), failover, a cost table per model,
  and a provider switch stored in the database and editable from the dashboard. Keys stay in server settings, never
  in code.

## 7. Data and privacy

- **Isolation:** a student sees only their own classes. A guardian sees only their own children (403 otherwise). The
  content team (SuperAdmin) sees the AI quality data.
- **Audio:** never stored or logged; it is sent to the speech provider for one call and dropped.
- **Kept:** transcripts (text), with the guardian able to read them. Blocked AI replies, with the student's words for
  that turn, for the content team.
- **Phase 10:** a parental consent record, retention jobs, guardian-initiated deletion, and the PDPL / Egypt law 151
  checklist.

## 8. Configuration (no keys in code)

| Setting | Meaning |
|---|---|
| `GeminiSettings:ApiKey`, `GeminiSettings:Model` | AI (teaching, review, Gemini voice) |
| `Learn:LiveAiCallsPerSession` (90) | AI calls per class (reply + review + retry) |
| `Learn:LiveIndependentReview` (true) | Second AI pass per reply |
| `Learn:LiveVerifyRetries` (1) | Regenerations before blocking |
| `Learn:LiveDailySessionCap` (8) | Classes per student per day |
| `Learn:Speech:Provider` (auto) | auto / gemini / azure / off |
| `Learn:Speech:Key`, `Region` | Azure Speech (optional) |
| `Learn:Speech:DailySpeakChars`, `DailyListenSeconds` | Voice caps per student per day |
