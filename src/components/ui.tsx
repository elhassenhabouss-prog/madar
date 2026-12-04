import {
  useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore,
  type ButtonHTMLAttributes, type ReactNode, type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import { useI18n } from '../lib/store';

/* ---------- Layers: only the topmost popover or dialog reacts to Escape ---------- */
const layers: (() => void)[] = [];
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !layers.length || e.isComposing) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  layers[layers.length - 1]();
}, true);
export const layerOpen = () => layers.length > 0;

export function useLayer(onClose: () => void) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    const f = () => ref.current();
    layers.push(f);
    return () => void layers.splice(layers.indexOf(f), 1);
  }, []);
}

const FOCUSABLE = 'button:not([disabled]),input:not([disabled]),select,textarea,a[href],[tabindex="0"],[contenteditable=true]';
function useTrap() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const el = ref.current!;
    if (!el.contains(document.activeElement)) {
      (el.querySelector<HTMLElement>('[data-autofocus]') ?? el).focus({ preventScroll: true });
    }
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!items.length) return e.preventDefault();
      const first = items[0], last = items[items.length - 1], a = document.activeElement;
      if (e.shiftKey ? a === first || a === el : a === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    el.addEventListener('keydown', f);
    return () => {
      el.removeEventListener('keydown', f);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  return ref;
}

/** Dialogs are removed at once, so nothing waits for them; a still copy fades out in their place. */
function useLeave(ref: React.RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current!;
    return () => {
      const wrap = el.parentElement;
      if (!wrap?.isConnected || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const at = [el, ...el.querySelectorAll('*')].map((x) => x.scrollTop);
      const copy = wrap.cloneNode(true) as HTMLElement, box = copy.firstElementChild as HTMLElement;
      copy.className = 'modal-gone';
      copy.inert = true;
      copy.setAttribute('aria-hidden', 'true');
      box.removeAttribute('role');
      copy.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
      document.body.append(copy);
      [box, ...box.querySelectorAll('*')].forEach((x, i) => { if (at[i]) x.scrollTop = at[i]; });
      setTimeout(() => copy.remove(), 170);
    };
  }, [ref]);
}

