import { Screen } from '../components/ui.jsx';
import { go } from '../router.js';

export const MORE_ITEMS = [
  { path: '/routines', label: 'שגרות', ico: '🔁' },
  { path: '/inspections', label: 'בדיקות פתע', ico: '🔍' },
  { path: '/blockers', label: '"מה מפריע"', ico: '⚠︎' },
  { path: '/principles', label: 'דגשים לתפקיד', ico: '🧭' },
  { path: '/discipline', label: 'יומן משמעת', ico: '⚖︎' },
  { path: '/queries', label: 'שאילתות מהירות', ico: '⚡' },
  { path: '/import', label: 'ייבוא מאקסל', ico: '⇪' },
  { path: '/backup', label: 'גיבוי ושחזור', ico: '💾' },
  { path: '/settings', label: 'הגדרות ואבטחה', ico: '⚙︎' },
];

export default function More() {
  return (
    <Screen title="עוד">
      <div className="more-grid">
        {MORE_ITEMS.map((m) => (
          <button key={m.path} onClick={() => go(m.path)}>
            <span className="ico" aria-hidden="true">{m.ico}</span>{m.label}
          </button>
        ))}
      </div>
    </Screen>
  );
}
