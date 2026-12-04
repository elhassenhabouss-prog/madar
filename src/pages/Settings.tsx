import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { exportBackup, importBackup, missingFiles, readBackup, restoreSafety, safetyAt, type Backup } from '../lib/backup';
import { download } from '../lib/files';
import { db } from '../lib/db';
import { fromDay, toDay, weekDays } from '../lib/dates';
import { forgetHero } from '../lib/hero';
import { useInstall } from '../lib/install';
import { isSample, removeSample } from '../lib/sample';
import { saveSettings, useData, useDayLabel, useI18n } from '../lib/store';
import type { Settings as S } from '../lib/types';
import { Confirm, Modal, Seg, Switch, toast } from '../components/ui';

const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <div className="set-row"><div><b>{label}</b>{hint && <small>{hint}</small>}</div>{children}</div>
);

export default function Settings() {
  const { settings: s, day, tasks, notes, projects, habits, goals } = useData();
  const { t, tn, df } = useI18n();
  const label = useDayLabel();
  const install = useInstall();
  const file = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<Backup | null>(null);
  const [wiping, setWiping] = useState(false);
  const [used, setUsed] = useState('');
  const [busy, setBusy] = useState(false);
  const [safety, setSafety] = useState<number | null>(null);
  const [missing, setMissing] = useState(0);
  const set = (p: Partial<S>) => void saveSettings(p);
  useEffect(() => {
    void navigator.storage?.estimate?.().then((e) => e.usage && setUsed(`${(e.usage / 1048576).toFixed(1)} MB`));
  }, [tasks, notes]);

  const refresh = () => void Promise.all([safetyAt(), missingFiles()]).then(([x, n]) => { setSafety(x); setMissing(n); });
  useEffect(refresh, []);
  const doExport = async () => {
    setBusy(true);
    try {
      const { blob, ext } = await exportBackup(db);
      download(blob, `madar-${day}.${ext}`);
      set({ lastBackup: Date.now() });
      toast(t('exported'));
    } catch {
      toast(t('errSave'));
    }
    setBusy(false);
  };
  const doRead = async (f?: File) => {
    if (!f) return;
    try {
      setIncoming(await readBackup(f));
    } catch (e) {
      const m = (e as Error).message;
      toast(t(m === 'json' ? 'errJson' : m === 'version' ? 'errVersion' : m === 'damaged' ? 'errDamaged' : 'errFormat'));
    }
    file.current!.value = '';
  };
  const doImport = async (mode: 'merge' | 'replace') => {
    try {
      await importBackup(db, incoming!, mode);
      toast(t('imported'));
    } catch {
      toast(t('errSave'));
    }
    setIncoming(null);
    refresh();
  };
  const reminders = async (on: boolean) => {
    if (on && (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')) return toast(t('remindersDenied'));
    set({ reminders: on });
  };
  const num = (k: 'focusMin' | 'shortMin' | 'longMin', max: number) => (
    <label className="num-in"><input type="number" inputMode="numeric" min={1} max={max} defaultValue={s[k]} aria-label={t(k === 'focusMin' ? 'mFocus' : k === 'shortMin' ? 'mShort' : 'mLong')}
      onBlur={(e) => {
        const v = Math.round(Math.min(max, Math.max(1, Number(e.target.value) || s[k])));
        e.target.value = String(v);
        set({ [k]: v });
      }} />{t('minutes')}</label>
  );
  const ref = weekDays('2026-01-04', 0);
  const wd = (n: number) => df({ weekday: 'long' }).format(fromDay(ref[n]));
  const sample = [...tasks, ...notes, ...projects, ...habits, ...goals].some(isSample);

  return (
    <div className="page narrow settings">
      <header className="page-head"><h1>{t('settings')}</h1></header>

      <section>
        <h2>{t('appearance')}</h2>
        <Row label={t('language')}><Seg label={t('language')} value={s.lang} onChange={(lang) => set({ lang })} options={[['ar', 'العربية'], ['fr', 'Français']]} /></Row>
        <Row label={t('theme')}><Seg label={t('theme')} value={s.theme} onChange={(theme) => set({ theme })} options={[['light', t('light')], ['dark', t('dark')], ['system', t('system')]]} /></Row>
        <Row label={t('weekStart')}><Seg label={t('weekStart')} value={s.weekStart} onChange={(weekStart) => set({ weekStart })} options={[[6, wd(6)], [0, wd(0)], [1, wd(1)]]} /></Row>
      </section>

      <section>
        <h2>{t('focusSettings')}</h2>
        <Row label={t('mFocus')}>{num('focusMin', 180)}</Row>
        <Row label={t('mShort')}>{num('shortMin', 60)}</Row>
        <Row label={t('mLong')}>{num('longMin', 90)}</Row>
        <Row label={t('sound')}><Switch label={t('sound')} on={s.sound} onChange={(sound) => set({ sound })} /></Row>
        <Row label={t('reminders')} hint={t('remindersHint')}><Switch label={t('reminders')} on={s.reminders} onChange={reminders} /></Row>
      </section>

      <section>
        <h2>{t('backup')}</h2>
        <p className="muted">{t('backupHint')}</p>
        <div className="btns">
          <button type="button" className="btn primary" disabled={busy} onClick={doExport}><Download />{t(busy ? 'preparing' : 'exportB')}</button>
          <button type="button" className="btn" onClick={() => file.current!.click()}><Upload />{t('importB')}</button>
          <input ref={file} type="file" accept=".json,.madar,application/json,application/octet-stream" hidden onChange={(e) => void doRead(e.target.files?.[0])} />
        </div>
        <p className="muted">{s.lastBackup ? t('lastBackup', { d: label(toDay(new Date(s.lastBackup)), true) }) : t('neverBackup')}{used && ` · ${t('storageUsed', { n: used })}`}</p>
        {safety && <p className="muted safety">{t('safety', { d: df({ day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(safety) })} <button type="button" className="link" onClick={async () => { await restoreSafety(); toast(t('safetyDone')); refresh(); }}>{t('restoreSafety')}</button></p>}
        {missing > 0 && <p className="muted late">{t('missing', { n: missing })}</p>}
      </section>

      <section>
        <h2>{t('install')}</h2>
        <Row label={install.installed ? t('installedOk') : t('install')} hint={install.installed ? undefined : install.prompt ? t('installHint') : t('installManual')}>
          {install.prompt && <button type="button" className="btn primary" onClick={install.prompt}>{t('installBtn')}</button>}
        </Row>
      </section>

      <section className="keys">
        <h2>{t('shortcuts')}</h2>
        <Row label={t('newTask')}><kbd>N</kbd></Row>
        <Row label={t('search')}><kbd>Ctrl K</kbd></Row>
        <Row label={`${t('today')}، ${t('tasks')}، ${t('calendar')}، ${t('notes')}`.replace(/،/g, s.lang === 'fr' ? ',' : '،')}><bdi><kbd>1</kbd> – <kbd>4</kbd></bdi></Row>
      </section>

      <section>
        <h2>{t('about')}</h2>
        <p>{t('tagline')}</p>
        <p className="muted">{t('version', { v: __VERSION__ })}</p>
      </section>

      <section>
        <h2>{t('dangerZone')}</h2>
        <div className="btns">
          <a className="btn" href="#/trash"><Trash2 />{t('trash')}</a>
          {sample && <button type="button" className="btn" onClick={async () => { await removeSample(); toast(t('sampleRemoved')); }}>{t('removeSample')}</button>}
          <button type="button" className="btn danger" onClick={() => setWiping(true)}>{t('wipe')}</button>
        </div>
      </section>

      {incoming && (
        <Modal title={t('importB')} onClose={() => setIncoming(null)}>
          <div className="form">
            <p>{t('importFound', { d: [tn('task', incoming.data.tasks.length), tn('note', incoming.data.notes.length), tn('project', incoming.data.projects.length), ...(incoming.data.habits.length ? [tn('habit', incoming.data.habits.length)] : []), ...(incoming.files.length ? [tn('file', incoming.files.length)] : [])].join(s.lang === 'ar' ? '، ' : ', ') })}</p>
            <p className={incoming.lost ? 'late' : 'muted'}>{incoming.lost ? t('lostFiles', { n: incoming.lost }) : t('verified')}</p>
            <button type="button" className="choice" data-autofocus onClick={() => doImport('merge')}><b>{t('merge')}</b><small>{t('mergeHint')}</small></button>
            <button type="button" className="choice danger" onClick={() => doImport('replace')}><b>{t('replace')}</b><small>{t('replaceHint')}</small></button>
          </div>
        </Modal>
      )}
      {wiping && (
        <Confirm title={t('wipe')} text={t('wipeConfirm')} action={t('wipe')} onClose={() => setWiping(false)} onYes={async () => {
          await db.transaction('rw', db.tables, async () => {
            for (const x of db.tables) if (x.name !== 'meta') await x.clear();
            await db.meta.delete('safety');
          });
          await forgetHero();
          toast(t('wiped'));
          refresh();
        }} />
      )}
    </div>
  );
}
