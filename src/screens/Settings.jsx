import { useEffect, useState } from 'react';
import { db } from '../db.js';
import { checkPin, setPin } from '../lib/pin.js';
import { sampleWorkbookArray } from '../lib/sample.js';
import { Card, Field, Screen, downloadBlob, useToast } from '../components/ui.jsx';

export default function Settings() {
  const toast = useToast();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [next2, setNext2] = useState('');
  const [msg, setMsg] = useState(null);
  const [usage, setUsage] = useState(null);
  const [persisted, setPersisted] = useState(null);

  useEffect(() => {
    navigator.storage?.estimate?.().then(setUsage).catch(() => {});
    navigator.storage?.persisted?.().then(setPersisted).catch(() => {});
  }, []);

  const changePin = async (e) => {
    e.preventDefault();
    if (!(await checkPin(cur))) return setMsg({ t: 'danger', m: 'הקוד הנוכחי שגוי' });
    if (!/^\d{4,8}$/.test(next)) return setMsg({ t: 'danger', m: 'קוד חדש: 4–8 ספרות' });
    if (next !== next2) return setMsg({ t: 'danger', m: 'הקודים החדשים לא תואמים' });
    await setPin(next);
    setCur(''); setNext(''); setNext2('');
    setMsg({ t: 'ok', m: 'הקוד הוחלף' });
  };

  const sample = (v) => {
    downloadBlob(new Blob([sampleWorkbookArray(v)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      v === 1 ? 'cadets-sample.xlsx' : 'cadets-sample-v2.xlsx');
    toast('קובץ הדוגמה הורד');
  };

  const wipe = async () => {
    if (!confirm('למחוק את כל הנתונים מהמכשיר? מומלץ לגבות קודם.')) return;
    if (prompt('כדי לאשר הקלד: מחק') !== 'מחק') return;
    await db.delete();
    localStorage.clear();
    location.reload();
  };

  return (
    <Screen title="הגדרות ואבטחה" backTo="/more">
      <Card title="נעילה">
        <button className="btn block" onClick={() => window.dispatchEvent(new Event('app-lock'))}>נעל עכשיו</button>
        <p className="small muted">האפליקציה ננעלת בכל פתיחה ואחרי 3 דקות ברקע.</p>
      </Card>

      <Card title="החלפת קוד">
        <form onSubmit={changePin}>
          {msg && <div className={`alert ${msg.t}`}>{msg.m}</div>}
          <Field label="קוד נוכחי"><input type="password" inputMode="numeric" autoComplete="off" value={cur} onChange={(e) => setCur(e.target.value)} /></Field>
          <Field label="קוד חדש"><input type="password" inputMode="numeric" autoComplete="off" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
          <Field label="קוד חדש שוב"><input type="password" inputMode="numeric" autoComplete="off" value={next2} onChange={(e) => setNext2(e.target.value)} /></Field>
          <button className="btn primary block" type="submit">החלפה</button>
        </form>
      </Card>

      <Card title="אחסון">
        <p className="small" style={{ marginTop: 0 }}>
          כל הנתונים נשמרים רק במכשיר הזה, בדפדפן. אין שרת ואין שליחה החוצה.
          {usage && ` בשימוש: ${(usage.usage / 1024 / 1024).toFixed(1)} MB.`}
          {persisted === true && ' האחסון מוגן ממחיקה אוטומטית.'}
          {persisted === false && ' הדפדפן עלול למחוק נתונים כשחסר מקום — התקן למסך הבית וגבה באופן קבוע.'}
        </p>
      </Card>

      <Card title="קבצי דוגמה (נתונים מומצאים)">
        <p className="small muted" style={{ marginTop: 0 }}>לתרגול הייבוא. ייבוא הדוגמה יוסיף חניכים מומצאים — עדיף לנסות לפני ייבוא אמיתי ואז למחוק.</p>
        <div className="grid2">
          <button className="btn" onClick={() => sample(1)}>קובץ דוגמה</button>
          <button className="btn" onClick={() => sample(2)}>דוגמה לייבוא חוזר</button>
        </div>
      </Card>

      <Card title="אזור מסוכן">
        <button className="btn danger block" onClick={wipe}>מחיקת כל הנתונים</button>
      </Card>
      <p className="small muted" style={{ textAlign: 'center' }}>גרסה {__APP_VERSION__}</p>
    </Screen>
  );
}
