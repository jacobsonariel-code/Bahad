import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db.js';
import { fmt, today } from '../lib/dates.js';
import { teamLabel, teamsOf } from '../lib/queries.js';
import { exportToExcel } from '../lib/excel.js';
import { Card, Empty, Fab, Field, FilterChips, Group, Modal, Screen } from '../components/ui.jsx';

export const BLOCKER_STATUSES = ['חדש', 'בטיפול', 'ממתין להחלטה', 'טופל'];
const cls = { 'חדש': 'danger', 'בטיפול': 'warn', 'ממתין להחלטה': 'info', 'טופל': 'ok' };

export default function Blockers() {
  const items = useLiveQuery(() => db.blockers.toArray(), []) || [];
  const cadets = useLiveQuery(() => db.cadets.toArray(), []) || [];
  const [show, setShow] = useState('open');
  const [edit, setEdit] = useState(null);
  const teams = [...new Set([...teamsOf(cadets).filter(Boolean), ...items.map((i) => i.team).filter(Boolean)])].sort();

  const shown = items
    .filter((i) => (show === 'open' ? i.status !== 'טופל' : show === 'done' ? i.status === 'טופל' : true))
    .sort((a, b) => BLOCKER_STATUSES.indexOf(a.status) - BLOCKER_STATUSES.indexOf(b.status) || b.createdAt - a.createdAt);

  const byTeam = new Map();
  for (const i of shown) { const k = i.team || ''; if (!byTeam.has(k)) byTeam.set(k, []); byTeam.get(k).push(i); }

  return (
    <Screen title='"מה מפריע"' backTo="/more">
      <p className="small muted" style={{ marginTop: 0 }}>מה שמפריע למפקדי הצוותים — רשום, מטופל, ונסגר איתם.</p>
      <FilterChips options={[{ value: 'open', label: 'פתוחים' }, { value: 'done', label: 'טופלו' }, { value: 'all', label: 'הכל' }]} value={show} onChange={setShow} />
      <div className="row" style={{ marginBottom: 8 }}>
        <span className="grow small muted">{shown.length} פריטים</span>
        <button className="btn small" disabled={!shown.length} onClick={() => exportToExcel(shown, [
          { label: 'צוות', key: 'team' }, { label: 'מפקד צוות', key: 'commander' }, { label: 'מה מפריע', key: 'text' },
          { label: 'סטטוס', key: 'status' }, { label: 'טיפול', key: 'handling' }, { label: 'נפתח', get: (i) => fmt(i.date) }, { label: 'טופל', get: (i) => fmt(i.resolvedDate) },
        ], 'blockers', 'מה מפריע')}>ייצוא לאקסל</button>
      </div>
      {shown.length === 0 && <Empty>אין פריטים.</Empty>}
      {[...byTeam].map(([team, list]) => (
        <Card key={team} title={teamLabel(team)} count={list.length}>
          <div className="list">
            {list.map((i) => (
              <button key={i.id} className="list-item" onClick={() => setEdit(i)}>
                <div className="main">
                  <div className="title">{i.text}</div>
                  <div className="sub">{i.commander ? `${i.commander} · ` : ''}{fmt(i.date)}{i.handling ? ` · ${i.handling}` : ''}</div>
                </div>
                <span className={`chip ${cls[i.status]}`}>{i.status}</span>
              </button>
            ))}
          </div>
        </Card>
      ))}
      <Fab onClick={() => setEdit({})} label="הוספת פריט" />
      {edit && <BlockerForm item={edit.id ? edit : null} teams={teams} commanders={[...new Set(items.map((i) => i.commander).filter(Boolean))]} onClose={() => setEdit(null)} />}
    </Screen>
  );
}

function BlockerForm({ item, teams, commanders, onClose }) {
  const [f, setF] = useState({ team: teams[0] || '', commander: '', text: '', status: 'חדש', handling: '', date: today(), ...item });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    if (!f.text.trim()) return;
    const rec = { ...f, text: f.text.trim() };
    if (rec.status === 'טופל' && item?.status !== 'טופל') rec.resolvedDate = today();
    if (rec.status !== 'טופל') rec.resolvedDate = null;
    if (item) await db.blockers.put(rec); else await db.blockers.add({ ...rec, createdAt: Date.now() });
    onClose();
  };
  return (
    <Modal title={item ? 'עריכה' : 'מה מפריע — חדש'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="grid2">
          <Field label="צוות"><input type="text" list="teams-list" value={f.team} onChange={set('team')} /></Field>
          <Field label="מפקד צוות"><input type="text" list="cmd-list" value={f.commander} onChange={set('commander')} /></Field>
        </div>
        <datalist id="teams-list">{teams.map((t) => <option key={t} value={t} />)}</datalist>
        <datalist id="cmd-list">{commanders.map((t) => <option key={t} value={t} />)}</datalist>
        <Field label="מה מפריע"><textarea value={f.text} onChange={set('text')} required style={{ minHeight: 70 }} /></Field>
        <Group label="סטטוס טיפול"><FilterChips options={BLOCKER_STATUSES} value={f.status} onChange={(v) => setF({ ...f, status: v })} /></Group>
        <Field label="מה נעשה / למי הועבר"><input type="text" value={f.handling} onChange={set('handling')} /></Field>
        <button className="btn primary block" type="submit">שמירה</button>
        {item && <button type="button" className="btn danger block" style={{ marginTop: 8 }} onClick={async () => { if (confirm('למחוק?')) { await db.blockers.delete(item.id); onClose(); } }}>מחיקה</button>}
      </form>
    </Modal>
  );
}
