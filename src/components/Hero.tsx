import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { fromDay, toDay, toMinutes } from '../lib/dates';
import { cover, heldUrl, heroUrl, veilFor, withDim } from '../lib/hero';
import { openTask } from '../lib/router';
import { isForToday } from '../lib/stats';
import { useData, useI18n } from '../lib/store';
import type { Hero, Task } from '../lib/types';
import { IconBtn, Ring } from './ui';

const HeroStudio = lazy(() => import('./HeroStudio'));

/** What the main card says about today; shared by the page and the background preview. */
export function useDaySummary() {
  const { tasks, sessions, day } = useData();
  const open = tasks.filter((x) => !x.completedAt && isForToday(x, day));
  const done = tasks.filter((x) => x.completedAt && toDay(new Date(x.completedAt)) === day);
  const mine = sessions.filter((s) => s.day === day);
  return {
    open, done, mine, focus: mine.reduce((a, s) => a + s.minutes, 0),
    timed: [...open, ...done].filter((x) => x.due === day && x.time),
    pct: open.length + done.length ? Math.round((done.length / (open.length + done.length)) * 100) : 0,
  };
}

/** The saved photo, as soon as it is out of the database. */
function useHeroSrc(h: Hero) {
  const [src, set] = useState(() => (h.id === 'none' ? '' : heldUrl(h)));
  useEffect(() => {
    let live = true;
    void heroUrl(h).then((u) => live && set(u));
    return () => void (live = false);
  }, [h.id, h.v]); // eslint-disable-line
  return src;
}

export function HeroCard() {
  const { settings: { hero } } = useData();
  const src = useHeroSrc(hero);
  const [editing, setEditing] = useState(false);
  return (
    <>
      <DayBand hero={hero} src={src} onEdit={() => setEditing(true)} />
      {editing && <Suspense fallback={null}><HeroStudio onClose={() => setEditing(false)} /></Suspense>}
    </>
  );
}

