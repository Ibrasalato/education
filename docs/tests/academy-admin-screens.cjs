// Academy centre: acceptance walk-through (demo data, VITE_LEARN_MOCK=1) + screenshots at 1440/320/375/430, AR and EN.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.env.OUT || '/home/user/education/docs/academy-admin/screens';
fs.mkdirSync(OUT, { recursive: true });
const base = 'http://localhost:5199';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'demo-admin', role: 'SuperAdmin', exp: 4102444800 })}.x`;
const user = { id: 'demo-admin', name: 'Demo admin', email: 'demo@example.com', role: 'super-admin', backendRole: 'SuperAdmin', isAuthenticated: true, permissions: [], schoolId: null, schoolBrancheId: null, schoolBranchId: null };
const init = (lang) => `localStorage.setItem('rememberMe','true');localStorage.setItem('authToken',${JSON.stringify(token)});localStorage.setItem('refreshToken','x');localStorage.setItem('userData',${JSON.stringify(JSON.stringify(user))});localStorage.setItem('gradex-language','${lang}');`;
const results = [];
const norm = (x) => x.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫]/g, '.').replace(/[٬,]/g, '');
const txt = async (loc) => norm(await loc.innerText());
const check = (name, ok, extra = '') => { results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };

async function acceptance(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(init('ar'));
  await page.goto(`${base}/learn/admin/academy/packages`, { waitUntil: 'networkidle' });
  await page.getByTestId('product-EG-basic-5h').waitFor();
  const basic = page.getByTestId('product-EG-basic-5h');
  check('EG Basic starts at 199', (await txt(basic.getByTestId('price-now'))).includes('199'));
  // New version 219, scheduled tomorrow.
  await basic.getByTestId('version-new').click();
  await page.getByTestId('version-price').fill('219');
  await page.getByRole('dialog').locator('textarea').last().fill('رفع سعر الأساسية لـ219 من بكرة');
  await page.getByTestId('reason-confirm').click();
  await page.waitForTimeout(400);
  await basic.getByTestId('version-publish').click();
  const tomorrow = new Date(Date.now() + 864e5);
  const local = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}T09:00`;
  await page.locator('input[type=datetime-local]').fill(local);
  await page.getByRole('dialog').locator('textarea').last().fill('السعر الجديد يسري بكرة الساعة 9');
  await page.getByTestId('reason-confirm').click();
  await page.waitForTimeout(500);
  check('Basic still sold at 199 before the effective time', (await txt(basic.getByTestId('price-now'))).includes('199'));
  check('Scheduled 219 shown', (await txt(basic.getByTestId('scheduled-version'))).includes('219'));
  await page.screenshot({ path: `${OUT}/acceptance-scheduled-219-ar.png`, fullPage: false });
  // Saudi Basic untouched.
  await page.selectOption('#pkg-market', 'SA');
  await page.getByTestId('product-SA-basic-5h').waitFor();
  check('SA Basic stays 29', (await txt(page.getByTestId('product-SA-basic-5h'))).includes('29'));
  // Simulator: premium stress.
  await page.selectOption('#pkg-market', 'EG');
  await page.getByTestId('product-EG-premium-50h').waitFor();
  const premiumId = await page.locator('[data-testid=sim-product] option', { hasText: 'premium-50h' }).getAttribute('value');
  await page.selectOption('[data-testid=sim-product]', premiumId);
  await page.getByTestId('sim-run').click();
  await page.getByTestId('sim-result').waitFor();
  const warn = await txt(page.getByTestId('sim-warnings'));
  check('Simulator warns of the Premium stress loss (offer 1299)', warn.includes('73.5'), warn.split('\n').find((l) => l.includes('73')) || warn);
  await page.getByTestId('simulator').screenshot({ path: `${OUT}/simulator-premium-ar.png` });
  // Settings: paid class length cannot go under 45; scheduling + conflict-free activate + revert.
  await page.getByTestId('tab-time').click(); await page.waitForTimeout(500);
  const row = page.getByTestId('setting-class.paidMinutes');
  await row.locator('input').first().fill('44');
  check('Unsaved indicator appears', await page.getByTestId('unsaved-indicator').isVisible());
  await row.getByTestId('draft-class.paidMinutes').click();
  await page.getByRole('dialog').locator('textarea').last().fill('تجربة أقل من 45');
  await page.getByTestId('reason-confirm').click();
  await page.waitForTimeout(400);
  const toast = await page.locator('body').innerText();
  check('44 minutes is refused', toast.includes('45'));
  await page.keyboard.press('Escape');
  await row.locator('input').first().fill('60');
  await row.getByTestId('draft-class.paidMinutes').click();
  await page.getByRole('dialog').locator('textarea').last().fill('حصة ساعة للثانوي');
  await page.getByTestId('reason-confirm').click();
  await page.getByTestId('setting-preview').waitFor();
  await page.screenshot({ path: `${OUT}/setting-preview-ar.png` });
  await page.getByTestId('setting-activate').click();
  await page.waitForTimeout(500);
  check('Activated value 60 in force', (await row.locator('input').first().inputValue()) === '60');
  await row.getByRole('button', { name: 'السجل' }).click();
  await page.waitForTimeout(300);
  // Audit has rows.
  await page.getByTestId('tab-access').click(); await page.waitForTimeout(500);
  const audit = await txt(page.getByTestId('academy-access'));
  check('Audit shows the price version and the setting', audit.includes('version.schedule') && audit.includes('setting.activate'));
  await page.screenshot({ path: `${OUT}/audit-ar.png`, fullPage: true });
  // Revert the product to v1 (a new version) and see 199 kept.
  await page.getByTestId('tab-packages').click(); await page.waitForTimeout(500);
  const b2 = page.getByTestId('product-EG-basic-5h');
  await b2.getByTestId('version-new').click();
  await page.getByTestId('version-price').fill('239');
  await page.getByRole('dialog').locator('textarea').last().fill('تجربة سعر فوري');
  await page.getByTestId('reason-confirm').click();
  await page.waitForTimeout(400);
  await b2.getByTestId('version-publish').click();
  await page.getByRole('dialog').locator('textarea').last().fill('نشر فوري للتجربة');
  await page.getByTestId('reason-confirm').click();
  await page.waitForTimeout(400);
  check('Immediate version 239 in force', (await txt(b2.getByTestId('price-now'))).includes('239'));
  await b2.getByRole('button', { name: /النسخ/ }).click();
  await b2.getByTestId('version-1').getByRole('button', { name: /رجوع لنسخة/ }).click();
  await page.getByRole('dialog').locator('textarea').last().fill('رجوع للسعر الأصلي');
  await page.getByTestId('reason-confirm').click();
  await page.waitForTimeout(400);
  const v = await txt(b2);
  check('Revert to v1 makes a new version (v4) at 199', (await txt(b2.getByTestId('price-now'))).includes('199') && v.includes('v4'));
  await page.screenshot({ path: `${OUT}/acceptance-revert-ar.png` });
  // Guardian store: buy Basic with a simulated payment.
  await page.getByTestId('tab-trial').click(); await page.waitForTimeout(500);
  await page.getByTestId('hours-store').waitFor();
  await page.getByTestId('buy-basic-5h').click();
  await page.getByTestId('buy-accept').check();
  await page.getByTestId('buy-quote').click();
  await page.getByTestId('buy-confirm').waitFor();
  await page.getByTestId('buy-dialog').screenshot({ path: `${OUT}/guardian-buy-dialog-ar.png` });
  await page.getByTestId('buy-confirm').click();
  await page.getByTestId('purchase-done').waitFor();
  check('Simulated purchase completes', true);
  check('No page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

const TABS = ['overview', 'markets', 'packages', 'offers', 'time', 'ledger', 'trial', 'learning', 'content', 'ai', 'costs', 'quality', 'access'];
async function shots(browser) {
  for (const lang of ['ar', 'en']) {
    for (const w of [1440, 320, 375, 430]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w > 500 ? 1000 : 860 }, deviceScaleFactor: w > 500 ? 1 : 2, isMobile: w < 500, hasTouch: w < 500 });
      const page = await ctx.newPage();
      await page.addInitScript(init(lang));
      const tabs = w === 1440 ? TABS : ['overview', 'packages', 'time', 'ledger', 'trial'];
      for (const tab of tabs) {
        await page.goto(`${base}/learn/admin/academy/${tab}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(500);
        if (tab === 'ledger') {
          await page.getByRole('button', { name: lang === 'ar' ? /طالب تجريبي/ : /Demo student 1/ }).first().click().catch(() => {});
          await page.waitForTimeout(400);
        }
        if (tab === 'packages' && w === 1440) {
          await page.getByTestId('sim-run').click().catch(() => {});
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (overflow > 1) results.push(`WARN overflow ${overflow}px on ${tab} ${lang} ${w}`);
        await page.screenshot({ path: `${OUT}/${tab}-${lang}-${w}.png`, fullPage: w !== 1440 ? false : true });
      }
      // Student: booking in the live-class lobby (hours bank).
      if (w === 1440 || w === 375) {
        await page.goto(`${base}/learn/lessons/00000000-0000-4000-8000-000000000101/live`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(800);
        await page.screenshot({ path: `${OUT}/student-booking-${lang}-${w}.png`, fullPage: true });
      }
      await ctx.close();
    }
  }
}

(async () => {
  const browser = await chromium.launch();
  await acceptance(browser);
  if (process.env.SHOTS !== '0') await shots(browser);
  await browser.close();
  console.log(results.join('\n'));
})();
