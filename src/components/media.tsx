import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileWarning, Paperclip, Pause, Play, Square, X } from 'lucide-react';
import { bytes, downloadFile, useFileUrl, type Media } from '../lib/files';
import { clock } from '../lib/timer';
import { useI18n } from '../lib/store';
import { IconBtn, toast, useLayer } from './ui';

/* ---------- Showing what a note holds ---------- */
export function MediaView({ m, onRemove }: { m: Media; onRemove?: () => void }) {
  const { t } = useI18n();
  const url = useFileUrl(m.file);
  const [zoom, setZoom] = useState(false);
  const x = onRemove && <IconBtn label={t('removeMedia', { n: m.name })} className="md-x" onClick={onRemove}><X /></IconBtn>;
  if (url === null) return <div className="md-file"><FileWarning /><span className="two"><b dir="auto">{m.name}</b><small>{t('fileMissing')}</small></span>{x}</div>;
  if (m.kind === 'image') {
    return (
      <div className="md-img">
        {url && <button type="button" aria-label={t('viewImage')} onClick={() => setZoom(true)}><img src={url} alt={m.name} draggable={false} /></button>}
        {x}
        {zoom && url && <Lightbox url={url} m={m} onClose={() => setZoom(false)} />}
      </div>
    );
  }
  if (m.kind === 'audio') return <div className="md-file"><Player url={url ?? ''} dur={m.dur} name={m.name} />{x}</div>;
  return (
    <div className="md-file">
      <Paperclip />
      <span className="two"><b dir="auto">{m.name}</b><small><bdi>{bytes(m.size)}</bdi></small></span>
      <IconBtn label={`${t('download')}: ${m.name}`} onClick={async () => { if (!(await downloadFile(m.file))) toast(t('fileMissing')); }}><Download /></IconBtn>
      {x}
    </div>
  );
}

function Lightbox({ url, m, onClose }: { url: string; m: Media; onClose: () => void }) {
  const { t } = useI18n();
  useLayer(onClose);
  return createPortal(
    <div className="lightbox modal-wrap" role="dialog" aria-modal="true" aria-label={m.name} onClick={onClose}>
      <img src={url} alt={m.name} />
      <div>
        <IconBtn autoFocus label={t('close')} onClick={onClose}><X /></IconBtn>
        <IconBtn label={t('download')} onClick={(e) => { e.stopPropagation(); void downloadFile(m.file); }}><Download /></IconBtn>
      </div>
    </div>,
    document.body,
  );
}

/** Recordings made in a browser carry no length, so the one measured while recording is used until the file says otherwise. */
function Player({ url, dur, name }: { url: string; dur: number; name: string }) {
  const { t } = useI18n();
  const a = useRef<HTMLAudioElement>(null);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  const [len, setLen] = useState(dur);
  return (
    <div className="player">
      <IconBtn label={`${t(on ? 'pause' : 'play')}: ${name}`} className="play" onClick={() => { const x = a.current!; if (x.paused) void x.play().catch(() => toast(t('fileMissing'))); else x.pause(); }}>{on ? <Pause /> : <Play />}</IconBtn>
      <span className="two">
        <b dir="auto">{name}</b>
        <input type="range" dir="ltr" aria-label={t('seek')} min={0} max={Math.max(len, 0.1)} step={0.1} value={Math.min(at, len)}
          style={{ '--p': `${len ? (Math.min(at, len) / len) * 100 : 0}%` } as React.CSSProperties}
          onChange={(e) => { const v = Number(e.target.value); setAt(v); a.current!.currentTime = v; }} />
      </span>
      <bdi className="muted">{clock(Math.round(on || at ? at : len))}</bdi>
      <audio ref={a} src={url || undefined} preload="metadata" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setAt(0)}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setLen(d); }} />
    </div>
  );
}

export function Thumb({ id }: { id: string }) {
  const url = useFileUrl(id);
  return url ? <img className="thumb" src={url} alt="" loading="lazy" decoding="async" draggable={false} /> : null;
}

/* ---------- Recording ---------- */
const TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];

/** Starts at once. Leaving without choosing keeps the recording: only "discard" throws it away. */
export function Recorder({ onDone, onClose }: { onDone: (b: Blob, name: string, seconds: number) => unknown; onClose: () => void }) {
  const { t, df } = useI18n();
  const [sec, setSec] = useState(0);
  const [live, setLive] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const keep = useRef(true);
  const stop = useRef(() => {});
  const cb = useRef({ onDone, onClose });
  cb.current = { onDone, onClose };

  useEffect(() => {
    let gone = false, ctx: AudioContext | undefined, raf = 0, tick = 0;
    let rec: MediaRecorder | undefined, stream: MediaStream | undefined;
    const chunks: Blob[] = [];
    const clean = () => {
      cancelAnimationFrame(raf);
      clearInterval(tick);
      stream?.getTracks().forEach((x) => x.stop());
      void ctx?.close().catch(() => {});
      ctx = undefined;
    };
    stop.current = () => { if (rec && rec.state !== 'inactive') rec.stop(); else if (!rec) cb.current.onClose(); };
    void (async () => {
      const type = TYPES.find((x) => window.MediaRecorder?.isTypeSupported(x));
      if (!type || !navigator.mediaDevices?.getUserMedia) {
        toast(t('micNone'));
        return cb.current.onClose();
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        if (!gone) toast(t('micDenied'));
        return gone || cb.current.onClose();
      }
      if (gone) return clean();
      const began = Date.now();
      rec = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 48_000 });
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = async () => {
        const s = (Date.now() - began) / 1000;
        clean();
        const b = new Blob(chunks, { type: type.split(';')[0] });
        const name = t('voiceName', { d: df({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(began) });
        if (keep.current && b.size) await cb.current.onDone(b, name, s);
        cb.current.onClose();
      };
      // Chunks every second: a crash of the recorder still leaves what was said so far.
      rec.start(1000);
      setLive(true);
      tick = window.setInterval(() => setSec(Math.floor((Date.now() - began) / 1000)), 250);
      ctx = new AudioContext();
      const an = ctx.createAnalyser(), buf = new Uint8Array(128);
      an.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(an);
      const draw = () => {
        an.getByteTimeDomainData(buf);
        const v = Math.max(...buf.map((x) => Math.abs(x - 128))) / 128;
        bar.current?.style.setProperty('--lv', String(Math.min(1, 0.08 + v * 1.6)));
        raf = requestAnimationFrame(draw);
      };
      draw();
    })();
    return () => {
      gone = true;
      if (rec && rec.state !== 'inactive') rec.stop();
      else clean();
    };
  }, []); // eslint-disable-line

  return (
    <div className="recorder" role="group" aria-label={t('addVoice')}>
      <i ref={bar} className={live ? 'on' : ''} aria-hidden="true" />
      <span role="status">{t('recording')}</span><bdi role="timer">{clock(sec)}</bdi>
      <span className="grow" />
      <button type="button" className="btn ghost sm" onClick={() => { keep.current = false; stop.current(); }}>{t('discard')}</button>
      <button type="button" className="btn primary sm" disabled={!live} onClick={() => stop.current()}><Square />{t('stopRec')}</button>
    </div>
  );
}
