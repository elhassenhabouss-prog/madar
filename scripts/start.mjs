// npm start: serve the built app and open it in Chrome, whatever state port 5188 is in.
// It never stops another program: it reuses a running MADAR, or moves to the next free port.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const page = join(root, 'dist', 'index.html');
// 5188 is MADAR's own port: a browser keeps data and offline copies per port, so sharing one mixes apps up.
const FIRST = 5188, LAST = 5197;
const url = (port) => `http://localhost:${port}/`;

const answers = (port, host) => new Promise((done) => {
  const s = connect({ port, host });
  const end = (v) => { s.destroy(); done(v); };
  s.setTimeout(800, () => end(false));
  s.once('connect', () => end(true));
  s.once('error', () => end(false));
});
// Windows can also reserve a port that nothing listens on, so try to bind it as well.
const canListen = (port) => new Promise((done) => {
  const s = createServer();
  s.once('error', () => done(false));
  s.listen(port, 'localhost', () => s.close(() => done(true)));
});

/** 'free', 'ours' (this very build is being served) or 'busy'. */
async function state(port) {
  const used = (await Promise.all(['127.0.0.1', '::1'].map((h) => answers(port, h)))).some(Boolean);
  if (!used) return (await canListen(port)) ? 'free' : 'busy';
  try {
    const html = await (await fetch(url(port), { signal: AbortSignal.timeout(2000) })).text();
    return html === readFileSync(page, 'utf8') ? 'ours' : 'busy';
  } catch {
    return 'busy';
  }
}

function open(address) {
  if (process.argv.includes('--no-open')) return;
  const run = (cmd, args) => spawn(cmd, args, { detached: true, stdio: 'ignore' }).on('error', () => console.log(`افتح الرابط يدويًا: ${address}`)).unref();
  if (process.platform === 'darwin') return run('open', ['-a', 'Google Chrome', address]);
  if (process.platform !== 'win32') return run('google-chrome', [address]);
  const chrome = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
    .filter(Boolean).map((d) => join(d, 'Google', 'Chrome', 'Application', 'chrome.exe')).find(existsSync);
  if (chrome) run(chrome, [address]);
  else run('explorer.exe', [address]); // no Chrome: the default browser
}

if (!existsSync(page)) await build({ root });

let port = FIRST, found;
while (port <= LAST && (found = await state(port)) === 'busy') {
  console.log(`المنفذ ${port} يستخدمه برنامج آخر.`);
  port++;
}
if (port > LAST) {
  console.error(`لا يوجد منفذ متاح بين ${FIRST} و${LAST}. أغلق أحد البرامج التي تستخدمها ثم أعد المحاولة.`);
  process.exit(1);
}
if (found === 'ours') {
  console.log(`مَدار يعمل بالفعل: ${url(port)}`);
} else {
  await preview({ root, preview: { port, strictPort: true, open: false } });
  console.log(`مَدار يعمل الآن: ${url(port)}\nللإيقاف: Ctrl+C`);
}
if (port !== FIRST) {
  console.log(`تنبيه: بياناتك محفوظة على ${url(FIRST)} ولن تظهر على هذا المنفذ. حرّر المنفذ ${FIRST} ثم أعد التشغيل لتراها.`);
}
open(url(port));
