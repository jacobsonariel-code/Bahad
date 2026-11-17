import { describe, it, expect, beforeEach } from 'vitest';
import * as XLSX from 'xlsx';
import { db } from '../src/db.js';
import { createBackup, fullWorkbook, openBackup, restoreAll, summarize } from '../src/lib/backup.js';
import { applyImport, buildRecords, planImport, readWorkbook, sheetTable, suggestMapping, suggestKey } from '../src/lib/excel.js';
import { sampleWorkbookArray } from '../src/lib/sample.js';
import { seedRoutines } from '../src/lib/routines.js';

async function fill() {
  const { wb } = readWorkbook(sampleWorkbookArray(1));
  const t = sheetTable(wb, 'צוערים');
  const m = suggestMapping(t.headers);
  await applyImport(db, planImport(buildRecords(t, m), suggestKey(t.headers, m), []));
  const c = await db.cadets.where('key').equals('8100100').first();
  await db.cadets.update(c.id, { notes: 'הערת פרט סודית', role: 'רס"ר צוערים' });
  await db.discipline.add({ cadetId: c.id, team: '1', date: '2026-11-17', offense: 'איחור', decision: 'אזהרה' });
  await db.tasks.add({ title: 'משימה', status: 'פתוח', due: '2026-11-18' });
  await seedRoutines(db);
  return c.id;
}

beforeEach(async () => { await db.delete(); await db.open(); });

describe('גיבוי ושחזור', () => {
  it('גיבוי מוצפן ושחזור מלא אחרי מחיקה', async () => {
    const id = await fill();
    const before = summarize({ tables: Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()]))) });
    const file = await createBackup(db, 'סיסמה123');
    const json = JSON.stringify(file);
    expect(json).not.toContain('הערת פרט סודית');
    expect(json).not.toContain('8100100');

    await db.delete(); await db.open();
    expect(await db.cadets.count()).toBe(0);

    const data = await openBackup(JSON.parse(json), 'סיסמה123');
    expect(summarize(data)).toEqual(before);
    await restoreAll(db, data);
    expect(await db.cadets.count()).toBe(40);
    const c = await db.cadets.get(id);
    expect(c.notes).toBe('הערת פרט סודית');
    expect(await db.discipline.count()).toBe(1);
    expect(await db.routines.count()).toBe(11);
  });

  it('סיסמה שגויה לא משנה כלום', async () => {
    await fill();
    const file = await createBackup(db, 'abcdef');
    await expect(openBackup(file, 'abcdeg')).rejects.toThrow(/סיסמה שגויה/);
    expect(await db.cadets.count()).toBe(40);
  });

  it('סיסמה קצרה נדחית', async () => {
    await expect(createBackup(db, '123')).rejects.toThrow();
  });

  it('קובץ שאינו גיבוי נדחה', async () => {
    await expect(openBackup({ hello: 1 }, 'abcdef')).rejects.toThrow(/לא קובץ גיבוי/);
  });
});

describe('ייצוא מלא לאקסל', () => {
  it('גיליון לכל סוג נתונים', async () => {
    await fill();
    const wb = await fullWorkbook(db);
    expect(wb.SheetNames).toEqual(['חניכים', 'היעדרויות', 'גימלים', 'משמעת', 'משימות', 'לו"ז', 'בדיקות פתע', 'ליקויים', 'מה מפריע']);
    const rows = XLSX.utils.sheet_to_json(wb.Sheets['חניכים']);
    expect(rows).toHaveLength(40);
    expect(rows[0]['תפקיד צוער']).toBe('רס"ר צוערים');
    const back = XLSX.read(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
    expect(XLSX.utils.sheet_to_json(back.Sheets['משמעת'])[0]['החלטה']).toBe('אזהרה');
  });
});
