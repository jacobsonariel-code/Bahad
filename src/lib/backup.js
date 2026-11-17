import * as XLSX from 'xlsx';
import { TABLES } from '../db.js';
import { decryptJSON, encryptJSON } from './crypto.js';
import { fmt } from './dates.js';
import { cadetColumns } from './exports.js';
import { REQS, isReady, reqStatus, safetyMissing } from './schedule.js';

export const BACKUP_APP = 'bahad-samap';
export const MIN_PASSWORD = 6;

export async function exportAll(db) {
  const tables = {};
  for (const t of TABLES) tables[t] = await db.table(t).toArray();
  return { app: BACKUP_APP, schema: db.verno, exportedAt: new Date().toISOString(), tables };
}

export async function createBackup(db, password) {
  if (!password || password.length < MIN_PASSWORD) throw new Error(`סיסמה של לפחות ${MIN_PASSWORD} תווים`);
  return encryptJSON(await exportAll(db), password);
}

export function summarize(data) {
  return Object.fromEntries(TABLES.map((t) => [t, data.tables?.[t]?.length || 0]));
}

// מפענח ובודק תקינות, בלי לגעת במסד
export async function openBackup(file, password) {
  const data = await decryptJSON(file, password);
  if (data?.app !== BACKUP_APP || typeof data.tables !== 'object') throw new Error('תוכן הגיבוי לא תקין');
  for (const t of Object.keys(data.tables)) if (!Array.isArray(data.tables[t])) throw new Error(`טבלה פגומה: ${t}`);
  return data;
}

// מחליף את כל הנתונים בנתוני הגיבוי (בטרנזקציה אחת — או הכל או כלום)
export async function restoreAll(db, data) {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      const rows = data.tables[t] || [];
      if (rows.length) await db.table(t).bulkAdd(rows);
    }
  });
}

// ייצוא מלא לאקסל — גיליון לכל סוג נתונים. שים לב: קובץ אקסל אינו מוצפן.
export async function fullWorkbook(db) {
  const all = (await exportAll(db)).tables;
  const byId = new Map(all.cadets.map((c) => [c.id, c]));
  const nm = (id) => byId.get(id)?.name || '';
  const pn = (id) => byId.get(id)?.key || '';
  const sheets = [
    ['חניכים', all.cadets, cadetColumns(all.cadets)],
    ['היעדרויות', all.absences, [{ label: 'שם', get: (r) => nm(r.cadetId) }, { label: 'מ.א', get: (r) => pn(r.cadetId) }, { label: 'מתאריך', get: (r) => fmt(r.from) }, { label: 'עד', get: (r) => fmt(r.to) }, { label: 'סיבה', key: 'reason' }]],
    ['גימלים', all.gimelim, [{ label: 'שם', get: (r) => nm(r.cadetId) }, { label: 'מ.א', get: (r) => pn(r.cadetId) }, { label: 'מתאריך', get: (r) => fmt(r.from) }, { label: 'עד', get: (r) => fmt(r.to) }, { label: 'סוג', key: 'reason' }]],
    ['משמעת', all.discipline, [{ label: 'תאריך', get: (r) => fmt(r.date) }, { label: 'צוות', key: 'team' }, { label: 'שם', get: (r) => nm(r.cadetId) }, { label: 'סוג עבירה', key: 'offense' }, { label: 'פירוט', key: 'details' }, { label: 'החלטה', key: 'decision' }]],
    ['משימות', all.tasks, [{ label: 'כותרת', key: 'title' }, { label: 'אחראי', key: 'owner' }, { label: 'יעד', get: (r) => fmt(r.due) }, { label: 'סטטוס', key: 'status' }, { label: 'תגית', key: 'tag' }, { label: 'חניך', get: (r) => nm(r.cadetId) }, { label: 'צוות', key: 'team' }, { label: 'הערות', key: 'notes' }]],
    ['לו"ז', all.activities, [{ label: 'תאריך', get: (r) => fmt(r.date) }, { label: 'שעה', key: 'start' }, { label: 'פעילות', key: 'title' }, { label: 'צוות', key: 'team' }, { label: 'מקום', key: 'location' },
      ...REQS.map((q) => ({ label: q.label, get: (r) => reqStatus(r, q.id) })), { label: 'בטיחות', get: (r) => (r.isTraining ? (isReady(r) ? 'מוכן' : `חסר: ${safetyMissing(r).join(', ')}`) : '') }]],
    ['בדיקות פתע', all.inspections, [{ label: 'תאריך', get: (r) => fmt(r.date) }, { label: 'סוג', key: 'type' }, { label: 'צוות', key: 'team' }, { label: 'ליקויים', get: (r) => (r.items || []).filter((i) => i.ok === false).length }, { label: 'הערות', key: 'notes' }]],
    ['ליקויים', all.defects, [{ label: 'ליקוי', key: 'text' }, { label: 'סוג', key: 'type' }, { label: 'צוות', key: 'team' }, { label: 'נמצא', get: (r) => fmt(r.date) }, { label: 'בדיקה חוזרת', get: (r) => fmt(r.recheckDate) }, { label: 'סטטוס', key: 'status' }]],
    ['מה מפריע', all.blockers, [{ label: 'צוות', key: 'team' }, { label: 'מפקד צוות', key: 'commander' }, { label: 'מה מפריע', key: 'text' }, { label: 'סטטוס', key: 'status' }, { label: 'טיפול', key: 'handling' }]],
  ];
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  for (const [name, rows, cols] of sheets) {
    const aoa = [cols.map((c) => c.label), ...rows.map((r) => cols.map((c) => (c.get ? c.get(r) : r[c.key]) ?? ''))];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = cols.map(() => ({ wch: 14 }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  return wb;
}

const LAST = 'bahad-last-backup';
export const lastBackupAt = () => Number(localStorage.getItem(LAST) || 0);
export const markBackup = () => localStorage.setItem(LAST, String(Date.now()));
