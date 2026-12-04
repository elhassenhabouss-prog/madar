import { useSyncExternalStore } from 'react';

interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
interface State { prompt: (() => void) | null; installed: boolean }

const subs = new Set<() => void>();
let state: State = { prompt: null, installed: matchMedia('(display-mode: standalone)').matches };
const set = (s: Partial<State>) => {
  state = { ...state, ...s };
  subs.forEach((f) => f());
};

// The browser fires this once, early, so it is captured at startup rather than when Settings opens.
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  const ev = e as InstallEvent;
  set({
    prompt: () => {
      void ev.prompt();
      void ev.userChoice.then(() => set({ prompt: null }));
    },
  });
});
addEventListener('appinstalled', () => set({ prompt: null, installed: true }));

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const useInstall = () => useSyncExternalStore(subscribe, () => state);
