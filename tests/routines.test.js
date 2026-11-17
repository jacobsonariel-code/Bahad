import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../src/db.js';
import { checkId, periodKey, routineStatus, seedRoutines } from '../src/lib/routines.js';

beforeEach(async () => { await db.delete(); await db.open(); });

describe('שגרות', () => {
  it('זורע סעיפי ברירת מחדל פעם אחת', async () => {
    expect(await seedRoutines(db)).toBe(true);
    expect(await seedRoutines(db)).toBe(false);
    expect(await db.routines.where('freq').equals('daily').count()).toBe(6);
    expect(await db.routines.where('freq').equals('weekly').count()).toBe(5);
  });

  it('יומי מתאפס ביום חדש, שבועי מתאפס בשבוע חדש', async () => {
    await seedRoutines(db);
    const routines = await db.routines.toArray();
    const daily = routines.find((r) => r.freq === 'daily');
    const weekly = routines.find((r) => r.freq === 'weekly' && !r.special);
    const tue = '2026-11-17';
    await db.routineChecks.bulkPut([
      { id: checkId(daily.id, periodKey('daily', tue)), routineId: daily.id, period: tue, done: true },
      { id: checkId(weekly.id, periodKey('weekly', tue)), routineId: weekly.id, period: periodKey('weekly', tue), done: true },
    ]);
    const checks = await db.routineChecks.toArray();
    const at = (iso) => routineStatus(routines, checks, iso);
    expect(at(tue).find((r) => r.id === daily.id).done).toBe(true);
    expect(at('2026-11-18').find((r) => r.id === daily.id).done).toBe(false); // יום חדש
    expect(at('2026-11-21').find((r) => r.id === weekly.id).done).toBe(true); // אותו שבוע (שבת)
    expect(at('2026-11-22').find((r) => r.id === weekly.id).done).toBe(false); // ראשון — שבוע חדש
  });

  it('שיחה עם כל מ"צ: מסומן רק כשכל הצוותים סומנו; בדיקת פתע מתמלאת אוטומטית; יום הוצאת לו"ז', async () => {
    await seedRoutines(db);
    const routines = await db.routines.toArray();
    const perTeam = routines.find((r) => r.special === 'perTeam');
    const p = periodKey('weekly', '2026-11-17');
    const checks = [{ id: checkId(perTeam.id, p, '1'), done: true }];
    let s = routineStatus(routines, checks, '2026-11-17', { teams: ['1', '2'], inspectionsThisWeek: 1, scheduleDay: 2 });
    expect(s.find((r) => r.special === 'perTeam').progress).toBe('1/2');
    expect(s.find((r) => r.special === 'perTeam').done).toBe(false);
    expect(s.find((r) => r.special === 'inspection').done).toBe(true);
    expect(s.find((r) => r.special === 'publish').dueToday).toBe(true);
    checks.push({ id: checkId(perTeam.id, p, '2'), done: true });
    s = routineStatus(routines, checks, '2026-11-17', { teams: ['1', '2'], scheduleDay: 1 });
    expect(s.find((r) => r.special === 'perTeam').done).toBe(true);
    expect(s.find((r) => r.special === 'publish').late).toBe(true);
  });
});

import { recheckDefect, saveInspection, sortDefects, defectDue } from '../src/lib/inspections.js';

describe('בדיקות פתע וליקויים', () => {
  it('ליקוי נפתח לכל סעיף שנכשל, עם תאריך בדיקה חוזרת, ונעקב עד סגירה', async () => {
    const { defects } = await saveInspection(db, {
      date: '2026-11-17', type: 'נשק', team: '2',
      items: [{ text: 'נשק נקי', result: 'fail', note: 'לכלוך במנגנון' }, { text: 'רצועה', result: 'ok' }, { text: 'כוונת', result: 'fail' }, { text: 'ספר', result: 'na' }],
    });
    expect(defects).toBe(2);
    const list = await db.defects.toArray();
    expect(list[0].text).toBe('נשק נקי — לכלוך במנגנון');
    expect(list[0].recheckDate).toBe('2026-11-20');
    expect(defectDue(list[0], '2026-11-19')).toBe(false);
    expect(defectDue(list[0], '2026-11-20')).toBe(true);

    await recheckDefect(db, list[0].id, { closed: false, note: 'שופר חלקית', nextDate: '2026-11-22', iso: '2026-11-20' });
    let d = await db.defects.get(list[0].id);
    expect(d.status).toBe('פתוח');
    expect(d.recheckDate).toBe('2026-11-22');
    expect(d.history).toHaveLength(1);
    await recheckDefect(db, list[0].id, { closed: true, iso: '2026-11-22' });
    d = await db.defects.get(list[0].id);
    expect(d.status).toBe('נסגר');
    expect(d.history).toHaveLength(2);
    expect(sortDefects(await db.defects.toArray(), '2026-11-22')[1].status).toBe('נסגר');
  });
});
