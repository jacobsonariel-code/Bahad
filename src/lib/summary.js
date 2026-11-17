import { fmt, fmtDay, toISO } from './dates.js';
import { DONE, isOpen, isOverdue } from './tasks.js';
import { activeOn } from './queries.js';

const bullet = (s) => `• ${s}`;
const teamSfx = (t) => (t ? ` (צוות ${t})` : '');

// יוצר טקסט סיכום יומי למ"פ. בכוונה לא כולל הערות פרט וסיבות היעדרות (דיסקרטיות).
// d: { tasks, cadets, absences, gimelim, discipline, blockers, defects, inspections, reconfirm, unreadyTrainings }
export function buildDailySummary(d, iso) {
  const byId = new Map((d.cadets || []).map((c) => [c.id, c]));
  const name = (id) => byId.get(id)?.name || '';
  const tasks = d.tasks || [];
  const isToday = (ts) => ts && toISO(new Date(ts)) === iso;

  const happened = [];
  const doneToday = tasks.filter((t) => t.status === DONE && (t.doneDate === iso || isToday(t.doneAt)));
  for (const t of doneToday) happened.push(bullet(`בוצע: ${t.title}`));
  for (const e of (d.discipline || []).filter((x) => x.date === iso)) {
    happened.push(bullet(`משמעת: ${name(e.cadetId)}${teamSfx(e.team)} — ${e.offense}${e.decision ? ` → ${e.decision}` : ''}`));
  }
  for (const i of (d.inspections || []).filter((x) => x.date === iso)) {
    const n = (i.items || []).filter((it) => it.ok === false).length;
    happened.push(bullet(`בדיקת פתע ${i.type}${teamSfx(i.team)}: ${n ? `${n} ליקויים` : 'תקין'}`));
  }
  for (const df of (d.defects || []).filter((x) => x.status === 'נסגר' && x.closedDate === iso)) {
    happened.push(bullet(`ליקוי נסגר: ${df.text}${teamSfx(df.team)}`));
  }
  for (const b of (d.blockers || []).filter((x) => x.status === 'טופל' && x.resolvedDate === iso)) {
    happened.push(bullet(`טופל "מה מפריע": ${b.text}${teamSfx(b.team)}`));
  }

  const open = [];
  const overdue = tasks.filter((t) => isOverdue(t, iso));
  const dueToday = tasks.filter((t) => isOpen(t) && t.due === iso && t.status !== 'ממתין להחלטה');
  for (const t of overdue) open.push(bullet(`באיחור (${fmt(t.due)}): ${t.title}${t.owner ? ` — ${t.owner}` : ''}`));
  for (const t of dueToday) open.push(bullet(`להיום: ${t.title}${t.owner ? ` — ${t.owner}` : ''}`));
  const openDefects = (d.defects || []).filter((x) => x.status !== 'נסגר');
  if (openDefects.length) open.push(bullet(`ליקויים פתוחים: ${openDefects.length}${openDefects.some((x) => x.recheckDate && x.recheckDate <= iso) ? ` (${openDefects.filter((x) => x.recheckDate && x.recheckDate <= iso).length} לבדיקה חוזרת)` : ''}`));
  for (const r of d.reconfirm || []) open.push(bullet(`${r.urgent ? 'לא הוזמן' : 'אישור מחדש'}: ${r.req} ל${r.activity.title} (${fmtDay(r.activity.date)})`));
  for (const a of d.unreadyTrainings || []) open.push(bullet(`בטיחות לא סגורה: ${a.title} (${fmtDay(a.date)}) — חסר ${a.missing.join(', ')}`));
  const openBlockers = (d.blockers || []).filter((x) => x.status !== 'טופל');
  for (const b of openBlockers.filter((x) => x.status !== 'ממתין להחלטה')) open.push(bullet(`מה מפריע${teamSfx(b.team)}: ${b.text} [${b.status}]`));

  const waiting = [];
  for (const t of tasks.filter((x) => x.status === 'ממתין להחלטה')) waiting.push(bullet(`${t.title}${t.owner ? ` — ${t.owner}` : ''}`));
  for (const e of (d.discipline || []).filter((x) => !(x.decision || '').trim())) {
    waiting.push(bullet(`משמעת: ${name(e.cadetId)}${teamSfx(e.team)} — ${e.offense} (${fmt(e.date)})`));
  }
  for (const b of openBlockers.filter((x) => x.status === 'ממתין להחלטה')) waiting.push(bullet(`מה מפריע${teamSfx(b.team)}: ${b.text}`));

  const absent = activeOn(d.absences || [], iso).map((a) => byId.get(a.cadetId)).filter(Boolean);
  const gimel = activeOn(d.gimelim || [], iso).map((a) => byId.get(a.cadetId)).filter(Boolean);
  const presence = [];
  if (d.cadets?.length) {
    presence.push(`סד"כ ${d.cadets.length}, חסרים ${absent.length}, בגימלים ${gimel.length}`);
    if (absent.length) presence.push(`חסרים: ${absent.map((c) => `${c.name}${teamSfx(c.team)}`).join(', ')}`);
  }

  const sec = (title, lines) => `*${title}*\n${lines.length ? lines.join('\n') : '• אין'}`;
  return [
    `סיכום יומי — ${fmtDay(iso)}`,
    '',
    sec('מה קרה', happened),
    '',
    sec('מה עדיין פתוח', open),
    '',
    sec('מה מחכה להחלטה', waiting),
    ...(presence.length ? ['', `*נוכחות*\n${presence.join('\n')}`] : []),
  ].join('\n');
}
