# خطوات تشغيل الدخول بحساب Google وMicrosoft

الخاصية مبنية ومقفولة. السيرفر (classti-api) على فرع `claude/exciting-euler-62at3a`، وصفحة الدخول (classti-front) على نفس الفرع.
بتشتغل لما تعمل 3 حاجات: مفتاح Google، وتطبيق Microsoft، وإعدادات السيرفر.

> **ملحوظة:** الـ Client ID مش سر، بيظهر في المتصفح عادي. ومع كده بيتحط في إعدادات السيرفر مش في الكود.
> **مش هنحتاج أي Client Secret،** فما تعملش واحد ولا تبعته في أي شات.

---

## 1) Google

1. افتح **console.cloud.google.com** واختار مشروع كلاستي، أو اعمل مشروع جديد.
2. من **Google Auth Platform**، اللي كانت اسمها "OAuth consent screen":
   - **Branding:** اكتب اسم التطبيق "Classti"، وإيميل الدعم، واللوجو.
   - **Branding:** ضيف الدومين `classti.com` في Authorized domains.
   - **Audience:** اختار **External**، وبعدين **Publish app** عشان أي حد يقدر يدخل مش المختبرين بس.
   - **Data access:** كفاية الصلاحيات الأساسية `openid` و`email` و`profile`.
3. من **Clients** اضغط **Create client**، واختار النوع **Web application**:
   - **Authorized JavaScript origins:** حط عناوين الموقع اللي هيظهر فيها الزرار:
     - `https://school.classti.com`
     - `https://demo.classti.com`
     - أي دومين مدرسة خاص لو هيظهر عليه الزرار
     - `http://localhost:5173` للتجربة على الجهاز (اختياري)
   - **Authorized redirect URIs:** سيبها فاضية. زرار Google بيفتح نافذة صغيرة (popup) ومش محتاج عنوان رجوع.
   - اضغط Create وانسخ الـ **Client ID**، وشكله `xxxxxxxx.apps.googleusercontent.com`.
   - ده هو `Sso:Google:ClientId`، والسيرفر بيستخدمه للموقع ولتطبيق ولي الأمر الاتنين.
4. **لتطبيق ولي الأمر (gradex_parent_app_ai)، وده لما ننشر التطبيق:**
   - **Android:** اعمل Client جديد نوعه **Android**:
     - package `com.classti.student`
     - بصمة SHA-1 لشهادة التوقيع، من Play Console: App integrity
   - **iOS:** اعمل Client نوعه **iOS**:
     - bundle `com.classti.student`
     - الـ Client ID بتاعه بيتحط في التطبيق وقت البناء في `SSO_GOOGLE_IOS_CLIENT_ID`

## 2) Microsoft (Entra)

1. افتح **entra.microsoft.com**، وبعدين **App registrations**، واضغط **New registration**:
   - **Name:** Classti.
   - **Supported account types:** اختار *Accounts in any organizational directory and personal Microsoft accounts*، عشان حسابات المدارس والحسابات الشخصية الاتنين يدخلوا.
   - اضغط Register وانسخ **Application (client) ID**. ده هو `Sso:Microsoft:ClientId`.
2. من **Authentication** اضغط **Add a platform**، واختار **Web**:
   - **Redirect URIs:**
     - `https://school.classti.com/auth/sso-callback`
     - `https://demo.classti.com/auth/sso-callback`
     - `http://localhost:5173/auth/sso-callback` (اختياري)
   - علّم على **ID tokens (used for implicit and hybrid flows)** واحفظ.
3. **لتطبيق ولي الأمر:** في نفس الصفحة اضغط **Add a platform**، واختار **Mobile and desktop applications**:
   - ضيف redirect URI مخصص: `com.classti.student://oauth/microsoft`
4. من **Token configuration** اضغط **Add optional claim**، واختار نوع **ID**:
   - **email:** ضروري.
   - **xms_edov:** ده بيقول إن صاحب الدومين متأكد من الإيميل. من غيره، حسابات Microsoft الخاصة بالمدارس والشركات هترفض برسالة "الإيميل مش متأكَّد". الحسابات الشخصية (outlook وhotmail) شغالة من غيره.
   - لو ظهر سؤال عن صلاحية email في Microsoft Graph، وافق عليه.
5. **مش محتاج Client secret.**

## 3) إعدادات السيرفر (classti-api)

دي بتتحط في إعدادات السيرفر اللي عليه الـ API، زي متغيرات البيئة أو `appsettings.Production.json`. **ما تتحطش في الكود.**

```
Sso__Enabled=true
Sso__Google__ClientId=<Client ID بتاع Google من الخطوة 1>
Sso__Microsoft__ClientId=<Application (client) ID من الخطوة 2>
```

اختياري:
- `Sso__Microsoft__AllowedTenants__0=<tenant id>` لو عايز تقصر Microsoft على مدارس معينة. لو سبتها فاضية، أي مؤسسة وأي حساب شخصي يقدر يدخل.
- `Sso__MaxTokenAgeMinutes=10`، وده الافتراضي.

لو مزوّد واحد بس اتظبط، زراره بس هو اللي هيظهر.
ولو `Sso__Enabled=false`، الزراير بتختفي والـ API بيرفض بالكود `SSO_NOT_AVAILABLE`.

السيرفر لازم يقدر يوصل للعناوين دي عشان يجيب مفاتيح التحقق:
- `www.googleapis.com`
- `login.microsoftonline.com`

## 4) ترتيب التجربة

1. شغّل الخاصية الأول على بيئة اختبار، مش على demo ولا الإنتاج.
2. جرّب بحساب موجود عندك، إيميله هو نفس إيميل Google أو Microsoft بالظبط.
3. اللي المفروض يحصل في كل حالة:
   - **إيميل مالوش حساب:** الرسالة "مفيش حساب كلاستي بالإيميل ده". مفيش حساب بيتعمل.
   - **حساب عليه تحقق بخطوتين:** المستخدم بيتطلب منه يدخل بكلمة المرور. التحقق مش بيتعدّى.
   - **حساب ليه دورين:** بيظهر اختيار "لوحة المدرسة" أو "ولي الأمر".
4. أول دخول ناجح بيربط الحساب بالمزوّد. المرة الجاية بيدخل بالربط ده حتى لو الإيميل اتغير.

## 5) اللي لسه ما اتجربش

- الدخول الحقيقي عن طريق Google وMicrosoft ما اتجربش، لأن مفيش مفاتيح لسه.
- اللي اتجرب:
  - **السيرفر:** 6 اختبارات للخاصية دي، و1698 اختبار في المجموع، كلها عدّت.
  - **صفحة الدخول:** اتجربت في متصفح بردود تجريبية مكان Google وMicrosoft. الحالات: زرار Microsoft، واختيار الدور، والدخول لصفحة `/parent`، واختفاء الزراير لما الخاصية مقفولة.
- **النشر على demo أو الإنتاج محتاج موافقتك.**
