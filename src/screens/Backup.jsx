import { useState } from 'react';
import { db } from '../db.js';
import { MIN_PASSWORD, createBackup, fullWorkbook, lastBackupAt, markBackup, openBackup, restoreAll, summarize } from '../lib/backup.js';
import { workbookToArray } from '../lib/excel.js';
import { shareOrDownload } from '../lib/download.js';
import { Card, Field, Screen, useToast } from '../components/ui.jsx';

const LABELS = {
  cadets: 'חניכים', absences: 'היעדרויות', gimelim: 'גימלים', discipline: 'משמעת', tasks: 'משימות', activities: 'פעילויות',
  inspections: 'בדיקות', defects: 'ליקויים', blockers: 'מה מפריע', routines: 'סעיפי שגרה', routineChecks: 'סימוני שגרה', settings: 'הגדרות',
};
const dateStamp = () => new Date().toISOString().slice(0, 10);

export default function Backup() {
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [file, setFile] = useState(null);
  const [rpw, setRpw] = useState('');
  const [opened, setOpened] = useState(null);
  const last = lastBackupAt();

  const backup = async (e) => {
    e.preventDefault();
    if (pw.length < MIN_PASSWORD) return setMsg({ t: 'danger', m: `סיסמה של לפחות ${MIN_PASSWORD} תווים` });
    if (pw !== pw2) return setMsg({ t: 'danger', m: 'הסיסמאות לא תואמות' });
    setBusy(true);
    try {
      const enc = await createBackup(db, pw);
      const blob = new Blob([JSON.stringify(enc)], { type: 'application/json' });
      const r = await shareOrDownload(blob, `bahad-backup-${dateStamp()}.bahad.json`);
      if (r !== 'cancelled') { markBackup(); setMsg({ t: 'ok', m: 'הגיבוי נוצר. שמור אותו מחוץ לטלפון (דרייב/מחשב) וזכור את הסיסמה — בלעדיה אי אפשר לשחזר.' }); setPw(''); setPw2(''); }
    } catch (ex) {
      setMsg({ t: 'danger', m: ex.message });
    } finally { setBusy(false); }
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { setFile(JSON.parse(await f.text())); setOpened(null); setMsg(null); } catch { setMsg({ t: 'danger', m: 'הקובץ לא קריא' }); }
  };

  const open = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { setOpened(await openBackup(file, rpw)); setMsg(null); } catch (ex) { setMsg({ t: 'danger', m: ex.message }); } finally { setBusy(false); }
  };

  const restore = async () => {
    if (!confirm('השחזור יחליף את כל הנתונים הנוכחיים במכשיר בנתוני הגיבוי. להמשיך?')) return;
    setBusy(true);
    await restoreAll(db, opened);
    setBusy(false);
    toast('השחזור הושלם');
    setTimeout(() => { location.hash = '/'; location.reload(); }, 600);
  };

  const excel = async () => {
    const wb = await fullWorkbook(db);
    const blob = new Blob([workbookToArray(wb)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    await shareOrDownload(blob, `bahad-export-${dateStamp()}.xlsx`);
  };

  return (
    <Screen title="גיבוי, שחזור וייצוא" backTo="/more">
      {msg && <div className={`alert ${msg.t}`}>{msg.m}</div>}
      <Card title="גיבוי מוצפן">
        <p className="small muted" style={{ marginTop: 0 }}>
          כל הנתונים נארזים לקובץ JSON מוצפן (AES-256) בסיסמה שתבחר. {last ? `גיבוי אחרון: ${new Date(last).toLocaleDateString('he-IL')}.` : 'עוד לא בוצע גיבוי.'}
        </p>
        <form onSubmit={backup}>
          <Field label="סיסמת גיבוי"><input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Field label="סיסמה שוב"><input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
          <button className="btn primary block" type="submit" disabled={busy}>יצירת גיבוי</button>
        </form>
      </Card>

      <Card title="שחזור מגיבוי">
        <label className="btn block">
          בחירת קובץ גיבוי
          <input type="file" accept=".json,application/json" onChange={onFile} hidden />
        </label>
        {file && !opened && (
          <form onSubmit={open} style={{ marginTop: 10 }}>
            <Field label="סיסמת הגיבוי"><input type="password" autoComplete="off" value={rpw} onChange={(e) => setRpw(e.target.value)} /></Field>
            <button className="btn primary block" type="submit" disabled={busy || !rpw}>פענוח</button>
          </form>
        )}
        {opened && (
          <div style={{ marginTop: 10 }}>
            <div className="alert info small">
              גיבוי מ-{new Date(opened.exportedAt).toLocaleString('he-IL')}:<br />
              {Object.entries(summarize(opened)).filter(([, n]) => n).map(([k, n]) => `${LABELS[k] || k}: ${n}`).join(' · ')}
            </div>
            <button className="btn danger block" onClick={restore} disabled={busy}>שחזור — החלפת כל הנתונים</button>
          </div>
        )}
      </Card>

      <Card title="ייצוא מלא לאקסל">
        <p className="small muted" style={{ marginTop: 0 }}>קובץ אקסל עם גיליון לכל סוג נתונים. <b>קובץ האקסל לא מוצפן</b> — לשיתוף זהיר בלבד. הערות פרט כלולות בגיליון החניכים.</p>
        <button className="btn block" onClick={excel}>ייצוא לאקסל</button>
        <p className="small muted">ייצוא של רשימה מסוננת — מכפתור "ייצוא לאקסל" בכל מסך.</p>
      </Card>
    </Screen>
  );
}
