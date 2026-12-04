import { db } from './db';
import { download, mediaOf, safeName, type Media } from './files';
import { dirOf } from './direction';
import type { Note } from './types';

interface N { type: string; attrs?: Record<string, unknown>; content?: N[]; text?: string; marks?: { type: string; attrs?: Record<string, unknown> }[] }
const kids = (n: N) => n.content ?? [];
const safeHref = (h: unknown) => (typeof h === 'string' && /^(https?:|mailto:)/i.test(h) ? h : '');

/* ---------- Plain text and Markdown ---------- */
function inlineMd(n: N): string {
  if (n.type === 'hardBreak') return '  \n';
  if (n.type !== 'text') return kids(n).map(inlineMd).join('');
  let s = n.text ?? '';
  // Marks cannot wrap surrounding spaces in Markdown.
  const [, a, core, b] = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!;
  if (!core) return s;
  s = core;
  const has = (t: string) => n.marks?.find((m) => m.type === t);
  if (has('code')) s = `\`${s}\``;
  if (has('bold')) s = `**${s}**`;
  if (has('italic')) s = `*${s}*`;
  if (has('strike')) s = `~~${s}~~`;
  if (has('highlight')) s = `==${s}==`;
  const href = safeHref(has('link')?.attrs?.href);
  if (href) s = `[${s}](${href})`;
  return a + s + b;
}
const indent = (s: string, by: string) => s.split('\n').map((l, i) => (i && l ? by + l : l)).join('\n');
function blockMd(n: N): string {
  switch (n.type) {
    case 'heading': return `${'#'.repeat(Number(n.attrs?.level) || 1)} ${inlineMd(n)}`;
    case 'bulletList': return kids(n).map((x) => `- ${indent(blocksMd(x, '\n'), '  ')}`).join('\n');
    case 'orderedList': return kids(n).map((x, i) => `${(Number(n.attrs?.start) || 1) + i}. ${indent(blocksMd(x, '\n'), '   ')}`).join('\n');
    case 'taskList': return kids(n).map((x) => `- [${x.attrs?.checked ? 'x' : ' '}] ${indent(blocksMd(x, '\n'), '  ')}`).join('\n');
    case 'blockquote': return blocksMd(n).split('\n').map((l) => `> ${l}`).join('\n');
    case 'codeBlock': return '```\n' + kids(n).map((x) => x.text ?? '').join('') + '\n```';
    case 'horizontalRule': return '---';
    case 'media': return `[${(n.attrs as unknown as Media).name}]`;
    default: return inlineMd(n);
  }
}
const blocksMd = (n: N, sep = '\n\n') => kids(n).map(blockMd).join(sep);
export const toMarkdown = (note: Pick<Note, 'title' | 'doc' | 'tags'>) =>
  [note.title && `# ${note.title}`, note.doc ? blocksMd(note.doc as N) : '', note.tags.map((g) => `#${g}`).join(' ')].filter(Boolean).join('\n\n') + '\n';

