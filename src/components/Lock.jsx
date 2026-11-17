import { useEffect, useState } from 'react';
import { checkPin, getPinRecord, setPin } from '../lib/pin.js';
import { db } from '../db.js';

const MIN = 4;
const MAX = 8;

export default function Lock({ onUnlock }) {
  const rec = getPinRecord();
  const mode0 = rec ? 'unlock' : 'setup';
  const [mode, setMode] = useState(mode0); // unlock | setup | confirm
  const [pin, setPinVal] = useState('');
  const [first, setFirst] = useState('');
  const [err, setErr] = useState('');
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fails, setFails] = useState(() => Number(sessionStorage.getItem('pin-fails') || 0));
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const fail = (msg) => {
    setErr(msg);
    setShake(true);
    setTimeout(() => setShake(false), 400);
    setPinVal('');
  };

  const submit = async (value) => {
    if (busy) return;
    if (mode === 'unlock') {
      setBusy(true);
      const ok = await checkPin(value);
      setBusy(false);
      if (ok) {
        sessionStorage.removeItem('pin-fails');
        onUnlock();
      } else {
        const f = fails + 1;
        setFails(f);
        sessionStorage.setItem('pin-fails', String(f));
        if (f >= 5) setWait(Math.min(300, 30 * 2 ** (f - 5)));
        fail('קוד שגוי');
      }
    } else if (mode === 'setup') {
      if (value.length < MIN) return fail(`לפחות ${MIN} ספרות`);
      setFirst(value);
      setPinVal('');
      setErr('');
      setMode('confirm');
    } else {
      if (value !== first) {
        setMode('setup');
        setFirst('');
        return fail('הקודים לא תואמים, נסה שוב');
      }
      setBusy(true);
      await setPin(value);
      setBusy(false);
      onUnlock();
    }
  };

  const press = (d) => {
    if (wait > 0 || busy) return;
    setErr('');
    const v = (pin + d).slice(0, MAX);
    setPinVal(v);
    if (mode === 'unlock' && rec && v.length === rec.len) submit(v);
  };

  const forgot = async () => {
    if (!confirm('איפוס הקוד ימחק את כל הנתונים במכשיר. אפשר לשחזר אחר כך מקובץ גיבוי. להמשיך?')) return;
    if (!confirm('בטוח? הפעולה לא ניתנת לביטול.')) return;
    await db.delete();
    localStorage.clear();
    location.reload();
  };

  const title = mode === 'unlock' ? 'הזן קוד' : mode === 'setup' ? 'בחר קוד כניסה' : 'הזן את הקוד שוב';
  const len = mode === 'unlock' && rec ? rec.len : Math.max(MIN, pin.length);

  return (
    <div className="lock">
      <img src="icon.svg" alt="" width="64" height="64" />
      <h1>{title}</h1>
      {mode !== 'unlock' && <p className="muted small" style={{ margin: 0, textAlign: 'center' }}>{MIN}–{MAX} ספרות. הקוד נשמר רק במכשיר.</p>}
      <div className={`pin-dots ${shake ? 'shake' : ''}`} aria-label={`הוזנו ${pin.length} ספרות`}>
        {Array.from({ length: len }, (_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}
      </div>
      <div style={{ minHeight: 24, color: 'var(--danger)', fontWeight: 600 }}>
        {wait > 0 ? `יותר מדי ניסיונות. המתן ${wait} שניות` : err}
      </div>
      <div className="keypad">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <button key={d} onClick={() => press(String(d))}>{d}</button>)}
        <button className="ghost" onClick={() => setPinVal(pin.slice(0, -1))} aria-label="מחק">⌫</button>
        <button onClick={() => press('0')}>0</button>
        {mode === 'unlock'
          ? <span />
          : <button className="ghost" onClick={() => submit(pin)} disabled={pin.length < MIN} aria-label="אישור">אישור</button>}
      </div>
      {mode === 'unlock' && <button className="btn ghost small" onClick={forgot}>שכחתי את הקוד</button>}
    </div>
  );
}
