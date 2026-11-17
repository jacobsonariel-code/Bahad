import { Fragment, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db.js';
import { fmt } from '../lib/dates.js';
import { disciplineMatrix, teamLabel, teamsOf } from '../lib/queries.js';
import { exportToExcel } from '../lib/excel.js';
import { Card, Empty, FilterChips, Screen } from '../components/ui.jsx';
import { go } from '../router.js';

export default function Discipline() {
  const [view, setView] = useState('log');
  const [team, setTeam] = useState('all');
  const [type, setType] = useState('all');
  const entries = useLiveQuery(() => db.discipline.orderBy('date').reverse().toArray(), []) || [];
  const cadets = useLiveQuery(() => db.cadets.toArray(), []) || [];
  const byId = useMemo(() => new Map(cadets.map((c) => [c.id, c])), [cadets]);
  const teams = teamsOf(entries.map((e) => ({ team: e.team })));
  const types = [...new Set(entries.map((e) => e.offense))].sort();

  const filtered = entries.filter((e) => (team === 'all' || (e.team || '') === team) && (type === 'all' || e.offense === type));
  const matrix = disciplineMatrix(entries);

  const doExport = () => exportToExcel(filtered, [
    { label: 'תאריך', get: (e) => fmt(e.date) }, { label: 'צוות', key: 'team' },
    { label: 'שם', get: (e) => byId.get(e.cadetId)?.name }, { label: 'מ.א', get: (e) => byId.get(e.cadetId)?.key },
    { label: 'סוג עבירה', key: 'offense' }, { label: 'פירוט', key: 'details' }, { label: 'החלטה', get: (e) => e.decision || 'ממתין להחלטה' },
  ], 'discipline', 'משמעת');

  return (
    <Screen title="יומן משמעת" backTo="/more">
      <FilterChips options={[{ value: 'log', label: 'יומן' }, { value: 'compare', label: 'השוואה בין צוותים' }]} value={view} onChange={setView} />
      {entries.length === 0 && <Empty>אין אירועי משמעת. מוסיפים אירוע מתוך כרטיס החניך.</Empty>}

      {view === 'log' && entries.length > 0 && (
        <>
          <FilterChips options={[{ value: 'all', label: 'כל הצוותים' }, ...teams.map((t) => ({ value: t, label: teamLabel(t) }))]} value={team} onChange={setTeam} />
          <FilterChips options={[{ value: 'all', label: 'כל הסוגים' }, ...types]} value={type} onChange={setType} />
          <div className="row" style={{ marginBottom: 8 }}>
            <span className="grow small muted">{filtered.length} אירועים</span>
            <button className="btn small" onClick={doExport} disabled={!filtered.length}>ייצוא לאקסל</button>
          </div>
          <Card>
            <div className="list">
              {filtered.map((e) => {
                const c = byId.get(e.cadetId);
                return (
                  <button key={e.id} className="list-item" onClick={() => c && go(`/cadets/${c.id}`)}>
                    <div className="main">
                      <div className="title">{c?.name || '—'} · {e.offense}</div>
                      <div className="sub">{fmt(e.date)} · {teamLabel(e.team)}{e.details ? ` · ${e.details}` : ''}</div>
                      <div className="sub">{e.decision ? `החלטה: ${e.decision}` : <span className="chip warn">ממתין להחלטה</span>}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </>
      )}

      {view === 'compare' && entries.length > 0 && (
        <>
          <p className="small muted">לכל סוג עבירה — כמה מקרים בכל צוות ואילו החלטות התקבלו. לשמירה על אחידות.</p>
          {matrix.types.map((tp) => (
            <Card key={tp} title={tp} count={matrix.teams.reduce((s, t) => s + matrix.cells[tp][t].length, 0)}>
              <div className="scroll-x">
                <table className="tbl">
                  <thead><tr><th>צוות</th><th>מקרים</th><th>החלטות</th></tr></thead>
                  <tbody>
                    {matrix.teams.map((t) => {
                      const list = matrix.cells[tp][t];
                      const decisions = {};
                      for (const e of list) { const d = e.decision || 'ממתין להחלטה'; decisions[d] = (decisions[d] || 0) + 1; }
                      return (
                        <tr key={t}>
                          <td>{teamLabel(t)}</td>
                          <td><b>{list.length}</b></td>
                          <td>{list.length ? Object.entries(decisions).map(([d, n], i) => <Fragment key={d}>{i > 0 && ' · '}{d}{n > 1 ? ` ×${n}` : ''}</Fragment>) : <span className="muted">—</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
