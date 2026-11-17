import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getSetting, setSetting } from '../db.js';
import { PRINCIPLES_DEFAULT } from '../lib/routines.js';
import { Card, Screen, useToast } from '../components/ui.jsx';

export default function Principles() {
  const toast = useToast();
  const text = useLiveQuery(() => getSetting('principles', PRINCIPLES_DEFAULT), []);
  const [draft, setDraft] = useState(null);
  if (text === undefined) return <Screen title="דגשים לתפקיד" backTo="/more" />;
  const lines = text.split('\n');
  return (
    <Screen title="דגשים לתפקיד" backTo="/more"
      actions={draft === null && <button className="icon-btn" aria-label="עריכה" onClick={() => setDraft(text)}>✎</button>}>
      {draft === null ? (
        <Card>
          <div className="prose">
            {lines.map((l, i) => (/^\s*\d+[.)]\s/.test(l) || i === 0 ? <h3 key={i}>{l}</h3> : <div key={i}>{l || ' '}</div>))}
          </div>
        </Card>
      ) : (
        <>
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} style={{ minHeight: '60dvh' }} aria-label="טקסט הדגשים" />
          <div className="grid2" style={{ marginTop: 8 }}>
            <button className="btn primary" onClick={async () => { await setSetting('principles', draft); setDraft(null); toast('נשמר'); }}>שמירה</button>
            <button className="btn" onClick={() => setDraft(null)}>ביטול</button>
          </div>
          <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => confirm('לשחזר את טקסט ברירת המחדל?') && setDraft(PRINCIPLES_DEFAULT)}>שחזור ברירת מחדל</button>
        </>
      )}
    </Screen>
  );
}
