import { DAY_NAMES, parseISO, weekStart } from './dates.js';

// סעיפי ברירת מחדל. special: publish = הוצאת לו"ז ביום קבוע, perTeam = סימון לכל צוות, inspection = מתמלא אוטומטית
export const DEFAULT_ROUTINES = [
  { freq: 'daily', text: 'מעבר על משימות פתוחות בערב' },
  { freq: 'daily', text: 'סיכום יומי למ"פ' },
  { freq: 'daily', text: 'נוכחות בהשכמה' },
  { freq: 'daily', text: 'נוכחות במעברים' },
  { freq: 'daily', text: 'נוכחות בלילה' },
  { freq: 'daily', text: 'חצי שעה של תכנון' },
  { freq: 'weekly', text: 'הוצאת לו"ז שבועי', special: 'publish' },
  { freq: 'weekly', text: 'תכנון שבועיים קדימה' },
  { freq: 'weekly', text: 'שיחה עם כל מפקד צוות', special: 'perTeam' },
  { freq: 'weekly', text: 'לפחות בדיקת פתע אחת', special: 'inspection' },
  { freq: 'weekly', text: 'בדיקה שהליקויים נסגרו', special: 'defects' },
];

export const periodKey = (freq, iso) => (freq === 'daily' ? iso : `w${weekStart(iso)}`);
export const checkId = (routineId, period, team) => `${routineId}|${period}${team !== undefined ? `|${team}` : ''}`;

export async function seedRoutines(db) {
  return db.transaction('rw', db.routines, db.settings, async () => {
    // זורעים רק פעם אחת — גם אם המשתמש מחק את כל הסעיפים, לא מחזירים אותם
    if ((await db.routines.count()) > 0 || (await db.settings.get('routinesSeeded'))) return false;
    await db.routines.bulkAdd(DEFAULT_ROUTINES.map((r, i) => ({ ...r, order: i })));
    await db.settings.put({ key: 'routinesSeeded', value: true });
    return true;
  });
}

// מחשב מצב כל הסעיפים לתקופה הנוכחית. האיפוס "אוטומטי": תקופה חדשה = מפתח חדש = הכל לא מסומן.
// ctx: { teams, inspectionsThisWeek, openDefects, scheduleDay }
export function routineStatus(routines, checks, iso, ctx = {}) {
  const done = new Set(checks.filter((c) => c.done).map((c) => c.id));
  const dow = parseISO(iso).getDay();
  const scheduleDay = ctx.scheduleDay ?? 4;
  return [...routines].sort((a, b) => a.order - b.order).map((r) => {
    const period = periodKey(r.freq, iso);
    const item = { ...r, period, id: r.id };
    if (r.special === 'perTeam' && ctx.teams?.length) {
      item.teams = ctx.teams.map((t) => ({ team: t, done: done.has(checkId(r.id, period, t)) }));
      item.done = item.teams.every((t) => t.done);
      item.progress = `${item.teams.filter((t) => t.done).length}/${item.teams.length}`;
    } else if (r.special === 'inspection') {
      item.auto = (ctx.inspectionsThisWeek || 0) > 0;
      item.done = item.auto || done.has(checkId(r.id, period));
      item.hint = item.auto ? `בוצעו ${ctx.inspectionsThisWeek} השבוע` : 'עוד לא בוצעה השבוע';
    } else {
      item.done = done.has(checkId(r.id, period));
    }
    if (r.special === 'defects') item.hint = ctx.openDefects ? `${ctx.openDefects} ליקויים פתוחים` : 'אין ליקויים פתוחים';
    if (r.special === 'publish') {
      item.hint = `יום ${DAY_NAMES[scheduleDay]}`;
      item.dueToday = dow === scheduleDay;
      item.late = !item.done && dow > scheduleDay;
    }
    return item;
  });
}

export const PRINCIPLES_DEFAULT = `העקרונות שלי בתפקיד

1. לא לעקוף את מפקדי הצוותים
כל פנייה לצוער בנושא צוותי עוברת דרך מפקד הצוות או בתיאום איתו. אני מחזק את הסמכות שלהם, לא מחליף אותה. אם ראיתי משהו — קודם מעדכן את המ"צ.

2. אחידות בין הצוותים
אותה עבירה — אותה תגובה. אותו לו"ז — אותם סטנדרטים. בודק את טבלת ההשוואה במשמעת לפני החלטות, ומעלה פערים בשיחה עם המ"צים.

3. טיפול מהיר ודיסקרטי בנושאי פרט
נושא פרט מקבל מענה באותו יום. רק מי שצריך לדעת — יודע. לא כותב פרטים רגישים בקבוצות ובסיכומים.

4. האצלת אחריות לצוערים בתפקידים
מה שצוער בתפקיד יכול לעשות — הוא עושה. אני מגדיר ציפייה, נותן כלים ובודק. ככה הם לומדים לפקד.
`;
