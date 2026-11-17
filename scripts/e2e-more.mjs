// שלבים 2–5 של בדיקת הקצה-לקצה
export default async function more({ page, step, shot, expectText, PORT, pin }) {
  const url = (h) => `http://localhost:${PORT}/#${h}`;
  const modalSave = () => page.locator('.modal').getByRole('button', { name: 'שמירה' }).click();

  await step('משימות: יצירה עם תגית וקישור לחניך', async () => {
    await page.goto(url('/tasks'));
    await page.getByRole('button', { name: 'משימה חדשה' }).click();
    await page.getByLabel('כותרת').fill('להזמין הסעה לניווט');
    await page.getByLabel('אחראי').fill('אני');
    await page.locator('.modal').getByRole('button', { name: 'לו"ז' }).click();
    await modalSave();
    await expectText('להזמין הסעה לניווט');
    await page.getByRole('button', { name: 'משימה חדשה' }).click();
    await page.getByLabel('כותרת').fill('שיחת פרט');
    await page.getByLabel('תאריך יעד').fill('2020-01-01');
    await page.locator('.modal').getByRole('button', { name: 'פרט' }).click();
    await page.locator('.modal').getByRole('button', { name: 'חניך', exact: true }).click();
    await page.locator('.modal select').last().selectOption({ index: 1 });
    await modalSave();
    await page.getByRole('button', { name: 'משימה חדשה' }).click();
    await page.getByLabel('כותרת').fill('אישור יציאה חריגה');
    await page.getByLabel('סטטוס').selectOption('ממתין להחלטה');
    await modalSave();
    await page.locator('.bottom-nav .badge').waitFor();
    await shot('05-tasks');
  });

  await step('מסך הבית: באיחור, להיום, חסרים', async () => {
    await page.goto(url('/'));
    await expectText('עבר זמנן');
    await expectText('שיחת פרט');
    await expectText('להזמין הסעה לניווט');
    await expectText('חסרים ובגימלים היום');
    await shot('06-today');
  });

  await step('סימון משימה כבוצעת מהבית', async () => {
    await page.getByLabel('סימון להזמין הסעה לניווט כבוצע').click();
    await page.getByLabel('סימון להזמין הסעה לניווט כבוצע').waitFor({ state: 'detached' });
  });

  await step('סיכום יומי: נוצר, ניתן לעריכה ומועתק', async () => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: /סיכום יומי/ }).click();
    const ta = page.getByLabel('טקסט הסיכום');
    const v = await ta.inputValue();
    for (const s of ['*מה קרה*', 'בוצע: להזמין הסעה לניווט', '*מה עדיין פתוח*', 'שיחת פרט', '*מה מחכה להחלטה*', 'אישור יציאה חריגה'])
      if (!v.includes(s)) throw new Error('חסר בסיכום: ' + s);
    if (v.includes('רפואי')) throw new Error('סיבת היעדרות דלפה לסיכום');
    await ta.fill(v + '\nהערה ידנית');
    await page.getByRole('button', { name: 'העתקה ללוח' }).click();
    await expectText('הועתק ללוח');
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    if (!clip.endsWith('הערה ידנית')) throw new Error('הלוח לא כולל את העריכה');
    await shot('07-summary');
    await page.getByRole('button', { name: 'סגירה' }).click();
  });

  if (more.next) await more.next({ page, step, shot, expectText, PORT, pin, url, modalSave });
}