/** A photo under the card with a veil measured from the pixels that end up behind the text. */
function Backdrop({ src, hero }: { src: string | undefined; hero: Hero }) {
  const box = useRef<HTMLDivElement>(null);
  const [layers, setLayers] = useState<HTMLImageElement[]>([]);
  useEffect(() => {
    if (src === undefined) return;
    if (!src) return setLayers([]);
    let live = true;
    const im = new Image();
    im.src = src;
    im.decode().then(() => {
      if (!live) return;
      setLayers((l) => [...l.slice(-1), im]);
      setTimeout(() => live && setLayers((l) => l.slice(-1)), 700);
    }, () => live && setLayers([]));
    return () => void (live = false);
  }, [src]);

  const top = layers[layers.length - 1];
  useLayoutEffect(() => {
    const band = box.current!.parentElement!;
    const measure = () => {
      const all = band.getBoundingClientRect(), w = band.clientWidth, h = band.clientHeight;
      if (!w || !h) return;
      const set = (k: string, v: string) => band.style.setProperty(k, v);
      const words = [...band.querySelectorAll('h1 > *, .band-next')].map((e) => e.getBoundingClientRect());
      const rtl = getComputedStyle(band).direction === 'rtl';
      // The shade behind the date is an ellipse from the corner, just large enough to hold the words.
      const reach = Math.max(...words.map((r) => (rtl ? all.right - r.left : r.right - all.left))) + 12, deep = Math.max(...words.map((r) => r.bottom)) - all.top + 8;
      set('--rx', `${Math.round(reach * 2.5)}px`);
      set('--ry', `${Math.round(deep * 2.5)}px`);
      const dim = document.documentElement.dataset.theme === 'dark' ? hero.dim + (1 - hero.dim) * 0.14 : hero.dim;
      if (!top) return;
      // At the size it is shown: in a smaller copy, city lights and thin snow lines average away.
      const W = Math.min(1200, w), H = Math.max(1, Math.round((W * h) / w));
      const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d', { willReadFrequently: true })!;
      const r = cover(top.naturalWidth, top.naturalHeight, w, h, hero.y);
      x.drawImage(top, r.sx, r.sy, r.sw, r.sh, 0, 0, W, H);
      const need = (l: number, t: number, right: number, bottom: number) => {
        const px = Math.max(0, Math.floor((l / w) * W)), py = Math.max(0, Math.floor((t / h) * H));
        return veilFor(x.getImageData(px, py, Math.max(1, Math.min(W, Math.ceil((right / w) * W)) - px), Math.max(1, Math.min(H, Math.ceil((bottom / h) * H)) - py)).data);
      };
      const behind = (q: string) => {
        const l = [...band.querySelectorAll(q)].map((e) => e.getBoundingClientRect());
        return Math.max(0, ...l.map((e) => need(e.left - all.left, e.top - all.top, e.right - all.left, e.bottom - all.top)));
      };
      set('--vm', withDim(0.04, dim).toFixed(3));
      set('--va', need(rtl ? w - reach : 0, 0, rtl ? w : reach, deep).toFixed(3));
      set('--vb', Math.max(0.3, behind('.band-foot')).toFixed(3));
      set('--vh', Math.max(0.2, behind('.arc-h')).toFixed(3));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(band);
    const mo = new MutationObserver(measure);
    mo.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [top, hero.y, hero.dim]);

  return (
    <div ref={box} className="band-bg" aria-hidden="true">
      {layers.map((im) => <img key={im.src} src={im.src} alt="" style={{ objectPosition: `50% ${hero.y}%` }} />)}
      <i />
    </div>
  );
}

const FROM = 5 * 60, TO = 24 * 60;
const W = 1000, H = 112, X0 = 14, X1 = 986, BASE = 88, LIFT = 72;

/** The day drawn as an orbit over the photo: timed tasks sit on the path, the bright body is the present moment. */
export function DayBand({ hero, src, onEdit }: { hero: Hero; src: string | undefined; onEdit?: () => void }) {
  const { day, settings } = useData();
  const { t, df, dur, lang } = useI18n();
  const { open, done, focus, timed, pct } = useDaySummary();
  const showPath = settings.home.some((h) => h.k === 'path' && h.on);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const rtl = lang === 'ar';
  const f = (min: number) => Math.max(0, Math.min(1, (min - FROM) / (TO - FROM)));
  const pt = (k: number) => {
    const x = X0 + (X1 - X0) * k;
    return { x: rtl ? W - x : x, y: BASE - LIFT * 4 * k * (1 - k) };
  };
  const path = (k: number) => Array.from({ length: 49 }, (_, i) => pt((k * i) / 48)).map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
  const min = now.getHours() * 60 + now.getMinutes();
  const k = f(min);
  const pos = (p: { x: number; y: number }) => ({ left: `${p.x / 10}%`, top: `${(p.y / H) * 100}%` });
  const upNext = timed.filter((x: Task) => !x.completedAt && toMinutes(x.time!) + x.duration > min).sort((a, b) => a.time!.localeCompare(b.time!))[0];
  const stats: [string, string][] = [[String(open.length), t('remaining')], [String(done.length), t('done')], [dur(focus), t('focused')]];

  return (
    <section className={`band${showPath ? '' : ' flat'}${hero.id === 'none' ? ' plain' : ''}`} aria-label={t('today')}>
      <Backdrop src={src} hero={hero} />
      <div className="band-top">
        <h1>
          <span>{df({ weekday: 'long' }).format(fromDay(day))}</span>
          <small>{df({ day: 'numeric', month: 'long', year: 'numeric' }).format(fromDay(day))}</small>
        </h1>
        {onEdit && <IconBtn label={t('heroEdit')} className="glass band-edit" onClick={onEdit}><ImagePlus /></IconBtn>}
      </div>
      {upNext && <button type="button" className="band-next" onClick={() => openTask(upNext.id)}>{t('nextUp')}<bdi>{upNext.time}</bdi><span className="el" dir="auto">{upNext.title}</span></button>}
      <div className="band-gap" />
      {showPath && (
        <div className="arc">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <path d={path(1)} className="arc-all" vectorEffect="non-scaling-stroke" />
            <path d={path(k)} className="arc-past" vectorEffect="non-scaling-stroke" />
          </svg>
          {[6, 12, 18].map((h) => <bdi key={h} className="arc-h" style={{ left: `${pt(f(h * 60)).x / 10}%` }}>{h}:00</bdi>)}
          {timed.map((x) => (
            <button type="button" key={x.id} className={`arc-t p${x.priority}${x.completedAt ? ' done' : ''}`} style={pos(pt(f(toMinutes(x.time!))))}
              onClick={() => openTask(x.id)} aria-label={`${x.time} ${x.title}`}>
              <span className="tip"><bdi>{x.time}</bdi> {x.title}</span>
            </button>
          ))}
          <span className="arc-now" style={pos(pt(k))} title={t('now')} />
        </div>
      )}
      <div className="band-foot glass">
        <span className="band-pct" title={t('percentDone')}><span className="sr">{t('percentDone')}</span><Ring pct={pct} size={58} width={4.6} color="var(--teal-hi)"><bdi>{pct}%</bdi></Ring></span>
        <dl className="band-stats">{stats.map(([v, l]) => <div key={l}><dt>{l}</dt><dd key={v}>{v}</dd></div>)}</dl>
      </div>
    </section>
  );
}

