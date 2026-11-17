import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db.js';
import { addDays, fmt, fmtDay, today } from '../lib/dates.js';
import { absentOn, gimelimThisWeek, rolesList, teamLabel } from '../lib/queries.js';
import { exportToExcel } from '../lib/excel.js';
import { rangeText } from '../lib/exports.js';
import { Card, Empty, FilterChips, Screen } from '../components/ui.jsx';
import { go } from '../router.js';

const TABS = [
  { value: 'missing', label: 'חסרים היום/מחר' },
  { value: 'gimel', label: 'גימלים השבוע' },
  { value: 'roles', label: 'תפקידים' },
];

function Row({ cadet, sub, chip }) {
  return (
    <button className="list-item" onClick={() => go(`/cadets/${cadet.id}`)}>
      <div className="main"><div className="title">{cadet.name}</div><div className="sub">{sub}</div></div>
      {chip}
    </button>
  );
}

export default function Queries({ query }) {
  const [tab, setTab] = useState(query.get('tab') || 'missing');
  const cadets = useLiveQuery(() => db.cadets.toArray(), []) || [];
  const absences = useLiveQuery(() => db.absences.toArray(), []) || [];
  const gimelim = useLiveQuery(() => db.gimelim.toArray(), []) || [];
  const t = today();
  const tm = addDays(t, 1);

  const exportRows = (rows, cols, name, slug) => exportToExcel(rows, cols, slug, name);

  return (
    <Screen title="שאילתות מהירות" backTo="/cadets">
      <FilterChips options={TABS} value={tab} onChange={setTab} />

      {tab === 'missing' && [[t, 'היום'], [tm, 'מחר']].map(([d, label]) => {
        const rows = absentOn(absences, cadets, d);
        return (
          <Card key={d} title={`חסרים ${label} — ${fmtDay(d)}`} count={rows.length}
            actions={rows.length > 0 && <button className="btn small" onClick={() => exportRows(rows, [
              { label: 'שם', get: (r) => r.cadet.name }, { label: 'צוות', get: (r) => r.cadet.team }, { label: 'מ.א', get: (r) => r.cadet.key },
              { label: 'סיבה', get: (r) => r.entry.reason }, { label: 'תאריכים', get: (r) => rangeText(r.entry) },
            ], `חסרים ${label}`, label === 'היום' ? 'missing-today' : 'missing-tomorrow')}>ייצוא</button>}>
            {rows.length === 0 ? <Empty>אין חסרים.</Empty> : (
              <div className="list">{rows.map(({ cadet, entry }) => <Row key={entry.id} cadet={cadet} sub={`${teamLabel(cadet.team)} · ${entry.reason || '—'} · ${rangeText(entry)}`} />)}</div>
            )}
          </Card>
        );
      })}

      {tab === 'gimel' && (() => {
        const w = gimelimThisWeek(gimelim, cadets, t);
        const flat = [...w.byTeam.values()].flat();
        return (
          <>
            <div className="row" style={{ marginBottom: 8 }}>
              <span className="grow muted small">שבוע {fmt(w.from)}–{fmt(w.to)} · {w.total} גימלים</span>
              <button className="btn small" disabled={!flat.length} onClick={() => exportRows(flat, [
                { label: 'צוות', get: (r) => r.cadet.team }, { label: 'שם', get: (r) => r.cadet.name }, { label: 'מ.א', get: (r) => r.cadet.key },
                { label: 'גימלים', get: (r) => r.entry.reason }, { label: 'מתאריך', get: (r) => fmt(r.entry.from) }, { label: 'עד', get: (r) => fmt(r.entry.to) },
              ], 'גימלים השבוע', 'gimelim-week')}>ייצוא</button>
            </div>
            {w.total === 0 && <Empty>אין גימלים השבוע.</Empty>}
            {[...w.byTeam].map(([team, rows]) => (
              <Card key={team} title={teamLabel(team)} count={rows.length}>
                <div className="list">{rows.map(({ cadet, entry }) => <Row key={entry.id} cadet={cadet} sub={`${entry.reason || 'גימלים'} · ${rangeText(entry)}`} />)}</div>
              </Card>
            ))}
          </>
        );
      })()}

      {tab === 'roles' && (() => {
        const rows = rolesList(cadets);
        return (
          <Card title="מי מחזיק איזה תפקיד" count={rows.length}
            actions={rows.length > 0 && <button className="btn small" onClick={() => exportRows(rows, [
              { label: 'תפקיד', key: 'role' }, { label: 'שם', key: 'name' }, { label: 'צוות', key: 'team' }, { label: 'טלפון', key: 'phone' },
            ], 'תפקידי צוערים', 'cadet-roles')}>ייצוא</button>}>
            {rows.length === 0 ? <Empty>עוד לא הוגדרו תפקידים. מגדירים בכרטיס החניך.</Empty> : (
              <div className="list">{rows.map((c) => <Row key={c.id} cadet={c} sub={teamLabel(c.team)} chip={<span className="chip info">{c.role}</span>} />)}</div>
            )}
          </Card>
        );
      })()}
    </Screen>
  );
}
