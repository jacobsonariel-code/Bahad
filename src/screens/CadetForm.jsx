import { useState } from 'react';
import { db } from '../db.js';
import { normalizeKey, normalizePhone, normalizeTeam } from '../lib/excel.js';
import { Field, Modal, useToast } from '../components/ui.jsx';

// הוספה/עריכה ידנית של פרטי בסיס של חניך
export default function CadetForm({ cadet, onClose }) {
  const toast = useToast();
  const [f, setF] = useState({ key: cadet?.key || '', name: cadet?.name || '', team: cadet?.team || '', phone: cadet?.phone || '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const key = normalizeKey(f.key);
    if (!key || !f.name.trim()) return setErr('חובה מפתח (מ.א) ושם');
    const clash = await db.cadets.where('key').equals(key).first();
    if (clash && clash.id !== cadet?.id) return setErr(`כבר קיים חניך עם המפתח ${key}: ${clash.name}`);
    const data = { key, name: f.name.trim(), team: normalizeTeam(f.team), phone: f.phone ? normalizePhone(f.phone) : '', updatedAt: Date.now() };
    if (cadet) {
      await db.cadets.update(cadet.id, { ...data, fields: { ...cadet.fields, team: data.team, phone: data.phone } });
    } else {
      await db.cadets.add({ ...data, fields: { team: data.team, phone: data.phone }, extra: {}, role: '', notes: '', createdAt: Date.now() });
    }
    toast('נשמר');
    onClose();
  };

  return (
    <Modal title={cadet ? 'עריכת פרטים' : 'הוספת חניך'} onClose={onClose}>
      <form onSubmit={save}>
        {err && <div className="alert danger">{err}</div>}
        <Field label="מפתח (מספר אישי)"><input type="text" inputMode="numeric" value={f.key} onChange={set('key')} /></Field>
        <Field label="שם"><input type="text" value={f.name} onChange={set('name')} /></Field>
        <Field label="צוות"><input type="text" value={f.team} onChange={set('team')} /></Field>
        <Field label="טלפון"><input type="tel" value={f.phone} onChange={set('phone')} /></Field>
        {cadet && <p className="small muted">שים לב: ייבוא חוזר מהאקסל יעדכן את השדות האלה לפי הקובץ.</p>}
        <button className="btn primary block" type="submit">שמירה</button>
      </form>
    </Modal>
  );
}
