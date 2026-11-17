import { useEffect, useState } from 'react';
import Lock from './components/Lock.jsx';
import BottomNav from './components/BottomNav.jsx';
import { ToastProvider } from './components/ui.jsx';
import { useRoute } from './router.js';
import { routes } from './routes.jsx';

const AUTO_LOCK_MS = 3 * 60 * 1000;

export default function App() {
  const [unlocked, setUnlocked] = useState(false);
  const route = useRoute();

  useEffect(() => {
    let hiddenAt = 0;
    const on = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > AUTO_LOCK_MS) setUnlocked(false);
    };
    const lock = () => setUnlocked(false);
    document.addEventListener('visibilitychange', on);
    window.addEventListener('app-lock', lock);
    return () => {
      document.removeEventListener('visibilitychange', on);
      window.removeEventListener('app-lock', lock);
    };
  }, []);

  if (!unlocked) return <Lock onUnlock={() => setUnlocked(true)} />;

  const [first] = route.parts;
  const match = routes.find((r) => r.match(route.parts));
  const Comp = match?.component;
  return (
    <ToastProvider>
      <div className="app">
        {Comp ? <Comp {...match.props(route)} key={first || ''} /> : <p className="content">דף לא נמצא</p>}
      </div>
      <BottomNav section={first || ''} />
    </ToastProvider>
  );
}
