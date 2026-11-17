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

  await step('לו"ז: אימון עם דרישות וצ\'קליסט בטיחות', async () => {
    await page.goto(url('/schedule'));
    await expectText('שבועיים קדימה');
    await page.locator('[aria-label^="הוספה ל"]').nth(1).click(); // מחר
    await page.getByLabel('כותרת').fill('מטווח לילה');
    const req = (name) => page.locator('.modal [role=group] > div').filter({ hasText: name }).first();
    await req('הסעה').getByRole('button', { name: 'אושר', exact: true }).click();
    await req('אוכל').getByRole('button', { name: 'נדרש', exact: true }).click();
    await page.getByText('זה אימון').click();
    for (const s of ['אישור', 'תדריך', 'חובש']) await page.locator('.modal .card .check').filter({ hasText: s }).click();
    await expectText("צ'קליסט בטיחות — חסר 2");
    await modalSave();
    await expectText('בטיחות 3/5');
    await expectText('הסעה: אושר');
    await shot('08-schedule');
  });

  await step('מסך הבית: אישורים מחדש ואימון לא מוכן', async () => {
    await page.goto(url('/'));
    await expectText('אישורים מחדש (48 שעות)');
    await expectText('לא הוזמן!');
    await expectText('אימונים לא מוכנים בטיחותית');
    await expectText('חסר: פינוי, קשר');
    await shot('09-today-reconfirm');
    await page.getByRole('button', { name: 'אושר מחדש' }).click();
    await page.getByRole('button', { name: 'אושר מחדש' }).waitFor({ state: 'detached' });
  });

  await step('השלמת בטיחות מסמנת "מוכן"', async () => {
    await page.getByText('מטווח לילה').last().click();
    for (const s of ['פינוי', 'קשר']) await page.locator('.modal .card .check').filter({ hasText: s }).click();
    await expectText("צ'קליסט בטיחות — מוכן ✓");
    await modalSave();
    await page.goto(url('/schedule'));
    await expectText('מוכן ✓');
    await expectText('הסעה: אושר מחדש');
  });

  if (more.next) await more.next({ page, step, shot, expectText, PORT, pin, url, modalSave });
}
