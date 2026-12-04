import { useEffect, useRef, useState } from 'react';
import { Check, ImageUp, RotateCcw } from 'lucide-react';
import { CATS, dropPhotos, fetchPhoto, fitPhoto, HERO_0, heroUrl, ownPhoto, PHOTOS, saveHero, thumbUrl, type Cat } from '../lib/hero';
import type { Key } from '../lib/i18n';
import { useData, useI18n } from '../lib/store';
import type { Hero } from '../lib/types';
import { DayBand } from './Hero';
import { Modal, toast } from './ui';

const CAT: Record<Cat, Key> = { mountain: 'cMountain', desert: 'cDesert', lake: 'cLake', sky: 'cSky', islamic: 'cIslamic', city: 'cCity', japan: 'cJapan', abstract: 'cAbstract', dark: 'cDark' };

/** Choosing the photo of the main card. The real card is shown with the real numbers; nothing is saved before "apply". */
export default function HeroStudio({ onClose }: { onClose: () => void }) {
  const { settings: { hero } } = useData();
  const { t } = useI18n();
  const [draft, setDraft] = useState<Hero>(hero);
  const [src, setSrc] = useState<string>();
  const [cat, setCat] = useState<Cat | null>(null);
  const [own, setOwn] = useState<{ blob: Blob; url: string; fresh: boolean }>();
  const [busy, setBusy] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const urls = useRef(new Map<string, string>());
  const want = useRef(hero.id);
  const urlOf = (key: string, b: Blob) => {
    let u = urls.current.get(key);
    if (!u) urls.current.set(key, (u = URL.createObjectURL(b)));
    return u;
  };

  useEffect(() => {
    let live = true;
    const all = urls.current;
    void heroUrl(hero).then((u) => live && setSrc((s) => s ?? u));
    void ownPhoto().then((b) => live && b && setOwn((o) => o ?? { blob: b, url: urlOf('own', b), fresh: false }));
    return () => {
      live = false;
      all.forEach((u) => URL.revokeObjectURL(u));
      dropPhotos();
    };
  }, []); // eslint-disable-line

  const pick = async (id: string) => {
    want.current = id;
    if (id === 'none') {
      setBusy(null);
      setDraft((d) => ({ ...d, id }));
      return setSrc('');
    }
    setBusy(id);
    try {
      const url = id === hero.id ? await heroUrl(hero) : urlOf(id, await fetchPhoto(id));
      if (want.current !== id) return;
      setDraft((d) => ({ ...d, id, y: 50 }));
      setSrc(url);
    } catch {
      if (want.current === id) toast(t('heroOffline'));
    }
    if (want.current === id) setBusy(null);
  };
  const pickOwn = (o: { url: string }) => {
    want.current = 'custom';
    setBusy(null);
    setDraft((d) => ({ ...d, id: 'custom', y: 50 }));
    setSrc(o.url);
  };
  const upload = async (f: File | undefined) => {
    if (!f) return;
    want.current = 'custom';
    setBusy('custom');
    try {
      const blob = await fitPhoto(f);
      const o = { blob, url: urlOf(`own${Date.now()}`, blob), fresh: true };
      setOwn(o);
      if (want.current === 'custom') pickOwn(o);
    } catch {
      toast(t('heroBad'));
      setBusy(null);
    }
  };
  const save = async (h: Hero) => {
    try {
      // The default photo ships with the app, so only other choices need their own copy.
      const photo = h.id === 'custom' ? (own?.fresh ? own.blob : undefined) : h.id === 'none' || h.id === HERO_0.id || h.id === hero.id ? undefined : await fetchPhoto(h.id);
      await saveHero(h, photo);
      onClose();
      toast(t('heroSaved'));
    } catch {
      toast(t(navigator.onLine ? 'errSave' : 'heroOffline'));
    }
  };

  const same = (a: Hero, b: Hero) => a.id === b.id && a.dim === b.dim && a.y === b.y;
  const changed = !same(draft, hero) || (draft.id === 'custom' && !!own?.fresh);
  const photo = draft.id !== 'none';
  return (
    <Modal title={t('heroTitle')} onClose={onClose} className="studio">
      <div className="st-view">
        <div className="st-card" inert aria-label={t('heroPreview')}><DayBand hero={draft} src={src} /></div>
        <div className="st-sets">
          <Slider label={t('heroDim')} value={draft.dim} max={1} step={0.02} disabled={!photo} onChange={(dim) => setDraft((d) => ({ ...d, dim }))} />
          <Slider label={t('heroY')} value={draft.y} max={100} step={2} disabled={!photo} onChange={(y) => setDraft((d) => ({ ...d, y }))} />
          <p className="muted">{t('heroSafe')}</p>
        </div>
      </div>
      <div className="st-lib">
        <div className="chips" role="group" aria-label={t('heroTitle')}>
          <button type="button" className="chip" aria-pressed={!cat} onClick={() => setCat(null)}>{t('fAll')}</button>
          {CATS.map((c) => <button type="button" key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{t(CAT[c])}</button>)}
        </div>
        <div className="st-grid">
          {!cat && (
            <>
              <button type="button" className="st-new" disabled={busy === 'custom'} onClick={() => file.current!.click()}><ImageUp /><span>{t(own ? 'heroOther' : 'heroUpload')}</span></button>
              {own && <Thumb label={t('heroUpload')} src={own.url} on={draft.id === 'custom'} onClick={() => pickOwn(own)} />}
              <button type="button" className="st-none" aria-pressed={draft.id === 'none'} onClick={() => void pick('none')}><span>{t('heroNone')}</span>{draft.id === 'none' && <Check />}</button>
            </>
          )}
          {PHOTOS.filter((p) => !cat || p.cat === cat).map((p) => (
            <Thumb key={p.id} label={`${t(CAT[p.cat])} ${p.id.slice(-1)}`} src={thumbUrl(p.id)} on={draft.id === p.id} busy={busy === p.id} onClick={() => void pick(p.id)} />
          ))}
        </div>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      <footer className="st-foot">
        <button type="button" className="btn ghost" title={t('heroReset')} disabled={same(hero, HERO_0) && same(draft, HERO_0)} onClick={() => void save(HERO_0)}><RotateCcw /><span>{t('heroReset')}</span></button>
        <span className="grow" />
        <button type="button" className="btn" onClick={onClose}>{t('cancel')}</button>
        <button type="button" className="btn primary" disabled={!changed || !!busy} onClick={() => void save(draft)}>{t('heroApply')}</button>
      </footer>
    </Modal>
  );
}

const Thumb = ({ label, src, on, busy, onClick }: { label: string; src: string; on: boolean; busy?: boolean; onClick: () => void }) => (
  <button type="button" className={busy ? 'busy' : ''} aria-label={label} title={label} aria-pressed={on} onClick={onClick}>
    <img src={src} alt="" loading="lazy" decoding="async" />{on && <Check />}
  </button>
);
const Slider = ({ label, value, max, step, disabled, onChange }: { label: string; value: number; max: number; step: number; disabled: boolean; onChange: (v: number) => void }) => (
  <label className="st-slide"><span>{label}</span>
    <input type="range" min={0} max={max} step={step} value={value} disabled={disabled} style={{ '--p': `${(value / max) * 100}%` } as React.CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
  </label>
);
