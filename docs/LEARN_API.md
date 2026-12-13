# Classti Learn — API contract (v1)

This contract is shared by the three parts of **أكاديمية كلاستي الذكية (Classti AI Academy)**:

- **Backend:** `Ibrasalato/Classti-Api`, module `Learn`
- **Student web:** `Ibrasalato/Classti-Front`
- **Video pipeline:** `education/video-pipeline`

The module is **platform-level** content (national curricula, Egypt and Saudi Arabia). It is not per school: rows carry
no `SchoolBranchId`. Every endpoint returns the usual Classti envelope:

```json
{ "data": <T>, "isSuccess": true, "message": "SUCCESS", "validationErrors": null }
```

The middleware may wrap it again (`Ardalis.Result`). Clients read `data` the same way the rest of Classti-Front does.
All ids are GUIDs. Dates are ISO-8601 UTC.

## Enums (serialised as strings)

| Enum | Values |
|---|---|
| `country` | `EG`, `SA` |
| `stage` | `KG`, `Primary`, `Preparatory` (Egypt) / `Intermediate` (Saudi Arabia), `Secondary` |
| `dialect` | `Egyptian`, `Saudi`, `Msa` (Modern Standard Arabic), `English` |
| `lessonStatus` | `Draft`, `Generated`, `InReview`, `Published` |
| `videoStatus` | `Queued`, `Scripting`, `ScriptReady`, `Rendering`, `Ready`, `Approved`, `Failed` |
| `questionType` | `Mcq`, `TrueFalse`, `Numeric`, `Short` |
| `progressStatus` | `NotStarted`, `InProgress`, `Completed`, `Mastered` |
| `contentStatus` (track) | `Draft`, `Published`, `Archived` |
| `questionSource` | `Human`, `Ai` |

## Student sign-in (same Classti login, classti.com)

Students sign in on the main Classti login page (`classti.com/login`, button «دخول الطالب», or `/login?as=student`)
with their 8-digit student code and password. No new credentials: these are the same student accounts the
school / guardian already create for the student app.

1. Landing → `POST api/StudentAuth/login {code, password}` → `{token, refreshToken, mustChangePassword}`.
2. `mustChangePassword` → the landing asks for a new password → `POST api/StudentAuth/change-password` (student token).
3. Landing → `POST api/Auth/handoff {client: "student"}` (student token) → one-time code (60 s, single use);
   the landing revokes its own refresh token.
4. Redirect → `<VITE_ACADEMY_URL or VITE_DASHBOARD_URL>/auth/callback#code=...&lang=...&role=student`.
5. Web app → `POST api/Auth/handoff/redeem` → student session (same token + refresh client as the student app;
   refreshed by `api/Auth/refresh`) → `/learn`.

Security:
- the hand-off code opens a student session only for an account with the `Student` role and an **active** student account;
- student tokens are deny-by-default (`StudentScopeMiddleware`): `api/Learn` is marked `[StudentSelf("academy")]`, so the
  guardian / school can hide the academy section like any other student section; `api/LearnAdmin` and
  `api/LearnRender` stay closed to students.

## Student endpoints: `api/Learn` (callers: Student, Parent, Staff, Teacher)

| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `me` | – | `LearnerHomeDto`: profile, streak, XP, today's minutes vs goal, `next` (recommended lesson), `reviewsDue` count, tracks in progress |
| PUT | `me` | `{ country, stage, gradeNumber, dialect, dailyGoalMinutes }` | `LearnerProfileDto` |
| GET | `tracks` | `?country=EG&gradeNumber=10&stage=Secondary` | `TrackCardDto[]`: id, subject, grade, term, unitsCount, lessonsCount, progressPercent, color, icon |
| GET | `tracks/{trackId}` | – | `TrackDetailDto`: track plus `units[]` with `lessons[]` (id, number, title, minutes, hasVideo, status, mastery, progressStatus) |
| GET | `lessons/{lessonId}` | `?dialect=` | `LessonDetailDto`: lesson, objectives, summary (markdown), `video` (url, posterUrl, captionsUrl, durationSeconds, dialect, or null), `questions[]` **without answers**, `progress`, `prev`/`next` lesson ids |
| POST | `lessons/{lessonId}/progress` | `{ positionSeconds, watchedSeconds, durationSeconds }` | `LessonProgressDto` |
| POST | `questions/{questionId}/answer` | `{ answer, usedHint }` | `AnswerResultDto`: `isCorrect`, `correctAnswer`, `explanation`, `feedback`, `xpEarned`, `progress` (updated mastery) |
| GET | `questions/{questionId}/hint` | – | `{ hint }` |
| GET | `review` | – | `ReviewDto`: `due[]` (spaced-repetition lessons), `weak[]` (mastery < 60) |
| POST | `tutor` | `{ message, lessonId?, conversationId? }` | `TutorReplyDto`: `conversationId`, `reply` (markdown, may contain `$…$` math), `suggestions[]`, `remainingToday` |
| GET | `tutor/conversations` | – | latest 20: `{ id, title, lessonId, updatedAt }[]` |
| GET | `tutor/conversations/{id}` | – | `{ id, lessonId, messages: [{ role: "student"|"tutor", content, createdAt }] }` |

**Mastery (0–100).** Video share counts 30% and practice counts 70%. Practice is weighted by question difficulty, and
recent answers count more. Status: `Completed` = video ≥ 90% watched, or mastery ≥ 60. `Mastered` = mastery ≥ 85 with at
least 3 answers.

**Review schedule.** After a lesson reaches `Completed`, its next review falls 1, 3, 7, 14, then 30 days later. Each
successful review (mastery stays ≥ 60) moves it one step up the ladder.

## Live class with the AI teacher: `api/Learn` (callers as above)

A live class is a conversation, not a recorded video. The teacher explains one step at a time, stops to ask check questions, listens to the answer, gives a hint on the first wrong answer and the worked answer on the second, takes the student's questions in the middle of the class (interruption included), and closes with a summary of what was understood and what to review.

| Method | Path | Body / query | Returns |
|---|---|---|---|
| POST | `lessons/{lessonId}/live` | `{ dialect?, restart? }` | `LearnLiveDto`: sessionId, status, step i of n, `board` (title, text, math, graph), `question` (stem, kind, options) or null, `turns[]`, `say` (what the teacher says now) |
| GET | `live/{sessionId}` | – | `LearnLiveDto` (resume within 6 h) |
| POST | `live/{sessionId}/turn` | `{ text, kind? }` (`answer`, `question`, or a command: continue / repeat / simpler / skip) | `LearnLiveDto`; free text is classified (continue, repeat, simpler, skip, answer, question) |
| POST | `live/{sessionId}/end` | – | `LearnLiveDto` with summary, understood[], review[] |
| GET | `voice/config` | – | `{ enabled, maxRecordSeconds, voice }`; when disabled the web page uses the browser's voice |
| POST | `voice/speak` | `{ text, dialect }` | `audio/wav` (Gemini) or `audio/mpeg` (Azure), cached 12 h |
| POST | `voice/transcribe` | `?dialect=`, raw WAV body (PCM 16-bit mono 16 kHz, ≤ 30 s, ≤ 2 MB) | `{ text }` |

**Plan.** The plan is built from the lesson script (scenes become steps, quiz scenes become checks), and approved bank questions are added after every 2 teaching steps (at most 4 checks). Each check answer is saved as a practice attempt, so it counts toward mastery. Finishing the class marks the video part as complete and grants XP.

**Verification.** Every AI reply in a class passes the verification gateway before it is returned: numeric equalities are recomputed, a reply may not give away the answer of the open question, links and requests for personal details are refused, and a second AI pass reviews it against the lesson content. A failed reply is regenerated once; if it fails again, the teacher says it cannot confirm the answer and continues with the approved content. Every reply is audited in `LearnAiAudits`.

