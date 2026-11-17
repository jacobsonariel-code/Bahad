// בדיקת קצה-לקצה בדפדפן אמיתי: npm run build && npm run e2e
// מריץ את vite preview, ופועל כמו משתמש בטלפון על קובץ הדוגמה.
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { sampleWorkbookArray } from '../src/lib/sample.js';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const { chromium, devices } = pw;

const OUT = process.env.E2E_OUT || new URL('../sample/e2e/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const f1 = `${OUT}/s1.xlsx`; const f2 = `${OUT}/s2.xlsx`;
writeFileSync(f1, Buffer.from(sampleWorkbookArray(1)));
writeFileSync(f2, Buffer.from(sampleWorkbookArray(2)));

const PORT = 4179;
const server = spawn(process.execPath, [new URL('../node_modules/vite/bin/vite.js', import.meta.url).pathname, 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((res, rej) => {
  server.stdout.on('data', (d) => String(d).includes(String(PORT)) && res());
  server.on('exit', () => rej(new Error('preview failed')));
  setTimeout(() => rej(new Error('timeout')), 15000);
});

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'], locale: 'he-IL', acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'מחק' : undefined));

let passed = 0;
const step = async (name, fn) => {
  try { await fn(); passed++; console.log('✓', name); }
  catch (e) { console.log('✗', name, '\n  ', e.message.split('\n')[0]); await page.screenshot({ path: `${OUT}/fail.png` }); throw e; }
};
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: false });
const tapText = (t) => page.getByText(t, { exact: true }).first().click();
const pin = async (digits) => { for (const d of digits) await page.locator('.keypad button', { hasText: new RegExp(`^${d}$`) }).click(); };
const expectText = async (t) => page.getByText(t).first().waitFor({ timeout: 5000 });

try {
  await page.goto(`http://localhost:${PORT}/`);

  await step('הגדרת PIN', async () => {
    await expectText('בחר קוד כניסה');
    await pin('2580'); await page.getByRole('button', { name: 'אישור' }).click();
    await expectText('הזן את הקוד שוב');
    await pin('2580'); await page.getByRole('button', { name: 'אישור' }).click();
    await page.locator('.bottom-nav').waitFor();
  });

  await step('נעילה ופתיחה עם PIN, וקוד שגוי נדחה', async () => {
    await page.reload();
    await expectText('הזן קוד');
    await pin('1111');
    await expectText('קוד שגוי');
    await pin('2580');
    await page.locator('.bottom-nav').waitFor();
  });

  await step('ייבוא ראשון: גיליון, מיפוי, דוח', async () => {
    await page.goto(`http://localhost:${PORT}/#/import`);
    await page.locator('input[type=file]').setInputFiles(f1);
    await page.getByRole('button', { name: 'צוערים' }).click();
    await expectText('מיפוי עמודות');
    const sel = page.getByLabel('מיפוי עבור מ.א');
    if ((await sel.inputValue()) !== 'personalNumber') throw new Error('מ.א לא מופה למספר אישי');
    if ((await page.getByLabel('עמודת מפתח').inputValue()) !== 'מ.א') throw new Error('מפתח לא הוצע');
    await shot('01-mapping');
    await page.getByRole('button', { name: 'המשך לדוח לפני שמירה' }).click();
    await expectText('יתווספו');
    const nums = await page.locator('.stat b').allInnerTexts();
    if (nums.join(',') !== '40,0,2') throw new Error('דוח שגוי: ' + nums);
    await shot('02-report');
    await page.getByRole('button', { name: 'שמירה' }).click();
    await expectText('המיפוי נשמר');
  });

  await step('רשימת חניכים לפי צוות + חיפוש', async () => {
    await page.getByRole('button', { name: 'לרשימת החניכים' }).click();
    await expectText('40 מתוך 40');
    await page.getByRole('button', { name: 'צוות 3' }).first().click();
    await expectText('10 מתוך 40');
    await shot('03-cadets');
    await page.getByRole('button', { name: 'כל הצוותים' }).click();
    await page.getByLabel('חיפוש').fill('8100105');
    await expectText('1 מתוך 40');
  });

  await step('כרטיס חניך: תפקיד, גימלים, היעדרות, משמעת', async () => {
    await page.locator('.list-item').first().click();
    await page.getByLabel('תפקיד צוער').fill('אחראי נשק');
    await page.getByRole('button', { name: 'שמירה' }).first().click();
    await page.getByRole('button', { name: '+ גימלים' }).click();
    await page.getByLabel('סוג / פירוט').fill('גימלי נעליים');
    await page.locator('.modal').getByRole('button', { name: 'שמירה' }).click();
    await page.getByRole('button', { name: '+ היעדרות' }).click();
    await page.getByLabel('סיבה').fill('רפואי');
    await page.locator('.modal').getByRole('button', { name: 'שמירה' }).click();
    await expectText('חסר היום');
    await page.getByRole('button', { name: '+ אירוע' }).click();
    await page.getByLabel('סוג עבירה').fill('איחור');
    await page.getByLabel('החלטה (ריק = ממתין להחלטה)').fill('ריתוק שבת');
    await page.locator('.modal').getByRole('button', { name: 'שמירה' }).click();
    await page.getByLabel('הערות פרט').fill('נושא רגיש — לטיפול דיסקרטי');
    await page.getByRole('button', { name: 'שמירת הערות' }).click();
    await shot('04-card');
  });

  await step('ייבוא חוזר שומר נתוני אפליקציה', async () => {
    await page.goto(`http://localhost:${PORT}/#/import`);
    await page.locator('input[type=file]').setInputFiles(f2);
    await page.getByRole('button', { name: 'צוערים' }).click();
    await page.getByRole('button', { name: 'המשך לדוח לפני שמירה' }).click();
    await expectText('יתווספו');
    const nums = await page.locator('.stat b').allInnerTexts();
    if (nums.join(',') !== '2,3,2') throw new Error('דוח שגוי: ' + nums);
    await page.getByRole('button', { name: 'שמירה' }).click();
    await page.getByRole('button', { name: 'לרשימת החניכים' }).click();
    await expectText('42 מתוך 42');
    await page.getByRole('button', { name: 'עם תפקיד' }).click();
    await expectText('1 מתוך 42');
  });

  await step('שאילתות מהירות', async () => {
    await page.goto(`http://localhost:${PORT}/#/queries`);
    await expectText('חסרים היום');
    await page.getByRole('button', { name: 'גימלים השבוע' }).click();
    await expectText('גימלי נעליים');
    await page.getByRole('button', { name: 'תפקידים' }).click();
    await expectText('אחראי נשק');
  });

  await step('ייצוא רשימה מסוננת לאקסל', async () => {
    await page.goto(`http://localhost:${PORT}/#/cadets`);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'ייצוא לאקסל' }).click()]);
    if (!dl.suggestedFilename().endsWith('.xlsx')) throw new Error('שם קובץ: ' + dl.suggestedFilename());
  });

  await step('משמעת: השוואה בין צוותים', async () => {
    await page.goto(`http://localhost:${PORT}/#/discipline`);
    await page.getByRole('button', { name: 'השוואה בין צוותים' }).click();
    await expectText('ריתוק שבת');
  });

  if (globalThis.EXTRA_STEPS) await globalThis.EXTRA_STEPS({ page, step, shot, expectText, tapText, PORT });
  const { default: more } = await import('./e2e-more.mjs').catch(() => ({ default: null }));
  if (more) await more({ page, step, shot, expectText, tapText, PORT, pin });

  if (errors.length) throw new Error('שגיאות בקונסול:\n' + errors.join('\n'));
  console.log(`\nכל ${passed} הבדיקות עברו`);
} finally {
  await browser.close();
  server.kill();
}
