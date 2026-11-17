import { addDays, covers, overlaps, weekEnd, weekStart } from './dates.js';

const collator = new Intl.Collator('he', { numeric: true });

export function teamsOf(cadets) {
  return [...new Set(cadets.map((c) => c.team || ''))].sort((a, b) => {
    if (!a) return 1;
    if (!b) return -1;
    return collator.compare(a, b);
  });
}

export const teamLabel = (t) => (t ? `צוות ${t}` : 'ללא צוות');

export function sortCadets(cadets) {
  return [...cadets].sort((a, b) => collator.compare(a.team || '~', b.team || '~') || collator.compare(a.name, b.name));
}

export function groupByTeam(cadets) {
  const map = new Map();
  for (const t of teamsOf(cadets)) map.set(t, []);
  for (const c of sortCadets(cadets)) map.get(c.team || '').push(c);
  return map;
}

export const activeOn = (rows, iso) => rows.filter((r) => covers(r.from, r.to, iso));
export const activeBetween = (rows, a, b) => rows.filter((r) => overlaps(r.from, r.to, a, b));

// מי חסר בתאריך — מחזיר [{cadet, entry}]
export function joinCadets(rows, cadets) {
  const byId = new Map(cadets.map((c) => [c.id, c]));
  return rows.map((r) => ({ entry: r, cadet: byId.get(r.cadetId) })).filter((x) => x.cadet);
}

export function absentOn(absences, cadets, iso) {
  return joinCadets(activeOn(absences, iso), cadets);
}

export function gimelOn(gimelim, cadets, iso) {
  return joinCadets(activeOn(gimelim, iso), cadets);
}

// גימלים השבוע (ראשון–שבת) מקובצים לפי צוות
export function gimelimThisWeek(gimelim, cadets, iso) {
  const a = weekStart(iso);
  const b = weekEnd(iso);
  const rows = joinCadets(activeBetween(gimelim, a, b), cadets);
  const map = new Map();
  for (const t of teamsOf(cadets)) map.set(t, []);
  for (const r of rows) map.get(r.cadet.team || '')?.push(r);
  for (const [t, v] of map) if (!v.length) map.delete(t);
  return { from: a, to: b, byTeam: map, total: rows.length };
}

export function rolesList(cadets) {
  return sortCadets(cadets.filter((c) => (c.role || '').trim()))
    .sort((a, b) => collator.compare(a.role, b.role) || collator.compare(a.team, b.team));
}

export function missingTodayTomorrow(absences, cadets, iso) {
  return { today: absentOn(absences, cadets, iso), tomorrow: absentOn(absences, cadets, addDays(iso, 1)) };
}

// טבלת השוואה: סוג עבירה × צוות → רשומות
export function disciplineMatrix(entries) {
  const types = [...new Set(entries.map((e) => (e.offense || '').trim() || 'ללא סוג'))].sort(collator.compare);
  const teams = [...new Set(entries.map((e) => e.team || ''))].sort(collator.compare);
  const cells = {};
  for (const t of types) cells[t] = Object.fromEntries(teams.map((tm) => [tm, []]));
  for (const e of entries) cells[(e.offense || '').trim() || 'ללא סוג'][e.team || ''].push(e);
  return { types, teams, cells };
}

export function searchCadets(cadets, q) {
  const s = q.trim().toLowerCase();
  if (!s) return cadets;
  return cadets.filter((c) =>
    [c.name, c.key, c.phone, c.role, c.team, ...Object.values(c.extra || {}), ...Object.values(c.fields || {})]
      .some((v) => String(v || '').toLowerCase().includes(s)));
}

export const CADET_ROLES = ['רס"ר צוערים', 'מ"כ תורן', 'אחראי נשק', 'אחראי ציוד', 'אחראי לו"ז', 'נציג ת"ש', 'אחראי משמעת', 'אחראי בטיחות', 'אחראי קשר', 'חובש צוות', 'אחראי ניקיון'];
export const OFFENSE_TYPES = ['איחור', 'נשק', 'הופעה', 'שינה בשמירה', 'ציוד', 'אי ביצוע פקודה', 'יציאה ללא אישור', 'טלפון', 'בטיחות'];
