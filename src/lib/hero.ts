import { db, HERO_0 } from './db';
import { loadSettings } from './store';
import type { Hero } from './types';

export const CATS = ['mountain', 'desert', 'lake', 'sky', 'islamic', 'city', 'japan', 'abstract', 'dark'] as const;
export type Cat = (typeof CATS)[number];
export const PHOTOS = CATS.flatMap((cat) => [1, 2, 3, 4].map((n) => ({ id: `${cat}-${n}`, cat })));
export { HERO_0 };
export const photoUrl = (id: string) => `./bg/${id}.webp`;
export const thumbUrl = (id: string) => `./bg/t/${id}.webp`;

/* ---------- Readability ----------
 * The photo is measured behind each piece of text, and the navy layer there is never thinner than white text needs.
 * The rest of the photo stays as clear as the person wants it.
 * Labels are slightly softer than white, so the limit is set for them: 4.5:1 against rgb(223 232 241).
 */
export const VEIL = [6, 16, 34] as const;
const SAFE = 0.137;
const LIN = Float64Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
export const luminance = (r: number, g: number, b: number) => 0.2126 * LIN[Math.round(r)] + 0.7152 * LIN[Math.round(g)] + 0.0722 * LIN[Math.round(b)];
export const veiled = (px: readonly number[], a: number) => px.map((v, i) => v * (1 - a) + VEIL[i] * a);

/** The thinnest veil that keeps text readable over the brightest part of these RGBA pixels. */
export function veilFor(data: ArrayLike<number>, safe = SAFE) {
  const n = data.length >> 2;
  if (!n) return 0;
  const all = new Float64Array(n);
  for (let i = 0; i < n; i++) all[i] = luminance(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  const k = all.slice().sort()[Math.floor((n - 1) * 0.98)], i = all.indexOf(k) * 4, at = [data[i], data[i + 1], data[i + 2]];
  let lo = 0, hi = 1;
  for (let n = 0; n < 12; n++) {
    const mid = (lo + hi) / 2, [r, g, b] = veiled(at, mid);
    if (luminance(r, g, b) > safe) lo = mid;
    else hi = mid;
  }
  return hi;
}
const MOST = 0.9;
/** The slider only ever adds to the minimum, so no position of it can hide the text. */
export const withDim = (floor: number, dim: number) => floor + Math.max(0, MOST - floor) * Math.min(1, Math.max(0, dim));

/** The part of an image `object-fit: cover` shows. */
export function cover(iw: number, ih: number, w: number, h: number, y: number) {
  const k = Math.max(w / iw, h / ih), sw = w / k, sh = h / k;
  return { sx: (iw - sw) / 2, sy: ((ih - sh) * y) / 100, sw, sh };
}

/* ---------- Storage ----------
 * The chosen photo is kept as a file in the local database, so it stays after updates and without a connection.
 * An uploaded photo has its own place and survives trying the library.
 */
const OWN = 'heroOwn', PICKED = 'heroPhoto';
let held: { key: string; url: string } | null = null;
const keyOf = (h: Hero) => (h.id === 'custom' ? `custom:${h.v}` : h.id);

export const ownPhoto = async () => (await db.meta.get(OWN))?.value as Blob | undefined;
export const heldUrl = (h: Hero) => (held?.key === keyOf(h) ? held.url : undefined);

export async function heroUrl(h: Hero): Promise<string> {
  if (h.id === 'none') return '';
  const ready = heldUrl(h);
  if (ready) return ready;
  let blob: Blob | undefined;
  if (h.id === 'custom') blob = await ownPhoto();
  else {
    const row = (await db.meta.get(PICKED))?.value as { id: string; blob: Blob } | undefined;
    if (row?.id === h.id) blob = row.blob;
  }
  const url = blob ? URL.createObjectURL(blob) : photoUrl(h.id === 'custom' ? HERO_0.id : h.id);
  if (held?.url.startsWith('blob:')) URL.revokeObjectURL(held.url);
  held = { key: keyOf(h), url };
  return url;
}

export async function saveHero(h: Hero, photo?: Blob) {
  const next: Hero = h.id === 'custom' && photo ? { ...h, v: Date.now() } : h;
  await db.transaction('rw', db.meta, async () => {
    if (h.id === 'custom') { if (photo) await db.meta.put({ key: OWN, value: photo }); }
    else if (photo) await db.meta.put({ key: PICKED, value: { id: h.id, blob: photo } });
    else if (h.id === 'none' || h.id === HERO_0.id) await db.meta.delete(PICKED);
    await db.meta.put({ key: 'settings', value: { ...(await loadSettings()), hero: next } });
  });
}
export const forgetHero = () => db.transaction('rw', db.meta, async () => {
  await db.meta.bulkDelete([OWN, PICKED]);
  await db.meta.put({ key: 'settings', value: { ...(await loadSettings()), hero: HERO_0 } });
});

const cache = new Map<string, Promise<Blob>>();
/** Full-size photos are fetched only when looked at. */
export function fetchPhoto(id: string) {
  let p = cache.get(id);
  if (!p) {
    p = fetch(photoUrl(id)).then(async (r) => {
      const b = await r.blob();
      if (!r.ok || !b.type.startsWith('image/')) throw new Error('photo');
      return b;
    });
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return p;
}
export const dropPhotos = () => cache.clear();

/** A phone photo is 5 to 12 MB; the card needs a fraction of that. Redrawing also removes where it was taken. */
export async function fitPhoto(f: Blob, side = 2000): Promise<Blob> {
  const bmp = await createImageBitmap(f);
  const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(bmp.width * k)), height: Math.max(1, Math.round(bmp.height * k)) });
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const as = (type: string) => new Promise<Blob | null>((r) => c.toBlob(r, type, 0.85));
  const webp = await as('image/webp');
  const out = webp?.type === 'image/webp' ? webp : await as('image/jpeg'); // Safari cannot write WebP
  if (!out) throw new Error('photo');
  return out;
}
