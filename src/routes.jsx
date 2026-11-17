import Cadets from './screens/Cadets.jsx';
import CadetCard from './screens/CadetCard.jsx';
import Import from './screens/Import.jsx';
import Queries from './screens/Queries.jsx';
import Discipline from './screens/Discipline.jsx';
import More from './screens/More.jsx';
import Settings from './screens/Settings.jsx';
import Today from './screens/Today.jsx';
import Tasks from './screens/Tasks.jsx';
import Schedule from './screens/Schedule.jsx';
import Inspections from './screens/Inspections.jsx';
import Blockers from './screens/Blockers.jsx';
import Routines from './screens/Routines.jsx';
import Principles from './screens/Principles.jsx';
import Backup from './screens/Backup.jsx';

const exact = (path) => (parts) => parts.join('/') === path;
const withId = (base) => (parts) => parts.length === 2 && parts[0] === base && /^\d+$/.test(parts[1]);
const q = (r) => ({ query: r.query });
const id = (r) => ({ id: Number(r.parts[1]) });

export const routes = [
  { match: exact(''), component: Today, props: q },
  { match: exact('cadets'), component: Cadets, props: q },
  { match: withId('cadets'), component: CadetCard, props: id },
  { match: exact('import'), component: Import, props: q },
  { match: exact('queries'), component: Queries, props: q },
  { match: exact('discipline'), component: Discipline, props: q },
  { match: exact('tasks'), component: Tasks, props: q },
  { match: withId('tasks'), component: Tasks, props: (r) => ({ id: Number(r.parts[1]), query: r.query }) },
  { match: exact('schedule'), component: Schedule, props: q },
  { match: withId('schedule'), component: Schedule, props: id },
  { match: exact('inspections'), component: Inspections, props: q },
  { match: exact('blockers'), component: Blockers, props: q },
  { match: exact('routines'), component: Routines, props: q },
  { match: exact('principles'), component: Principles, props: q },
  { match: exact('backup'), component: Backup, props: q },
  { match: exact('more'), component: More, props: q },
  { match: exact('settings'), component: Settings, props: q },
];
