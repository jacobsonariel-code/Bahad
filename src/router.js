import { useEffect, useState } from 'react';

// ניתוב פשוט מבוסס hash — כפתור "חזור" של אנדרואיד עובד, ואין צורך בשרת
export function parseHash() {
  const h = (location.hash || '#/').slice(1);
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  return { path: '/' + parts.join('/'), parts, query: new URLSearchParams(qs || '') };
}

export function useRoute() {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const on = () => { setRoute(parseHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function go(path) {
  location.hash = path;
}

export function back(fallback = '/') {
  if (history.length > 1) history.back();
  else go(fallback);
}
