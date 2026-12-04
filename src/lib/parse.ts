import type { Priority, Repeat } from './types';
import { addDays, fromDay, isDay, toTime, weekday } from './dates';
import { foldMap } from './text';

export interface Parsed {
  title: string;
  due: string | null;
  time: string | null;
  priority: Priority;
  tags: string[];
  repeat: Repeat | null;
}

// Patterns run on folded text (see text.ts): no diacritics, ة→ه, أ→ا, accents stripped.
const END = '(?=\\s|$|[،,.])';
const w = (s: string) => new RegExp(`(?<=^|\\s)(?:${s})${END}`);
const NAMES = [
  'الاحد|dimanche', 'الاثنين|lundi', 'الثلاثاء|mardi', 'الاربعاء|mercredi', 'الخميس|jeudi', 'الجمعه|vendredi', 'السبت|samedi',
];
const DAYS = NAMES.map((s) => w(`(?:يوم\\s+)?(?:${s})`));
const EVERY_DAY_NAME = new RegExp(`(?<=^|\\s)(?:كل|chaque|tous les)(?=\\s+(?:يوم\\s+)?(?:${NAMES.join('|')})s?(?:\\s|$))`);

/** Reads dates, times, priority, tags and repeats typed in Arabic or French. */
export function parseQuick(input: string, now: string): Parsed {
  let src = input;
  const r: Parsed = { title: '', due: null, time: null, priority: 0, tags: [], repeat: null };

  /** Match on folded text, then cut the same span out of the original. */
  const take = (re: RegExp): RegExpExecArray | null => {
    const { out, map } = foldMap(src);
    const m = re.exec(out);
    if (!m) return null;
    src = src.slice(0, map[m.index]) + ' ' + src.slice(map[m.index + m[0].length]);
    return m;
  };

  for (let m; (m = /(?<=^|\s)#([\p{L}\p{M}\p{N}_-]+)/u.exec(src)); ) {
    if (!r.tags.includes(m[1])) r.tags.push(m[1]);
    src = src.slice(0, m.index) + ' ' + src.slice(m.index + m[0].length);
  }

  const pr = take(w('!(?:1|2|3|عاليه|متوسطه|منخفضه|haute|moyenne|basse)'));
  if (pr) r.priority = /3|عاليه|haute/.test(pr[0]) ? 3 : /2|متوسطه|moyenne/.test(pr[0]) ? 2 : 1;

  if (take(EVERY_DAY_NAME)) r.repeat = { freq: 'weekly', interval: 1 };
  else if (take(w('كل يوم|يوميا|chaque jour|tous les jours'))) r.repeat = { freq: 'daily', interval: 1 };
  else if (take(w('كل اسبوع|اسبوعيا|chaque semaine|toutes les semaines'))) r.repeat = { freq: 'weekly', interval: 1 };
  else if (take(w('كل شهر|شهريا|chaque mois|tous les mois'))) r.repeat = { freq: 'monthly', interval: 1 };

  const t =
    take(new RegExp(`(?<=^|\\s)(?:(?:علي |في )?الساعه\\s+|a\\s+)?([01]?\\d|2[0-3])(?::([0-5]\\d)|\\s?h(?:([0-5]\\d))?)${END}`)) ??
    take(new RegExp(`(?<=^|\\s)(?:علي |في )?الساعه\\s+([01]?\\d|2[0-3])${END}`));
  if (t) {
    let h = Number(t[1]);
    if (h < 12 && take(w('مساء|م'))) h += 12;
    else if (take(w('صباحا|ص')) && h === 12) h = 0;
    r.time = toTime(h * 60 + Number(t[2] ?? t[3] ?? 0));
  }

  if (take(w('بعد غدا?|apres-demain|apres demain'))) r.due = addDays(now, 2);
  else if (take(w('غدا?|demain'))) r.due = addDays(now, 1);
  else if (take(w("اليوم|aujourd['’]hui"))) r.due = now;
  else if (take(w('الاسبوع القادم|الاسبوع المقبل|la semaine prochaine|semaine prochaine'))) r.due = addDays(now, 7);
  else {
    const n = take(w('(?:بعد|dans)\\s+(\\d{1,3})\\s+(?:ايام|يوما?|jours?)'));
    const d = n ? null : take(w('(\\d{1,2})\\/(\\d{1,2})(?:\\/(\\d{4}))?'));
    if (n) r.due = addDays(now, Number(n[1]));
    else if (d) {
      const mk = (y: number) => `${y}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`;
      const y = d[3] ? Number(d[3]) : fromDay(now).getFullYear();
      const s = !d[3] && mk(y) < now ? mk(y + 1) : mk(y);
      if (isDay(s)) r.due = s;
      else src += ' ' + d[0];
    } else {
      const i = DAYS.findIndex((re) => take(re));
      if (i >= 0) {
        r.due = addDays(now, (i - weekday(now) + 7) % 7 || (r.repeat ? 0 : 7));
        if (r.repeat?.freq === 'weekly') r.repeat.days = [i];
      }
    }
  }
  if ((r.time || r.repeat) && !r.due) r.due = now;
  if (r.repeat && r.due) {
    if (r.repeat.freq === 'weekly') r.repeat.days ??= [weekday(r.due)];
    if (r.repeat.freq === 'monthly') r.repeat.anchorDay = fromDay(r.due).getDate();
  }
  r.title = src.replace(/\s+/g, ' ').trim();
  return r;
}
