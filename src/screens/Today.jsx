import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db.js';
import { fmtDay, today } from '../lib/dates.js';
import { todayTasks } from '../lib/tasks.js';
import { absentOn, gimelOn, teamLabel } from '../lib/queries.js';
import { buildDailySummary } from '../lib/summary.js';
import { rangeText } from '../lib/exports.js';
import { Card, Empty, Modal, Screen, copyText, useToast } from '../components/ui.jsx';
import { go } from '../router.js';
import { TaskRow } from './Tasks.jsx';
import { useTodayExtras, TodayExtras } from './TodayExtras.jsx';
import { lastBackupAt } from '../lib/backup.js';

export default function Today() {
  const t = today();
  const tasks = useLiveQuery(() => db.tasks.toArray(), []) || [];
  const cadets = useLiveQuery(() => db.cadets.toArray(), []) || [];
  const absences = useLiveQuery(() => db.absences.toArray(), []) || [];
  const gimelim = useLiveQuery(() => db.gimelim.toArray(), []) || [];
  const discipline = useLiveQuery(() => db.discipline.toArray(), []) || [];
  const blockers = useLiveQuery(() => db.blockers.toArray(), []) || [];
  const extras = useTodayExtras(t);
  const [summary, setSummary] = useState(null);

  const byId = useMemo(() => new Map(cadets.map((c) => [c.id, c])), [cadets]);
  const tt = todayTasks(tasks, t);
  const absent = absentOn(absences, cadets, t);
  const gimel = gimelOn(gimelim, cadets, t);

  const openSummary = () => setSummary(buildDailySummary({
    tasks, cadets, absences, gimelim, discipline, blockers,
    defects: extras.defects, inspections: extras.inspections, reconfirm: extras.reconfirm, unreadyTrainings: extras.unready,
  }, t));

  return (
    <Screen title={`היום · ${fmtDay(t)}`}>
      <div className="stat-row">
        <button className="stat" onClick={() => go('/tasks?show=overdue')} style={{ cursor: 'pointer' }}>
          <b style={{ color: tt.overdue.length ? 'var(--danger)' : undefined }}>{tt.overdue.length}</b><span>באיחור</span>
        </button>
        <div className="stat"><b>{tt.today.length}</b><span>משימות להיום</span></div>
        <button className="stat" onClick={() => go('/queries')} style={{ cursor: 'pointer' }}>
          <b>{absent.length + gimel.length}</b><span>חסרים/גימלים</span>
        </button>
      </div>

      {cadets.length > 0 && Date.now() - lastBackupAt() > 7 * 864e5 && (
        <button className="alert warn" style={{ width: '100%', border: 0, textAlign: 'start', cursor: 'pointer' }} onClick={() => go('/backup')}>
          {lastBackupAt() ? 'עבר יותר משבוע מהגיבוי האחרון.' : 'עוד לא גיבית.'} הנתונים קיימים רק בטלפון — לחץ לגיבוי.
        </button>
      )}
      <button className="btn primary block" style={{ marginBottom: 12 }} onClick={openSummary}>📝 סיכום יומי</button>

      {tt.overdue.length > 0 && (
        <Card title="עבר זמנן" count={tt.overdue.length}>
          <div className="list">{tt.overdue.map((x) => <TaskRow key={x.id} task={x} cadet={byId.get(x.cadetId)} onOpen={() => go(`/tasks/${x.id}`)} />)}</div>
        </Card>
      )}
      <Card title="משימות להיום" count={tt.today.length} actions={<button className="btn small" onClick={() => go('/tasks')}>הכל</button>}>
        {tt.today.length === 0 ? <Empty>אין משימות עם יעד להיום.</Empty> : (
          <div className="list">{tt.today.map((x) => <TaskRow key={x.id} task={x} cadet={byId.get(x.cadetId)} onOpen={() => go(`/tasks/${x.id}`)} />)}</div>
        )}
      </Card>

      <TodayExtras extras={extras} t={t} />

      <Card title="חסרים ובגימלים היום" count={absent.length + gimel.length}>
        {absent.length + gimel.length === 0 ? <Empty>כולם נוכחים.</Empty> : (
          <div className="list">
            {absent.map(({ cadet, entry }) => (
              <button key={`a${entry.id}`} className="list-item" onClick={() => go(`/cadets/${cadet.id}`)}>
                <div className="main"><div className="title">{cadet.name}</div><div className="sub">{teamLabel(cadet.team)} · {entry.reason || '—'} · {rangeText(entry)}</div></div>
                <span className="chip danger">חסר</span>
              </button>
            ))}
            {gimel.map(({ cadet, entry }) => (
              <button key={`g${entry.id}`} className="list-item" onClick={() => go(`/cadets/${cadet.id}`)}>
                <div className="main"><div className="title">{cadet.name}</div><div className="sub">{teamLabel(cadet.team)} · {entry.reason || 'גימלים'} · {rangeText(entry)}</div></div>
                <span className="chip warn">גימלים</span>
              </button>
            ))}
          </div>
        )}
      </Card>

      {summary !== null && <SummaryModal text={summary} onClose={() => setSummary(null)} />}
    </Screen>
  );
}

function SummaryModal({ text, onClose }) {
  const toast = useToast();
  const [v, setV] = useState(text);
  const copy = async () => { if (await copyText(v)) toast('הועתק ללוח'); };
  const share = async () => { try { await navigator.share({ text: v }); } catch { /* בוטל */ } };
  return (
    <Modal title="סיכום יומי" onClose={onClose}>
      <p className="small muted" style={{ marginTop: 0 }}>אפשר לערוך לפני ההעתקה. הערות פרט וסיבות היעדרות לא נכללות.</p>
      <textarea value={v} onChange={(e) => setV(e.target.value)} style={{ minHeight: '45dvh', fontSize: 15 }} aria-label="טקסט הסיכום" />
      <div className="grid2" style={{ marginTop: 10 }}>
        <button className="btn primary" onClick={copy}>העתקה ללוח</button>
        {navigator.share ? <button className="btn" onClick={share}>שיתוף</button> : <button className="btn" onClick={() => setV(text)}>איפוס</button>}
      </div>
    </Modal>
  );
}
