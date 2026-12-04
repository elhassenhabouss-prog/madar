// Renders the PNG app icons from public/icon.svg using the Edge or Chrome already on the machine.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const svg = readFileSync('public/icon.svg', 'utf8');
const full = svg.replace('rx="116"', 'rx="0"');
const mask = full.replace(/(<path[\s\S]*)<\/svg>/, '<g transform="translate(256 256) scale(.8) translate(-256 -256)">$1</g></svg>');
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
for (const [name, size, src] of [['icon-192', 192, svg], ['icon-512', 512, svg], ['icon-maskable-512', 512, mask], ['apple-touch-icon', 180, full]]) {
  const p = await browser.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${src}`);
  await p.screenshot({ path: `public/${name}.png`, omitBackground: true });
  await p.close();
}
await browser.close();
