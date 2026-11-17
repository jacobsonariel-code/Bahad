import Dexie from 'dexie';

// כל הנתונים נשמרים מקומית ב-IndexedDB של הדפדפן. אין שרת.
export const db = new Dexie('bahad-samap');

db.version(1).stores({
  // חניכים: key = ערך המפתח הייחודי מהאקסל (למשל מספר אישי)
  cadets: '++id, &key, name, team, role',
  absences: '++id, cadetId, from, to',
  gimelim: '++id, cadetId, from, to',
  discipline: '++id, cadetId, date, offense, team',
  tasks: '++id, due, status, tag, cadetId, team',
  activities: '++id, date',
  inspections: '++id, date, type, team',
  defects: '++id, inspectionId, status, recheckDate, team',
  blockers: '++id, status, team',
  routines: '++id, freq, order',
  routineChecks: 'id, routineId, period',
  settings: 'key',
});

export const TABLES = [
  'cadets', 'absences', 'gimelim', 'discipline', 'tasks', 'activities',
  'inspections', 'defects', 'blockers', 'routines', 'routineChecks', 'settings',
];

export async function getSetting(key, fallback = null) {
  const row = await db.settings.get(key);
  return row ? row.value : fallback;
}

export async function setSetting(key, value) {
  await db.settings.put({ key, value });
}
