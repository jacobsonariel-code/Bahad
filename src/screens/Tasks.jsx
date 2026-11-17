import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db.js';
import { fmt, today } from '../lib/dates.js';
import { DONE, TAGS, TASK_STATUSES, isOpen, isOverdue, sortTasks, tagClass } from '../lib/tasks.js';
import { sortCadets, teamLabel, teamsOf } from '../lib/queries.js';
import { exportToExcel } from '../lib/excel.js';
import { Card, Empty, Fab, Field, FilterChips, Group, Modal, Screen } from '../components/ui.jsx';
import { back, go } from '../router.js';

export function TaskRow({ task, cadet, onOpen }) {
  const t = today();
  const toggle = (e) => {
    e.stopPropagation();
    const done = task.status !== DONE;
    db.tasks.update(task.id, { status: done ? DONE : 'פתוח', doneAt: done ? Date.now() : null, doneDate: done ? t : null });
  };
  return (
    <div className="list-item" role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <input type="checkbox" checked={task.status === DONE} onChange={() => {}} onClick={toggle} aria-label={`סימון ${task.title} כבוצע`} style={{ width: 26, height: 26, accentColor: 'var(--primary)' }} />
      <div className="main">
        <div className="title" style={task.status === DONE ? { textDecoration: 'line-through', color: 'var(--muted)' } : undefined}>{task.title}</div>
        <div className="sub">
          {task.due && <span className={isOverdue(task, t) ? 'overdue' : ''}>{fmt(task.due)}</span>}
          {task.owner && ` · ${task.owner}`}
          {cadet && ` · ${cadet.name}`}
          {task.team && ` · ${teamLabel(task.team)}`}
          {task.status !== 'פתוח' && task.status !== DONE && ` · ${task.status}`}
        </div>
      </div>
      {task.tag && <span className={`chip ${tagClass(task.tag)}`}>{task.tag}</span>}
    </div>
  );
}

export default function Tasks({ query, id }) {
  const tasks = useLiveQuery(() => db.tasks.toArray(), []) || [];
  const cadets = useLiveQuery(() => db.cadets.toArray(), []) || [];
  const byId = useMemo(() => new Map(cadets.map((c) => [c.id, c])), [cadets]);
  const [show, setShow] = useState(query?.get('show') || 'open');
  const [tag, setTag] = useState('all');
  const [owner, setOwner] = useState('all');
  const [creating, setCreating] = useState(false);
  const t = today();

  const owners = [...new Set(tasks.map((x) => x.owner).filter(Boolean))].sort();
  const filtered = sortTasks(tasks.filter((x) =>
    (show === 'all' || (show === 'open' ? isOpen(x) : show === 'overdue' ? isOverdue(x, t) : show === 'waiting' ? x.status === 'ממתין להחלטה' : !isOpen(x)))
    && (tag === 'all' || x.tag === tag)
    && (owner === 'all' || x.owner === owner)));

  const editing = id ? tasks.find((x) => x.id === id) : null;

  const doExport = () => exportToExcel(filtered, [
    { label: 'כותרת', key: 'title' }, { label: 'אחראי', key: 'owner' }, { label: 'תאריך יעד', get: (x) => fmt(x.due) },
    { label: 'סטטוס', key: 'status' }, { label: 'תגית', key: 'tag' },
    { label: 'חניך', get: (x) => byId.get(x.cadetId)?.name }, { label: 'צוות', key: 'team' }, { label: 'הערות', key: 'notes' },
  ], 'tasks', 'משימות');

  return (
    <Screen title="משימות">
      <FilterChips options={[
        { value: 'open', label: 'פתוחות' }, { value: 'overdue', label: 'באיחור' }, { value: 'waiting', label: 'ממתין להחלטה' },
        { value: 'done', label: 'הושלמו' }, { value: 'all', label: 'הכל' },
      ]} value={show} onChange={setShow} />
      <FilterChips options={[{ value: 'all', label: 'כל התגיות' }, ...TAGS]} value={tag} onChange={setTag} />
      {owners.length > 1 && <FilterChips options={[{ value: 'all', label: 'כל האחראים' }, ...owners]} value={owner} onChange={setOwner} />}
      <div className="row" style={{ marginBottom: 8 }}>
        <span className="grow small muted">{filtered.length} משימות</span>
        <button className="btn small" disabled={!filtered.length} onClick={doExport}>ייצוא לאקסל</button>
      </div>
      <Card>
        {filtered.length === 0 ? <Empty>אין משימות כאן. לחץ + להוספה.</Empty> : (
          <div className="list">
            {filtered.map((x) => <TaskRow key={x.id} task={x} cadet={byId.get(x.cadetId)} onOpen={() => go(`/tasks/${x.id}`)} />)}
          </div>
        )}
      </Card>
      <Fab onClick={() => setCreating(true)} label="משימה חדשה" />
      {creating && <TaskForm cadets={cadets} owners={owners} onClose={() => setCreating(false)} />}
      {editing && <TaskForm task={editing} cadets={cadets} owners={owners} onClose={() => back('/tasks')} />}
    </Screen>
  );
}