**Whiteboard.** A teacher turn may carry `board[]`: what the teacher writes or draws while it says that turn, in order. Each item is `{ op, at, text?, shape?, fn?, xRange?, points? }`:

| `op` | Fields | Drawn as |
|---|---|---|
| `write_text` | `text` (short markdown line) | a line on the board (right-aligned for Arabic) |
| `write_math` | `text` (LaTeX without `$`) | a formula (fractions as a/b, powers as superscripts) |
| `draw_shape` | `shape`: `box`, `underline`, `arrow`, `circle`; optional `text` label | a mark on the item written just before it |
| `plot` | `fn` (y in x: digits, x, `+ - * / ^`, brackets), `xRange` [from, to], `points` [[x, y]] | a framed graph with its points |
| `highlight` | `text` (something already on the board) | a yellow marker behind it |
| `clear` | – | wipes the board |

`at` is the 0-based sentence of the speech during which the item appears. The board is verified with the reply: its text goes through the math, no-answer-leak and safety checks and the independent review, and every plotted point is recomputed from `fn`. At most 12 items, and unknown items are dropped. Hints, simpler explanations, answers to questions and the right-answer explanation may draw; the wrap-up does not. The step's own reviewed board (`board` in `LearnLiveDto`) is drawn first. Migration `ClasstiLearnLiveBoard` adds `LearnLiveTurns.BoardJson`.

