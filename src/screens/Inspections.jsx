import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getSetting, setSetting } from '../db.js';
import { addDays, fmt, today } from '../lib/dates.js';
import {
  DEFAULT_TEMPLATES, DEFECT_CLOSED, INSPECTION_TYPES, defectDue, recheckDefect, saveInspection, sortDefects,
} from '../lib/inspections.js';
import { teamLabel, teamsOf } from '../lib/queries.js';
import { exportToExcel } from '../lib/excel.js';
import { Card, Empty, Fab, Field, FilterChips, Group, Modal, Screen, useToast } from '../components/ui.jsx';

export function useTemplates() {
  return useLiveQuery(() => getSetting('inspectionTemplates', DEFAULT_TEMPLATES), []) || DEFAULT_TEMPLATES;
}

export function DefectRow({ d, onOpen }) {
  const t = today();
  return (
    <button className="list-item" onClick={onOpen}>
      <div className="main">
        <div className="title" style={d.status === DEFECT_CLOSED ? { textDecoration: 'line-through', color: 'var(--muted)' } : undefined}>{d.text}</div>
        <div className="sub">
          {d.type} · {teamLabel(d.team)} · נמצא {fmt(d.date)}
          {d.status !== DEFECT_CLOSED && <> · בדיקה חוזרת <span className={defectDue(d, t) ? 'overdue' : ''}>{fmt(d.recheckDate)}</span></>}
          {d.status === DEFECT_CLOSED && ` · נסגר ${fmt(d.closedDate)}`}
        </div>
      </div>
      {d.status === DEFECT_CLOSED ? <span className="chip ok">נסגר</span> : defectDue(d, t) ? <span className="chip danger">לבדיקה</span> : <span className="chip warn">פתוח</span>}
    </button>
  );
}

