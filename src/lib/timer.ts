import { useEffect, useState, useSyncExternalStore } from 'react';
import { db } from './db';
import { toDay } from './dates';
import type { Settings } from './types';

export type Mode = 'focus' | 'short' | 'long';
export interface Timer {
  mode: Mode;
  /** seconds */
  total: number;
  /** seconds left while paused */
  left: number;
  /** epoch ms while running */
  endAt: number | null;
  /** first start of this session; doubles as its id */
  startedAt: number | null;
  taskId: string | null;
  /** focus sessions finished, for the long break every fourth one */
  round: number;
}
const KEY = 'madar-timer';

const fresh = (mode: Mode, s: Settings, prev?: Partial<Timer> | null): Timer => {
  const total = (mode === 'focus' ? s.focusMin : mode === 'short' ? s.shortMin : s.longMin) * 60;
  return { mode, total, left: total, endAt: null, startedAt: null, taskId: prev?.taskId ?? null, round: prev?.round ?? 0 };
};
const read = (): Timer | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};

// Time is derived from a stored end timestamp, so reloads, sleep and throttled tabs never lose a second.
let state = read();
const subs = new Set<() => void>();
const set = (t: Timer) => {
  state = t;
  try {
    localStorage.setItem(KEY, JSON.stringify(t));
  } catch { /* storage blocked */ }
  subs.forEach((f) => f());
};
addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  state = read();
  subs.forEach((f) => f());
});
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

export const leftOf = (t: Timer) => (t.endAt ? Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000)) : t.left);
export const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function useTimer(s: Settings) {
  const raw = useSyncExternalStore(subscribe, () => state);
  // An untouched timer follows the durations chosen in settings.
  const t = raw?.startedAt ? raw : fresh(raw?.mode ?? 'focus', s, raw);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!t.endAt) return;
    const id = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [t.endAt]);
  return { t, left: leftOf(t) };
}

export const timer = {
  start: (t: Timer) => set({ ...t, endAt: Date.now() + t.left * 1000, startedAt: t.startedAt ?? Date.now() }),
  pause: (t: Timer) => set({ ...t, left: leftOf(t), endAt: null }),
  mode: (m: Mode, s: Settings, t: Timer) => set(fresh(m, s, t)),
  task: (t: Timer, taskId: string | null) => set({ ...t, taskId }),
  focusOn(taskId: string, s: Settings) {
    const t = fresh('focus', s, { taskId, round: state?.round });
    set({ ...t, endAt: Date.now() + t.left * 1000, startedAt: Date.now() });
  },
};

/** Ends the current phase and records focus time. The id is the start time, so two open tabs cannot record it twice. */
export async function finish(t: Timer, s: Settings): Promise<number> {
  let minutes = 0;
  let round = t.round;
  if (t.mode === 'focus' && t.startedAt) {
    minutes = Math.floor((t.total - leftOf(t)) / 60);
    if (minutes >= 1) round++;
  }
  const next: Mode = t.mode !== 'focus' || minutes < 1 ? 'focus' : round % 4 === 0 ? 'long' : 'short';
  set(fresh(next, s, { taskId: t.taskId, round }));
  if (minutes >= 1) {
    await db.sessions.put({
      id: `focus-${t.startedAt}`, taskId: t.taskId, day: toDay(new Date(t.startedAt!)), startedAt: t.startedAt!, minutes,
    });
  }
  return minutes;
}

let audio: AudioContext | null = null;
/** Browsers only allow sound after a gesture, so the context is created when Start is pressed. */
export const armSound = () => {
  audio ??= new AudioContext();
  void audio.resume();
};
export function chime() {
  if (!audio) return;
  const ctx = audio;
  [523.25, 659.25, 783.99].forEach((f, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const at = ctx.currentTime + i * 0.22;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.18, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.9);
    o.connect(g).connect(ctx.destination);
    o.start(at);
    o.stop(at + 1);
  });
}

export async function notify(title: string, body?: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const opts = { body, icon: 'icon-192.png', badge: 'icon-192.png' };
  // Android only allows notifications through the service worker.
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg) await reg.showNotification(title, opts);
  else new Notification(title, opts);
}
