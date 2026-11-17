import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getSetting } from '../db.js';
import { weekEnd, weekStart } from './dates.js';
import { checkId, routineStatus, seedRoutines } from './routines.js';
import { teamsOf } from './queries.js';

export function useRoutines(iso) {
  useEffect(() => { seedRoutines(db); }, []);
  const routines = useLiveQuery(() => db.routines.toArray(), []) || [];
  const checks = useLiveQuery(() => db.routineChecks.toArray(), []) || [];
  const cadets = useLiveQuery(() => db.cadets.toArray(), []) || [];
  const insp = useLiveQuery(() => db.inspections.where('date').between(weekStart(iso), weekEnd(iso), true, true).count(), [iso]) || 0;
  const openDefects = useLiveQuery(() => db.defects.where('status').notEqual('נסגר').count(), []) || 0;
  const scheduleDay = useLiveQuery(() => getSetting('scheduleDay', 4), []);
  const items = routineStatus(routines, checks, iso, {
    teams: teamsOf(cadets).filter(Boolean), inspectionsThisWeek: insp, openDefects, scheduleDay: scheduleDay ?? 4,
  });
  return { items, scheduleDay: scheduleDay ?? 4 };
}

export async function toggleCheck(item, done, team) {
  const id = checkId(item.id, item.period, team);
  await db.routineChecks.put({ id, routineId: item.id, period: item.period, team, done, at: Date.now() });
}