/* ---------- A single HTML file with its images and recordings inside ---------- */
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const TAG: Record<string, string> = { bold: 'strong', italic: 'em', underline: 'u', strike: 's', code: 'code', highlight: 'mark' };
function html(n: N, src: Map<string, string>): string {
  const inner = () => kids(n).map((x) => html(x, src)).join('');
  const dir = () => { const d = dirOf(textOf(n)); return d ? ` dir="${d}"` : ''; };
  switch (n.type) {
    case 'text': return (n.marks ?? []).reduce((s, m) => {
      if (m.type === 'link') return safeHref(m.attrs?.href) ? `<a href="${esc(m.attrs!.href)}">${s}</a>` : s;
      return TAG[m.type] ? `<${TAG[m.type]}>${s}</${TAG[m.type]}>` : s;
    }, esc(n.text));
    case 'hardBreak': return '<br>';
    case 'paragraph': return `<p${dir()}>${inner()}</p>`;
    case 'heading': { const h = `h${(Number(n.attrs?.level) || 1) + 1}`; return `<${h}${dir()}>${inner()}</${h}>`; }
    case 'bulletList': return `<ul${dir()}>${inner()}</ul>`;
    case 'orderedList': return `<ol${dir()}>${inner()}</ol>`;
    case 'taskList': return `<ul class="c"${dir()}>${inner()}</ul>`;
    case 'taskItem': return `<li><b>${n.attrs?.checked ? '☑' : '☐'}</b><div>${inner()}</div></li>`;
    case 'listItem': return `<li>${inner()}</li>`;
    case 'blockquote': return `<blockquote${dir()}>${inner()}</blockquote>`;
    case 'codeBlock': return `<pre dir="ltr"><code>${inner()}</code></pre>`;
    case 'horizontalRule': return '<hr>';
    case 'media': {
      const m = n.attrs as unknown as Media, u = src.get(m.file);
      if (!u) return `<p>[${esc(m.name)}]</p>`;
      return m.kind === 'image' ? `<img src="${u}" alt="${esc(m.name)}">` : m.kind === 'audio' ? `<audio controls src="${u}"></audio>` : `<p><a download="${esc(m.name)}" href="${u}">${esc(m.name)}</a></p>`;
    }
    default: return inner();
  }
}
const textOf = (n: N): string => n.text ?? kids(n).map(textOf).join(' ');
const dataUrl = (b: Blob) => new Promise<string>((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(r.result as string);
  r.onerror = no;
  r.readAsDataURL(b);
});
export async function toHtml(note: Note, untitled: string, lang: string) {
  const src = new Map<string, string>();
  for (const m of mediaOf(note.doc)) {
    const f = await db.files.get(m.file);
    if (f) src.set(m.file, await dataUrl(f.blob));
  }
  const title = esc(note.title || untitled);
  return `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title>
<style>body{font:16px/1.8 'IBM Plex Sans Arabic',system-ui,sans-serif;color:#0b1a30;max-width:760px;margin:40px auto;padding:0 20px}h1,h2,h3,h4{line-height:1.4}img{max-width:100%;border-radius:8px}audio{width:100%}ul.c{list-style:none;padding:0}ul.c li{display:flex;gap:10px}ul.c p{margin:0}blockquote{border-inline-start:3px solid #12a799;margin-inline:0;padding-inline-start:16px}pre{background:#f4f7fa;padding:12px;border-radius:8px;overflow:auto}mark{background:#fff0b8}hr{border:0;border-top:1px solid #e2e9ef}</style>
<h1 dir="auto">${title}</h1>${note.doc ? html(note.doc as N, src) : ''}</html>`;
}

export async function exportNote(note: Note, as: 'md' | 'html' | 'print', untitled: string, lang: string) {
  const name = safeName(note.title || untitled);
  if (as === 'md') return download(new Blob([toMarkdown(note)], { type: 'text/markdown;charset=utf-8' }), `${name}.md`);
  const page = await toHtml(note, untitled, lang);
  if (as === 'html') return download(new Blob([page], { type: 'text/html;charset=utf-8' }), `${name}.html`);
  // The sandbox has no scripts: the page only lays out and prints.
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-same-origin allow-modals');
  f.className = 'print-frame';
  f.srcdoc = page;
  f.onload = () => {
    f.contentWindow!.print();
    setTimeout(() => f.remove(), 120_000);
  };
  document.body.append(f);
}

/** Uses the system share sheet when there is one, otherwise copies the text. */
export async function shareNote(note: Note, untitled: string): Promise<'shared' | 'copied' | 'cancelled'> {
  const text = toMarkdown({ ...note, title: '' }).trim();
  const title = note.title || untitled;
  if (navigator.share) {
    const files: File[] = [];
    for (const m of mediaOf(note.doc)) {
      const f = await db.files.get(m.file);
      if (f) files.push(new File([f.blob], f.name, { type: f.type }));
    }
    const data: ShareData = { title, text: `${title}\n\n${text}`.trim() };
    if (files.length && navigator.canShare?.({ ...data, files })) data.files = files;
    try {
      await navigator.share(data);
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  await navigator.clipboard.writeText(`${title}\n\n${text}`.trim());
  return 'copied';
}

/** Checklist items of a note, for turning it into a task with subtasks. */
export function checklist(doc: unknown): { title: string; done: boolean }[] {
  const out: { title: string; done: boolean }[] = [];
  const walk = (n: N) => {
    if (n.type === 'taskItem') {
      const title = textOf(kids(n)[0] ?? n).trim();
      if (title) out.push({ title, done: !!n.attrs?.checked });
    }
    kids(n).forEach(walk);
  };
  if (doc) walk(doc as N);
  return out;
}
