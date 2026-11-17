import * as XLSX from 'xlsx';
import { downloadBlob } from './download.js';

// שדות מוכרים שאליהם אפשר למפות עמודות מהאקסל
export const FIELDS = [
  { id: 'fullName', label: 'שם מלא', syn: ['שם', 'שם מלא', 'שם החניך', 'שם הצוער', 'שם צוער', 'שם חניך', 'name', 'full name'] },
  { id: 'firstName', label: 'שם פרטי', syn: ['שם פרטי', 'פרטי', 'first name', 'first'] },
  { id: 'lastName', label: 'שם משפחה', syn: ['שם משפחה', 'משפחה', 'last name', 'last', 'surname'] },
  { id: 'personalNumber', label: 'מספר אישי', syn: ['מספר אישי', 'מס אישי', 'מס׳ אישי', 'מא', 'מ.א', 'מ"א', 'מ׳א', 'אישי', 'personal number', 'mispar ishi'] },
  { id: 'idNumber', label: 'תעודת זהות', syn: ['תעודת זהות', 'ת.ז', 'תז', 'ת"ז', 'מספר זהות', 'id'] },
  { id: 'team', label: 'צוות', syn: ['צוות', 'מס צוות', 'מספר צוות', 'צוות מס', 'team'] },
  { id: 'phone', label: 'טלפון', syn: ['טלפון', 'נייד', 'טלפון נייד', 'פלאפון', 'פלא', 'מספר טלפון', 'טל', 'phone', 'mobile'] },
  { id: 'email', label: 'דוא"ל', syn: ['מייל', 'אימייל', 'דואל', 'דוא"ל', 'email', 'mail'] },
  { id: 'city', label: 'ישוב', syn: ['ישוב', 'יישוב', 'עיר', 'מקום מגורים', 'כתובת', 'city'] },
  { id: 'commander', label: 'מפקד צוות', syn: ['מפקד צוות', 'מ"צ', 'מצ', 'מפקד', 'commander'] },
  { id: 'unit', label: 'יחידת אם', syn: ['יחידה', 'יחידת אם', 'חיל', 'unit'] },
];

export const EXTRA = '__extra'; // לשמור כשדה נוסף בשם הכותרת
export const SKIP = '__skip'; // לא לייבא

export const fieldLabel = (id) => FIELDS.find((f) => f.id === id)?.label || id;

export function normHeader(h) {
  return String(h ?? '')
    .toLowerCase()
    .replace(/[֑-ׇ]/g, '') // ניקוד
    .replace(/["'׳״`.\-_:()\[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function readWorkbook(arrayBuffer) {
  const wb = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
  return { wb, sheetNames: wb.SheetNames };
}

// מחזיר כותרות ושורות. שורת הכותרת = השורה הראשונה עם לפחות 2 תאים מלאים.
export function sheetTable(wb, sheetName) {
  const ws = wb.Sheets[sheetName];
  if (!ws) return { headers: [], rows: [], headerRow: 0 };
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: true, dateNF: 'dd/mm/yyyy' });
  let hi = aoa.findIndex((r) => r.filter((c) => String(c).trim() !== '').length >= 2);
  if (hi < 0) return { headers: [], rows: [], headerRow: 0 };
  const seen = new Map();
  const headers = aoa[hi].map((h, i) => {
    let name = String(h).trim() || `עמודה ${i + 1}`;
    const n = seen.get(name) || 0;
    seen.set(name, n + 1);
    if (n) name = `${name} (${n + 1})`;
    return name;
  });
  const rows = [];
  for (let r = hi + 1; r < aoa.length; r++) {
    rows.push({ rowNum: r + 1, cells: headers.map((_, i) => String(aoa[r][i] ?? '').trim()) });
  }
  return { headers, rows, headerRow: hi + 1 };
}

export function guessField(header) {
  const n = normHeader(header);
  if (!n) return null;
  // התאמה מלאה קודם
  for (const f of FIELDS) if (f.syn.some((s) => normHeader(s) === n)) return f.id;
  // אח"כ הכלה (ביטויים ארוכים קודם כדי ש"שם פרטי" לא יתפס כ"שם")
  let best = null;
  let bestLen = 0;
  for (const f of FIELDS) {
    for (const s of f.syn) {
      const ns = normHeader(s);
      if (ns.length >= 2 && n.includes(ns) && ns.length > bestLen) {
        best = f.id;
        bestLen = ns.length;
      }
    }
  }
  return best;
}

// saved: מיפוי שנשמר מייבוא קודם { header: target }
export function suggestMapping(headers, saved = {}) {
  const mapping = {};
  const used = new Set();
  for (const h of headers) {
    if (saved[h] !== undefined) {
      mapping[h] = saved[h];
      if (![EXTRA, SKIP].includes(saved[h])) used.add(saved[h]);
    }
  }
  for (const h of headers) {
    if (mapping[h] !== undefined) continue;
    const g = guessField(h);
    if (g && !used.has(g)) {
      mapping[h] = g;
      used.add(g);
    } else {
      mapping[h] = EXTRA;
    }
  }
  return mapping;
}

export function suggestKey(headers, mapping, savedKey) {
  if (savedKey && headers.includes(savedKey)) return savedKey;
  for (const target of ['personalNumber', 'idNumber']) {
    const h = headers.find((x) => mapping[x] === target);
    if (h) return h;
  }
  return headers[0] || '';
}

export function normalizeKey(v) {
  return String(v ?? '').replace(/\s+/g, '').replace(/^0+(?=\d)/, '').trim();
}

export function normalizePhone(v) {
  let s = String(v ?? '').replace(/[^\d+]/g, '');
  if (/^5\d{8}$/.test(s)) s = '0' + s; // אקסל מוחק את ה-0 המוביל
  if (/^9725\d{8}$/.test(s)) s = '0' + s.slice(3);
  if (/^05\d{8}$/.test(s)) s = `${s.slice(0, 3)}-${s.slice(3)}`;
  return s || String(v ?? '').trim();
}

