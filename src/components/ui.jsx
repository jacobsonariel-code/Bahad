import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { back } from '../router.js';

export function Screen({ title, backTo, actions, children }) {
  return (
    <>
      <header className="topbar">
        {backTo !== undefined && (
          <button className="icon-btn" aria-label="חזרה" onClick={() => back(backTo)}>→</button>
        )}
        <h1>{title}</h1>
        {actions}
      </header>
      <main className="content">{children}</main>
    </>
  );
}

export function Card({ title, count, children, actions }) {
  return (
    <section className="card">
      {title && (
        <h2>
          <span style={{ flex: 1 }}>{title} {count !== undefined && <span className="count">({count})</span>}</span>
          {actions}
        </h2>
      )}
      {children}
    </section>
  );
}

export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

// קבוצת כפתורים עם כותרת (לא label — כדי שלחיצה לא תופעל פעמיים)
export function Group({ label, children }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span>{label}</span>
      {children}
    </div>
  );
}

export function Empty({ children }) {
  return <p className="muted small" style={{ margin: '4px 0' }}>{children}</p>;
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 8 }}>
          <h2 className="grow" style={{ margin: 0 }}>{title}</h2>
          <button className="icon-btn" aria-label="סגירה" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function FilterChips({ options, value, onChange }) {
  return (
    <div className="chips-scroll">
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value;
        const l = typeof o === 'string' ? o : o.label;
        return (
          <button key={v} type="button" className={`filter-chip ${value === v ? 'on' : ''}`} onClick={() => onChange(v)}>{l}</button>
        );
      })}
    </div>
  );
}

export function Check({ checked, onChange, children, sub }) {
  return (
    <label className={`check ${checked ? 'done' : ''}`}>
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="txt">{children}{sub && <div className="small muted" style={{ textDecoration: 'none' }}>{sub}</div>}</span>
    </label>
  );
}

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [msg, setMsg] = useState(null);
  const show = useCallback((m) => {
    setMsg(m);
    clearTimeout(show.t);
    show.t = setTimeout(() => setMsg(null), 2600);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && <div className="toast" role="status">{msg}</div>}
    </ToastCtx.Provider>
  );
}

export function Fab({ onClick, label = 'הוספה' }) {
  return <button className="fab" aria-label={label} onClick={onClick}>+</button>;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

export { downloadBlob } from '../lib/download.js';