/* ---------- Dialog ---------- */
export function Modal({ title, onClose, children, className = '' }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  useLayer(onClose);
  const ref = useTrap();
  useLeave(ref);
  const { t } = useI18n();
  return createPortal(
    <div className="modal-wrap" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <header className="modal-head">
          <h2>{title}</h2>
          <IconBtn label={t('close')} onClick={onClose}><X /></IconBtn>
        </header>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Popover: anchored on desktop, bottom sheet on phones ---------- */
interface PopProps {
  trigger: (p: { onClick: () => void; 'aria-expanded': boolean; 'aria-haspopup': 'dialog' }) => ReactNode;
  children: (close: () => void) => ReactNode;
  label: string;
  className?: string;
}
export function Pop({ trigger, children, label, className }: PopProps) {
  const [open, setOpen] = useState(false);
  const holder = useRef<HTMLSpanElement>(null);
  return (
    <span className="pop-anchor" ref={holder}>
      {trigger({ onClick: () => setOpen((o) => !o), 'aria-expanded': open, 'aria-haspopup': 'dialog' })}
      {open && (
        <PopPanel anchor={holder.current!.firstElementChild!} label={label} className={className} onClose={() => setOpen(false)}>
          {children(() => setOpen(false))}
        </PopPanel>
      )}
    </span>
  );
}
function PopPanel({ anchor, onClose, children, label, className = '' }: { anchor: Element; onClose: () => void; children: ReactNode; label: string; className?: string }) {
  useLayer(onClose);
  const ref = useTrap();
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const a = anchor.getBoundingClientRect(), p = ref.current!;
      const w = p.offsetWidth, h = p.offsetHeight;
      const rtl = document.documentElement.dir === 'rtl';
      const left = Math.max(8, Math.min(innerWidth - w - 8, rtl ? a.right - w : a.left));
      const below = a.bottom + 6;
      const top = below + h <= innerHeight - 8 ? below : Math.max(8, a.top - h - 6 > 0 ? a.top - h - 6 : innerHeight - h - 8);
      setPos({ left, top });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(ref.current!);
    addEventListener('resize', place);
    return () => {
      ro.disconnect();
      removeEventListener('resize', place);
    };
  }, [anchor, ref]);
  return createPortal(
    <div className="pop-back" onPointerDown={(e) => { if (e.target === e.currentTarget) { e.stopPropagation(); onClose(); } }}>
      <div ref={ref} className={`pop ${className}`} role="dialog" aria-label={label} tabIndex={-1}
        style={{ '--x': `${pos?.left ?? 0}px`, '--y': `${pos?.top ?? 0}px` } as React.CSSProperties}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function MenuItem({ icon, children, onClick, active, danger }: { icon?: ReactNode; children: ReactNode; onClick: () => void; active?: boolean; danger?: boolean }) {
  return (
    <button type="button" className={`mi${danger ? ' danger' : ''}`} onClick={onClick} aria-pressed={active}>
      {icon && <span className="mi-ic">{icon}</span>}
      <span className="mi-tx">{children}</span>
      {active && <Check className="mi-ok" />}
    </button>
  );
}

/** Asks before something that cannot be undone. */
export function Confirm({ title, text, action, onYes, onClose }: { title: string; text: string; action: string; onYes: () => unknown; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Modal title={title} onClose={onClose}>
      <div className="form">
        <p>{text}</p>
        <footer className="form-foot">
          <button type="button" className="btn" data-autofocus onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="btn danger" onClick={() => { onClose(); void onYes(); }}>{action}</button>
        </footer>
      </div>
    </Modal>
  );
}

/* ---------- Small controls ---------- */
/** Long lists open at once and grow on request, so thousands of items never block a slow phone. */
export function useLimit<T>(list: T[], step = 40) {
  const { t } = useI18n();
  const [n, setN] = useState(step);
  return { shown: list.length > n ? list.slice(0, n) : list, more: list.length > n && <button type="button" className="link pad" onClick={() => setN(n + step * 2)}>{t('showMore')} ({list.length - n})</button> };
}

export function IconBtn({ label, children, className = '', ...p }: { label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`ib ${className}`} aria-label={label} title={label} {...p}>{children}</button>;
}

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className="sw" onClick={() => onChange(!on)}><i /></button>;
}

export function Empty({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <p className="empty-t">{title}</p>
      {hint && <p className="empty-h">{hint}</p>}
      {children}
    </div>
  );
}

/** Progress as an orbit: the arc is the share done, the dot is where you are on it. */
export function Ring({ pct, size = 32, color = 'var(--teal)', width = 3, children }: { pct: number; size?: number; color?: string; width?: number; children?: ReactNode }) {
  const r = (size - width * 2.4) / 2, c = 2 * Math.PI * r, m = size / 2;
  const p = Math.max(0, Math.min(100, pct));
  return (
    <span className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={m} cy={m} r={r} fill="none" stroke="var(--track)" strokeWidth={width} />
        <circle cx={m} cy={m} r={r} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round"
          strokeDasharray={`${(c * p) / 100} ${c}`} transform={`rotate(-90 ${m} ${m})`} />
        {/* Turned rather than placed, so the dot travels along the circle when the share changes. */}
        <circle cx={m} cy={m - r} r={width * 1.15} fill={color} style={{ transform: `rotate(${p * 3.6}deg)`, transformOrigin: `${m}px ${m}px` }} />
      </svg>
      {children && <span className="ring-in">{children}</span>}
    </span>
  );
}

export function AutoText(p: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = useCallback(() => {
    const el = ref.current;
    if (!el) return; // a resize can be reported just after the field closes
    el.style.height = '0';
    el.style.height = `${el.scrollHeight}px`;
  }, []);
  useLayoutEffect(fit, [p.value, fit]);
  useEffect(() => {
    let w = 0;
    const ro = new ResizeObserver(([e]) => {
      if (e.contentRect.width !== w) {
        w = e.contentRect.width;
        fit();
      }
    });
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, [fit]);
  return <textarea ref={ref} rows={1} dir="auto" {...p} />;
}

/** Text that saves itself: local while typing, written after a pause, on blur, on close, and when the app is hidden. */
export function useDraft(value: string, save: (v: string) => unknown, delay = 350) {
  const [v, setV] = useState(value);
  const st = useRef({ dirty: false, v: value, save, id: 0 });
  st.current.save = save;
  const flush = useCallback(() => {
    clearTimeout(st.current.id);
    if (!st.current.dirty) return;
    st.current.dirty = false;
    void st.current.save(st.current.v);
  }, []);
  useEffect(() => {
    if (!st.current.dirty) {
      st.current.v = value;
      setV(value);
    }
  }, [value]);
  useEffect(() => {
    const h = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', h);
    return () => {
      document.removeEventListener('visibilitychange', h);
      flush();
    };
  }, [flush]);
  const set = (x: string) => {
    setV(x);
    st.current.v = x;
    st.current.dirty = true;
    clearTimeout(st.current.id);
    st.current.id = window.setTimeout(flush, delay);
  };
  return [v, set, flush] as const;
}

/* ---------- Toasts ---------- */
interface Toast { id: number; text: string; action?: { label: string; run: () => unknown }; sticky?: boolean }
let toasts: Toast[] = [];
let seq = 0;
const tsubs = new Set<() => void>();
const emit = (next: Toast[]) => {
  toasts = next;
  tsubs.forEach((f) => f());
};
const dismiss = (id: number) => emit(toasts.filter((x) => x.id !== id));
export function toast(text: string, action?: Toast['action'], sticky = false) {
  const id = ++seq;
  // An informational message must never take away a pending Undo.
  emit([...toasts.filter((x) => x.sticky || x.action).slice(-2), { id, text, action, sticky }]);
  if (!sticky) setTimeout(() => dismiss(id), action ? 6000 : 3000);
}
const tsub = (f: () => void) => {
  tsubs.add(f);
  return () => void tsubs.delete(f);
};
export function Toaster() {
  const list = useSyncExternalStore(tsub, () => toasts);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((x) => (
        <div className="toast" key={x.id}>
          <span>{x.text}</span>
          {x.action && <button type="button" onClick={() => { dismiss(x.id); void x.action!.run(); }}>{x.action.label}</button>}
        </div>
      ))}
    </div>
  );
}

export const PROJECT_COLORS = ['#16b8a8', '#3f82e0', '#8a6ee0', '#d8619b', '#e0704a', '#d19a1c', '#5f9e48', '#7a8ba3'];
export const colorOf = (i: number) => PROJECT_COLORS[i] ?? PROJECT_COLORS[0];