export function normalizeTeam(v) {
  const s = String(v ?? '').trim();
  const m = s.match(/^צוות\s*(.+)$/);
  return m ? m[1].trim() : s;
}

// הופך שורות לרשומות לפי המיפוי
export function buildRecords(table, mapping) {
  const { headers, rows } = table;
  const out = [];
  for (const row of rows) {
    if (row.cells.every((c) => c === '')) continue; // שורה ריקה
    const fields = {};
    const extra = {};
    const byHeader = {};
    headers.forEach((h, i) => {
      const v = row.cells[i];
      byHeader[h] = v;
      const t = mapping[h] ?? EXTRA;
      if (t === SKIP || v === '') return;
      if (t === EXTRA) extra[h] = v;
      else fields[t] = v;
    });
    if (fields.phone) fields.phone = normalizePhone(fields.phone);
    if (fields.team) fields.team = normalizeTeam(fields.team);
    const name = fields.fullName || [fields.firstName, fields.lastName].filter(Boolean).join(' ');
    out.push({ rowNum: row.rowNum, fields, extra, byHeader, name: name.trim() });
  }
  return out;
}

const shallowEqual = (a = {}, b = {}) => {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
};

// מתכנן ייבוא: מה יתווסף, מה יתעדכן, מה נכשל. לא נוגע במסד.
// existing: מערך חניכים קיימים. שדות שהוזנו באפליקציה (תפקיד, הערות וכו') לא נדרסים לעולם.
export function planImport(records, keyHeader, existing) {
  const byKey = new Map(existing.map((c) => [c.key, c]));
  const seen = new Map();
  const toAdd = [];
  const toUpdate = [];
  const failed = [];
  let unchanged = 0;
  for (const r of records) {
    const key = normalizeKey(r.byHeader[keyHeader]);
    if (!key) {
      failed.push({ rowNum: r.rowNum, reason: `חסר ערך בעמודת המפתח "${keyHeader}"`, name: r.name });
      continue;
    }
    if (seen.has(key)) {
      failed.push({ rowNum: r.rowNum, reason: `מפתח ${key} כפול בקובץ (מופיע גם בשורה ${seen.get(key)})`, name: r.name });
      continue;
    }
    seen.set(key, r.rowNum);
    const cur = byKey.get(key);
    if (!cur && !r.name) {
      failed.push({ rowNum: r.rowNum, reason: 'חסר שם (אין עמודה ממופה לשם או שהתא ריק)', name: '' });
      continue;
    }
    if (!cur) {
      toAdd.push({
        key,
        name: r.name,
        team: r.fields.team || '',
        phone: r.fields.phone || '',
        fields: r.fields,
        extra: r.extra,
        role: '',
        notes: '',
        rowNum: r.rowNum,
      });
    } else {
      // מיזוג: ערכים חדשים לא ריקים גוברים, תאים ריקים לא מוחקים מידע קיים
      const fields = { ...cur.fields, ...r.fields };
      const extra = { ...cur.extra, ...r.extra };
      const name = r.name || cur.name;
      const team = fields.team || '';
      const phone = fields.phone || '';
      const changed = name !== cur.name || team !== cur.team || phone !== cur.phone
        || !shallowEqual(fields, cur.fields) || !shallowEqual(extra, cur.extra);
      if (changed) {
        const diff = [];
        if (name !== cur.name) diff.push('שם');
        if (team !== cur.team) diff.push('צוות');
        if (phone !== cur.phone) diff.push('טלפון');
        for (const k of new Set([...Object.keys(fields), ...Object.keys(extra)])) {
          if (['team', 'phone', 'fullName', 'firstName', 'lastName'].includes(k)) continue;
          const nv = fields[k] ?? extra[k];
          const ov = (cur.fields || {})[k] ?? (cur.extra || {})[k];
          if (nv !== ov) diff.push(fieldLabel(k));
        }
        toUpdate.push({ id: cur.id, key, name, changes: { name, team, phone, fields, extra }, diff, rowNum: r.rowNum });
      } else unchanged++;
    }
  }
  return { toAdd, toUpdate, failed, unchanged };
}

export async function applyImport(db, plan) {
  const now = Date.now();
  await db.transaction('rw', db.cadets, async () => {
    for (const c of plan.toAdd) {
      const { rowNum, ...rec } = c;
      await db.cadets.add({ ...rec, createdAt: now, updatedAt: now, importedAt: now });
    }
    for (const u of plan.toUpdate) {
      await db.cadets.update(u.id, { ...u.changes, updatedAt: now, importedAt: now });
    }
  });
}

// ייצוא שורות לאקסל. columns: [{key, label}] או פונקציות
export function rowsToWorkbook(rows, columns, sheetName = 'נתונים') {
  const data = [columns.map((c) => c.label)];
  for (const r of rows) data.push(columns.map((c) => (typeof c.get === 'function' ? c.get(r) : r[c.key]) ?? ''));
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = columns.map((c) => ({ wch: Math.max(8, String(c.label).length + 4) }));
  if (!ws['!views']) ws['!views'] = [{ RTL: true }];
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  return wb;
}

export function workbookToArray(wb) {
  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
}

// slug באנגלית: דפדפנים מסוימים מחליפים שם קובץ בעברית ב-"download"
export function exportToExcel(rows, columns, slug, sheetName) {
  const d = new Date();
  const filename = `${slug}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.xlsx`;
  const wb = rowsToWorkbook(rows, columns, sheetName);
  const blob = new Blob([workbookToArray(wb)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  downloadBlob(blob, filename);
}
