# خط إنتاج فيديوهات أكاديمية كلاستي · Classti Academy video pipeline

يحوّل **سيناريو الحصة** (JSON يولّده الذكاء الاصطناعي في الباك إند) إلى **فيديو شرح احترافي**:
- عربي من اليمين لليسار، والمعادلات بتطلع خطوة بخطوة
- رسوم بيانية متحركة واختبار سريع فيه عدّاد تفكير
- تعليق صوتي باللهجة المصرية أو السعودية أو الفصحى
- ترجمة WebVTT، وصورة غلاف

The same pipeline in English: a `LessonScript` JSON goes in, and the pipeline produces `lesson.mp4` (1920×1080, H.264, 30 fps), `poster.png` and `captions.vtt`.

The script format and the worker endpoints are defined in [`../docs/LEARN_API.md`](../docs/LEARN_API.md).

---

## العربية

### التشغيل
```bash
cd video-pipeline
npm install
cp .env.example .env          # اختياري: مفاتيح الصوت والتخزين
npm test                      # اختبارات الوحدة
npm run render -- --script samples/eg-sec1-math-quadratic.json --out out/
```
النتيجة في `out/` ثلاث ملفات:
- `lesson.mp4`
- `poster.png`
- `captions.vtt`

أوامر تانية:
| الأمر | الوظيفة |
|---|---|
| `npm run render -- --script <file> --scale 0.6667` | معاينة أسرع بدقة 720p |
| `npm run stills -- --script <file>` | صورة لكل مشهد، لمراجعة التصميم بسرعة من غير ما نرندر فيديو |
| `npm run studio` | Remotion Studio لتعديل التصميم بشكل حي |
| `npm run worker` | عامل الرندر: بيسحب الفيديوهات الجاهزة من كلاستي، ويرندرها، ويرفعها، ويبلّغ النتيجة |
| `npm run worker -- --once` | يرندر فيديو واحد ويقف (مناسب لـ cron أو لوظيفة سحابية) |

### الصوت (TTS)
| المزوّد | المتغيرات | ملاحظات |
|---|---|---|
| **ElevenLabs** | `ELEVENLABS_API_KEY` و`ELEVENLABS_VOICE_EGYPTIAN` و`_SAUDI` و`_MSA` | أطبع صوت عربي، والشرط إنك تختار صوت مصري أو سعودي من مكتبة الأصوات |
| **Azure Speech** | `AZURE_SPEECH_KEY` و`AZURE_SPEECH_REGION` | أصوات جاهزة: `ar-EG-SalmaNeural` (مصري) و`ar-SA-ZariyahNeural` (سعودي). أرخص وثابت |
| **Silent** | – | من غير صوت. مدة المشهد بتتقدّر من عدد الكلمات، والترجمة بتظهر على الشاشة. مناسب للمعاينة |

لو `TTS_PROVIDER` فاضي، النظام بيختار أول مزوّد مفتاحه موجود، ولو مفيش مفاتيح بيشتغل Silent.

### المدرس الافتراضي (Avatar)
فيه واجهة `AvatarProvider` ومعاها نسخة مبدئية (stub) لـ HeyGen في `src/avatar/index.ts`، ومكتوب فيها خطوات الربط. الخطة إن الأفاتار يظهر في **المقدمة والخاتمة بس**، لأنه أغلى بكتير من الصوت.

### التخزين
- `STORAGE=local`: نسخ لفولدر بيخدمه سيرفر ويب.
- `STORAGE=s3`: أي خدمة متوافقة مع S3، زي AWS S3 أو Cloudflare R2 أو MinIO. وتحط قدامها CDN عن طريق `S3_PUBLIC_BASE_URL`.

### صيغة النص على الشاشة
- أي نص في المشاهد يقدر يحتوي على رياضيات بين `$...$`، زي `الجذران هما $x=2$ و $x=3$`. الرياضيات بتترسم بـ KaTeX من الشمال لليمين جوه النص العربي.
- `\frac` بيتكبّر تلقائياً عشان يبقى مقروء في الفيديو.
- حقل `math` في `steps` و`example` كله رياضيات.

### التكلفة والأداء (قياسات فعلية)
- الحصة التجريبية: 11 مشهد، 559 كلمة، حوالي 2,900 حرف تعليق صوتي.
- تكلفة الصوت بتتحسب بعدد الحروف. يعني الحصة دي حوالي 3 آلاف حرف، وتراجع سعر المزوّد الحالي على أساس الرقم ده.
- الرندر على 4 أنوية CPU استغرق حوالي 4.7 دقيقة لفيديو مدته 4.3 دقيقة بدقة 960×540. دقة 1080p أبطأ (التفاصيل في تقرير العينة).
- للإنتاج الكبير: شغّل كذا عامل بالتوازي، أو استخدم Remotion Lambda.

---

## English

### Quick start
```bash
npm install && npm test
npm run render -- --script samples/eg-sec1-math-quadratic.json --out out/
```

### Architecture
```
samples/*.json, or a job from api/LearnRender/claim
  └─ validate (src/validate.ts)
     └─ TTS per scene (src/tts: ElevenLabs | Azure | Silent)
        └─ timeline + WebVTT (src/timeline.ts)
           └─ Remotion composition "Lesson" (remotion/)
              └─ lesson.mp4 + poster.png + captions.vtt
                 └─ storage (src/storage: local | S3)
                    └─ POST api/LearnRender/{id}/complete
```

### Scenes
| Type | What it shows |
|---|---|
| `title` | chips, title and subtitle |
| `objectives` | numbered list |
| `explain` | bullets plus a highlight box |
| `steps` | maths revealed step by step, in sync with the narration |
| `example` | problem, then steps, then the answer |
| `graph` | function plotted with a safe expression parser (no `eval`), with animated key points |
| `quiz` | options, a countdown, then the correct option revealed with its explanation |
| `summary` | checklist |

The chrome shows the lesson title, the scene counter, a segmented progress bar and burned-in subtitles.

### Environment
See `.env.example`.
- **Worker:** `LEARN_API_URL` and `LEARN_RENDER_SECRET` (sent in the `X-Learn-Render-Secret` header).
- **Browser:** Chrome Headless Shell from `BROWSER_EXECUTABLE`, or `/opt/pw-browsers/...` when present, or Remotion's own download.
- **Audio durations:** read with `ffprobe` from `PATH` or `FFPROBE_PATH`.

### Worker contract
1. `POST /api/LearnRender/claim` returns a `{ videoId, lessonId, dialect, script }` job, or `data: null` when the queue is empty.
2. The worker renders the video and uploads it to `<S3_PREFIX>/<lessonId>/<videoId>/`.
3. On success it calls `POST /api/LearnRender/{videoId}/complete` with `{ videoUrl, posterUrl, captionsUrl, durationSeconds }`.
4. On error it calls `POST /api/LearnRender/{videoId}/fail` with `{ error }`.

The response envelope is unwrapped whether or not the Ardalis.Result layer is present.

### Known limitations
- **Avatar:** HeyGen is a stub (interface plus documented integration steps).
- **TTS:** the ElevenLabs and Azure providers are implemented, but they were not exercised against the live services from this environment, because no keys were available.
- **Narration style:** numbers and symbols in `narration` must be written the way they are spoken. The AI script prompt in the backend must ask for this.