**Cost.** Every billed AI call of the live class (teaching reply, review, teacher voice, listening) is recorded in `LearnAiUsages` with the tokens the provider reported (Gemini `usageMetadata`: input, audio input, output, thinking) and its cost at `Learn:Pricing` (US dollars per million tokens; defaults are the Gemini list prices of December 2026: text model $1.50 in / $9.00 out, voice $0.50 text in / $9.00 audio out; **voice audio is $18.00 from 1 January 2027**, so update `TtsAudioPerMillion` then). A cached voice sentence costs nothing and is not recorded. Azure voice is priced by characters and seconds. Thinking: `Learn:LiveThinkingLevel` (empty = the model's default), `Learn:ReviewThinkingLevel` (`low`), `Learn:Speech:GeminiListenThinkingLevel` (`low`); a model that refuses a level is asked again without it. Migration `ClasstiLearnAiCost` adds `LearnAiUsages`.

**Limits.** 8 classes a day, 90 AI calls per class (reply + review + retry), daily voice quotas (60 000 spoken characters, 30 minutes listened).

**Child safety.** Voice recordings are never stored, only the text. Transcription masks profanity. The teacher stays on the lesson's curriculum, and the guardian can read every transcript.

**Config.** No new key is needed: the voice uses the server's Gemini key (`GeminiSettings:ApiKey`). The teacher speaks with the Gemini TTS model `Learn:Speech:GeminiTtsModel` (default `gemini-3.8-flash-tts`, then `gemini-2.5-flash-preview-tts` as a fallback) and voice `Kore`, styled as a calm teacher in the class dialect. The student is heard by the Gemini text model. If `Learn:Speech:Key` and `Region` (Azure Speech) are set, Azure is used instead (`ar-EG-SalmaNeural`, `ar-SA-ZariyahNeural`, `en-US-JennyNeural`). `Learn:Speech:Provider` is `auto`, `gemini`, `azure` or `off`. Migration `ClasstiLearnLiveClass` adds `LearnLiveSessions` and `LearnLiveTurns` and runs when the API starts.

Web: lesson page → «ادخل الحصة الحية» (`/learn/lessons/{id}/live`). Hands-free mode: the microphone stays open, speaking interrupts the teacher, and silence after an explanation moves the class on.

## Guardian reports: `api/LearnChildren` (caller: Parent; own children only)

| Method | Path | Purpose |
|---|---|---|
| GET | `LearnChildren` | each child: student account state, academy hidden?, started?, XP, streak, lessons completed, last active |
| GET | `LearnChildren/{studentId}/live/{sessionId}` | the full transcript of one live class (teacher and child, text only) |
| GET | `LearnChildren/{studentId}/report` | last 7 local days (answers, correct, lessons), accuracy, active days, minutes today vs goal, subjects (coverage + mastery), lessons that need help (mastery < 60 after ≥ 2 answers), recent lessons, reviews due, tutor question **count**, live classes (last 7 days: count, minutes, each with score, understood/review), tips |

Delegates, school staff and student tokens are refused; another family's child → 403. Tutor conversations stay private to the
student (count only). Web: parent portal → «تقرير الأكاديمية» (`/parent/academy-report`).

## Admin endpoints: `api/LearnAdmin` (caller: SuperAdmin; platform content team)

| Method | Path | Purpose |
|---|---|---|
| GET/POST | `tracks` | list (filters: country, gradeNumber, status; every editable field) / create |
| GET | `tracks/{id}` | track tree: units → lessons (drafts too) with question / video counts |
| PUT | `tracks/{id}` · DELETE | update (replaces the whole track: send every field back) / soft delete |
| PUT | `tracks/{id}/order` | `{ units: [{ id, lessonIds: [...] }] }`: the full order, lessons may move between units; renumbered 1..n |
| POST | `tracks/{id}/outline` | bulk import `{ units: [{ title, objectives, lessons: [{ title, objectives, minutes }] }] }` |
| POST | `tracks/{id}/units` · PUT/DELETE `units/{id}` | units |
| POST | `units/{id}/lessons` · PUT/DELETE `lessons/{id}` | lessons (PUT `summary`: `null` keeps it, `""` clears it) |
| GET | `lessons/{id}` | full lesson: questions with answers, videos with scripts |
| POST | `lessons/{id}/generate` | `{ dialect, questionsCount }`: the AI writes the summary, practice questions and a **video script** |
| PUT | `lessons/{id}/questions` | replace / approve questions |
| POST | `lessons/{id}/videos` | `{ dialect }`: queue a video (creates a script if missing) |
| POST | `videos/{id}/approve` · `videos/{id}/reject` | human review gate |
| POST | `lessons/{id}/publish` · `unpublish` | a lesson is visible to students only when `Published` |
| GET | `review-queue` | lessons `Generated`/`InReview`, and videos `Ready` that wait for approval |
| GET | `stats` | content coverage per country / grade / subject |
| GET | `ai-quality?days=7` | live-class AI replies: passed, repaired, blocked, the reasons (math, reveals the answer, safety, review), latency (avg, p95), live classes, students, minutes, AI calls, the blocked replies waiting for review, and `cost`: total US dollars, `perLiveHourUsd`, `perStudentUsd`, tokens (input, output, thinking) and the split by kind (teaching, review, speak, listen) |
| POST | `ai-quality/{id}/review` | `{ note }`: mark a blocked reply as reviewed |
| GET | `golden?country=&subject=&status=` | golden set: reference questions with the approved answer (`country`, `stage`, `gradeNumber`, `subject`, `lessonId`, `question`, `expectedAnswer`, `steps`, `source`, `status` Draft/Reviewed/Retired, `reviewedBy`, `reviewedAt`) |
| POST | `golden` | add a question (starts as Draft) |
| PUT | `golden/{id}` | edit; any change sends it back to Draft until reviewed again |
| DELETE | `golden/{id}` | delete |
| POST | `golden/import` | `{ items: [...] }`, up to 500 questions, all Draft; the whole import is refused if one is invalid |
| POST | `golden/{id}/review` | a teacher approves the answer (Reviewed) |
| GET | `golden/runs` | test runs, newest first, with the tally |
| POST | `golden/runs` | `{ country?, subject?, includeDrafts }`: start a run over the Reviewed questions (drafts counted apart); refused when the AI is not configured |
| GET | `golden/runs/{id}` | one run with every result: outcome Correct/Wrong/Blocked/Error, the reply, the reasons, attempts, latency |
| POST | `golden/runs/{id}/next` | grade the next 3 questions (each goes through the live-class reply path: teaching prompt, verification gateway, review, one retry; then the expected numbers and an AI judge); returns the run, `Done` when none are left. Accuracy and «wrong answers that reached the student» count Reviewed questions only. The run's AI cost is stored on the run and left out of `ai-quality` |

| GET | `classti-academy` | the school flagged as «أكاديمية كلاستي» (null when none): `schoolId`, names, branches with country, city, admissions slug and whether admissions are open |
| PUT | `classti-academy` | `{ schoolId }`: flag that school (only one at a time; trial schools refused); `null` clears it |
| GET | `classti-academy/subjects` | the academy branches' subjects (`Material`) plus shared ones, to link a track (`materialId`) |

## The Classti academy: public and student endpoints

| Method | Path | Caller | Purpose |
|---|---|---|---|
| GET | `api/ClasstiAcademy` | anyone | public view of the academy: names and the branches whose admissions page is open (`admissionsSlug` → `/apply/{slug}`); no ids |
| GET | `api/Learn/today` | Student | `{ hasClass, hidden, date, periods }`: today's periods of the student's classroom from the school timetable (`start`/`end` HH:mm local, `isNow`, `isOver`, subject, teacher) and, for a subject linked to a track, the lesson to study now (`trackId`, `lessonId`, `lessonTitle`, `reason`). `hidden` when the school hides the schedule section |

## The AI teacher in the school: `api/LearnStudents` (callers: school staff and teachers of the student's branch)

| Method | Path | Purpose |
|---|---|---|
| GET | `{studentId}/report` | the student's report, same shape as the guardian report (`api/LearnChildren/{id}/report`) but without guardian tips; live classes as summaries, no transcript. Other branches: 403 |
| GET | `classroom/{classroomId}?days=14` | the classroom (7 to 90 days): `students`, `withAccount`, `started`, `activeInPeriod`, `averageMastery`, `accuracy`, `liveClasses`; `rows` per student (account, started, lessons started/completed, mastery, answers and accuracy in the period, live classes, weak lessons, last active), started with the lowest mastery first; `hardestLessons` practised by 2+ students, lowest average mastery first (up to 8). Counts only, no conversations |
| GET | `school?days=30&branchId=` | the whole branch by subject (7 to 90 days; `branchId` for SuperAdmin only): `students`, `withAccount`, `started`; per subject (`subjects[]`): `students`, `activeInPeriod`, `averageMastery`, `accuracy`, `lessonsCompleted`, `struggling` (mastery under 60), `classrooms[]` (students and mastery in the subject), `skills[]` with repeated mistakes (students, misconceptions, mastery). Counts only |

## Skills, placement and the mastery gate (caller: the student)

A skill is the question's `SkillTag`. Skill mastery comes from the student's attempts. A skill is a repeated mistake
(misconception) when 2 or more of its last 5 answers are wrong, unless the last 2 are right. The live teacher
receives the student's misconceptions in the lesson. A track may set `masteryGatePercent` (1–100): a lesson is
locked until the lesson before it reaches that mastery (`locked`, `lockedBy` in the track's lesson list), and a live
class on a locked lesson answers 400.

| Method | Path | Purpose |
|---|---|---|
| GET | `api/Learn/skills?trackId=` | `{skill, lessonTitle, answers, correct, mastery, misconception}` per skill, weakest first |
| GET | `api/Learn/tracks/{id}/placement` | up to 2 auto-graded questions per published lesson, 30 at most, without answers |
| POST | `api/Learn/tracks/{id}/placement` | `{answers: [{questionId, answer}]}` → per lesson right/total and `placed`. A lesson answered fully right becomes Completed (mastery ≥ 60) and enters review; lessons already started are not changed |

The guardian and school reports carry `skills` (the 8 weakest) and a guardian tip about the repeated mistake.

## Badges and the weekly summary (caller: the student; guardians get it in their report)

| Method | Path | Purpose |
|---|---|---|
| GET | `api/Learn/badges` | 13 badges computed from what the learner did: `{code, title, description, earned, earnedAt?, progress, target}` |

The guardian report (`api/LearnChildren/{id}/report`) also carries `thisWeek` and `lastWeek` (`{activeDays, lessonsCompleted, answers, correct, liveClasses}`) and `badges`. A background job ("Learn-Weekly-Guardian-Summary", Fridays 14:00 UTC) sends each guardian of a child active in the last 15 days one in-app notification per child per week (source `90`, correlation `learn-week-{studentId:N}-{week}`). It skips guardians who opted out of digests and schools where the academy is hidden.

## Photo answers (caller: the student)

| Method | Path | Purpose |
|---|---|---|
| POST | `api/Learn/photo-check` | `{lessonId, questionId? , problem?, imageBase64, mimeType}` (JPEG/PNG/WebP, 4 MB at most) → `{verdict: correct\|partly\|wrong\|unreadable, steps: [{text, ok, note}], firstWrongStep, finalAnswer, finalAnswerCorrect, checkedBy: key\|ai, feedback, nextStep, remainingToday}` |

With a `questionId` that has an answer key, the final answer is graded by the key, not by the model. Steps the model marks right are re-checked for wrong equalities. The photo is not stored. One tutor message is counted, mastery does not change, and the cost is recorded as kind `photo`.

## Exam preparation (caller: the student)

| Method | Path | Purpose |
|---|---|---|
| POST | `api/Learn/tracks/{id}/mock-exam` | optional `{questions: 10–60, minutes: 5–180}` → `{examId, startedAt, dueAt, durationMinutes, resumed, questions}` (no answers). Questions are spread over the published lessons. An unfinished exam is returned again (`resumed: true`) |
| POST | `api/Learn/mock-exams/{id}/submit` | `{answers: [{questionId, answer}]}` → `{total, answered, correct, scorePercent, late, minutesUsed, lessons: [{lessonId, title, correct, total}], review: [{stem, answer, correctAnswer, explanation}]}`. After `dueAt` + 2 minutes it is marked late. Mastery does not change |
| GET | `api/Learn/tracks/{id}/exam-prep?examDate=yyyy-MM-dd` | `{publishedLessons, questionsAvailable, lessonsDone, exams (last 10), band?, examDate, daysLeft, plan: [{date, items: [{kind: lesson\|review\|mock, lessonId?, title?}]}], tight}` |

`band` = `{predicted, low, high, answers, coverage}`: from the last 3 handed-in mock exams (plus the last 30 days of practice when they hold under 10 answers); a 95% interval, at least ±5; null under 10 answers. It is an estimate, not a promise. Official exam formats (Thanaweya Amma, Qudurat, Tahsili) are not modelled yet.

## Class assignments (callers: school staff and teachers of the classroom's branch; students for their own)

| Method | Path | Purpose |
|---|---|---|
| GET | `api/LearnStudents/assignable-tracks` | published subjects with their published lessons |
| GET | `api/LearnStudents/classroom/{id}/assignments` | the class's assignments with `students`, `started`, `done` |
| POST | `api/LearnStudents/classroom/{id}/assignments` | `{trackId, kind: lessons\|mock, lessonIds (1–30, kind lessons), title?, note?, dueDate?, targetPercent? (1–100, default 60)}` |
| GET | `api/LearnStudents/assignments/{id}` | one row per student: `status` (not_started \| started \| done), `lessonsDone`, `percent`, `lessonMastery`, `lastActivityAt` |
| DELETE | `api/LearnStudents/assignments/{id}` | withdraw |
| GET | `api/Learn/assignments` | the student's class assignments (last 60 days) with their own `status`, `percent`, `overdue`, `nextLessonId` |

Lessons count as done at `targetPercent` mastery; a mock exam counts when one handed in after the assignment scores `targetPercent` or more. Students whose academy is hidden see none.

## The child's data (caller: the guardian, own children only)

| Method | Path | Purpose |
|---|---|---|
| GET | `api/LearnChildren/{id}/data-export` | everything the academy keeps: profile, lessons, answers, tutor messages, live classes with turns, mock exams, plans, the student's words kept by quality checks |
| POST | `api/LearnChildren/{id}/data-delete` | `{confirm: true}` → counts erased. The school record and plans stay; quality and cost rows keep no words and no identity |

Retention (daily job "Learn-Privacy-Retention"): tutor messages and live-class turns older than `Learn:ConversationRetentionDays` (365) are removed; the student's words in quality records older than `Learn:AuditTextRetentionDays` (180) are cleared. `0` keeps them. The periods need a legal review.

## Online exams from the curriculum bank: `api/AIExam` (caller: school staff)

The school's online exams (`AIExam`) take approved questions from the AI-teacher bank of the subject's linked
tracks. Multiple choice and true/false are marked on submit; numeric and short answers become open questions
the teacher marks. Results reach the gradebook like any exam. The exam is created as a **Draft** through the
usual exam command, so its branch, classroom and student checks apply.

| Method | Path | Purpose |
|---|---|---|
| GET | `learn-bank?materialId=` | lessons of the published tracks linked to the subject, with the count of approved questions marked automatically (`autoMarked`) and by the teacher (`open`) |
| GET | `learn-bank/questions?materialId=&lessonId=` | the approved questions as the exam will hold them: `id`, `lessonId`, `lessonTitle`, `type` MCQ/TrueFalse/Essay, `text`, `options`, `correctAnswer` (true/false as `True`/`False`), `difficulty` Easy/Medium/Hard, `explanation`; up to 500, incomplete questions left out |
| POST | `from-learn` | `{ schoolBrancheId, titleAr, titleEn?, materialId, gradeId, questionIds \| lessonIds, maxQuestions?, includeOpen, pointsPerQuestion (1-100), passingPercent? (default 50), startDate, endDate?, durationMinutes?, resultVisibility, studentSelect, classroomIds, studentIds }`. With `questionIds` the exact questions are used in that order (all from the subject's lessons, at most 100); otherwise questions are taken from the lessons in turn. Returns `{ examId, questions, autoMarked, open, totalPoints }` |

## Classti Academy plans and subscriptions (payment recorded by hand)

Limits apply only to students of the school flagged `IsClasstiAcademy`, and only once at least one active plan exists.
An academy student without an active subscription gets the default plan of their country (or the all-countries
default); with no default plan, the tutor and live class answer 400 «اشترك في باقة». Effective limit = min(plan, server cap);
an empty plan limit means the server cap.

| Method | Route | Caller | Notes |
|---|---|---|---|
| GET | `api/ClasstiAcademy/plans?country=EG` | anyone | active plans: name, description, price, currency, limits, features (one per line) |
| GET | `api/Learn/plan` | the student | `{academy, kind: Subscribed/Default/None, planName, endsAt, tutorMessagesPerDay, tutorUsedToday, liveClassesPerDay, liveUsedToday, humanClassesPerMonth}`; `academy=false` for school students |
| GET | `api/LearnChildren/{studentId}/plan` | guardian (own child) | `{eligible, current, pending, defaultPlan, plans}` |
| POST | `api/LearnChildren/{studentId}/plan` | guardian | `{planId, months 1–12}` → PendingPayment (replaces an earlier waiting request); a free plan is Active at once |
| GET/POST | `api/LearnAdmin/plans` | SuperAdmin | list with subscriber and request counts / create; unique code, one default per country |
| PUT | `api/LearnAdmin/plans/{id}` | SuperAdmin | update |
| GET | `api/LearnAdmin/subscriptions?status=PendingPayment\|Active\|Expired\|Cancelled&studentId=` | SuperAdmin | up to 500, newest first |
| POST | `api/LearnAdmin/subscriptions` | SuperAdmin | `{studentId, planId, months, activate, note, paymentReference}`, academy students only |
| POST | `api/LearnAdmin/subscriptions/{id}/activate` | SuperAdmin | `{months?, paymentReference?, note?}`; starts now, or when the current active subscription ends |
| POST | `api/LearnAdmin/subscriptions/{id}/cancel` | SuperAdmin | `{note?}` |
| GET | `api/LearnAdmin/classti-academy/students?search=` | SuperAdmin | up to 50 academy students, with `hasActiveSubscription` |

## Render worker endpoints: `api/LearnRender` (header `X-Learn-Render-Secret`, no user token)

| Method | Path | Purpose |
|---|---|---|
| POST | `claim` | returns the next `ScriptReady` video `{ videoId, lessonId, dialect, script }` and sets it to `Rendering` (or `data: null`) |
| POST | `{videoId}/complete` | `{ videoUrl, posterUrl, captionsUrl, durationSeconds }` → `Ready` |
| POST | `{videoId}/fail` | `{ error }` → `Failed` (the job is retried up to 3 times, then waits for an admin) |

## Lesson video script (`LessonScript` JSON)

The AI produces the script and the API stores it. The renderer turns it into an MP4 and WebVTT captions.

```json
{
  "version": 1,
  "lessonTitle": "حل معادلة الدرجة الثانية بالقانون العام",
  "subject": "رياضيات", "grade": "الصف الأول الثانوي", "country": "EG",
  "dialect": "Egyptian", "direction": "rtl",
  "theme": { "primary": "#4F46E5", "accent": "#F59E0B" },
  "scenes": [
    { "type": "title",     "narration": "...", "title": "...", "subtitle": "..." },
    { "type": "objectives","narration": "...", "items": ["...", "..."] },
    { "type": "explain",   "narration": "...", "heading": "...", "bullets": ["..."], "highlight": "..." },
    { "type": "steps",     "narration": "...", "heading": "...", "steps": [{ "math": "x^2 - 5x + 6 = 0", "note": "..." }] },
    { "type": "example",   "narration": "...", "problem": "...", "steps": [{ "math": "...", "note": "..." }], "answer": "..." },
    { "type": "graph",     "narration": "...", "heading": "...", "fn": "x^2 - 5*x + 6", "xRange": [-1, 6], "points": [[2,0],[3,0]] },
    { "type": "quiz",      "narration": "...", "question": "...", "options": ["...", "..."], "correctIndex": 1, "explanation": "..." },
    { "type": "summary",   "narration": "...", "items": ["..."] }
  ]
}
```

Rules:
- `narration` is what the voice says, in the requested dialect. On-screen text is in clear, simple standard Arabic.
- `math` uses a small TeX subset (`^`, `_`, `\frac{}{}`, `\sqrt{}`, `\pm`, `\times`, `\cdot`, Greek letters).
- Each scene's duration comes from its narration audio, with a minimum of 4 s.
- A video has 6–14 scenes and runs about 5–12 minutes.

## The academy in the Classti parent app (mobile)

The parent app (GradeX_Parent_App_AI) shows «أكاديمية كلاستي الذكية» like a school:

- **Parent home:** the home switch gets a «أكاديمية كلاستي» segment (short label «كلاستي الذكية» next to a school and an academy) whenever `GET api/LearnChildren` lists children.
  - The segment shows the selected child's report (`GET api/LearnChildren/{studentId}/report`).
  - A child with no student account, a paused account, the `academy` section hidden, or who hasn't started gets a card that leads to «حساب الطالب».
- **Student mode:** the student home has an academy card. It calls `POST api/Auth/handoff {client:"student"}` and opens `<CLASSTI_ACADEMY_URL>/auth/callback#code=…&lang=…&role=student`.
  - `CLASSTI_ACADEMY_URL` is a dart-define; it defaults to `https://app.classti.com`.
  - The web callback redeems the code and lands on `/learn`.
- **Hiding the academy:** the guardian can hide it like any other section (key `academy`).

## Curriculum outlines

The units and lessons of the Egyptian and Saudi subjects are kept in `curricula/*.md` and imported with `curricula/tools/import.mjs`. See `curricula/README.md`. Every outline is a draft until the content team reviews it against the official book.
