import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { db, HOME } from '../lib/db';
import { cover, forgetHero, HERO_0, luminance, ownPhoto, PHOTOS, saveHero, veiled, veilFor, withDim } from '../lib/hero';
import { loadSettings, saveSettings } from '../lib/store';

const fill = (r: number, g: number, b: number, n = 50) => Array.from({ length: n }, () => [r, g, b, 255]).flat();
const contrast = (px: readonly number[], a: number) => (luminance(223, 232, 241) + 0.05) / (luminance(...(veiled(px, a) as [number, number, number])) + 0.05);

describe('readability of text over photos', () => {
  it('keeps 4.5:1 for labels over any colour at the thinnest veil', () => {
    for (const c of [[255, 255, 255], [255, 230, 120], [120, 200, 255], [200, 200, 200], [90, 160, 90], [255, 0, 0]] as [number, number, number][])
      expect(contrast(c, veilFor(fill(...c)))).toBeGreaterThanOrEqual(4.49);
  });
  it('leaves dark photos clear and follows the bright part of mixed ones', () => {
    expect(veilFor(fill(10, 20, 40))).toBeLessThan(0.01);
    expect(veilFor([...fill(10, 20, 40, 80), ...fill(255, 255, 255, 20)])).toBeCloseTo(veilFor(fill(255, 255, 255)), 2);
  });
  it('the dim slider only adds', () => {
    expect(withDim(0.5, 0)).toBe(0.5);
    expect(withDim(0.5, 1)).toBeCloseTo(0.9);
    expect(withDim(0.95, 0.5)).toBe(0.95);
  });
  it('measures the part of the photo that is shown', () => {
    expect(cover(1000, 1000, 1000, 250, 0)).toEqual({ sx: 0, sy: 0, sw: 1000, sh: 250 });
    expect(cover(1000, 1000, 1000, 250, 100).sy).toBe(750);
    expect(cover(2000, 500, 500, 500, 50).sx).toBe(750);
  });
});

describe('saved background', () => {
  beforeEach(() => db.meta.clear());
  it('every library photo ships with its thumbnail', () => {
    expect(PHOTOS).toHaveLength(36);
    for (const p of PHOTOS) for (const f of [`public/bg/${p.id}.webp`, `public/bg/t/${p.id}.webp`]) expect(existsSync(f), f).toBe(true);
  });
  it('settings from 2.0 keep their values and gain the new ones in place', async () => {
    await db.meta.put({ key: 'settings', value: { lang: 'fr', theme: 'dark', focusMin: 40, home: [{ k: 'notes', on: false }, { k: 'habits', on: true }, { k: 'path', on: true }, { k: 'upcoming', on: true }, { k: 'done', on: true }, { k: 'focus', on: false }, { k: 'projects', on: true }] } });
    const s = await loadSettings();
    expect([s.lang, s.theme, s.focusMin, s.hero]).toEqual(['fr', 'dark', 40, HERO_0]);
    expect(s.home.map((h) => h.k)).toEqual(['notes', 'habits', 'week', 'goals', 'path', 'upcoming', 'done', 'focus', 'projects']);
    expect(s.home.filter((h) => !h.on).map((h) => h.k)).toEqual(['notes', 'focus']);
    expect([...s.home.map((h) => h.k)].sort()).toEqual([...HOME].sort());
  });
  it('an uploaded photo survives trying the library, and is erased with everything else', async () => {
    await saveSettings({ focusMin: 33 });
    await saveHero({ id: 'custom', dim: 0.4, y: 20, v: 0 }, new Blob(['me']));
    expect((await loadSettings()).hero).toMatchObject({ id: 'custom', dim: 0.4, y: 20 });
    expect((await loadSettings()).hero.v).toBeGreaterThan(0);
    await saveHero({ id: 'lake-1', dim: 0.1, y: 50, v: 0 }, new Blob(['lake']));
    expect(await ownPhoto()).toBeTruthy();
    await saveHero(HERO_0);
    expect(await db.meta.get('heroPhoto')).toBeUndefined();
    expect(await ownPhoto()).toBeTruthy();
    await forgetHero();
    expect(await ownPhoto()).toBeUndefined();
    expect((await loadSettings()).focusMin).toBe(33);
    expect((await loadSettings()).hero).toEqual(HERO_0);
  });
});
