/** All calendar maths uses local-day strings (YYYY-MM-DD), so DST and time zones never shift a due date. */
const p2 = (n: number) => String(n).padStart(2, '0');

export const toDay = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const fromDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const today = () => toDay(new Date());
export const addDays = (s: string, n: number) => {
  const d = fromDay(s);
  d.setDate(d.getDate() + n);
  return toDay(d);
};
export const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
export const addMonths = (s: string, n: number, anchor?: number) => {
  const d = fromDay(s);
  const first = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const day = Math.min(anchor ?? d.getDate(), daysInMonth(first.getFullYear(), first.getMonth()));
  return toDay(new Date(first.getFullYear(), first.getMonth(), day));
};
export const diffDays = (a: string, b: string) => {
  const u = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((u(a) - u(b)) / 864e5);
};
export const weekday = (s: string) => fromDay(s).getDay();
export const startOfWeek = (s: string, ws: number) => addDays(s, -((weekday(s) - ws + 7) % 7));
export const weekDays = (s: string, ws: number) => {
  const a = startOfWeek(s, ws);
  return Array.from({ length: 7 }, (_, i) => addDays(a, i));
};
export const monthGrid = (s: string, ws: number) => {
  const first = s.slice(0, 8) + '01';
  const start = startOfWeek(first, ws);
  const d = fromDay(first);
  const cells = ((weekday(first) - ws + 7) % 7) + daysInMonth(d.getFullYear(), d.getMonth());
  return Array.from({ length: Math.ceil(cells / 7) * 7 }, (_, i) => addDays(start, i));
};
export const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
export const toTime = (min: number) => {
  const m = Math.max(0, Math.min(1439, Math.round(min)));
  return `${p2(Math.floor(m / 60))}:${p2(m % 60)}`;
};
export const isDay = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toDay(fromDay(s)) === s;
export const isTime = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
