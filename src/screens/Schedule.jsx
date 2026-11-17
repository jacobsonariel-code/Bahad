import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db.js';
import { addDays, fmt, fmtDay, today } from '../lib/dates.js';
import {
  REQS, REQ_STATUSES, SAFETY, daysAhead, emptyActivity, isReady, neededReqs, reconfirmDue, reqStatus, safetyMissing, statusClass,
} from '../lib/schedule.js';
import { teamLabel, teamsOf } from '../lib/queries.js';
import { exportToExcel } from '../lib/excel.js';
import { Card, Check, Empty, Fab, Field, FilterChips, Group, Modal, Screen } from '../components/ui.jsx';
import { back, go } from '../router.js';

export function ActivityRow({ a, onOpen }) {
  const needed = neededReqs(a);
  return (
    <button className="list-item" onClick={onOpen}>
      <div className="main">
        <div className="title">{a.start && <span className="muted">{a.start}{a.end ? `–${a.end}` : ''} · </span>}{a.title || 'ללא כותרת'}</div>
        <div className="sub">{a.team ? teamLabel(a.team) : 'פלוגתי'}{a.location ? ` · ${a.location}` : ''}</div>
        {needed.length > 0 && (
          <div className="row" style={{ gap: 4, marginTop: 4 }}>
            {needed.map((r) => <span key={r.id} className={`chip ${statusClass(reqStatus(a, r.id))}`}>{r.label}: {reqStatus(a, r.id)}</span>)}
          </div>
        )}
      </div>
      {a.isTraining && (isReady(a) ? <span className="chip ok">מוכן ✓</span> : <span className="chip danger">בטיחות {SAFETY.length - safetyMissing(a).length}/{SAFETY.length}</span>)}
    </button>
  );
}

export default function Schedule({ id }) {
  const t = today();
  const [days, setDays] = useState(14);
  const activities = useLiveQuery(() => db.activities.where('date').between(t, addDays(t, days - 1), true, true).toArray(), [t, days]) || [];
  const all = useLiveQuery(() => db.activities.toArray(), []) || [];
  const cadets = useLiveQuery(() => db.cadets.toArray(), []) || [];
  const [creating, setCreating] = useState(null);
  const editing = id ? all.find((a) => a.id === id) : null;
  const due = reconfirmDue(activities);

  const byDay = new Map(daysAhead(t, days).map((d) => [d, []]));
  for (const a of activities) byDay.get(a.date)?.push(a);
  for (const list of byDay.values()) list.sort((x, y) => (x.start || '').localeCompare(y.start || ''));

  const doExport = () => exportToExcel(
    [...activities].sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start)),
    [
      { label: 'תאריך', get: (a) => fmtDay(a.date) }, { label: 'שעה', get: (a) => `${a.start || ''}${a.end ? `–${a.end}` : ''}` },
      { label: 'פעילות', key: 'title' }, { label: 'צוות', get: (a) => (a.team ? teamLabel(a.team) : 'פלוגתי') }, { label: 'מקום', key: 'location' },
      ...REQS.map((r) => ({ label: r.label, get: (a) => (reqStatus(a, r.id) === 'לא נדרש' ? '' : reqStatus(a, r.id)) })),
      { label: 'בטיחות', get: (a) => (a.isTraining ? (isReady(a) ? 'מוכן' : `חסר: ${safetyMissing(a).join(', ')}`) : '') },
    ], 'schedule', 'לו"ז');

  return (
    <Screen title={`לו"ז · ${days === 14 ? 'שבועיים' : 'שבוע'} קדימה`}>
      <FilterChips options={[{ value: 14, label: 'שבועיים' }, { value: 7, label: 'שבוע' }]} value={days} onChange={setDays} />
      {due.length > 0 && (
        <div className="alert warn">
          <b>{due.length} דרישות לאישור מחדש (48 שעות)</b> — מופיעות גם במסך הבית.
        </div>
      )}
      <div className="row" style={{ marginBottom: 8 }}>
        <span className="grow small muted">{activities.length} פעילויות</span>
        <button className="btn small" disabled={!activities.length} onClick={doExport}>ייצוא לאקסל</button>
      </div>
      {[...byDay].map(([d, list]) => (
        <Card key={d} title={d === t ? `היום · ${fmtDay(d)}` : fmtDay(d)} count={list.length || undefined}
          actions={<button className="btn small ghost" aria-label={`הוספה ל${fmtDay(d)}`} onClick={() => setCreating(d)}>+</button>}>
          {list.length === 0 ? <Empty>—</Empty> : (
            <div className="list">{list.map((a) => <ActivityRow key={a.id} a={a} onOpen={() => go(`/schedule/${a.id}`)} />)}</div>
          )}
        </Card>
      ))}
      <Fab onClick={() => setCreating(t)} label="פעילות חדשה" />
      {creating && <ActivityForm date={creating} cadets={cadets} onClose={() => setCreating(null)} />}
      {editing && <ActivityForm activity={editing} cadets={cadets} onClose={() => back('/schedule')} />}
    </Screen>
  );
}

