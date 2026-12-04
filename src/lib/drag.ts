import { useEffect, useRef, type PointerEvent as RPE } from 'react';

/** `ids` is the order of the list after the drop, with the dragged item in its new place. */
type Drop = (id: string, ids: string[]) => void;
const zones = new WeakMap<Element, Drop>();
let active = false;

// Registered once and up front: browsers decide at touchstart whether a page may stop scrolling.
document.addEventListener('touchmove', (e) => { if (active && e.cancelable) e.preventDefault(); }, { passive: false });
export const holdScroll = (v: boolean) => void (active = v);

/** Marks an element as a place where dragged items can land. Items inside it carry data-id. */
export function useDrop<T extends HTMLElement>(fn: Drop | undefined, sortable = true) {
  const ref = useRef<T>(null);
  const cur = useRef(fn);
  cur.current = fn;
  const on = !!fn;
  useEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    el.dataset.drop = sortable ? 'sort' : 'set';
    zones.set(el, (id, ids) => cur.current?.(id, ids));
    return () => {
      delete el.dataset.drop;
      zones.delete(el);
    };
  }, [on, sortable]);
  return ref;
}

/** Starts a drag: at once with a mouse, after a short hold with a finger so the list can still be scrolled. */
export function grab(e: RPE<HTMLElement>, id: string) {
  if (e.button || active || (e.target as Element).closest('.orb, .row-more, input, textarea, a, select')) return;
  const row = e.currentTarget, touch = e.pointerType !== 'mouse', { pointerId, clientX: x0, clientY: y0 } = e;
  let px = x0, py = y0, at = 0, raf = 0;
  let ghost: HTMLElement | null = null;
  let zone: HTMLElement | null = null;
  const line = Object.assign(document.createElement('div'), { className: 'drop-line' });
  const items = (z: Element) => [...z.querySelectorAll<HTMLElement>('[data-id]')].filter((x) => x !== row);

  const place = () => {
    ghost!.style.transform = `translate(${px - x0}px, ${py - y0}px)`;
    const z = document.elementFromPoint(px, py)?.closest<HTMLElement>('[data-drop]') ?? null;
    if (z !== zone) {
      zone?.classList.remove('over');
      z?.classList.add('over');
      zone = z;
    }
    line.hidden = !z || z.dataset.drop !== 'sort';
    if (!z) return;
    const l = items(z);
    at = l.findIndex((x) => { const r = x.getBoundingClientRect(); return py < r.top + r.height / 2; });
    if (at < 0) at = l.length;
    const zr = z.getBoundingClientRect(), r = l[Math.min(at, l.length - 1)]?.getBoundingClientRect();
    const box = r ?? (row.parentElement && z.contains(row) ? row.getBoundingClientRect() : zr);
    line.style.cssText = `left:${box.left}px;width:${box.width}px;top:${r ? (at < l.length ? r.top : r.bottom) : box.top + 4}px`;
  };
  const scroll = () => {
    const main = document.querySelector('.main');
    const v = py < 80 ? -9 : py > innerHeight - 90 ? 9 : 0;
    if (v && main) {
      main.scrollTop += v;
      place();
    }
    raf = requestAnimationFrame(scroll);
  };
  const begin = () => {
    active = true;
    const r = row.getBoundingClientRect();
    ghost = row.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('data-id');
    ghost.classList.add('drag-ghost');
    ghost.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px`;
    document.body.append(ghost, line);
    document.body.classList.add('dragging');
    row.classList.add('lifted');
    getSelection()?.removeAllRanges();
    if (touch) navigator.vibrate?.(12);
    place();
    scroll();
  };
  const end = (drop: boolean) => {
    clearTimeout(hold);
    cancelAnimationFrame(raf);
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', cancel);
    removeEventListener('contextmenu', menu, true);
    removeEventListener('keydown', key, true);
    if (!ghost) return;
    active = false;
    ghost.remove();
    line.remove();
    row.classList.remove('lifted');
    zone?.classList.remove('over');
    document.body.classList.remove('dragging');
    // The release also produces a click on the row; it must not open the item.
    const stop = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
    addEventListener('click', stop, true);
    setTimeout(() => removeEventListener('click', stop, true), 60);
    if (!drop || !zone) return;
    const before = [...zone.querySelectorAll<HTMLElement>('[data-id]')].map((x) => x.dataset.id!);
    const ids = items(zone).map((x) => x.dataset.id!);
    ids.splice(at, 0, id);
    if (before.join() !== ids.join()) zones.get(zone)?.(id, ids);
  };
  const move = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    px = ev.clientX;
    py = ev.clientY;
    if (!ghost) {
      const d = Math.hypot(px - x0, py - y0);
      if (touch) return void (d > 9 && end(false));
      if (d < 6) return;
      begin();
    }
    place();
  };
  const up = (ev: PointerEvent) => ev.pointerId === pointerId && end(true);
  const cancel = (ev: PointerEvent) => ev.pointerId === pointerId && end(false);
  const menu = (ev: Event) => touch && ev.preventDefault();
  const key = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape' || !ghost) return;
    ev.stopImmediatePropagation();
    end(false);
  };
  const hold = touch ? window.setTimeout(begin, 360) : 0;
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', cancel);
  addEventListener('contextmenu', menu, true);
  addEventListener('keydown', key, true);
}
