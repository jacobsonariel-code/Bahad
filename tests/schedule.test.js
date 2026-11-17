import { describe, it, expect } from 'vitest';
import { emptyActivity, isReady, reconfirmDue, safetyMissing, unreadyTrainings, SAFETY } from '../src/lib/schedule.js';

const now = new Date(2026, 10, 17, 10, 0); // 17.11.26 10:00

function act(date, start, reqs = {}, extra = {}) {
  const a = { ...emptyActivity(date), id: Math.random(), start, title: 'פעילות', ...extra };
  for (const [k, v] of Object.entries(reqs)) a.reqs[k] = { status: v };
  return a;
}

describe('אישור מחדש 48 שעות לפני', () => {
  it('מחזיר רק דרישות בחלון 48 שעות שלא אושרו מחדש', () => {
    const inWindow = act('2026-11-18', '08:00', { transport: 'אושר', food: 'אושר מחדש', range: 'הוזמן', area: 'לא נדרש' });
    const tooFar = act('2026-11-20', '08:00', { transport: 'אושר' });
    const edge = act('2026-11-19', '10:00', { medic: 'אושר' }); // בדיוק 48 שעות
    const past = act('2026-11-17', '08:00', { transport: 'אושר' });
    const r = reconfirmDue([inWindow, tooFar, edge, past], now);
    expect(r.map((x) => x.req).sort()).toEqual(['הסעה', 'חובש', 'מטווח'].sort());
    expect(r.every((x) => !x.urgent)).toBe(true);
  });
  it('דרישה שלא הוזמנה בכלל מסומנת דחופה', () => {
    const r = reconfirmDue([act('2026-11-17', '20:00', { food: 'נדרש' })], now);
    expect(r).toHaveLength(1);
    expect(r[0].urgent).toBe(true);
    expect(r[0].hoursLeft).toBe(10);
  });
});

describe("צ'קליסט בטיחות", () => {
  it('אימון מוכן רק כשכל הסעיפים מסומנים', () => {
    const a = act('2026-11-18', '08:00', {}, { isTraining: true });
    expect(isReady(a)).toBe(false);
    expect(safetyMissing(a)).toEqual(['אישור', 'תדריך', 'חובש', 'פינוי', 'קשר']);
    for (const s of SAFETY.slice(0, 4)) a.safety[s.id] = true;
    expect(isReady(a)).toBe(false);
    a.safety.comms = true;
    expect(isReady(a)).toBe(true);
  });
  it('פעילות שאינה אימון לא דורשת צ\'קליסט', () => {
    expect(isReady(act('2026-11-18', '08:00'))).toBe(true);
  });
  it('רשימת אימונים לא מוכנים בשבוע הקרוב', () => {
    const a = act('2026-11-19', '08:00', {}, { isTraining: true, title: 'מטווח' });
    const far = act('2026-12-19', '08:00', {}, { isTraining: true });
    expect(unreadyTrainings([a, far], '2026-11-17').map((x) => x.title)).toEqual(['מטווח']);
  });
});
