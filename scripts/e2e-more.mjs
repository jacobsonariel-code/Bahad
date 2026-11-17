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

  await step('שגרות: סימון, סימון לפי צוות, עריכת סעיף', async () => {
    await page.goto(url('/routines'));
    await expectText('נוכחות בהשכמה');
    await page.locator('.check').filter({ hasText: 'נוכחות בהשכמה' }).click();
    await page.locator('.card').filter({ hasText: 'יומי' }).getByText('(1/6)').waitFor();
    await page.locator('.check').filter({ hasText: 'שיחה עם כל מפקד צוות' }).getByRole('button', { name: 'צוות 1' }).click();
    await expectText('1/4');
    await page.getByRole('button', { name: 'עריכת סעיפים' }).click();
    await page.locator('.modal').getByRole('textbox').last().fill('בדיקת שעון השכמה');
    await page.locator('.modal').getByRole('button', { name: 'הוספה' }).click();
    await page.locator('.modal input[aria-label="טקסט הסעיף"]').nth(6).waitFor();
    await page.getByRole('button', { name: 'סגירה' }).click();
    await expectText('בדיקת שעון השכמה');
    await shot('10-routines');
  });

  await step('בדיקת פתע עם ליקוי → מעקב → סגירה', async () => {
    await page.goto(url('/inspections'));
    await page.getByRole('button', { name: 'נשק', exact: true }).click();
    const item = page.locator('.modal > div').filter({ hasText: 'נשק נקי' }).first();
    await item.getByRole('button', { name: 'ליקוי' }).click();
    await page.getByLabel('פירוט ליקוי: נשק נקי').fill('חול במנגנון');
    await shot('11-inspection');
    await page.getByRole('button', { name: /שמירת בדיקה \(1 ליקויים\)/ }).click();
    await expectText('נשק נקי — חול במנגנון');
    await page.goto(url('/'));
    await expectText('ליקויים פתוחים');
    await expectText('נשק נקי — חול במנגנון');
    // בדיקת פתע אחת השבוע מסומנת אוטומטית בשגרות
    await page.goto(url('/routines'));
    await expectText('בוצעו 1 השבוע');
    await page.goto(url('/inspections'));
    const row = page.locator('.list-item').filter({ hasText: 'נשק נקי — חול במנגנון' });
    await row.click();
    await page.getByRole('button', { name: 'עדיין פתוח' }).click();
    await page.locator('.modal').waitFor({ state: 'detached' });
    await row.click();
    await page.locator('.modal').getByText(/— עדיין פתוח/).waitFor();
    await page.getByRole('button', { name: 'נבדק — נסגר ✓' }).click();
    await page.getByText('אין ליקויים כאן.').waitFor();
  });

  await step('"מה מפריע": הוספה ושינוי סטטוס', async () => {
    await page.goto(url('/blockers'));
    await page.getByRole('button', { name: 'הוספת פריט' }).click();
    await page.getByLabel('מפקד צוות').fill('רון');
    await page.getByLabel('מה מפריע', { exact: true }).fill('אין מספיק זמן ניקוי נשק בלו"ז');
    await page.locator('.modal').getByRole('button', { name: 'ממתין להחלטה' }).click();
    await modalSave();
    await expectText('אין מספיק זמן ניקוי נשק בלו"ז');
    await page.goto(url('/'));
    await page.getByRole('button', { name: /סיכום יומי/ }).click();
    const v = await page.getByLabel('טקסט הסיכום').inputValue();
    if (!/מחכה להחלטה\*[\s\S]*אין מספיק זמן ניקוי נשק/.test(v)) throw new Error('"מה מפריע" לא בסיכום');
    if (!v.includes('ליקוי נסגר: נשק נקי')) throw new Error('ליקוי שנסגר לא בסיכום');
    await page.getByRole('button', { name: 'סגירה' }).click();
  });

  await step('דגשים לתפקיד: תצוגה ועריכה', async () => {
    await page.goto(url('/principles'));
    await expectText('לא לעקוף את מפקדי הצוותים');
    await page.getByRole('button', { name: 'עריכה' }).click();
    const ta = page.getByLabel('טקסט הדגשים');
    await ta.fill((await ta.inputValue()) + '\n5. דגש שהוספתי');
    await page.getByRole('button', { name: 'שמירה' }).click();
    await expectText('5. דגש שהוספתי');
    await page.locator('.toast').waitFor({ state: 'detached', timeout: 4000 });
    await shot('12-principles');
  });

  await step('גיבוי מוצפן → מחיקת הכל → שחזור', async () => {
    await page.goto(url('/'));
    await expectText('עוד לא גיבית');
    await page.goto(url('/backup'));
    await page.getByLabel('סיסמת גיבוי').fill('סוד-גדול-1');
    await page.getByLabel('סיסמה שוב').fill('סוד-גדול-1');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'יצירת גיבוי' }).click()]);
    const path = `${process.env.E2E_OUT || '.'}/backup.json`;
    await dl.saveAs(path);
    const { readFileSync } = await import('node:fs');
    const raw = readFileSync(path, 'utf8');
    if (raw.includes('8100100') || raw.includes('נושא רגיש')) throw new Error('הגיבוי לא מוצפן!');
    // מחיקת כל הנתונים
    await page.goto(url('/settings'));
    await page.getByRole('button', { name: 'מחיקת כל הנתונים' }).click();
    await expectText('בחר קוד כניסה');
    await pin('1234'); await page.getByRole('button', { name: 'אישור' }).click();
    await pin('1234'); await page.getByRole('button', { name: 'אישור' }).click();
    await page.goto(url('/cadets'));
    await expectText('עוד אין חניכים');
    // שחזור
    await page.goto(url('/backup'));
    await page.locator('input[type=file]').setInputFiles(path);
    await page.getByLabel('סיסמת הגיבוי').fill('לא-נכון');
    await page.getByRole('button', { name: 'פענוח' }).click();
    await expectText('סיסמה שגויה');
    await page.getByLabel('סיסמת הגיבוי').fill('סוד-גדול-1');
    await page.getByRole('button', { name: 'פענוח' }).click();
    await expectText('חניכים: 42');
    await shot('13-restore');
    await page.getByRole('button', { name: /שחזור — החלפת/ }).click();
    await page.waitForEvent('load');
    await pin('1234');
    await page.goto(url('/cadets'));
    await expectText('42 מתוך 42');
    await page.getByRole('button', { name: 'עם הערות פרט' }).click();
    await expectText('1 מתוך 42');
    await page.goto(url('/principles'));
    await expectText('5. דגש שהוספתי');
  });

  await step('ייצוא מלא לאקסל', async () => {
    await page.goto(url('/backup'));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'ייצוא לאקסל' }).click()]);
    if (!/^bahad-export-.*\.xlsx$/.test(dl.suggestedFilename())) throw new Error(dl.suggestedFilename());
  });

  await step('עבודה אופליין (service worker)', async () => {
    await page.goto(url('/'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.context().setOffline(true);
    await page.reload();
    await expectText('הזן קוד');
    await pin('1234');
    await page.goto(url('/cadets'));
    await expectText('42 מתוך 42');
    await page.context().setOffline(false);
  });

  if (more.next) await more.next({ page, step, shot, expectText, PORT, pin, url, modalSave });
}
