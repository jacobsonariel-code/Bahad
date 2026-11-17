import { activityStart, addDays } from './dates.js';

export const REQS = [
  { id: 'area', label: 'שטח' },
  { id: 'range', label: 'מטווח' },
  { id: 'transport', label: 'הסעה' },
  { id: 'food', label: 'אוכל' },
  { id: 'medic', label: 'חובש' },
];
export const REQ_STATUSES = ['לא נדרש', 'נדרש', 'הוזמן', 'אושר', 'אושר מחדש'];
export const reqLabel = (id) => REQS.find((r) => r.id === id)?.label || id;

export const SAFETY = [
  { id: 'approval', label: 'אישור' },
  { id: 'briefing', label: 'תדריך' },
  { id: 'medic', label: 'חובש' },
  { id: 'evac', label: 'פינוי' },
  { id: 'comms', label: 'קשר' },
];

export const HOURS_48 = 48 * 3600 * 1000;

export function emptyActivity(date) {
  return {
    date, start: '08:00', end: '', title: '', team: '', location: '', isTraining: false, notes: '',
    reqs: Object.fromEntries(REQS.map((r) => [r.id, { status: 'לא נדרש' }])),
    safety: Object.fromEntries(SAFETY.map((s) => [s.id, false])),
  };
}

export const reqStatus = (a, id) => a.reqs?.[id]?.status || 'לא נדרש';
export const neededReqs = (a) => REQS.filter((r) => reqStatus(a, r.id) !== 'לא נדרש');

export function safetyMissing(a) {
  return SAFETY.filter((s) => !a.safety?.[s.id]).map((s) => s.label);
}
// אימון "מוכן" רק כשכל סעיפי הבטיחות מסומנים
export const isReady = (a) => !a.isTraining || safetyMissing(a).length === 0;

// דרישות שצריך לאשר מחדש: פעילות שמתחילה בעוד ≤48 שעות (ועוד לא התחילה),
// והדרישה הוזמנה/אושרה אבל לא אושרה מחדש. דרישה שבכלל לא הוזמנה מסומנת דחופה.
export function reconfirmDue(activities, now = new Date()) {
  const out = [];
  for (const a of activities) {
    const start = activityStart(a.date, a.start);
    const diff = start - now;
    if (diff < 0 || diff > HOURS_48) continue;
    for (const r of REQS) {
      const st = reqStatus(a, r.id);
      if (st === 'הוזמן' || st === 'אושר' || st === 'נדרש') {
        out.push({ activity: a, reqId: r.id, req: r.label, status: st, urgent: st === 'נדרש', hoursLeft: Math.round(diff / 3600000) });
      }
    }
  }
  return out.sort((x, y) => activityStart(x.activity.date, x.activity.start) - activityStart(y.activity.date, y.activity.start));
}

// אימונים בטווח הימים הקרובים שעדיין לא מוכנים בטיחותית
export function unreadyTrainings(activities, fromIso, days = 7) {
  const to = addDays(fromIso, days);
  return activities
    .filter((a) => a.isTraining && a.date >= fromIso && a.date <= to && !isReady(a))
    .map((a) => ({ ...a, missing: safetyMissing(a) }))
    .sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start));
}

export function daysAhead(fromIso, n = 14) {
  return Array.from({ length: n }, (_, i) => addDays(fromIso, i));
}

export const statusClass = (st) => ({ 'נדרש': 'danger', 'הוזמן': 'warn', 'אושר': 'info', 'אושר מחדש': 'ok' }[st] || '');
