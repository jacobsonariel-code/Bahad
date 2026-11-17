import { useState } from 'react';
import { db, setSetting } from '../db.js';
import { DAY_NAMES, fmt, today, weekStart } from '../lib/dates.js';
import { toggleCheck, useRoutines } from '../lib/useRoutines.js';
import { teamLabel } from '../lib/queries.js';
import { Card, Check, Field, FilterChips, Modal, Screen } from '../components/ui.jsx';

export function RoutineItem({ item }) {
  if (item.teams) {
    return (
      <div className="check" style={{ display: 'block' }}>
        <div className="row"><b className="grow">{item.text}</b><span className={`chip ${item.done ? 'ok' : ''}`}>{item.progress}</span></div>
        <div className="row" style={{ marginTop: 6 }}>
          {item.teams.map((t) => (
            <button key={t.team} type="button" className={`filter-chip ${t.done ? 'on' : ''}`} onClick={() => toggleCheck(item, !t.done, t.team)}>
              {t.done ? '✓ ' : ''}{teamLabel(t.team)}
            </button>
          ))}
        </div>
      </div>
    );
  }
  const sub = [item.hint, item.late && 'באיחור!', item.dueToday && !item.done && 'היום!'].filter(Boolean).join(' · ');
  return (
    <Check checked={item.done} onChange={(v) => !item.auto && toggleCheck(item, v)} sub={sub || undefined}>{item.text}</Check>
  );
}

export default function Routines() {
  const t = today();
  const { items, scheduleDay } = useRoutines(t);
  const [editing, setEditing] = useState(false);
  const daily = items.filter((i) => i.freq === 'daily');
  const weekly = items.filter((i) => i.freq === 'weekly');
  const count = (l) => `${l.filter((i) => i.done).length}/${l.length}`;

  return (
    <Screen title="שגרות" backTo="/more" actions={<button className="icon-btn" aria-label="עריכת סעיפים" onClick={() => setEditing(true)}>✎</button>}>
      <Card title={`יומי · ${fmt(t)}`} count={count(daily)}>
        {daily.map((i) => <RoutineItem key={i.id} item={i} />)}
      </Card>
      <Card title={`שבועי · מ-${fmt(weekStart(t))}`} count={count(weekly)}>
        {weekly.map((i) => <RoutineItem key={i.id} item={i} />)}
      </Card>
      <p className="small muted">הסימונים מתאפסים אוטומטית: יומי — כל יום, שבועי — כל יום ראשון.</p>
      <Card title='יום הוצאת לו"ז'>
        <FilterChips options={DAY_NAMES.slice(0, 6).map((d, i) => ({ value: i, label: d }))} value={scheduleDay} onChange={(v) => setSetting('scheduleDay', v)} />
      </Card>
      {editing && <RoutinesEditor items={items} onClose={() => setEditing(false)} />}
    </Screen>
  );
}

function RoutinesEditor({ items, onClose }) {
  const [freq, setFreq] = useState('daily');
  const [newText, setNewText] = useState('');
  const list = items.filter((i) => i.freq === freq);
  const rename = (i, text) => db.routines.update(i.id, { text });
  const move = async (idx, dir) => {
    const a = list[idx]; const b = list[idx + dir];
    if (!b) return;
    await db.routines.update(a.id, { order: b.order });
    await db.routines.update(b.id, { order: a.order });
  };
  const add = async () => {
    if (!newText.trim()) return;
    const max = Math.max(0, ...items.map((i) => i.order));
    await db.routines.add({ freq, text: newText.trim(), order: max + 1 });
    setNewText('');
  };
  const del = async (i) => {
    if (!confirm(`למחוק את "${i.text}"?`)) return;
    await db.routines.delete(i.id);
    await db.routineChecks.where('routineId').equals(i.id).delete();
  };
  return (
    <Modal title="עריכת שגרות" onClose={onClose}>
      <FilterChips options={[{ value: 'daily', label: 'יומי' }, { value: 'weekly', label: 'שבועי' }]} value={freq} onChange={setFreq} />
      {list.map((i, idx) => (
        <div key={i.id} className="row" style={{ marginBottom: 8, flexWrap: 'nowrap' }}>
          <input className="grow" type="text" defaultValue={i.text} onBlur={(e) => e.target.value.trim() && rename(i, e.target.value.trim())} aria-label="טקסט הסעיף" />
          <button className="icon-btn" aria-label="למעלה" onClick={() => move(idx, -1)}>↑</button>
          <button className="icon-btn" aria-label="למטה" onClick={() => move(idx, 1)}>↓</button>
          <button className="icon-btn" aria-label="מחיקה" onClick={() => del(i)}>🗑</button>
        </div>
      ))}
      <Field label="סעיף חדש">
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input className="grow" type="text" value={newText} onChange={(e) => setNewText(e.target.value)} />
          <button className="btn" type="button" onClick={add}>הוספה</button>
        </div>
      </Field>
    </Modal>
  );
}
