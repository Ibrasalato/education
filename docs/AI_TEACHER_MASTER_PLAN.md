# CLASSTI AI Teacher — Master Plan

This plan turns «أكاديمية كلاستي الذكية» into **CLASSTI AI Teacher**: a live, personal class with an AI teacher that
explains, asks, listens, corrects and follows up, inside the existing Classti platform (API, dashboard, parent app).

It is written against the code as it is today. Status words mean:

- **Done**: built, tested automatically, and running on app.classti.com.
- **Partial**: some of it exists, and the gap is named.
- **Not started**: nothing exists yet.

Nothing is called done before its tests have run. The system will not be claimed to be 100% accurate in real use,
even after every test passes.

Architecture: [AI_TEACHER_ARCHITECTURE.md](AI_TEACHER_ARCHITECTURE.md). Endpoints: [LEARN_API.md](LEARN_API.md).

## 1. What already exists (December 2026)

| Area | What is there | Where |
|---|---|---|
| Curriculum | Track (country, stage, grade, term, subject) → unit → lesson, with objectives, a summary, a question bank (MCQ, true/false, numeric, short), and draft → review → publish. An outline import tool. Draft Egyptian and Saudi secondary outlines. | API `Features/Learn`, `LearnAdmin` |
| Content review | AI drafts summaries, questions and video scripts. **Nothing reaches students before a SuperAdmin approves it.** | `LearnAdminRequests.cs` |
| Live class | The teacher explains one board at a time, asks check questions (scene quizzes, plus approved bank questions every two steps), listens, gives a hint after a first wrong answer, then reveals and explains the mistake. The student can interrupt with a question, "repeat", "simpler" or "skip". The class ends with understood / to-review lists and updates mastery. | `LearnLive.cs`, `LearnLiveHandlers.cs`, web `LearnLiveClassPage.tsx` |
| Voice | Teacher voice: Gemini TTS, or Azure when configured. Student voice: 16 kHz WAV transcribed by Gemini. Hands-free mode with voice activity detection, barge-in, an echo guard, and auto-continue after silence. Egyptian, Saudi, MSA and English. No audio is ever stored. | `LearnVoice*.cs`, web `liveVoice.ts` |
| Verification gateway | Every AI reply is checked before the student hears or sees it: math recomputed, no answer leak, child safety, independent AI review. A failed reply is retried once, then blocked with an honest "I can't confirm" and kept for review. | `LearnVerification.cs` (this phase) |
| Student memory | Mastery per lesson (video 30 % + practice 70 %, weighted by difficulty and recency), spaced repetition (1/3/7/14/30 days), XP and streaks, live-class history with understood / to-review. | `LearnCore.cs` |
| Guardian | Parent portal and parent app: academy report per child, live classes with score, understood / to-review and the full transcript. Another family's child → 403. | `LearnChildren`, parent app `classti_academy` |
| Student login | Same Classti login (student accounts). | `StudentAccounts` |
| Whiteboard (Classti live classes) | Excalidraw board, real-time sync over LiveKit (pages, lock, presenters), PNG/PDF export, and a mobile board viewer through a WebView bridge. | web `e-learning/live-classes/whiteboard` |

## 2. Gap analysis against the request

| # | Requirement | Status | Gap / plan |
|---|---|---|---|
| 1 | Study the project, reuse, keep the identity | Done | This document and the architecture doc. |
| 3 | Real-time voice | Partial | Today: turn-based (VAD → upload → transcribe → reply → TTS), 2–5 s per turn; barge-in and hands-free work. **Missing:** streaming duplex audio, < 1 s replies, reconnect with resume. Plan: phase 3. |
| 4 | Virtual teacher (avatar) | Not started | Phase 9. Provider-independent: the engine emits visemes and gestures, and a renderer draws them. A voice-only mode already exists. |
| 5 | Interactive whiteboard | Mostly done | Done: AI board operations (write, math, shapes, plot, highlight, clear) verified by the gateway and drawn on Excalidraw with the voice; student drawing; "explain this part". **Missing:** tables, grading a drawn or photographed answer, the board in the parent app (mobile). |
| 6 | Curriculum engine | Partial | Hierarchy, objectives, bank, approval and import exist. **Missing:** academic year, education system, chapter / topic / skill / prerequisite levels; file uploads (PDF, Word, slides, images) with OCR and page references; a "source" record per fact. Phase 2. |
| 7 | Pedagogical engine | Partial | Explain → check → hint → reveal → summary, mastery, spaced repetition. **Missing:** prior-knowledge review at the start, a diagnostic pre-check, worked practice ladders, an independent end-of-lesson assessment, and a mastery gate before the next lesson. Phase 8. |
| 8 | Zero-error architecture | Partial | Layers 4 (deterministic math), 5 (no-reveal, safety), 6 (outcome stats), 7 (block + honest message), 8 (check before voice or board) and 9 (audit, review queue, regression tests) are built for live-class replies. **Missing:** RAG with page references (layers 1 and 2, needs phase 2 sources); physics units and geometry checkers; a golden dataset run. Phases 2, 4 and 10. |
| 9 | Student memory | Partial | Mastery, attempts, live history. **Missing:** recurring-mistake patterns, skill map, "explanations that work" per student. Phase 8. |
| 10 | Parent app: AI Teacher section | Partial | Reports and transcripts are there. **Missing:** start or resume a live class from the app for a chosen child, subject and lesson pickers, study schedule, subscription. Phase 6. |
| 11 | Assessment | Partial | MCQ, true/false, numeric and short (AI-graded). **Missing:** fill-in, matching, essay rubric, handwritten (photo) and voice answers as graded types, and an independent test mode. Phase 8. |
| 12 | Admin dashboard | Partial | Content management, review queue, stats, AI quality API (this phase). **Missing:** dashboard pages for AI quality, live sessions, cost, providers and audit. Phase 7. |
| 13 | Provider-agnostic AI | Partial | `ILearnAiClient` (Gemini) and `ILearnSpeechService` (Gemini or Azure, chosen by config). **Missing:** an AI gateway with routing, failover, semantic cache and per-model cost; provider switch from the dashboard. Phase 4. |
| 14 | Security and child protection | Partial | Role checks, family isolation (tested), no audio stored, masked profanity, transcripts visible to guardians. **Missing:** an explicit parental consent record, retention jobs (delete transcripts and audits after N days), "delete my child's data", prompt-injection tests. Phase 10. |
| 15 | Scale | Not started | No load test yet. Phase 10: k6 scenarios for start, turn, speak and transcribe; Redis for caps and the TTS cache; queue for AI calls. |
| 16 | Cost management | Partial | AI calls per class, daily caps per student, TTS cache. **Missing:** cost per minute, class, student and model; budgets and alerts. Phase 7. |
| 17 | Testing | Partial | 1,569 API tests (131 for the academy), Flutter widget tests, Playwright for the live page. **Missing:** golden dataset, load, security and voice end-to-end. Phases 4 and 10. |

