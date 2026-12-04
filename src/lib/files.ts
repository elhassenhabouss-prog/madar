import { useEffect, useState } from 'react';
import { db, uid } from './db';
import type { Note, StoredFile } from './types';

export const MAX_FILE = 50 * 1048576;
const MAX_SIDE = 2200;

type N = { type?: string; attrs?: Record<string, unknown>; content?: N[]; text?: string };
export interface Media { file: string; kind: 'image' | 'audio' | 'file'; name: string; size: number; dur: number }

function walk(n: N | null | undefined, f: (n: N) => void) {
  if (!n || typeof n !== 'object') return;
  f(n);
  if (Array.isArray(n.content)) n.content.forEach((c) => walk(c, f));
}
export function mediaOf(doc: unknown): Media[] {
  const out: Media[] = [];
  walk(doc as N, (n) => { if (n.type === 'media' && typeof n.attrs?.file === 'string') out.push(n.attrs as unknown as Media); });
  return out;
}
export const fileIds = (doc: unknown) => mediaOf(doc).map((m) => m.file);

export interface Glance { image?: string; audio: number; files: number; checks: number; checked: number }
const seen = new WeakMap<object, Glance>();
/** What a note contains besides text, for its card in the list. Computed once per saved version. */
export function glance(note: Note): Glance {
  if (!note.doc) return { audio: 0, files: 0, checks: 0, checked: 0 };
  let g = seen.get(note);
  if (!g) {
    const r: Glance = { audio: 0, files: 0, checks: 0, checked: 0 };
    walk(note.doc as N, (n) => {
      if (n.type === 'taskItem') {
        r.checks++;
        if (n.attrs?.checked) r.checked++;
      }
      if (n.type !== 'media') return;
      if (n.attrs?.kind === 'image') r.image ??= n.attrs.file as string;
      else if (n.attrs?.kind === 'audio') r.audio++;
      else r.files++;
    });
    seen.set(note, (g = r));
  }
  return g;
}

/** Photos from a phone are several megabytes each; they are stored at screen size, which keeps years of notes affordable. */
async function shrink(f: Blob): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp|avif|bmp|heic|heif)$/.test(f.type)) return f;
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.86));
    return out && out.type === 'image/webp' && out.size < f.size ? out : f;
  } catch {
    return f; // a format this browser cannot decode is kept as it is
  }
}

export async function saveFile(src: Blob, name: string, dur = 0): Promise<Media> {
  if (src.size > MAX_FILE) throw new Error('big');
  const image = src.type.startsWith('image/');
  const small = image ? await shrink(src) : src;
  // Copied into memory first: a picked file may be a link to a gallery item that can disappear.
  const blob = new Blob([await small.arrayBuffer()], { type: small.type || 'application/octet-stream' });
  const f: StoredFile = { id: uid(), name: name || 'file', type: blob.type, size: blob.size, blob, createdAt: Date.now() };
  await db.files.add(f);
  return { file: f.id, kind: image ? 'image' : src.type.startsWith('audio/') ? 'audio' : 'file', name: f.name, size: f.size, dur };
}
export const mediaNode = (m: Media) => ({ type: 'media', attrs: { ...m } });

/** Adds media to the end of a note that is not open in an editor. */
export const appendMedia = (noteId: string, m: Media[]) =>
  db.notes.where('id').equals(noteId).modify((n) => {
    const doc = (n.doc ?? { type: 'doc', content: [] }) as { type: string; content: object[] };
    n.doc = { ...doc, content: [...(doc.content ?? []), ...m.map(mediaNode), { type: 'paragraph' }] };
    n.updatedAt = Date.now();
  });

/** undefined while loading, null when the file is missing. */
export function useFileUrl(id: string | undefined) {
  const [url, set] = useState<string | null>();
  useEffect(() => {
    if (!id) return;
    let u = '', live = true;
    void db.files.get(id).then((f) => {
      if (!live) return;
      if (f) u = URL.createObjectURL(f.blob);
      set(u || null);
    });
    return () => {
      live = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [id]);
  return url;
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
/** Attachments are only ever downloaded: opening an HTML file here would run it with access to every note. */
export async function downloadFile(id: string) {
  const f = await db.files.get(id);
  if (f) download(f.blob, f.name);
  return !!f;
}
export const bytes = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export const safeName = (s: string) => s.replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').trim().slice(0, 80) || 'MADAR';
