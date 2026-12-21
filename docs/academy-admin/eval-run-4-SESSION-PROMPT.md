# رسالة بداية الجلسة الجديدة — التشغيل التقييمي الرابع

> انسخ كل اللي تحت الخط ده كرسالة أولى في جلسة جديدة على بيئة **education**، بنفس الريبوهات (education و classti-api).

---

رد عليّ بالعامية المصرية.

## المهمة
شغّل **تشغيلًا تقييميًا واحدًا فقط** (موافقتي الصريحة عليه هنا) للموديل الحالي على 30 سؤال الكسور × 3 محاولات، بسقف `maxCostUsd = 10` (يتوقف تلقائيًا عند +10%)، في بيئة محلية معزولة، ثم أكمل التقرير.

## القواعد (ملزمة)
- اشتغل على الفرع `claude/exciting-euler-62at3a` في الريبوهين، ولا ترفع لأي فرع غيره. ممنوع main وممنوع النشر وممنوع PR.
- ممنوع أي اتصال بـ demo.classti.com أو بيانات إنتاج أو طلاب حقيقيين. قاعدة البيانات SQL Server محلية في حاوية فقط.
- ممنوع تطلب مني أي مفتاح في الشات. المفتاح محفوظ كـ Network secret على `generativelanguage.googleapis.com` في الـheader `x-goog-api-key`، والـproxy يضيفه وحده.
- ممنوع ادعاء دقة 100%، والنتيجة "مبدئية" لأن الأسئلة مسودات لم يراجعها متخصص.
- ما تكتبش اسم/رقم الموديل في الكود أو رسائل الـcommit.
- ممنوع أي تشغيل ثاني من غير موافقة جديدة مني.

## الخطوات
1. **فحص الطبقة أولًا (قبل أي بناء):** استدعاء واحد صغير جدًا:
   ```bash
   curl -s -X POST "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent" -H "Content-Type: application/json" -d '{"contents":[{"parts":[{"text":"ok"}]}],"generationConfig":{"maxOutputTokens":1}}'
   ```
   - لو 429 وفيه `FreeTier`: **وقّف** وقولّي إن المفتاح لسه على الطبقة المجانية. ما تبنيش ولا تشغّل.
   - لو 503 (high demand): جرّب كل دقيقتين لحد 40 دقيقة، والـ503 ما بيتحسبش فلوس.
   - لو 200: كمّل.
2. **البيئة المحلية:**
   - شغّل `dockerd` في الخلفية، وبعدين حاوية `mcr.microsoft.com/mssql/server:2022-latest` باسم `classti-evalsql` على `--network host`، بكلمة سر عشوائية تتحفظ في ملف `chmod 600` في الـscratchpad (مش في الريبو).
   - اعمل قاعدة `ClasstiEval` وطبّق الترحيلات:
     `dotnet ef database update -p GradeX.Infrastrucure -s GradeX` (من classti-api، ومحتاج `JwtSettings__Key` بطول ≥ 32 حرف و`ConnectionStrings__GradeXDb`). لو dotnet مش متثبت، ثبّت .NET 9 SDK في `~/.dotnet` و`dotnet-ef`.
   - شغّل الـAPI على `http://localhost:5080` بالمتغيرات:
     `ASPNETCORE_ENVIRONMENT=Development`، `ConnectionStrings__GradeXDb` للقاعدة المحلية، `JwtSettings__Key=local-eval-only-key-0123456789abcdefghij`، `Learn__SeedAcademyCatalog=true`، `Learn__SeedModelLesson=true`، `Learn__SimulatedPayments=true`، و`GeminiSettings__ApiKey=placeholder-replaced-by-proxy` (قيمة وهمية؛ الـproxy يبدلها).
   - اعمل JWT محلي HS256 بنفس المفتاح: `iss=GradeXSystem`، `aud=GradeXUsers`، وفيه `sub` و`http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier` = Id المستخدم `superadmin` من جدول AspNetUsers (بيتعمل بالـseed بـId عشوائي)، و`http://schemas.microsoft.com/ws/2008/06/identity/claims/role` = `SuperAdmin`. احفظه في ملف `chmod 600` في الـscratchpad.
   - تأكد: `GET /api/LearnAdmin/academy/me` يرجع دور Owner.
3. **التجهيز (على `http://localhost:5080/api/LearnAdmin`):**
   - `POST golden/import` بمحتوى `education/docs/tests/golden-fractions-30.json` ← لازم يرجع 30.
   - `POST academy/budgets` بـ `{"period":"Day","provider":"gemini","limitUsd":10,"alertPercent":80,"block":true,"enabled":true,"reason":"Approved eval run 4: daily blocking cap"}`.
4. **التشغيل الوحيد:**
   - `POST golden/runs` بـ `{"includeDrafts":true,"attempts":3,"maxCostUsd":10}` ← Total = 90.
   - كرّر `POST golden/runs/{id}/next` (كل نداء يعالج لحد 3 أسئلة، وفيه مهلة ثانيتين بين الأسئلة) لحد ما الحالة تبقى مش `Running`. شغّل الحلقة في الخلفية وتابعها.
   - قواعد التوقف في الكود: budget (السقف + 10%)، provider (3 أخطاء مزوّد ورا بعض)، quality (أكتر من 30% غلط من أول 10 إجابات اتصححت)، manual.
5. **التقرير:** كمّل `education/docs/academy-admin/eval-run-1-REPORT-AR.md` بقسم "التشغيل الرابع" فيه:
   - الدقة لكل محاولة وإجمالي، ونسبة الغلط اللي ظهر للطالب، والمحجوب، وأخطاء المزوّد، والتكلفة المحسوبة، وزمن الإجابة، وعينات ردود (من غير أي بيانات أطفال)، وأي كشف للحل.
   - اكتب بوضوح إنها **مبدئية** ومش ادعاء دقة عام.
   - اعمل commit وpush على الفرع، وفي آخر رسالة الـcommit:
     ```
     Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
     ```
6. **التنظيف:** وقّف الـAPI والحاوية و`dockerd` (العمليات اللي انت شغلتها بس)، وامسح ملف كلمة السر والتوكن.
7. ابعتلي ملخص بالعربي: الأرقام، والتكلفة، وأي مشكلة، واسألني عن الخطوة الجاية.

## خلفية مفيدة
- التشغيلات 1–3 وقفت بسبب جوجل: الأول (2026-12-20) بـ429/503، والتاني والتالت (2026-12-21) لأن المفتاح كان على الطبقة المجانية (20 طلب/يوم). المفتاح الجديد المفروض يكون من مشروع **Tier 1**.
- الاسم المضبوط بيتحول عند جوجل إلى `gemini-3.6-flash`: ‎$0.75 مدخل / $3.75 مخرج لكل مليون حتى 2026-12-31. الحساب داخل التشغيل بيستخدم أسعار تقدير متحفظة (1.50 / 9.00)، فالتكلفة المعروضة أعلى من الفعلية. أسوأ حالة ≈ $9.72.
- طلب الموافقة: `docs/academy-admin/eval-run-APPROVAL-REQUEST.md`.
