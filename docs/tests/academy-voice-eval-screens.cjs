const { chromium } = require('playwright');
const OUT = '/home/user/education/docs/academy-admin/screens';
const base = 'http://localhost:5199';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'demo-admin', role: 'SuperAdmin', exp: 4102444800 })}.x`;
const user = { id: 'demo-admin', name: 'Demo admin', email: 'demo@example.com', role: 'super-admin', backendRole: 'SuperAdmin', isAuthenticated: true, permissions: [], schoolId: null, schoolBrancheId: null, schoolBranchId: null };
const init = (lang) => `localStorage.setItem('rememberMe','true');localStorage.setItem('authToken',${JSON.stringify(token)});localStorage.setItem('refreshToken','x');localStorage.setItem('userData',${JSON.stringify(JSON.stringify(user))});localStorage.setItem('gradex-language','${lang}');`;
const results = [];
const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${x ? ' — ' + x : ''}`);
(async () => {
  const browser = await chromium.launch();
  for (const lang of ['ar', 'en']) {
    for (const width of [1440, 375]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript(init(lang));
      await page.goto(`${base}/learn/admin/academy/content`, { waitUntil: 'networkidle' });
      await page.getByTestId('voice-track').waitFor();
      const opts = await page.getByTestId('voice-track').locator('option').count();
      await page.getByTestId('voice-track').selectOption({ index: 1 });
      await page.waitForTimeout(500);
      await page.getByTestId('voice-lesson').selectOption({ index: 1 });
      await page.getByTestId('voice-plan').waitFor();
      const planText = await page.getByTestId('voice-plan').innerText();
      if (width === 1440 && lang === 'ar') {
        check('voice: tracks listed', opts > 1);
        check('voice: unmeasured cost shown, not zero', /غير مقاسة/.test(planText));
        await page.getByTestId('voice-build').click();
        await page.getByRole('dialog').locator('textarea').last().fill('تسجيل الدرس المعتمد');
        await page.getByTestId('reason-confirm').click();
        await page.getByTestId('voice-error').waitFor();
        check('voice: build refused while the voice service is off', (await page.getByTestId('voice-error').innerText()).includes('مقفولة'));
      }
      const sw = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`content ${lang} ${width} no overflow`, sw <= 1, String(sw));
      await page.getByTestId('voice-plan').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${OUT}/content-voice-${lang}-${width}.png`, fullPage: false });
      await page.goto(`${base}/learn/admin/golden`, { waitUntil: 'networkidle' });
      await page.getByTestId('golden-estimate').waitFor();
      await page.getByTestId('golden-attempts').selectOption('3');
      await page.getByTestId('golden-max-cost').fill('5.67');
      await page.getByTestId('golden-estimate').click();
      await page.getByTestId('golden-estimate-result').waitFor();
      const est = await page.getByTestId('golden-estimate-result').innerText();
      if (lang === 'ar' && width === 1440) check('eval: estimate shows calls and unmeasured', /غير مقاسة/.test(est) && /3/.test(est), est.split('\n')[0]);
      const sw2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`golden ${lang} ${width} no overflow`, sw2 <= 1, String(sw2));
      await page.screenshot({ path: `${OUT}/eval-estimate-${lang}-${width}.png`, fullPage: false });
      check(`${lang} ${width} no page errors`, errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
  }
  await browser.close();
  console.log(results.join('\n'));
})();
