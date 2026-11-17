import { useMemo, useState } from 'react';
import { db, getSetting, setSetting } from '../db.js';
import {
  EXTRA, FIELDS, SKIP, applyImport, buildRecords, planImport, readWorkbook, sheetTable, suggestKey, suggestMapping,
} from '../lib/excel.js';
import { Card, Field, Screen, useToast } from '../components/ui.jsx';
import { go } from '../router.js';

export default function Import() {
  const toast = useToast();
  const [step, setStep] = useState('file'); // file | sheet | map | report | done
  const [fileName, setFileName] = useState('');
  const [wb, setWb] = useState(null);
  const [sheets, setSheets] = useState([]);
  const [sheet, setSheet] = useState('');
  const [table, setTable] = useState(null);
  const [mapping, setMapping] = useState({});
  const [keyHeader, setKeyHeader] = useState('');
  const [plan, setPlan] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setErr('');
    try {
      const buf = await f.arrayBuffer();
      const { wb: w, sheetNames } = readWorkbook(buf);
      setFileName(f.name);
      setWb(w);
      setSheets(sheetNames);
      const saved = await getSetting('importMapping', null);
      const pre = saved?.sheetName && sheetNames.includes(saved.sheetName) ? saved.sheetName : sheetNames[0];
      setSheet(pre);
      if (sheetNames.length === 1) await chooseSheet(w, pre);
      else setStep('sheet');
    } catch (ex) {
      setErr('לא הצלחתי לקרוא את הקובץ. ודא שזה קובץ אקסל (.xlsx).');
      console.error(ex);
    } finally {
      e.target.value = '';
    }
  };

  const chooseSheet = async (w, name) => {
    const t = sheetTable(w, name);
    if (!t.headers.length) {
      setErr(`בגיליון "${name}" לא נמצאה שורת כותרות`);
      return;
    }
    const saved = (await getSetting('importMapping', null)) || {};
    const m = suggestMapping(t.headers, saved.mapping || {});
    setTable(t);
    setSheet(name);
    setMapping(m);
    setKeyHeader(suggestKey(t.headers, m, saved.keyHeader));
    setErr('');
    setStep('map');
  };

  const dupTargets = useMemo(() => {
    const count = {};
    for (const v of Object.values(mapping)) if (v !== EXTRA && v !== SKIP) count[v] = (count[v] || 0) + 1;
    return new Set(Object.keys(count).filter((k) => count[k] > 1));
  }, [mapping]);

  const hasName = Object.values(mapping).some((v) => ['fullName', 'firstName', 'lastName'].includes(v));

  const preview = async () => {
    setBusy(true);
    const records = buildRecords(table, mapping);
    const existing = await db.cadets.toArray();
    setPlan(planImport(records, keyHeader, existing));
    setBusy(false);
    setStep('report');
  };

  const apply = async () => {
    setBusy(true);
    await applyImport(db, plan);
    await setSetting('importMapping', { mapping, keyHeader, sheetName: sheet, savedAt: Date.now() });
    setBusy(false);
    setStep('done');
    toast('הייבוא נשמר');
  };

  const sampleVals = (i) => table.rows.map((r) => r.cells[i]).filter(Boolean).slice(0, 2).join(' · ');

  return (
    <Screen title="ייבוא חניכים מאקסל" backTo="/cadets">
      {err && <div className="alert danger">{err}</div>}

      {step === 'file' && (
        <Card>
          <p>בחר קובץ אקסל עם רשימת החניכים. הקובץ נקרא רק במכשיר ולא נשמר — רק הנתונים שתבחר לייבא.</p>
          <label className="btn primary block">
            בחירת קובץ .xlsx
            <input type="file" accept=".xlsx,.xls,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" onChange={onFile} hidden />
          </label>
          <p className="small muted">ייבוא חוזר מעדכן חניכים קיימים לפי המפתח ומוסיף חדשים. נתונים שהוזנו באפליקציה (נוכחות, גימלים, משמעת, הערות, תפקיד) לא נמחקים.</p>
        </Card>
      )}

      {step === 'sheet' && (
        <Card title={`בחירת גיליון — ${fileName}`}>
          <div className="stack">
            {sheets.map((s) => (
              <button key={s} className={`btn block ${s === sheet ? 'primary' : ''}`} onClick={() => chooseSheet(wb, s)}>{s}</button>
            ))}
          </div>
        </Card>
      )}

      {step === 'map' && table && (
        <>
          <div className="alert info small">
            גיליון "{sheet}" · שורת כותרות {table.headerRow} · {table.rows.filter((r) => r.cells.some(Boolean)).length} שורות.
            ההצעה מבוססת על שמות הכותרות ועל המיפוי מהייבוא הקודם. אפשר לשנות כל עמודה.
          </div>
          <Card title="מיפוי עמודות">
            {table.headers.map((h, i) => (
              <div key={h} style={{ borderBottom: '1px solid var(--line)', padding: '8px 0' }}>
                <div className="row">
                  <div className="grow">
                    <b>{h}</b>
                    <div className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sampleVals(i) || '—'}</div>
                  </div>
                  {h === keyHeader && <span className="chip info">מפתח</span>}
                </div>
                <select
                  aria-label={`מיפוי עבור ${h}`}
                  value={mapping[h]}
                  onChange={(e) => setMapping({ ...mapping, [h]: e.target.value })}
                  style={dupTargets.has(mapping[h]) ? { borderColor: 'var(--danger)' } : undefined}
                >
                  {FIELDS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                  <option value={EXTRA}>שדה נוסף בשם "{h}"</option>
                  <option value={SKIP}>לא לייבא</option>
                </select>
                {dupTargets.has(mapping[h]) && <div className="small" style={{ color: 'var(--danger)' }}>שדה זה ממופה ליותר מעמודה אחת</div>}
              </div>
            ))}
          </Card>
          <Card title="מפתח ייחודי">
            <p className="small muted" style={{ marginTop: 0 }}>לפי העמודה הזו מזהים חניך קיים בייבוא חוזר. מומלץ: מספר אישי.</p>
            <select aria-label="עמודת מפתח" value={keyHeader} onChange={(e) => setKeyHeader(e.target.value)}>
              {table.headers.filter((h) => mapping[h] !== SKIP).map((h) => <option key={h} value={h}>{h}</option>)}
            </select>
          </Card>
          {!hasName && <div className="alert warn">אף עמודה לא ממופה לשם. חניכים חדשים ייכשלו.</div>}
          <button className="btn primary block" disabled={busy || dupTargets.size > 0 || !keyHeader} onClick={preview}>המשך לדוח לפני שמירה</button>
        </>
      )}

      {step === 'report' && plan && (
        <>
          <div className="stat-row">
            <div className="stat"><b style={{ color: 'var(--ok)' }}>{plan.toAdd.length}</b><span>יתווספו</span></div>
            <div className="stat"><b style={{ color: 'var(--info)' }}>{plan.toUpdate.length}</b><span>יעודכנו</span></div>
            <div className="stat"><b style={{ color: plan.failed.length ? 'var(--danger)' : undefined }}>{plan.failed.length}</b><span>נכשלו</span></div>
          </div>
          {plan.unchanged > 0 && <p className="small muted">{plan.unchanged} חניכים ללא שינוי.</p>}
          {plan.failed.length > 0 && (
            <Card title="שורות שנכשלו" count={plan.failed.length}>
              <ul className="list">
                {plan.failed.map((f) => (
                  <li key={f.rowNum} className="small" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                    <b>שורה {f.rowNum}</b>{f.name && ` (${f.name})`}: {f.reason}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {plan.toAdd.length > 0 && (
            <Card title="חדשים" count={plan.toAdd.length}>
              <div className="small">{plan.toAdd.map((c) => `${c.name}${c.team ? ` (${c.team})` : ''}`).join(' · ')}</div>
            </Card>
          )}
          {plan.toUpdate.length > 0 && (
            <Card title="עדכונים" count={plan.toUpdate.length}>
              <ul className="list small">
                {plan.toUpdate.map((u) => <li key={u.id} style={{ padding: '4px 0' }}><b>{u.name}</b>: {u.diff.join(', ') || 'שדות'}</li>)}
              </ul>
            </Card>
          )}
          <div className="grid2">
            <button className="btn" onClick={() => setStep('map')}>חזרה למיפוי</button>
            <button className="btn primary" disabled={busy || (!plan.toAdd.length && !plan.toUpdate.length)} onClick={apply}>שמירה</button>
          </div>
        </>
      )}

      {step === 'done' && plan && (
        <Card>
          <div className="alert ok">נוספו {plan.toAdd.length}, עודכנו {plan.toUpdate.length}{plan.failed.length ? `, ${plan.failed.length} שורות לא יובאו` : ''}. המיפוי נשמר לייבוא הבא.</div>
          <button className="btn primary block" onClick={() => go('/cadets')}>לרשימת החניכים</button>
        </Card>
      )}
    </Screen>
  );
}
