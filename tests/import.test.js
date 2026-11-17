import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { db } from '../src/db.js';
import {
  EXTRA, SKIP, applyImport, buildRecords, guessField, planImport, readWorkbook, sheetTable, suggestKey, suggestMapping,
} from '../src/lib/excel.js';
import { sampleWorkbookArray } from '../src/lib/sample.js';

const load = (v) => {
  // מעדיף את הקובץ שנוצר ב-npm run sample; אחרת מייצר בזיכרון
  const p = new URL(`../sample/cadets-sample${v === 2 ? '-v2' : ''}.xlsx`, import.meta.url);
  const buf = existsSync(p) ? readFileSync(p) : Buffer.from(sampleWorkbookArray(v));
  return readWorkbook(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
};

async function runImport(v, saved = {}) {
  const { wb, sheetNames } = load(v);
  const table = sheetTable(wb, sheetNames[0]);
  const mapping = suggestMapping(table.headers, saved.mapping);
  const keyHeader = suggestKey(table.headers, mapping, saved.keyHeader);
  const plan = planImport(buildRecords(table, mapping), keyHeader, await db.cadets.toArray());
  return { table, mapping, keyHeader, plan };
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('קריאת קובץ הדוגמה', () => {
  it('מזהה גיליונות ושורת כותרות שאינה הראשונה', () => {
    const { wb, sheetNames } = load(1);
    expect(sheetNames).toEqual(['צוערים', 'סיכום']);
    const t = sheetTable(wb, 'צוערים');
    expect(t.headerRow).toBe(3);
    expect(t.headers).toContain('מ.א');
    expect(t.headers).toContain('שם פרטי');
  });
});

describe('הצעת מיפוי', () => {
  it('מנחש לפי שמות כותרות', () => {
    expect(guessField('מ.א')).toBe('personalNumber');
    expect(guessField('מספר אישי')).toBe('personalNumber');
    expect(guessField('שם פרטי')).toBe('firstName');
    expect(guessField('שם משפחה')).toBe('lastName');
    expect(guessField('שם')).toBe('fullName');
    expect(guessField('טלפון נייד')).toBe('phone');
    expect(guessField('צוות')).toBe('team');
    expect(guessField('ת.ז')).toBe('idNumber');
    expect(guessField('הערות מהמחלקה')).toBe(null);
  });
  it('עמודה לא מוכרת נשמרת כשדה נוסף, ומיפוי שמור גובר', () => {
    const h = ['מ.א', 'שם', 'הערות מהמחלקה', 'ישוב'];
    expect(suggestMapping(h)['הערות מהמחלקה']).toBe(EXTRA);
    const m = suggestMapping(h, { 'ישוב': SKIP });
    expect(m['ישוב']).toBe(SKIP);
    expect(suggestKey(h, m)).toBe('מ.א');
  });
});

describe('ייבוא ראשון', () => {
  it('מוסיף 40 ומדווח על 2 שורות שגויות', async () => {
    const { plan } = await runImport(1);
    expect(plan.toAdd).toHaveLength(40);
    expect(plan.toUpdate).toHaveLength(0);
    expect(plan.failed).toHaveLength(2);
    expect(plan.failed[0].reason).toMatch(/חסר ערך/);
    expect(plan.failed[1].reason).toMatch(/כפול/);
    const c = plan.toAdd[0];
    expect(c.key).toBe('8100100');
    expect(c.team).toBe('1'); // "צוות 1" מנורמל
    expect(c.phone).toMatch(/^05\d-\d{7}$/); // 0 מוביל הוחזר
    expect(c.name.split(' ').length).toBeGreaterThanOrEqual(2);
    await applyImport(db, plan);
    expect(await db.cadets.count()).toBe(40);
  });
});

describe('ייבוא חוזר', () => {
  it('מעדכן קיימים, מוסיף חדשים ולא מוחק נתונים מהאפליקציה', async () => {
    const first = await runImport(1);
    await applyImport(db, first.plan);
    const c0 = await db.cadets.where('key').equals('8100100').first();
    await db.cadets.update(c0.id, { role: 'אחראי נשק', notes: 'הערה אישית' });
    await db.gimelim.add({ cadetId: c0.id, from: '2026-11-17', to: '2026-11-19', reason: 'גימלי נעליים' });

    const saved = { mapping: first.mapping, keyHeader: first.keyHeader };
    const second = await runImport(2, saved);
    expect(second.plan.toAdd.map((c) => c.key).sort()).toEqual(['8100500', '8100501']);
    expect(second.plan.toUpdate).toHaveLength(3); // טלפון, צוות, ישוב
    expect(second.plan.unchanged).toBe(37);
    expect(second.plan.failed).toHaveLength(2);
    await applyImport(db, second.plan);

    expect(await db.cadets.count()).toBe(42);
    const after = await db.cadets.get(c0.id);
    expect(after.phone).toBe('052-9999999');
    expect(after.role).toBe('אחראי נשק');
    expect(after.notes).toBe('הערה אישית');
    expect(await db.gimelim.where('cadetId').equals(c0.id).count()).toBe(1);
    const moved = await db.cadets.where('key').equals('8100101').first();
    expect(moved.team).toBe('2');
  });

  it('ייבוא זהה פעמיים לא משנה כלום', async () => {
    const a = await runImport(1);
    await applyImport(db, a.plan);
    const b = await runImport(1, { mapping: a.mapping, keyHeader: a.keyHeader });
    expect(b.plan.toAdd).toHaveLength(0);
    expect(b.plan.toUpdate).toHaveLength(0);
    expect(b.plan.unchanged).toBe(40);
  });

  it('"לא לייבא" באמת לא מייבא', async () => {
    const { wb, sheetNames } = load(1);
    const table = sheetTable(wb, sheetNames[0]);
    const mapping = { ...suggestMapping(table.headers), 'ת.ז': SKIP };
    const plan = planImport(buildRecords(table, mapping), 'מ.א', []);
    expect(plan.toAdd[0].fields.idNumber).toBeUndefined();
    expect(plan.toAdd[0].extra['ת.ז']).toBeUndefined();
  });
});