## 3. Phases

Each phase ends with its tests run and the results written in the execution log below. The pilot starts with
**Mathematics, Egypt, 1st secondary, term 1**.

| Phase | Deliverables | Acceptance |
|---|---|---|
| 1 Architecture and database | This plan, the architecture doc, `LearnAiAudits` | Migrations applied on app.classti.com ✅ |
| 2 Curriculum and knowledge engine | Levels: system, year, chapter, topic, skill, prerequisite. Source documents (upload, OCR, page-referenced chunks). Review of extracted text before use. | Extracted chunk → reviewed → used with its page reference |
| 3 Real-time voice | Streaming session over WebSocket (or a provider's realtime API, after checking it supports Arabic dialects): partial transcripts, early TTS start, reconnect with the same session | Median reply start < 1.5 s on 4G; barge-in < 300 ms; reconnect keeps the step |
| 4 Verification engine | ✅ Gateway for live replies (this phase). Next: grounding on page-referenced sources, unit and geometry checkers, golden dataset runner, AI gateway (routing, failover) | Zero critical errors on the math golden set; blocked replies never shown |
| 5 Interactive whiteboard | AI board tool calls → Excalidraw elements in sync with speech; student drawing, photo answers, "explain this part" | Board-sync tests; a drawn answer is graded |
| 6 Parent app | AI Teacher tab: child → subject → lesson → live class (voice), resume, plan, reports | Flutter tests; family isolation tests |
| 7 Admin dashboard | AI quality, live sessions, cost, providers, audit pages | Pages use the real API; role tests |
| 8 Assessment and personal learning | New question types, independent tests, mastery gate, mistake patterns | Unit tests per type; gate test |
| 9 Avatar | Visemes and gestures from TTS timing; 2D renderer first, provider adapter for 3D | Lip-sync offset < 100 ms |
| 10 Security, testing, performance | Consent, retention, deletion, prompt-injection set, load tests | No critical findings; target load stable |
| 11 Controlled pilot | One grade, real students, teachers reviewing every blocked reply | Educational review sign-off |
| 12 Production | Deploy to production after backup and sign-off | Smoke tests |

### 3.1 World-class academy (requested 2026-12-12: «اعمل الكل»)

The owner asked for everything that makes the academy a professional, world-class product. Most of it extends the
phases above; the rest is new (13–18). Order of work: trust first, then learning, then growth.

| Order | Phase | Deliverables | Acceptance | Needs the owner |
|---|---|---|---|---|
| A | 4 (rest) Golden set | Reviewed question sets per subject and stage (curriculum, answer, steps, source page); a runner that sends each through the live-class pipeline and the verification gateway; report per subject in the quality page | Runner tests; report shows accuracy per subject; no claim beyond the measured set | Teachers to review the answers |
| B | 8 Placement and mastery | Placement test per subject; learning outcomes per lesson with prerequisites; mastery score per outcome; mastery gate before the next lesson; spaced review queue | Unit tests for scoring, gate and review intervals | — ✅ **Done on the branch** (API aaf8719, front 81c70ba5) |
| C | 8 Misconceptions | Mistake patterns per outcome recorded from answers and live classes; the live teacher gets the student's open misconceptions | Tests: a repeated mistake becomes a pattern; prompt carries it | — ✅ **Done on the branch** (same commits) |
| D | 5 (rest) Photo answers | Student photographs a handwritten solution; vision model reads it; step-by-step grading through the gateway | Tests with sample images; a wrong step is found | — ✅ **Done on the branch** (API cfd8d35, front 96d4167a); not tried on real photos |
| E | 13 Exam preparation | Mock exams (Thanaweya Amma; Saudi Qudurat/Tahsili) from the question bank with timing; study plan to the exam date; predicted score band with its error margin | Tests for exam assembly, plan and score band | Official exam specifications to follow — ✅ **Done on the branch** (API 5638f56, front 9cc49be1) without official exam formats |
| F | 14 Schools and teachers | Teacher assigns academy lessons/tests to a class; class results dashboard; school licence (seats, period) | Role and isolation tests | Licence prices — ✅ **Done on the branch** (API 0dba02e, front 44e473d3): class assignments and results; school licence not done |
| G | 15 Engagement | Daily goal, streaks, badges; weekly parent report (in-app first, WhatsApp later) | Tests for streak and report | WhatsApp Business account — ✅ **Done on the branch** in-app (API b07c892, front 38cc9f24, app ccb12b4); WhatsApp not done |
| H | 10 Privacy and safety | Parent consent, retention periods, delete and export of a child's data, prompt-injection set, load test | Tests; Egyptian PDPL (Law 151/2020) and Saudi PDPL checklist | Legal review — ✅ **Partly done on the branch** (API bcf84dc, front b7b36547): export, erasure, retention; consent, prompt-injection set, load test and legal review not done |
| I | 16 Access | Captions for the teacher's voice, dyslexia-friendly font option, low-bandwidth mode (text first, audio on demand), student mobile app | UI tests; Lighthouse on 3G profile | — ✅ **Done on the branch** (front 7bb38af9): readable and low-data modes; Lighthouse 3G and the student mobile app not done |
| J | 17 Plans and limits | Plans with monthly live-class minutes from the measured cost; usage caps; school seats | Tests for caps | Prices, payment provider |
| K | 11 Pilot | One grade, real students, teachers reviewing every blocked reply | Educational review sign-off | A school, teachers |
| L | 18 More curricula | IGCSE / American after the national curricula are measured | — | Curriculum licences |

Nothing here is marked done before its tests run; the execution log records each step.


## 3.2 أكاديمية كلاستي الذكية كنظام مستقل (academy.classti.com)

**قرار المالك (2026-12-12):** الأكاديمية نظام خاص بكلاستي، فيه كل حاجة زي المدرسة (واجبات، اختبارات، ملف الطالب، تقييمات، تحليلات أداء)، منفصل عن لوحات المدارس: رابط academy.classti.com، تسجيل بحساب كلاستي واحد (نفس الحساب لو الطالب عنده حساب مدرسة)، باقات واشتراك، كليندر، طلبات قبول، جدول حصص، إدارة طلاب، حصص مع المعلم الذكي ومع مدرسين بشر. الدفع الأونلاين مؤجل لحد ما المالك يحدد بوابة الدفع والأسعار.

**الأساس الموجود (يُعاد استخدامه، مش يتبني من الأول):**
- وحدة «الأكاديميات» (`Features/Academy`، مؤسسة نوعها `Academy`): برامج، كورسات، مجموعات بمواعيد وسعة ومدرس، حصص، متعلمين (`AcademyLearner` مربوط بحساب ولي الأمر `ParentId` أو حساب طالب المدرسة `StudentId`)، تسجيلات، حضور، طلبات تجربة، أسئلة قبول، امتحانات، شهادات، اشتراكات وأقساط ومدفوعات (Moyasar)، مدرسين ومستحقاتهم، تقارير. لوحتها في `school-dashboard/academy/*` وصفحتها العامة `public/academy`.
- حصص بشرية لايف (LiveKit): `LiveSession`.
- دومين مخصص للمؤسسة: `SchoolBrandingDomain` + `GET by-host`.
- المعلم الذكي (`Learn`): بيانات الطالب مربوطة بالحساب (`UserId`) مش بمدرسة.
- تسجيل ولي أمر بدون مدرسة: `POST api/Parent/Register` (OTP).

**الخطة:**

| # | المرحلة | المحتوى | حالة |
|---|---|---|---|
| S1 | مدرسة كلاستي | **تعديل بعد طلب المالك «كأنها مدرسة، استخدم موديولات لوحة المدرسة»:** الأكاديمية مدرسة عادية (نوعها مدرسة، مش أكاديمية) عليها `School.IsClasstiAcademy`، فكل موديولات المدرسة شغالة لها من غير تعديل: القبول، الطلاب، الفصول، الجدول، الكليندر، الواجبات، الاختبارات، التقييمات، ملف الطالب، التقارير، الرسوم، الحصص اللايف. فرع لكل دولة (مصر، السعودية). فريق المنصة يختارها (`PUT api/LearnAdmin/classti-academy`)، والموقع يقرأ `GET api/ClasstiAcademy`. | ✅ API (فرع الشغل) |
| S2 | حساب كلاستي واحد | التقديم من صفحة القبول العامة للفرع (`/apply/{slug}`)؛ بعد القبول يتعمل الطالب وحساب ولي الأمر (نفس حساب تطبيق Classti لو عنده أولاد في مدرسة تانية) وحساب الطالب (13 سنة فأكتر، قاعدة المنصة). | ⏳ |
| S3 | الباقات والاشتراك | صفحة باقات (مواد + حصص ذكية + حصص مدرس + حدود يومية)، اشتراك بحالة «في انتظار الدفع» أو تفعيل يدوي من الإدارة لحد ما الدفع يتعمل. | 🟡 جاهز على الفرع (الدفع يدوي)؛ لسه: الأسعار الحقيقية من المالك وبوابة الدفع وحصص المدرس (S8) |
| S4 | طلبات القبول | الطلب → مراجعة → قبول → توزيع على مجموعة (موجود في الأكاديميات، يتوصل بالتسجيل الجديد). | ⏳ |
| S5 | الجدول والكليندر | جدول المدرسة والكليندر موجودين (موديولات المدرسة)؛ الطالب بيشوف «حصص النهارده» وكل مادة بالدرس مع المعلم الذكي. | 🟡 حصص النهارده جاهزة على الفرع |
| S6 | ربط المعلم الذكي | مادة المدرسة ↔ مسار `LearnTrack` (`MaterialId`)؛ الوصول حسب الاشتراك وحدوده؛ تقدّم الطالب يظهر في ملف الطالب. | 🟡 الربط والحدود حسب الباقة جاهزين على الفرع |
| S7 | الموقع | academy.classti.com: صفحة رئيسية، الباقات، التسجيل، دخول؛ نشر منفصل زي الديمو. | 🟡 الصفحة الرئيسية والدخول جاهزين على الفرع؛ النشر محتاج الدومين |
| S8 | المدرسين البشر | المدرسين، مواعيدهم، حصص المراجعة، متابعة الطلاب، مستحقاتهم (موجود جزئيًا). | ⏳ |
| S9 | الواجبات والاختبارات | الموجود: واجبات وتسليمات (`AcademyAssignment`)، امتحانات بأسئلة ومحاولات (`AcademyExam`)، تقييمات بدرجات (`AcademyEvaluation`)، مهارات ومستويات. الجديد: واجبات واختبارات تتولد من درس المنهج (بنك أسئلة `Learn`) وتتصحح تلقائيًا، والإجابات المفتوحة يصححها الذكاء الاصطناعي ويراجعها مدرس. | 🟡 اختبار من بنك المنهج جاهز على الفرع (اختيار من متعدد وصح وخطأ بيتصححوا تلقائي، والمقالي يصححه المعلم) |
| S10 | ملف الطالب والتحليلات | ملف واحد: البيانات، الاشتراك، الحضور، الواجبات، الاختبارات، التقييمات، تقدّم الدروس والحصص الذكية، الإتقان لكل مهارة، نقاط الضعف. تحليلات للطالب وولي الأمر والإدارة (حسب المجموعة والمادة والمهارة). | ✅ على الفرع: تبويب «المعلم الذكي» في ملف الطالب، صفحة الفصل، المدرسة كلها حسب المادة، والإتقان لكل مهارة في التقرير؛ لسه: الحضور والاشتراك في نفس الملف (موجودين في تبويبات تانية) |

**محتاج من المالك:** الأسعار والباقات، بوابة الدفع، المدرسين، الشروط والخصوصية (مراجعة قانونية)، دومين academy.classti.com في الاستضافة.

## 4. External dependencies (need the owner)

| Need | Why | Status |
|---|---|---|
| Gemini API key (server) | Teaching, review, voice | Configured on app.classti.com |
| Approved curriculum files (PDF books, teacher guides, model answers) for the pilot grade | Grounding (layers 1–2) | Needed |
| Content reviewers (math teachers) | Approve extracted content, review blocked replies | Needed |
| Realtime speech provider decision (Gemini Live, Azure, or another), checked for Egyptian and Saudi Arabic | Phase 3 | To evaluate |
| Avatar provider (or the in-house 2D avatar) | Phase 9 | To decide |
| OCR provider (Azure Document Intelligence, Google Document AI, or similar) for Arabic math books | Phase 2 | To decide |
| Production deploy access (`SERVER_PASSWORD`, `PROD_APPSETTINGS_JSON`, a working runner) | Phase 12 | The production workflow needs a branch named `Development` and targets site40880: to confirm |
| Legal review: PDPL (Saudi Arabia) and Egypt's Personal Data Protection Law 151/2020, parental consent text | Phase 10 | Needed |

## 5. Execution log

| Date | Phase | What was done | Tests |
|---|---|---|---|
| 2026-12-12 | 3 (base) | Live class engine, voice in and out, guardian transcripts, parent app section | API 1,547 ✅, Flutter ✅, Playwright ✅ |
| 2026-12-12 | 1 | Deployed to app.classti.com. Start-up failed: the database came from another copy of the code (column `AppliedAt` already there). Fixed with guarded schema steps (`IdempotentSqlServerMigrationsSqlGenerator`); redeployed, API up. | API 1,548 ✅ |
| 2026-12-12 | 4 | Verification gateway + `LearnAiAudits` + `GET/POST api/LearnAdmin/ai-quality` | API 1,569 ✅ (academy 131) |
| 2026-12-12 | 4 | Gateway deployed to app.classti.com (deploy run succeeded; `ai-quality` answers 401 without a token) | live check ✅ |
| 2026-12-12 | 5 | AI whiteboard: board operations in AI replies (`write_text`, `write_math`, `draw_shape`, `plot`, `highlight`, `clear`), verified with the reply (plots recomputed point by point); `LearnLiveTurns.BoardJson`. The web class draws them on an Excalidraw board sentence by sentence with the voice; the student draws on it and selects a part to ask "explain this part"; text view for screen readers. | API 1,580 ✅ (academy 142); layout checks ✅; Playwright desktop + phone ✅ |
| 2026-12-12 | 13 (cost) | Real cost per call recorded (`LearnAiUsages`, provider token counts × `Learn:Pricing`); `ai-quality` shows cost per live hour and per student. Lower thinking for the review and listening; output limits leave room for thinking. Estimate before real data: about $1.00 per student-hour (voice 47%, replies + review 33%, listening 17%), about $0.40 with shared voice caching and low thinking. | API 1,586 ✅ (academy 148) |
| 2026-12-12 | 13 (cost) | Cost tracking merged to `main` and deployed to app.classti.com (run 48985552915 succeeded; API up, `ai-quality` answers 401 without a token). | live check ✅ |
| 2026-12-12 | 5 | Whiteboard API merged to `main` and deployed to app.classti.com (run 48982438687 succeeded; the API is up, `ai-quality` answers 401 without a token). The web front is not deployed yet. | live check ✅ |
| 2026-12-12 | 13 (cost) | Content dashboard page «جودة وتكلفة المعلم الذكي» (`/learn/admin/quality`): cost per class hour and per student, total, split by voice/teaching/listening/review, verification gateway figures, blocked replies to review with a note. Front branch only (commit 13630d6f); the web front is not deployed. | tsc + eslint ✅, Playwright mock desktop/phone ar/en ✅ (no page errors, review removes the item) |
| 2026-12-12 | 13 (cost) | Front branch merged to `main` (whiteboard + quality/cost page). Production web deploy run 48998857156 **stopped by its safety check before deleting anything**: the saved `FTP_SERVER`/`FTP_USERNAME` belong to an API site, not the dashboard (site70170). The web build ran out of Node memory on GitHub runners; fixed (6 GB heap) and the build check passes (run 48999629033). The e2e job fails because `ubuntu-latest` is now Ubuntu 26.04, which Playwright 1.56 does not support. **The web front is not deployed.** | deploy ❌ (blocked by guard), build ✅ |
| 2026-12-12 | 13 (cost) | FTP keys changed to the dashboard site; production web deploy run 49008170459 succeeded (942 files, 23.4 MB). **Not yet seen live:** school.classti.com still serves the build of 16 Nov, and site70170.siteasp.net answers 404, so the domain of the FTP site that received the files is not confirmed. | deploy ✅, live check ❓ |
| 2026-12-12 | 13 (cost) | Web front deployed to school.classti.com. The first try (clean slate) deleted the old site for 38 min and hit the 40-min limit: the dashboard was down ~18:36–19:27 UTC. Deploy changed to sync without clean slate, 2 h limit (runs 49014945906, 49022282517 succeeded). The owner set `VITE_API_BASE_URL` to gradexpro.runasp.net, so school.classti.com keeps using the old production API; the academy/AI-teacher API is on app.classti.com, so its dashboard pages need a separate front or the API there. Sign-in uses the local login (`VITE_LANDING_URL` not set). | live check ✅ (site up, no page errors) |
| 2026-12-12 | 13 (demo) | Separate demo dashboard: demo.classti.com (its own FTP keys `DEMO_FTP_*`, workflow `deploy-demo.yml`, guard refuses any other site) talking to app.classti.com. Run 49026305262 succeeded; `/demo/start` shows the demo request form, which emails a sign-in link and demo accounts (owner, admin, teacher, parent, student) for 14 days. | live check ✅ (no page errors) |
| 2026-12-12 | 3.1-A | Golden set: reference questions with teacher-approved answers (`LearnGoldenItems`), test runs (`LearnGoldenRuns`/`Results`, migration `ClasstiLearnGoldenSet`) that send each question through the live-class reply path and grade it (expected numbers + AI judge). Reports accuracy, wrong answers that reached the student, blocked, cost; drafts reported apart. Admin page `/learn/admin/golden` (add, import JSON, approve, run, report). API branch commit 6849556, front branch commit 8c4fb912; **not merged or deployed**. No real questions loaded yet: they need teachers. | API golden tests 7/7 ✅ (full suite 1,592 ✅, 1 old time-of-day test ❌ not related); tsc + eslint ✅; Playwright mock ar/en desktop/phone ✅ (run ends, accuracy 60% on demo data) |
| 2026-12-12 | 3.2-S1 | أكاديمية كلاستي = مدرسة عليها `IsClasstiAcademy` (migration `ClasstiAcademySchool`، عمود واحد). `GET/PUT api/LearnAdmin/classti-academy` (مدرسة واحدة بس، مش تجريبية)، `GET api/ClasstiAcademy` (عام: الاسم والفروع حسب الدولة وصفحة القبول المفتوحة، من غير أي معرفات داخلية). API commit 260d1f2 على فرع الشغل؛ مش منشور. | 5 اختبارات ✅؛ كل الاختبارات 1,597 ✅، 1 ❌ اختبار قديم بيعتمد على الساعة |
| 2026-12-12 | 3.2-S1/S7 | الويب: صفحة الأكاديمية العامة (`/classti-academy`، وهي الصفحة الأولى على أي رابط يبدأ بـ academy.، والدخول بيفضل على نفس الموقع) فيها زرار التقديم لكل دولة (`/apply/{slug}`)؛ وكارت في لوحة محتوى الأكاديمية لاختيار المدرسة ومتابعة فروعها وصفحات القبول. Front commit على فرع الشغل؛ مش منشور. | tsc + eslint ✅؛ Playwright وضع تجريبي ar/en كمبيوتر/موبايل ✅ (مافيش أخطاء، الاختيار بيتحفظ) |
| 2026-12-12 | 3.2-S5/S6 | «حصص النهارده»: `GET api/Learn/today` بيرجّع حصص فصل الطالب النهارده من الجدول (ومعاها الحصص المنشورة من الجدول)، وكل مادة مربوطة بمسار للمعلم الذكي (`LearnTrack.MaterialId`) جنبها الدرس اللي يذاكره دلوقتي، بنفس قاعدة الصفحة الرئيسية. بيحترم إخفاء قسم الجدول والحسابات الموقوفة. `GET api/LearnAdmin/classti-academy/subjects` لاختيار مادة المدرسة في نموذج المسار. الويب: كارت «حصص النهارده» في رئيسية الطالب، واختيار المادة في نموذج المسار. **اكتشفت مشكلة قديمة:** استعلام جدول الطالب الحالي (`api/Lessons/studentId`، وتطبيق الطالب) مابيرجّعش الحصص المنشورة من الجدول؛ اتسجلت كمهمة منفصلة. API aff935b، Front على فرع الشغل؛ مش منشور. | اختبارات اليوم 3 ✅، المواد 1 ✅؛ كل الاختبارات 1,601 ✅، 1 ❌ اختبار الساعة القديم؛ tsc + eslint ✅؛ Playwright وضع تجريبي ar/en كمبيوتر/موبايل ✅ |
| 2026-12-13 | 3.2-S9 | اختبارات وواجبات من بنك المنهج: بتمشي من خلال الاختبارات الإلكترونية في المدرسة (`AIExam`)، يعني الطالب بيحلها في التطبيق، والنتيجة بتروح لسجل الدرجات. `GET api/AIExam/learn-bank` (دروس المادة وعدد الأسئلة المعتمدة)، `GET learn-bank/questions` (الأسئلة نفسها)، `POST from-learn` (اختبار مسودة من أسئلة مختارة بالترتيب أو من دروس، بدرجة لكل سؤال ونسبة نجاح). الأسئلة المعتمدة بس، ومن مسارات المادة نفسها بس. الويب: صفحة «إضافة اختبار بواسطة بنك الأسئلة» كانت شكل بس (مواد وصفوف وأسئلة ثابتة، والخطوة الأخيرة مابتعملش حاجة)؛ دلوقتي بتجيب مواد ونظم وصفوف وفصول المدرسة الحقيقية، وأسئلة بنك المنهج (فلتر بالدرس والنوع والمستوى)، ومراجعة بالدرجات، وبتنشئ الاختبار. API dd408b6 + 8a8adf8، Front 0346d2ae على فرع الشغل؛ مش منشور. | اختبارات البنك 7 ✅؛ tsc + eslint ✅؛ Playwright ar/en بطلبات API متمثلة: الخطوات الثلاثة والطلب المبعوث صح ✅ (مش على API حقيقي) |
| 2026-12-13 | 3.2-S10 | ملف الطالب في لوحة المدرسة كان فيه الحضور والأداء والاختبارات والواجبات والرادار والرسوم؛ اتضاف تبويب «المعلم الذكي»: `GET api/LearnStudents/{id}/report` نفس تقرير ولي الأمر (النشاط، المواد، الإتقان، الدروس المتعثرة، الحصص الحية) لموظفي ومعلمي فرع الطالب بس، من غير نصايح ولي الأمر ومن غير نص كلام الحصص. وصفحة جديدة «المعلم الذكي في الفصول» (`/lms/ai-teacher`، `GET api/LearnStudents/classroom/{id}`): مين بدأ، النشاط، الإتقان، الدقة، كل طالب (الأضعف الأول) والدروس الأصعب على الفصل. عرض التقرير بقى مكوّن مشترك بين بوابة ولي الأمر وملف الطالب. API 1c60220، Front ee5a1337 على فرع الشغل؛ مش منشور. | كل الاختبارات 1,611 ✅ (منهم تقرير المدرسة والفصل)؛ tsc + eslint ✅؛ Playwright وضع تجريبي: صفحة الفصل ar/en كمبيوتر/موبايل ✅، تبويب ملف الطالب ✅ (من غير زرار نص الحصة)، تقرير ولي الأمر بعد التعديل ✅ |
| 2026-12-13 | نشر | بموافقة المالك («انشر»): main في الـAPI اتقدّم لـ 1c60220 (فيه S1 و S5/S6 و S9 و S10 والأسئلة المرجعية، ومايجريشنز `ClasstiLearnGoldenSet` و `ClasstiAcademySchool`) واتنشر على app.classti.com (run 49084956920)؛ والويب اتقدّم لـ ee5a1337 واتنشر على demo.classti.com (run 49084958630). | الاتنين ✅؛ فحص حي: `ai-quality` بيرد 401 من غير دخول ✅، `api/ClasstiAcademy` بيرد 200 (`data: null` لأن لسه مفيش مدرسة متحددة) ✅، demo.classti.com 200 ✅ |
| 2026-12-13 | 3.2-S3 | الباقات والاشتراكات (`LearnPlans`, `LearnSubscriptions`، migration `ClasstiLearnPlans`، جداول جديدة بس). الباقة: سعر شهري، رسائل المعلم الذكي في اليوم، حصص حية في اليوم، حصص مدرس في الشهر، مميزات، دولة، باقة افتراضية لكل دولة. الحدود بتطبّق على طلاب مدرسة أكاديمية كلاستي بس، وبس لما تتعمل باقات؛ قبلها مفيش أي تغيير، وطلاب المدارس التانية مايتأثروش أبدًا. طالب الأكاديمية من غير اشتراك بياخد الباقة الافتراضية؛ لو مفيش افتراضية بيتطلب منه يشترك. الحد = الأقل من حد الباقة وحد الخادم. ولي الأمر بيطلب باقة (بتستنى الدفع، والمجانية بتتفعّل لوحدها، والطلب الجديد بيلغي القديم)؛ فريق كلاستي بيفعّل برقم الإيصال (التجديد بيبدأ بعد ما الحالي يخلص) أو يلغي أو يضيف اشتراك لطالب. الويب: صفحة «الباقات» في لوحة الأكاديمية، كارت الباقة في تقرير الأكاديمية لولي الأمر، كارت «باقتك» واستهلاك النهارده في /learn، والباقات في صفحة الأكاديمية العامة. **مفيش دفع أونلاين**: محتاج بوابة دفع وأسعار من المالك. API 444b625، Front a9f2c0bc على فرع الشغل؛ مش منشور. | كل الاختبارات 1,615 ✅ (منهم 4 للباقات)؛ tsc + eslint ✅؛ Playwright وضع تجريبي ar/en: التفعيل والإضافة وحفظ باقة في صفحة الإدارة ✅، طلب ولي الأمر ✅، كارت /learn ✅، الصفحة العامة ✅؛ مش متجرب على API حقيقي |
| 2026-12-13 | 3.1-B/C | المهارات والأخطاء المتكررة واختبار تحديد المستوى وبوابة الإتقان. المهارة = `SkillTag` بتاع السؤال؛ الإتقان لكل مهارة من محاولات الطالب. «غلط متكرر» = غلطتين أو أكتر في آخر 5 إجابات في المهارة، إلا لو آخر إجابتين صح. المعلم الذكي في الحصة الحية بيعرف الأخطاء المتكررة للطالب في الدرس ده. اختبار تحديد المستوى لكل مسار (سؤالين بيتصححوا لوحدهم من كل درس منشور، 30 بالكتير): الدرس اللي الطالب يجاوبه صح بيتحسب مكتمل وبيدخل جدول المراجعة، والدروس اللي بدأها مابتتلمسش. بوابة إتقان اختيارية لكل مسار (`MasteryGatePercent`، migration `ClasstiLearnMasteryGate`): الدرس بيتقفل لحد ما الدرس اللي قبله يوصل للنسبة، والحصة الحية بترفض الدرس المقفول. تقرير ولي الأمر والمدرسة فيه المهارات (أضعف 8) ونصيحة لولي الأمر عن الغلط المتكرر. API aaf8719، Front 81c70ba5 على فرع الشغل؛ مش منشور. | كل الاختبارات 1,620 ✅ (منهم 5 جديدة)؛ tsc + eslint ✅؛ Playwright وضع تجريبي ar/en كمبيوتر/موبايل: القفل، الاختبار ونتيجته، المهارات في التقرير، خانة البوابة في نموذج المسار ✅ |
| 2026-12-13 | 3.2-S10 | المدرسة كلها حسب المادة: `GET api/LearnStudents/school?days=30` (7–90 يوم؛ السوبر أدمن يبعت `branchId`): لكل مادة الطلاب والنشطين والإتقان والدقة والمحتاجين دعم (أقل من 60%) وإتقان كل فصل فيها والمهارات اللي فيها غلط متكرر. بيظهر في صفحة «المعلم الذكي في الفصول» لما مايكونش فيه فصل متختار، وكل فصل بيودّي لصفحته. أرقام بس، من غير كلام. API bd17141، Front 4dd16b48 على فرع الشغل؛ مش منشور. | كل الاختبارات 1,621 ✅؛ tsc + eslint ✅؛ Playwright وضع تجريبي ar/en كمبيوتر/موبايل ✅ (مافيش أخطاء ولا عرض زيادة، رابط الفصل شغال) |
| 2026-12-13 | 3.1-G | الشارات وتقرير الأسبوع: 13 شارة بتتحسب من اللي الطالب عمله (أول درس، 10/50 درس، إتقان، 100/500 إجابة، أيام متتالية 3/7/30، حصص حية، مادة كاملة) من غير جدول جديد، `GET api/Learn/badges`. تقرير ولي الأمر فيه «الأسبوع ده مقابل اللي قبله» والشارات ونصيحة لو أيام المذاكرة قلّت. ملخص أسبوعي لولي الأمر كإشعار داخل التطبيق كل جمعة 14:00 UTC (مصدر الإشعار 90)، مرة واحدة في الأسبوع لكل طفل، بيحترم إلغاء ولي الأمر للملخصات وإخفاء الأكاديمية. الويب: كارت الشارات في /learn، والمقارنة والشارات في التقرير؛ وتطبيق ولي الأمر نفس الحاجة. **واتساب لسه**: محتاج حساب واتساب بيزنس. API b07c892 + ac69ccb، Front 38cc9f24، التطبيق ccb12b4 على فرع الشغل؛ مش منشور. | كل الاختبارات 1,624 ✅ (3 جديدة)؛ tsc + eslint ✅؛ Playwright ar/en كمبيوتر/موبايل ✅؛ `flutter test` 10/10 ✅، `flutter analyze` مفيش مشاكل |
| 2026-12-13 | 3.1-I | سهولة الوصول: خيار «قراءة مريحة» (خط أكبر ×1.15، مسافات أوسع بين السطور والكلمات) وخيار «توفير البيانات» (الفيديو مايتحمّلش لوحده ومن غير صورة، والحصة الحية تبدأ صامتة والسبورة نص)، الاتنين في صفحة الإعدادات ومتخزنين على الجهاز. التعليق المكتوب لصوت المعلم كان موجود قبل كده. Front 7bb38af9 على فرع الشغل؛ مش منشور. **مش معمول:** قياس Lighthouse على شبكة 3G، وتطبيق موبايل للطالب. | tsc + eslint ✅؛ Playwright: الخط 15→17px والمسافات اتطبقت، الفيديو preload none من غير صورة، الحصة الحية صامتة والسبورة نص ✅ |
| 2026-12-13 | 3.1-D | «صوّر حلّك»: `POST api/Learn/photo-check` صورة JPEG/PNG/WebP لحد 4 ميجا، لسؤال من الدرس أو مسألة مكتوبة. نموذج الرؤية بيقرا الخطوات؛ الإجابة النهائية بتتصحح بمفتاح الإجابة لو موجود، والخطوات اللي اتقال إنها صح بتتراجع حسابياً (`WrongEqualities`)، وفلتر أمان الأطفال شغال. **الصورة مابتتخزنش**؛ بتتحسب رسالة واحدة من حد المعلم الذكي، ومابتغيرش الإتقان، وتكلفتها بتتسجل (نوع photo). الويب: كارت «صوّر حلّك» في صفحة الدرس (الكاميرا على الموبايل، والصورة بتتصغّر لـ1600px قبل الإرسال). API cfd8d35، Front 96d4167a + 64cf7c9e على فرع الشغل؛ مش منشور. | كل الاختبارات 1,626 ✅ (2 جديدة: خطوة غلط بتتلقط، والمفتاح بيغلب رأي النموذج)؛ tsc + eslint ✅؛ Playwright وضع تجريبي ar/en ✅؛ **مش متجرب على صور حقيقية بنموذج حقيقي** |
| 2026-12-13 | 3.1-E | الاستعداد للامتحان: امتحان تجريبي بوقت من بنك أسئلة المسار (`LearnMockExams`، migration `ClasstiLearnMockExams`، جدول جديد بس): 10–60 سؤال موزعين على الدروس، دقيقة ونص للسؤال افتراضياً، الامتحان اللي ماخلصش بيكمل، ومهلة دقيقتين بعد الوقت وبعدها بيتعلّم «متأخر». النتيجة لكل درس ومراجعة الأسئلة الغلط بالإجابة الصح؛ مابتغيرش الإتقان. الدرجة المتوقعة: من آخر 3 امتحانات (ومعاها تمارين آخر 30 يوم لو الإجابات أقل من 10)، مدى ثقة 95% و±5 على الأقل، ونسبة الدروس المغطاة؛ مفيش تقدير تحت 10 إجابات، والصفحة بتقول إنه تقدير مش وعد. خطة مذاكرة يوم بيوم لميعاد الامتحان (مراجعة كل تالت يوم، وامتحان تجريبي في الأيام الأخيرة، وتنبيه لو الوقت ضيق). الويب: صفحة `/learn/tracks/:id/exam` (عداد وتسليم تلقائي عند الصفر). **مش معمول:** شكل الامتحانات الرسمية (ثانوية عامة، قدرات، تحصيلي) لأنه محتاج المواصفات الرسمية. API 5638f56 + c814f4d، Front 9cc49be1 على فرع الشغل؛ مش منشور. | كل الاختبارات 1,628 ✅ (2 جديدة)، واختبارات Learn 75 ✅ بعد آخر تعديل؛ tsc + eslint ✅؛ Playwright وضع تجريبي ar/en كمبيوتر/موبايل: العداد، التسليم، النتيجة، الخطة، حفظ الميعاد ✅، مفيش عرض زيادة ولا أخطاء |
| 2026-12-13 | 3.1-F | تكليفات الفصل: المدرس أو موظف المدرسة (فرع الفصل بس) بيكلّف الفصل بدروس من الأكاديمية لحد نسبة إتقان، أو بامتحان تجريبي لحد درجة، بميعاد تسليم وملاحظة (`LearnAssignments`، migration `ClasstiLearnAssignments`، جدول جديد بس). بيشوف مين ما بدأش ومين بدأ ومين خلّص، وكل طالب لوحده، وبيسحب التكليف. الطالب بيشوف «تكليفات المدرس» في /learn برابط للدرس الجاي أو الامتحان. التقدم بيتقرا من تقدم الطالب وامتحاناته، مفيش نسخ. الويب: قسم «تكليفات الفصل» في صفحة «المعلم الذكي في الفصول». **مش معمول:** ترخيص المدرسة (مقاعد ومدة)، لأنه محتاج أسعار. API 0dba02e، Front 44e473d3 على فرع الشغل؛ مش منشور. | كل الاختبارات 1,629 ✅ (1 جديد: الصلاحيات، الدروس المسودة، الحالات، الامتحان، السحب)؛ tsc + eslint ✅؛ Playwright وضع تجريبي ar/en كمبيوتر/موبايل: إنشاء وسحب ونتايج الطلاب وكارت الطالب ✅ |
| 2026-12-13 | 3.1-H | الخصوصية: ولي الأمر بينزّل كل بيانات طفله في الأكاديمية (`GET api/LearnChildren/{id}/data-export`) أو يمسحها (`POST data-delete` بتأكيد): التقدم والإجابات والمحادثات والحصص والامتحانات والملف بتتمسح نهائي؛ سجلات الجودة والتكلفة بتفضل من غير كلام الطفل ولا هويته؛ بيانات المدرسة والاشتراك بتفضل. مهمة يومية بتمسح محادثات المعلم الذكي ونص الحصص الحية بعد `Learn:ConversationRetentionDays` (365) وكلام الطالب في سجلات الجودة بعد `Learn:AuditTextRetentionDays` (180)؛ 0 = مفيش مسح. الويب: كارت «بيانات طفلك في الأكاديمية» في تقرير الأكاديمية لولي الأمر. **مش معمول:** موافقة ولي الأمر قبل البداية، ومجموعة اختبارات حقن الأوامر، واختبار الحمل، والمراجعة القانونية للمدد (قانون 151/2020 المصري ونظام حماية البيانات السعودي)، وزرار المسح في تطبيق ولي الأمر. API bcf84dc، Front b7b36547 على فرع الشغل؛ مش منشور. | كل الاختبارات 1,631 ✅ (2 جديدة)؛ tsc + eslint ✅؛ Playwright وضع تجريبي ar/en كمبيوتر/موبايل: التنزيل، زرار المسح مقفول لحد التأكيد، رسالة المسح ✅ |

## 6. Known issues

- The automatic API deploy on push to `main` fails: the `FTP_*` secrets are missing. The test-site deploy
  (`deploy-test.yml`, runner `github`) is the one that works.
- The self-hosted Windows runner `classti` is offline. The deploy, log and inspection workflows have a `runner: github` option.
- The live class is turn-based. Its latency is the AI reply time plus the review time; the review roughly doubles
  the AI cost per reply. `Learn:LiveIndependentReview` can be turned off, which leaves only the deterministic checks.
