import { fieldLabel } from './excel.js';
import { fmt } from './dates.js';

// עמודות ייצוא לחניכים: שדות קבועים + כל השדות מהאקסל
export function cadetColumns(cadets, extraCols = []) {
  const fieldKeys = new Set();
  const extraKeys = new Set();
  for (const c of cadets) {
    Object.keys(c.fields || {}).forEach((k) => fieldKeys.add(k));
    Object.keys(c.extra || {}).forEach((k) => extraKeys.add(k));
  }
  ['fullName', 'firstName', 'lastName', 'team', 'phone'].forEach((k) => fieldKeys.delete(k));
  return [
    { label: 'מפתח', key: 'key' },
    { label: 'שם', key: 'name' },
    { label: 'צוות', key: 'team' },
    { label: 'טלפון', key: 'phone' },
    { label: 'תפקיד צוער', key: 'role' },
    ...extraCols,
    ...[...fieldKeys].map((k) => ({ label: fieldLabel(k), get: (c) => c.fields?.[k] })),
    ...[...extraKeys].map((k) => ({ label: k, get: (c) => c.extra?.[k] })),
    { label: 'הערות פרט', key: 'notes' },
  ];
}

export const rangeText = (e) => (e.to && e.to !== e.from ? `${fmt(e.from)}–${fmt(e.to)}` : fmt(e.from));

export function stamp() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
