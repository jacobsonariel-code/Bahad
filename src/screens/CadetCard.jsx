import { Fragment, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db.js';
import { covers, fmt, today } from '../lib/dates.js';
import { fieldLabel } from '../lib/excel.js';
import { CADET_ROLES, OFFENSE_TYPES } from '../lib/queries.js';
import { rangeText } from '../lib/exports.js';
import { Card, Empty, Field, Modal, Screen, useToast } from '../components/ui.jsx';
import { back, go } from '../router.js';
import CadetForm from './CadetForm.jsx';

const HIDDEN_FIELDS = ['fullName', 'firstName', 'lastName', 'team', 'phone'];

export default function CadetCard({ id }) {
  const toast = useToast();
  const cadet = useLiveQuery(() => db.cadets.get(id), [id]);
  const absences = useLiveQuery(() => db.absences.where('cadetId').equals(id).reverse().sortBy('from'), [id]) || [];
  const gimelim = useLiveQuery(() => db.gimelim.where('cadetId').equals(id).reverse().sortBy('from'), [id]) || [];
  const discipline = useLiveQuery(() => db.discipline.where('cadetId').equals(id).reverse().sortBy('date'), [id]) || [];
  const tasks = useLiveQuery(() => db.tasks.where('cadetId').equals(id).toArray(), [id]) || [];
  const [modal, setModal] = useState(null); // {kind, entry}
  const [notes, setNotes] = useState('');
  const [role, setRole] = useState('');

  useEffect(() => {
    if (cadet) { setNotes(cadet.notes || ''); setRole(cadet.role || ''); }
  }, [cadet?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (cadet === undefined) return <Screen title="" backTo="/cadets" />;
  if (cadet === null) return <Screen title="לא נמצא" backTo="/cadets"><Empty>החניך לא קיים.</Empty></Screen>;

  const t = today();
  const saveField = async (patch) => {
    await db.cadets.update(id, { ...patch, updatedAt: Date.now() });
    toast('נשמר');
  };

  const remove = async () => {
    if (!confirm(`למחוק את ${cadet.name} וכל הנתונים שלו (נוכחות, גימלים, משמעת)?`)) return;
    await db.transaction('rw', db.cadets, db.absences, db.gimelim, db.discipline, db.tasks, async () => {
      await db.absences.where('cadetId').equals(id).delete();
      await db.gimelim.where('cadetId').equals(id).delete();
      await db.discipline.where('cadetId').equals(id).delete();
      await db.tasks.where('cadetId').equals(id).modify({ cadetId: null });
      await db.cadets.delete(id);
    });
    back('/cadets');
  };

  const fieldRows = [
    ...Object.entries(cadet.fields || {}).filter(([k]) => !HIDDEN_FIELDS.includes(k)).map(([k, v]) => [fieldLabel(k), v]),
    ...Object.entries(cadet.extra || {}),
  ];

  return (
    <Screen title={cadet.name} backTo="/cadets" actions={<button className="icon-btn" aria-label="עריכה" onClick={() => setModal({ kind: 'edit' })}>✎</button>}>
      <Card>
        <div className="row">
          <div className="grow">
            <div><b>{cadet.team ? `צוות ${cadet.team}` : 'ללא צוות'}</b> · {cadet.key}</div>
            {cadet.phone && <a href={`tel:${cadet.phone.replace(/-/g, '')}`} style={{ fontSize: 18 }}>{cadet.phone}</a>}
          </div>
          {absences.some((a) => covers(a.from, a.to, t)) && <span className="chip danger">חסר היום</span>}
          {gimelim.some((a) => covers(a.from, a.to, t)) && <span className="chip warn">גימלים</span>}
        </div>
      </Card>

      <Card title="תפקיד צוער">
        <div className="row">
          <input className="grow" type="text" list="roles" value={role} onChange={(e) => setRole(e.target.value)} placeholder="למשל: אחראי נשק" aria-label="תפקיד צוער" />
          <button className="btn small" disabled={role === (cadet.role || '')} onClick={() => saveField({ role: role.trim() })}>שמירה</button>
        </div>
        <datalist id="roles">{CADET_ROLES.map((r) => <option key={r} value={r} />)}</datalist>
      </Card>

      <Card title="נוכחות / היעדרויות" count={absences.length} actions={<button className="btn small" onClick={() => setModal({ kind: 'absence' })}>+ היעדרות</button>}>
        {absences.length === 0 ? <Empty>אין היעדרויות רשומות.</Empty> : (
          <div className="list">
            {absences.map((a) => (
              <button key={a.id} className="list-item" onClick={() => setModal({ kind: 'absence', entry: a })}>
                <div className="main"><div className="title">{rangeText(a)}</div><div className="sub">{a.reason || '—'}</div></div>
                {covers(a.from, a.to, t) && <span className="chip danger">היום</span>}
              </button>
            ))}
          </div>
        )}
      </Card>

      <Card title="גימלים" count={gimelim.length} actions={<button className="btn small" onClick={() => setModal({ kind: 'gimel' })}>+ גימלים</button>}>
        {gimelim.length === 0 ? <Empty>אין גימלים.</Empty> : (
          <div className="list">
            {gimelim.map((g) => (
              <button key={g.id} className="list-item" onClick={() => setModal({ kind: 'gimel', entry: g })}>
                <div className="main"><div className="title">{rangeText(g)}</div><div className="sub">{g.reason || '—'}</div></div>
                {covers(g.from, g.to, t) && <span className="chip warn">פעיל</span>}
              </button>
            ))}
          </div>
        )}
      </Card>

      <Card title="משמעת" count={discipline.length} actions={<button className="btn small" onClick={() => setModal({ kind: 'discipline' })}>+ אירוע</button>}>
        {discipline.length === 0 ? <Empty>אין אירועי משמעת.</Empty> : (
          <div className="list">
            {discipline.map((d) => (
              <button key={d.id} className="list-item" onClick={() => setModal({ kind: 'discipline', entry: d })}>
                <div className="main">
                  <div className="title">{d.offense}{d.details ? ` — ${d.details}` : ''}</div>
                  <div className="sub">{fmt(d.date)} · {d.decision || <span className="chip warn">ממתין להחלטה</span>}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      <Card title="הערות פרט">
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="נושאי פרט — רק אצלך במכשיר" aria-label="הערות פרט" />
        <button className="btn small" style={{ marginTop: 8 }} disabled={notes === (cadet.notes || '')} onClick={() => saveField({ notes })}>שמירת הערות</button>
      </Card>

      {tasks.length > 0 && (
        <Card title="משימות מקושרות" count={tasks.length}>
          <div className="list">
            {tasks.map((tk) => (
              <button key={tk.id} className="list-item" onClick={() => go(`/tasks/${tk.id}`)}>
                <div className="main"><div className="title">{tk.title}</div><div className="sub">{tk.status}{tk.due ? ` · ${fmt(tk.due)}` : ''}</div></div>
              </button>
            ))}
          </div>
        </Card>
      )}

      {fieldRows.length > 0 && (
        <Card title="פרטים מהאקסל">
          <dl className="kv">{fieldRows.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl>
        </Card>
      )}

      <button className="btn danger block" onClick={remove}>מחיקת חניך</button>

      {modal?.kind === 'edit' && <CadetForm cadet={cadet} onClose={() => setModal(null)} />}
      {(modal?.kind === 'absence' || modal?.kind === 'gimel') && (
        <RangeForm
          table={modal.kind === 'absence' ? db.absences : db.gimelim}
          title={modal.kind === 'absence' ? 'היעדרות' : 'גימלים'}
          reasonLabel={modal.kind === 'absence' ? 'סיבה' : 'סוג / פירוט'}
          suggestions={modal.kind === 'absence' ? ['מחלה', 'מיוחדת', 'רפואי', 'ת"ש', 'בית משפט', 'אחר'] : ['גימלי שטח', 'גימלי נעליים', 'גימלי כומתה', 'גימלי הליכה', 'גימלי שמש', 'גימלי משקל']}
          cadetId={id}
          entry={modal.entry}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.kind === 'discipline' && <DisciplineForm cadet={cadet} entry={modal.entry} onClose={() => setModal(null)} />}
    </Screen>
  );
}

function RangeForm({ table, title, reasonLabel, suggestions, cadetId, entry, onClose }) {
  const [from, setFrom] = useState(entry?.from || today());
  const [to, setTo] = useState(entry?.to || entry?.from || today());
  const [reason, setReason] = useState(entry?.reason || '');
  const [err, setErr] = useState('');
  const save = async (e) => {
    e.preventDefault();
    if (to < from) return setErr('תאריך הסיום לפני תאריך ההתחלה');
    const rec = { cadetId, from, to, reason: reason.trim() };
    if (entry) await table.update(entry.id, rec); else await table.add({ ...rec, createdAt: Date.now() });
    onClose();
  };
  const del = async () => { if (confirm('למחוק?')) { await table.delete(entry.id); onClose(); } };
  return (
    <Modal title={`${entry ? 'עריכת' : 'הוספת'} ${title}`} onClose={onClose}>
      <form onSubmit={save}>
        {err && <div className="alert danger">{err}</div>}
        <div className="grid2">
          <Field label="מתאריך"><input type="date" value={from} onChange={(e) => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value); }} required /></Field>
          <Field label="עד תאריך"><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} required /></Field>
        </div>
        <Field label={reasonLabel}><input type="text" list={`sug-${title}`} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <datalist id={`sug-${title}`}>{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
        <button className="btn primary block" type="submit">שמירה</button>
        {entry && <button type="button" className="btn danger block" style={{ marginTop: 8 }} onClick={del}>מחיקה</button>}
      </form>
    </Modal>
  );
}

export function DisciplineForm({ cadet, entry, onClose }) {
  const [f, setF] = useState({ date: entry?.date || today(), offense: entry?.offense || '', details: entry?.details || '', decision: entry?.decision || '' });
  const known = useLiveQuery(() => db.discipline.orderBy('offense').uniqueKeys(), []) || [];
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    if (!f.offense.trim()) return;
    const rec = { ...f, offense: f.offense.trim(), cadetId: cadet.id, team: entry?.team ?? cadet.team ?? '' };
    if (entry) await db.discipline.update(entry.id, rec); else await db.discipline.add({ ...rec, createdAt: Date.now() });
    onClose();
  };
  const del = async () => { if (confirm('למחוק את האירוע?')) { await db.discipline.delete(entry.id); onClose(); } };
  const options = [...new Set([...known, ...OFFENSE_TYPES])];
  return (
    <Modal title={`משמעת — ${cadet.name}`} onClose={onClose}>
      <form onSubmit={save}>
        <Field label="תאריך"><input type="date" value={f.date} onChange={set('date')} required /></Field>
        <Field label="סוג עבירה"><input type="text" list="offenses" value={f.offense} onChange={set('offense')} required placeholder="למשל: איחור" /></Field>
        <datalist id="offenses">{options.map((o) => <option key={o} value={o} />)}</datalist>
        <Field label="פירוט"><input type="text" value={f.details} onChange={set('details')} /></Field>
        <Field label="החלטה (ריק = ממתין להחלטה)"><input type="text" value={f.decision} onChange={set('decision')} placeholder="למשל: ריתוק שבת" /></Field>
        <button className="btn primary block" type="submit">שמירה</button>
        {entry && <button type="button" className="btn danger block" style={{ marginTop: 8 }} onClick={del}>מחיקה</button>}
      </form>
    </Modal>
  );
}