export function TaskForm({ task, cadets, owners = [], preset = {}, onClose }) {
  const [f, setF] = useState({
    title: '', owner: '', due: today(), status: 'פתוח', tag: '', cadetId: null, team: '', notes: '', ...preset, ...task,
  });
  const [link, setLink] = useState(f.cadetId ? 'cadet' : f.team ? 'team' : 'none');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const teams = teamsOf(cadets).filter(Boolean);

  const save = async (e) => {
    e.preventDefault();
    if (!f.title.trim()) return;
    const rec = {
      title: f.title.trim(), owner: f.owner.trim(), due: f.due || '', status: f.status, tag: f.tag, notes: f.notes,
      cadetId: link === 'cadet' && f.cadetId ? Number(f.cadetId) : null,
      team: link === 'team' ? f.team : link === 'cadet' ? (cadets.find((c) => c.id === Number(f.cadetId))?.team || '') : '',
    };
    if (rec.status === DONE && task?.status !== DONE) { rec.doneAt = Date.now(); rec.doneDate = today(); }
    if (rec.status !== DONE) { rec.doneAt = null; rec.doneDate = null; }
    if (task) await db.tasks.update(task.id, rec); else await db.tasks.add({ ...rec, createdAt: Date.now() });
    onClose();
  };
  const del = async () => { if (confirm('למחוק את המשימה?')) { await db.tasks.delete(task.id); onClose(); } };

  return (
    <Modal title={task ? 'עריכת משימה' : 'משימה חדשה'} onClose={onClose}>
      <form onSubmit={save}>
        <Field label="כותרת"><input type="text" value={f.title} onChange={set('title')} required autoFocus={!task} /></Field>
        <div className="grid2">
          <Field label="אחראי"><input type="text" list="owners" value={f.owner} onChange={set('owner')} placeholder="אני / מ&quot;צ 2" /></Field>
          <Field label="תאריך יעד"><input type="date" value={f.due} onChange={set('due')} /></Field>
        </div>
        <datalist id="owners">{['אני', ...owners].map((o) => <option key={o} value={o} />)}</datalist>
        <Field label="סטטוס">
          <select value={f.status} onChange={set('status')}>{TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        </Field>
        <Group label="תגית">
          <FilterChips options={[{ value: '', label: 'ללא' }, ...TAGS]} value={f.tag} onChange={(v) => setF({ ...f, tag: v })} />
        </Group>
        <Group label="קישור (לא חובה)">
          <FilterChips options={[{ value: 'none', label: 'ללא' }, { value: 'cadet', label: 'חניך' }, { value: 'team', label: 'צוות' }]} value={link} onChange={setLink} />
        </Group>
        {link === 'cadet' && (
          <Field label="חניך">
            <select value={f.cadetId || ''} onChange={set('cadetId')}>
              <option value="">בחר…</option>
              {sortCadets(cadets).map((c) => <option key={c.id} value={c.id}>{c.name} ({teamLabel(c.team)})</option>)}
            </select>
          </Field>
        )}
        {link === 'team' && (
          <Field label="צוות">
            <select value={f.team} onChange={set('team')}>
              <option value="">בחר…</option>
              {teams.map((tm) => <option key={tm} value={tm}>{teamLabel(tm)}</option>)}
            </select>
          </Field>
        )}
        <Field label="הערות"><textarea value={f.notes} onChange={set('notes')} /></Field>
        <button className="btn primary block" type="submit">שמירה</button>
        {task?.cadetId && <button type="button" className="btn block" style={{ marginTop: 8 }} onClick={() => go(`/cadets/${task.cadetId}`)}>לכרטיס החניך</button>}
        {task && <button type="button" className="btn danger block" style={{ marginTop: 8 }} onClick={del}>מחיקה</button>}
      </form>
    </Modal>
  );
}
