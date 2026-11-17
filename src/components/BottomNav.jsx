import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db.js';
import { today } from '../lib/dates.js';
import { isOverdue } from '../lib/tasks.js';
import { go } from '../router.js';

const TABS = [
  { id: '', label: 'היום', ico: '☀︎' },
  { id: 'cadets', label: 'חניכים', ico: '👥', also: ['import', 'queries'] },
  { id: 'tasks', label: 'משימות', ico: '✓' },
  { id: 'schedule', label: 'לו"ז', ico: '🗓' },
  { id: 'more', label: 'עוד', ico: '☰', also: ['settings', 'discipline', 'inspections', 'blockers', 'routines', 'principles', 'backup'] },
];

export default function BottomNav({ section }) {
  const overdue = useLiveQuery(async () => {
    const t = today();
    return (await db.tasks.where('due').below(t).toArray()).filter((x) => isOverdue(x, t)).length;
  }, []) || 0;
  const badges = { tasks: overdue };
  return (
    <nav className="bottom-nav" aria-label="ניווט ראשי">
      {TABS.map((t) => {
        const active = section === t.id || t.also?.includes(section);
        return (
          <button key={t.id} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined} onClick={() => go(`/${t.id}`)}>
            <span className="ico" aria-hidden="true">{t.ico}</span>
            {t.label}
            {badges[t.id] > 0 && <span className="badge">{badges[t.id]}</span>}
          </button>
        );
      })}
    </nav>
  );
}
