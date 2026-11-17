import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db.js';
import { addDays, fmtDay } from '../lib/dates.js';
import { reconfirmDue, unreadyTrainings, statusClass } from '../lib/schedule.js';
import { Card, Empty } from '../components/ui.jsx';
import { DEFECT_CLOSED, sortDefects } from '../lib/inspections.js';
import { useRoutines } from '../lib/useRoutines.js';
import { DefectRow } from './Inspections.jsx';
import { RoutineItem } from './Routines.jsx';
import { go } from '../router.js';

// חלקים במסך הבית שמגיעים מהלו"ז, הבדיקות והשגרות
export function useTodayExtras(t) {
  const activities = useLiveQuery(() => db.activities.where('date').between(addDays(t, -1), addDays(t, 8), true, true).toArray(), [t]) || [];
  const defects = useLiveQuery(() => db.defects.toArray(), []) || [];
  const inspections = useLiveQuery(() => db.inspections.where('date').equals(t).toArray(), [t]) || [];
  return {
    activities,
    reconfirm: reconfirmDue(activities),
    unready: unreadyTrainings(activities, t, 7),
    defects,
    inspections,
  };
}

export function TodayExtras({ extras, t }) {
  const { reconfirm, unready, defects } = extras;
  const { items } = useRoutines(t);
  const daily = items.filter((i) => i.freq === 'daily');
  const weeklyToday = items.filter((i) => i.freq === 'weekly' && (i.dueToday || i.late));
  const weeklyLeft = items.filter((i) => i.freq === 'weekly' && !i.done && !i.dueToday && !i.late).length;
  const openDefects = sortDefects(defects.filter((d) => d.status !== DEFECT_CLOSED), t);
  const markReconfirmed = async (r) => {
    const a = await db.activities.get(r.activity.id);
    a.reqs[r.reqId] = { ...a.reqs[r.reqId], status: 'אושר מחדש', at: Date.now() };
    await db.activities.put(a);
  };
  return (
    <>
      {reconfirm.length > 0 && (
        <Card title="אישורים מחדש (48 שעות)" count={reconfirm.length}>
          <div className="list">
            {reconfirm.map((r) => (
              <div key={`${r.activity.id}-${r.reqId}`} className="list-item" style={{ cursor: 'default' }}>
                <div className="main" onClick={() => go(`/schedule/${r.activity.id}`)} style={{ cursor: 'pointer' }}>
                  <div className="title">{r.req} · {r.activity.title}</div>
                  <div className="sub">{fmtDay(r.activity.date)} {r.activity.start} · בעוד {r.hoursLeft} ש' · <span className={`chip ${statusClass(r.status)}`}>{r.urgent ? 'לא הוזמן!' : r.status}</span></div>
                </div>
                {!r.urgent && <button className="btn small primary" onClick={() => markReconfirmed(r)}>אושר מחדש</button>}
              </div>
            ))}
          </div>
        </Card>
      )}
      <Card title="ליקויים פתוחים" count={openDefects.length} actions={<button className="btn small" onClick={() => go('/inspections')}>הכל</button>}>
        {openDefects.length === 0 ? <Empty>אין ליקויים פתוחים.</Empty> : (
          <div className="list">{openDefects.slice(0, 5).map((d) => <DefectRow key={d.id} d={d} onOpen={() => go('/inspections')} />)}</div>
        )}
        {openDefects.length > 5 && <p className="small muted">ועוד {openDefects.length - 5}…</p>}
      </Card>
      <Card title="שגרת היום" count={`${daily.filter((i) => i.done).length}/${daily.length}`} actions={<button className="btn small" onClick={() => go('/routines')}>שגרות</button>}>
        {daily.map((i) => <RoutineItem key={i.id} item={i} />)}
        {weeklyToday.map((i) => <RoutineItem key={i.id} item={i} />)}
        {weeklyLeft > 0 && <p className="small muted" style={{ marginBottom: 0 }}>נשארו {weeklyLeft} סעיפים שבועיים פתוחים.</p>}
      </Card>
      {unready.length > 0 && (
        <Card title="אימונים לא מוכנים בטיחותית" count={unready.length}>
          <div className="list">
            {unready.map((a) => (
              <button key={a.id} className="list-item" onClick={() => go(`/schedule/${a.id}`)}>
                <div className="main"><div className="title">{a.title}</div><div className="sub">{fmtDay(a.date)} {a.start} · חסר: {a.missing.join(', ')}</div></div>
                <span className="chip danger">לא מוכן</span>
              </button>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
