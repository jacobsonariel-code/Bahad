import { describe, it, expect } from 'vitest';
import { todayTasks, sortTasks } from '../src/lib/tasks.js';
import { buildDailySummary } from '../src/lib/summary.js';
import { sampleCadets } from '../src/lib/sample.js';

const T = '2026-11-17';
const cadets = sampleCadets().map((c, i) => ({ id: i + 1, key: c.pn, name: `${c.first} ${c.last}`, team: c.team.replace('צוות ', '') }));
const tasks = [
  { id: 1, title: 'להזמין הסעה', due: '2026-11-15', status: 'פתוח', owner: 'אני' },
  { id: 2, title: 'לבדוק ציוד', due: T, status: 'בטיפול' },
  { id: 3, title: 'שיבוץ שמירות', due: T, status: 'הושלם', doneDate: T },
  { id: 4, title: 'בקשת חופשה מיוחדת', due: '2026-11-20', status: 'ממתין להחלטה' },
  { id: 5, title: 'עתידית', due: '2026-12-01', status: 'פתוח' },
];

describe('משימות', () => {
  it('מסווג באיחור / להיום / ממתין', () => {
    const r = todayTasks(tasks, T);
    expect(r.overdue.map((x) => x.id)).toEqual([1]);
    expect(r.today.map((x) => x.id)).toEqual([2]);
    expect(r.waiting.map((x) => x.id)).toEqual([4]);
  });
  it('ממיין פתוחות לפי תאריך, סגורות בסוף', () => {
    expect(sortTasks(tasks).map((x) => x.id)).toEqual([1, 2, 4, 5, 3]);
  });
});

describe('סיכום יומי', () => {
  const text = buildDailySummary({
    tasks, cadets,
    absences: [{ cadetId: 1, from: T, to: T, reason: 'סיבה סודית' }],
    gimelim: [{ cadetId: 2, from: '2026-11-16', to: '2026-11-18', reason: 'נעליים' }],
    discipline: [{ cadetId: 3, team: '1', date: T, offense: 'איחור', decision: '' }],
    blockers: [{ text: 'אין מים חמים', team: '2', status: 'חדש' }],
  }, T);
  it('כולל את שלושת החלקים', () => {
    expect(text).toContain('*מה קרה*');
    expect(text).toContain('בוצע: שיבוץ שמירות');
    expect(text).toContain('*מה עדיין פתוח*');
    expect(text).toContain('באיחור (15.11.26): להזמין הסעה');
    expect(text).toContain('להיום: לבדוק ציוד');
    expect(text).toContain('אין מים חמים');
    expect(text).toContain('*מה מחכה להחלטה*');
    expect(text).toContain('בקשת חופשה מיוחדת');
    expect(text).toMatch(/משמעת: .* — איחור/);
    expect(text).toContain('חסרים 1, בגימלים 1');
  });
  it('לא חושף סיבות היעדרות', () => {
    expect(text).not.toContain('סיבה סודית');
  });
});