export function ActivityForm({ activity, date, cadets, onClose }) {
  const [a, setA] = useState(() => (activity ? structuredClone(activity) : emptyActivity(date)));
  const set = (k) => (e) => setA({ ...a, [k]: e.target.value });
  const setReq = (rid, status) => setA({ ...a, reqs: { ...a.reqs, [rid]: { ...a.reqs[rid], status, at: Date.now() } } });
  const setSafety = (sid, v) => setA({ ...a, safety: { ...a.safety, [sid]: v } });
  const teams = teamsOf(cadets).filter(Boolean);

  const save = async (e) => {
    e?.preventDefault();
    const { id, ...rec } = a;
    rec.title = rec.title.trim();
    if (activity) await db.activities.put({ ...rec, id: activity.id, updatedAt: Date.now() });
    else await db.activities.add({ ...rec, createdAt: Date.now() });
    onClose();
  };
  const duplicate = async () => {
    const { id, ...rec } = a;
    await db.activities.add({ ...rec, date: addDays(a.date, 7), createdAt: Date.now(),
      reqs: Object.fromEntries(Object.entries(rec.reqs).map(([k, v]) => [k, { status: v.status === 'לא נדרש' ? 'לא נדרש' : 'נדרש' }])),
      safety: Object.fromEntries(SAFETY.map((s) => [s.id, false])) });
    onClose();
  };
  const del = async () => { if (confirm('למחוק את הפעילות?')) { await db.activities.delete(activity.id); onClose(); } };
  const missing = safetyMissing(a);

  return (
    <Modal title={activity ? 'פעילות' : 'פעילות חדשה'} onClose={onClose}>
      <form onSubmit={save}>
        <Field label="כותרת"><input type="text" value={a.title} onChange={set('title')} required placeholder='למשל: מטווח 25 מ"ר' /></Field>
        <Field label="תאריך"><input type="date" value={a.date} onChange={set('date')} required /></Field>
        <div className="grid2">
          <Field label="התחלה"><input type="time" value={a.start} onChange={set('start')} /></Field>
          <Field label="סיום"><input type="time" value={a.end} onChange={set('end')} /></Field>
        </div>
        <div className="grid2">
          <Field label="צוות">
            <select value={a.team} onChange={set('team')}>
              <option value="">פלוגתי</option>
              {teams.map((tm) => <option key={tm} value={tm}>{teamLabel(tm)}</option>)}
            </select>
          </Field>
          <Field label="מקום"><input type="text" value={a.location} onChange={set('location')} /></Field>
        </div>

        <Group label="דרישות">
          {REQS.map((r) => (
            <div key={r.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <div className="row"><b className="grow">{r.label}</b><span className={`chip ${statusClass(reqStatus(a, r.id))}`}>{reqStatus(a, r.id)}</span></div>
              <FilterChips options={REQ_STATUSES} value={reqStatus(a, r.id)} onChange={(v) => setReq(r.id, v)} />
            </div>
          ))}
        </Group>

        <Check checked={a.isTraining} onChange={(v) => setA({ ...a, isTraining: v })} sub="מחייב צ'קליסט בטיחות מלא כדי להיות מוכן">זה אימון</Check>
        {a.isTraining && (
          <Card title={missing.length ? `צ'קליסט בטיחות — חסר ${missing.length}` : "צ'קליסט בטיחות — מוכן ✓"}>
            {SAFETY.map((s) => <Check key={s.id} checked={a.safety[s.id]} onChange={(v) => setSafety(s.id, v)}>{s.label}</Check>)}
          </Card>
        )}
        <Field label="הערות"><textarea value={a.notes} onChange={set('notes')} /></Field>
        <button className="btn primary block" type="submit">שמירה</button>
        {activity && (
          <div className="grid2" style={{ marginTop: 8 }}>
            <button type="button" className="btn" onClick={duplicate}>שכפול לשבוע הבא</button>
            <button type="button" className="btn danger" onClick={del}>מחיקה</button>
          </div>
        )}
        {activity && <p className="small muted">שכפול יוצר את אותה פעילות ב-{fmt(addDays(a.date, 7))}, עם הדרישות במצב "נדרש" וצ'קליסט נקי.</p>}
      </form>
    </Modal>
  );
}