export default function Inspections() {
  const t = today();
  const [tab, setTab] = useState('defects');
  const [show, setShow] = useState('open');
  const [newType, setNewType] = useState(null);
  const [defect, setDefect] = useState(null);
  const [viewInsp, setViewInsp] = useState(null);
  const defects = useLiveQuery(() => db.defects.toArray(), []) || [];
  const inspections = useLiveQuery(() => db.inspections.orderBy('date').reverse().toArray(), []) || [];
  const cadets = useLiveQuery(() => db.cadets.toArray(), []) || [];
  const templates = useTemplates();

  const shown = sortDefects(defects.filter((d) => show === 'all' || (show === 'open' ? d.status !== DEFECT_CLOSED : show === 'due' ? defectDue(d, t) : d.status === DEFECT_CLOSED)), t);
  const openCount = defects.filter((d) => d.status !== DEFECT_CLOSED).length;

  const doExport = () => exportToExcel(shown, [
    { label: 'ליקוי', key: 'text' }, { label: 'סוג בדיקה', key: 'type' }, { label: 'צוות', key: 'team' },
    { label: 'נמצא', get: (d) => fmt(d.date) }, { label: 'בדיקה חוזרת', get: (d) => fmt(d.recheckDate) },
    { label: 'סטטוס', key: 'status' }, { label: 'נסגר', get: (d) => fmt(d.closedDate) },
    { label: 'היסטוריה', get: (d) => (d.history || []).map((h) => `${fmt(h.date)} ${h.result}${h.note ? `: ${h.note}` : ''}`).join(' | ') },
  ], 'defects', 'ליקויים');

  return (
    <Screen title="בדיקות פתע" backTo="/more">
      <FilterChips options={[{ value: 'defects', label: `ליקויים (${openCount})` }, { value: 'history', label: 'בדיקות שבוצעו' }, { value: 'templates', label: "עריכת צ'קליסטים" }]} value={tab} onChange={setTab} />

      {tab === 'defects' && (
        <>
          <FilterChips options={[{ value: 'open', label: 'פתוחים' }, { value: 'due', label: 'לבדיקה היום' }, { value: 'closed', label: 'נסגרו' }, { value: 'all', label: 'הכל' }]} value={show} onChange={setShow} />
          <div className="row" style={{ marginBottom: 8 }}>
            <span className="grow small muted">{shown.length} ליקויים</span>
            <button className="btn small" disabled={!shown.length} onClick={doExport}>ייצוא לאקסל</button>
          </div>
          <Card>
            {shown.length === 0 ? <Empty>אין ליקויים כאן.</Empty> : <div className="list">{shown.map((d) => <DefectRow key={d.id} d={d} onOpen={() => setDefect(d)} />)}</div>}
          </Card>
        </>
      )}

      {tab === 'history' && (
        <Card>
          {inspections.length === 0 ? <Empty>עוד לא בוצעו בדיקות.</Empty> : (
            <div className="list">
              {inspections.map((i) => {
                const fails = (i.items || []).filter((x) => x.ok === false).length;
                return (
                  <button key={i.id} className="list-item" onClick={() => setViewInsp(i)}>
                    <div className="main"><div className="title">{i.type} · {teamLabel(i.team)}</div><div className="sub">{fmt(i.date)}{i.notes ? ` · ${i.notes}` : ''}</div></div>
                    {fails ? <span className="chip danger">{fails} ליקויים</span> : <span className="chip ok">תקין</span>}
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {tab === 'templates' && <TemplatesEditor templates={templates} />}

      {tab !== 'templates' && (
        <>
          <div className="section-title">בדיקה חדשה</div>
          <div className="grid2" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
            {INSPECTION_TYPES.map((ty) => <button key={ty} className="btn" onClick={() => setNewType(ty)}>{ty}</button>)}
          </div>
        </>
      )}
      {newType && <InspectionForm type={newType} items={templates[newType] || []} teams={teamsOf(cadets).filter(Boolean)} onClose={() => setNewType(null)} />}
      {defect && <DefectModal defect={defect} onClose={() => setDefect(null)} />}
      {viewInsp && (
        <Modal title={`${viewInsp.type} · ${teamLabel(viewInsp.team)} · ${fmt(viewInsp.date)}`} onClose={() => setViewInsp(null)}>
          {(viewInsp.items || []).map((it, i) => (
            <div key={i} className="row" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <span className="grow">{it.text}{it.note ? ` — ${it.note}` : ''}</span>
              {it.ok === true ? <span className="chip ok">תקין</span> : it.ok === false ? <span className="chip danger">ליקוי</span> : <span className="chip">לא רלוונטי</span>}
            </div>
          ))}
          {viewInsp.notes && <p>{viewInsp.notes}</p>}
          <button className="btn danger block" style={{ marginTop: 12 }} onClick={async () => {
            if (!confirm('למחוק את הבדיקה? ליקויים שנפתחו ממנה יישארו.')) return;
            await db.inspections.delete(viewInsp.id); setViewInsp(null);
          }}>מחיקת בדיקה</button>
        </Modal>
      )}
      {tab === 'defects' && <Fab onClick={() => setNewType('ציוד')} label="בדיקה חדשה" />}
    </Screen>
  );
}

const RESULTS = [{ value: 'ok', label: 'תקין' }, { value: 'fail', label: 'ליקוי' }, { value: 'na', label: 'לא רלוונטי' }];

function InspectionForm({ type: type0, items: items0, teams, onClose }) {
  const toast = useToast();
  const templates = useTemplates();
  const [type, setType] = useState(type0);
  const [date, setDate] = useState(today());
  const [team, setTeam] = useState(teams[0] || '');
  const [notes, setNotes] = useState('');
  const [recheck, setRecheck] = useState(addDays(today(), 3));
  const mk = (list) => list.map((text) => ({ text, result: 'ok', note: '' }));
  const [items, setItems] = useState(mk(items0));
  const changeType = (ty) => { setType(ty); setItems(mk(templates[ty] || [])); };
  const setItem = (i, patch) => setItems(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const fails = items.filter((i) => i.result === 'fail').length;

  const save = async () => {
    const r = await saveInspection(db, { date, type, team, notes, items: items.map((i) => ({ ...i, recheckDate: recheck })) });
    toast(r.defects ? `נשמר · נפתחו ${r.defects} ליקויים` : 'נשמר · תקין');
    onClose();
  };

  return (
    <Modal title={`בדיקת פתע — ${type}`} onClose={onClose}>
      <FilterChips options={INSPECTION_TYPES} value={type} onChange={changeType} />
      <div className="grid2">
        <Field label="תאריך"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="צוות">
          <select value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="">פלוגתי</option>
            {teams.map((tm) => <option key={tm} value={tm}>{teamLabel(tm)}</option>)}
          </select>
        </Field>
      </div>
      {items.map((it, i) => (
        <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
          <b>{it.text}</b>
          <FilterChips options={RESULTS} value={it.result} onChange={(v) => setItem(i, { result: v })} />
          {it.result === 'fail' && <input type="text" placeholder="פירוט הליקוי" aria-label={`פירוט ליקוי: ${it.text}`} value={it.note} onChange={(e) => setItem(i, { note: e.target.value })} />}
        </div>
      ))}
      <div style={{ height: 10 }} />
      {fails > 0 && <Field label={`תאריך בדיקה חוזרת ל-${fails} הליקויים`}><input type="date" value={recheck} onChange={(e) => setRecheck(e.target.value)} /></Field>}
      <Field label="הערות"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} style={{ minHeight: 60 }} /></Field>
      <button className="btn primary block" onClick={save}>שמירת בדיקה {fails ? `(${fails} ליקויים)` : '(תקין)'}</button>
    </Modal>
  );
}

function DefectModal({ defect, onClose }) {
  const t = today();
  const [note, setNote] = useState('');
  const [next, setNext] = useState(addDays(t, 2));
  const d = useLiveQuery(() => db.defects.get(defect.id), [defect.id]) || defect;
  const act = async (closed) => { await recheckDefect(db, d.id, { closed, note, nextDate: next, iso: t }); onClose(); };
  const reopen = async () => { await db.defects.update(d.id, { status: 'פתוח', closedDate: null, recheckDate: next }); onClose(); };
  return (
    <Modal title="ליקוי" onClose={onClose}>
      <p style={{ marginTop: 0 }}><b>{d.text}</b><br /><span className="small muted">{d.type} · {teamLabel(d.team)} · נמצא {fmt(d.date)}</span></p>
      {(d.history || []).length > 0 && (
        <Card title="מעקב">
          {d.history.map((h, i) => <div key={i} className="small">{fmt(h.date)} — {h.result}{h.note ? `: ${h.note}` : ''}</div>)}
        </Card>
      )}
      {d.status !== DEFECT_CLOSED ? (
        <>
          <Field label="הערת בדיקה חוזרת"><input type="text" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <button className="btn primary block" onClick={() => act(true)}>נבדק — נסגר ✓</button>
          <Group label="עדיין פתוח — בדיקה חוזרת נוספת ב:">
            <div className="row">
              <input className="grow" type="date" value={next} onChange={(e) => setNext(e.target.value)} aria-label="תאריך בדיקה חוזרת" />
              <button className="btn" onClick={() => act(false)}>עדיין פתוח</button>
            </div>
          </Group>
        </>
      ) : <button className="btn block" onClick={reopen}>פתיחה מחדש</button>}
      <button className="btn danger block" style={{ marginTop: 8 }} onClick={async () => { if (confirm('למחוק ליקוי?')) { await db.defects.delete(d.id); onClose(); } }}>מחיקה</button>
    </Modal>
  );
}

function TemplatesEditor({ templates }) {
  const toast = useToast();
  const [type, setType] = useState(INSPECTION_TYPES[0]);
  const [text, setText] = useState(null);
  const value = text ?? (templates[type] || []).join('\n');
  const save = async () => {
    await setSetting('inspectionTemplates', { ...templates, [type]: value.split('\n').map((s) => s.trim()).filter(Boolean) });
    setText(null);
    toast('הצ\'קליסט נשמר');
  };
  return (
    <Card title={`צ'קליסט ${type}`}>
      <FilterChips options={INSPECTION_TYPES} value={type} onChange={(v) => { setType(v); setText(null); }} />
      <p className="small muted">סעיף בכל שורה.</p>
      <textarea value={value} onChange={(e) => setText(e.target.value)} style={{ minHeight: 220 }} aria-label="סעיפי הצ'קליסט" />
      <div className="grid2" style={{ marginTop: 8 }}>
        <button className="btn primary" onClick={save} disabled={text === null}>שמירה</button>
        <button className="btn" onClick={() => setText(DEFAULT_TEMPLATES[type].join('\n'))}>ברירת מחדל</button>
      </div>
    </Card>
  );
}
