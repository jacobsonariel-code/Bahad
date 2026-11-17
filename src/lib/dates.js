// עזרי תאריכים. כל התאריכים נשמרים כמחרוזת YYYY-MM-DD בזמן מקומי.
const pad = (n) => String(n).padStart(2, '0');

export function toISO(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today(now = new Date()) {
  return toISO(now);
}

export function parseISO(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

// תחילת שבוע = יום ראשון
export function weekStart(iso) {
  const d = parseISO(iso);
  d.setDate(d.getDate() - d.getDay());
  return toISO(d);
}

export function weekEnd(iso) {
  return addDays(weekStart(iso), 6);
}

export const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

export function dayName(iso) {
  return DAY_NAMES[parseISO(iso).getDay()];
}

export function fmt(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${Number(d)}.${Number(m)}.${y.slice(2)}`;
}

export function fmtDay(iso) {
  return `${dayName(iso)} ${fmt(iso)}`;
}

// האם טווח [from,to] חופף לטווח [a,b]
export function overlaps(from, to, a, b) {
  const end = to || from;
  return from <= b && end >= a;
}

export function covers(from, to, iso) {
  return overlaps(from, to, iso, iso);
}

// זמן התחלה של פעילות כ-Date
export function activityStart(date, time) {
  const d = parseISO(date);
  if (time) {
    const [h, m] = time.split(':').map(Number);
    d.setHours(h || 0, m || 0, 0, 0);
  }
  return d;
}
