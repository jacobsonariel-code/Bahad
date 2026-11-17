import { addDays } from './dates.js';

export const INSPECTION_TYPES = ['ציוד', 'נשק', 'מגורים'];

export const DEFAULT_TEMPLATES = {
  'ציוד': ['ציוד אישי מלא לפי רשימה', 'אפוד ומחסניות', 'קסדה', 'ציוד לילה', 'מימיות מלאות', 'ציוד מסומן בשם', 'ציוד צוותי (אלונקה, תיק חובש)'],
  'נשק': ['נשק נקי', 'מספר נשק תואם רישום', 'מחסניות ספורות', 'נשק צמוד / נעול', 'רצועה תקינה', 'כוונת תקינה ומאופסת', 'ספר נשק מעודכן'],
  'מגורים': ['ניקיון כללי', 'מיטות מסודרות', 'אין מזון פתוח', 'ארונות נעולים', 'מטפה במקום ובתוקף', 'יציאות חירום פנויות', 'חשמל תקין (אין מפצלים מסוכנים)'],
};

export const DEFECT_OPEN = 'פתוח';
export const DEFECT_CLOSED = 'נסגר';

// item: { text, result: 'ok' | 'fail' | 'na', note }
export async function saveInspection(db, insp, recheckDays = 3) {
  return db.transaction('rw', db.inspections, db.defects, async () => {
    const id = await db.inspections.add({
      ...insp,
      items: insp.items.map((i) => ({ ...i, ok: i.result === 'ok' ? true : i.result === 'fail' ? false : null })),
      createdAt: Date.now(),
    });
    const fails = insp.items.filter((i) => i.result === 'fail');
    for (const f of fails) {
      await db.defects.add({
        inspectionId: id, team: insp.team || '', type: insp.type, date: insp.date,
        text: f.note ? `${f.text} — ${f.note}` : f.text,
        recheckDate: f.recheckDate || addDays(insp.date, recheckDays),
        status: DEFECT_OPEN, history: [], createdAt: Date.now(),
      });
    }
    return { id, defects: fails.length };
  });
}

export const defectDue = (d, iso) => d.status !== DEFECT_CLOSED && d.recheckDate && d.recheckDate <= iso;

export function sortDefects(defects, iso) {
  return [...defects].sort((a, b) => {
    if ((a.status === DEFECT_CLOSED) !== (b.status === DEFECT_CLOSED)) return a.status === DEFECT_CLOSED ? 1 : -1;
    if (defectDue(a, iso) !== defectDue(b, iso)) return defectDue(a, iso) ? -1 : 1;
    return (a.recheckDate || '').localeCompare(b.recheckDate || '');
  });
}

// בדיקה חוזרת: ליקוי שעדיין פתוח מקבל תאריך בדיקה חדש ונרשם בהיסטוריה
export async function recheckDefect(db, id, { closed, note = '', nextDate, iso }) {
  const d = await db.defects.get(id);
  const history = [...(d.history || []), { date: iso, result: closed ? 'נסגר' : 'עדיין פתוח', note }];
  if (closed) await db.defects.update(id, { status: DEFECT_CLOSED, closedDate: iso, history });
  else await db.defects.update(id, { recheckDate: nextDate || addDays(iso, 2), history });
}
