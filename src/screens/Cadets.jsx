import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db.js';
import { today } from '../lib/dates.js';
import { activeOn, groupByTeam, searchCadets, teamLabel, teamsOf } from '../lib/queries.js';
import { exportToExcel } from '../lib/excel.js';
import { cadetColumns } from '../lib/exports.js';
import { Card, Empty, FilterChips, Screen, useToast } from '../components/ui.jsx';
import { go } from '../router.js';
import CadetForm from './CadetForm.jsx';

const STATUS = [
  { value: 'all', label: 'הכל' },
  { value: 'absent', label: 'חסרים היום' },
  { value: 'gimel', label: 'בגימלים היום' },
  { value: 'role', label: 'עם תפקיד' },
  { value: 'notes', label: 'עם הערות פרט' },
  { value: 'discipline', label: 'עם משמעת' },
];

export default function Cadets({ query }) {
  const toast = useToast();
  const cadets = useLiveQuery(() => db.cadets.toArray(), []) || [];
  const absences = useLiveQuery(() => db.absences.toArray(), []) || [];
  const gimelim = useLiveQuery(() => db.gimelim.toArray(), []) || [];
  const discipline = useLiveQuery(() => db.discipline.toArray(), []) || [];
  const [q, setQ] = useState('');
  const [team, setTeam] = useState(query.get('team') || 'all');
  const [status, setStatus] = useState(query.get('status') || 'all');
  const [adding, setAdding] = useState(false);
  const t = today();

  const sets = useMemo(() => ({
    absent: new Set(activeOn(absences, t).map((a) => a.cadetId)),
    gimel: new Set(activeOn(gimelim, t).map((a) => a.cadetId)),
    discipline: new Set(discipline.map((d) => d.cadetId)),
  }), [absences, gimelim, discipline, t]);

  const filtered = useMemo(() => {
    let list = searchCadets(cadets, q);
    if (team !== 'all') list = list.filter((c) => (c.team || '') === team);
    if (status === 'absent') list = list.filter((c) => sets.absent.has(c.id));
    if (status === 'gimel') list = list.filter((c) => sets.gimel.has(c.id));
    if (status === 'role') list = list.filter((c) => (c.role || '').trim());
    if (status === 'notes') list = list.filter((c) => (c.notes || '').trim());
    if (status === 'discipline') list = list.filter((c) => sets.discipline.has(c.id));
    return list;
  }, [cadets, q, team, status, sets]);

  const groups = groupByTeam(filtered);
  const teams = teamsOf(cadets);

  const doExport = () => {
    const cols = cadetColumns(filtered, [
      { label: 'היום', get: (c) => [sets.absent.has(c.id) && 'חסר', sets.gimel.has(c.id) && 'גימלים'].filter(Boolean).join(', ') },
    ]);
    const slug = ['cadets', team !== 'all' && `team${team}`, status !== 'all' && status].filter(Boolean).join('-');
    exportToExcel(filtered, cols, slug, 'חניכים');
    toast(`יוצאו ${filtered.length} חניכים`);
  };

  return (
    <Screen
      title="חניכים"
      actions={<>
        <button className="icon-btn" aria-label="שאילתות מהירות" onClick={() => go('/queries')}>⚡</button>
        <button className="icon-btn" aria-label="ייבוא מאקסל" onClick={() => go('/import')}>⇪</button>
      </>}
    >
      {cadets.length === 0 ? (
        <Card>
          <p>עוד אין חניכים. מתחילים בייבוא מאקסל.</p>
          <button className="btn primary block" onClick={() => go('/import')}>ייבוא מאקסל</button>
          <button className="btn block" style={{ marginTop: 8 }} onClick={() => setAdding(true)}>הוספה ידנית</button>
        </Card>
      ) : (
        <>
          <input type="search" placeholder="חיפוש: שם, מ.א, טלפון, תפקיד…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="חיפוש" />
          <div style={{ height: 8 }} />
          <FilterChips options={[{ value: 'all', label: 'כל הצוותים' }, ...teams.map((x) => ({ value: x, label: teamLabel(x) }))]} value={team} onChange={setTeam} />
          <FilterChips options={STATUS} value={status} onChange={setStatus} />
          <div className="row" style={{ marginBottom: 8 }}>
            <span className="grow small muted">{filtered.length} מתוך {cadets.length}</span>
            <button className="btn small" onClick={doExport} disabled={!filtered.length}>ייצוא לאקסל</button>
            <button className="btn small" onClick={() => setAdding(true)}>+ חניך</button>
          </div>
          {filtered.length === 0 && <Empty>אין תוצאות.</Empty>}
          {[...groups].filter(([, l]) => l.length).map(([tm, list]) => (
            <Card key={tm} title={teamLabel(tm)} count={list.length}>
              <div className="list">
                {list.map((c) => (
                  <button key={c.id} className="list-item" onClick={() => go(`/cadets/${c.id}`)}>
                    <div className="main">
                      <div className="title">{c.name}</div>
                      <div className="sub">{c.key}{c.role ? ` · ${c.role}` : ''}</div>
                    </div>
                    {sets.absent.has(c.id) && <span className="chip danger">חסר</span>}
                    {sets.gimel.has(c.id) && <span className="chip warn">גימלים</span>}
                  </button>
                ))}
              </div>
            </Card>
          ))}
        </>
      )}
      {adding && <CadetForm onClose={() => setAdding(false)} />}
    </Screen>
  );
}
