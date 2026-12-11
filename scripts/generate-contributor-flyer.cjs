/* First-contributor flyer, in the brand-asset style. Writes SVG + PNG pairs
 * to public/brand. Run with Playwright available (see generate-brand-assets). */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.NODEDOTS_PLAYWRIGHT_MODULE || 'playwright');
const out = path.join(process.cwd(), 'public', 'brand');
fs.mkdirSync(out, { recursive: true });

const t = { bg: '#1a1030', fg: '#ffffff', muted: '#a69dbd', dot: '#3a2e54', rule: '#2f2547', card: '#221839', cardLine: '#3a2e54', confirmed: '#3fbf8a', action: '#b4a2ff', lime: '#d5ef79' };
const sans = 'Geist, Inter, Arial, Helvetica, sans-serif';
const mono = '\'Geist Mono\', \'DejaVu Sans Mono\', Menlo, monospace';
const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, size, color, content, weight = 400, extra = '', family = sans) => `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${color}" ${extra}>${esc(content)}</text>`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><title>NodeDots: our first contributor</title>${body}</svg>`;

let markCount = 0;
const mark = (x, y, size, color) => {
  const id = `trace${(markCount += 1)}`;
  return `<g transform="translate(${x} ${y}) scale(${size / 64})"><g transform="translate(12 12) scale(.8333)"><defs><mask id="${id}"><rect width="48" height="48" fill="#fff"/><circle cx="19.5" cy="28.5" r="9" fill="#000"/><path d="M19.5 28.5L44 4" stroke="#000" stroke-width="3"/></mask></defs><rect x="6" y="6" width="36" height="36" rx="9" fill="${color}" mask="url(#${id})"/></g></g>`;
};
const lockup = (x, y, size = 30) => mark(x - size * .4, y - size * 1.4, size * 2.13, t.fg) + text(x + size * 1.72, y, size, t.fg, 'NodeDots', 600, 'letter-spacing="-.03em"');
const headline = (x, y, size, lines) => lines.map((line, i) => text(x, y + i * size * 1.06, size, t.fg, line, 600, `letter-spacing="${-size * .045}"`)).join('');
const star = (x, y, r, color) => {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; return `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`; });
  return `<polygon points="${pts.join(' ')}" fill="${color}"/>`;
};

// The contribution, traced: PR #9 at the origin, the files it changed, and one
// open node for whoever comes next. Local coordinates on a 40-unit grid.
const origin = { x: 60, y: 200 };
const files = [
  { x: 260, y: 40, file: 'eligibility.ts', note: 'Reads .mts and .cts' },
  { x: 300, y: 120, file: 'index.ts', note: 'Matches test names' },
  { x: 300, y: 200, file: 'cli/git.ts', note: 'Accepts staged modules' },
  { x: 260, y: 280, file: 'eligibility.test.ts', note: 'Eight new engine cases' },
];
const next = { x: 180, y: 360, file: 'Your change', note: 'Issues #5 and #6 are open' };
const curve = p => `M${origin.x} ${origin.y}C${origin.x + 100} ${origin.y} ${p.x - 100} ${p.y} ${p.x} ${p.y}`;
const tag = (p, color, fileFamily = mono) => {
  const width = Math.max(p.file.length * 9.1, p.note.length * 7.5) + 28;
  return `<g transform="translate(${p.x + 18} ${p.y - 25})"><rect width="${width}" height="50" rx="7" fill="${t.card}" stroke="${t.cardLine}"/><rect width="3" height="50" rx="1.5" fill="${color}"/>` +
    text(14, 20, 15, t.fg, p.file, 500, '', fileFamily) + text(14, 38, 13.5, t.muted, p.note) + '</g>';
};
const graphic = (x, y, s) => {
  const hit = new Set([origin, next, ...files].map(p => `${p.x},${p.y}`));
  let dots = '';
  for (let cy = 0; cy <= 360; cy += 40) for (let cx = 20; cx <= 500; cx += 40) if (!hit.has(`${cx},${cy}`)) dots += `<circle cx="${cx}" cy="${cy}" r="2.4"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})"><g fill="${t.dot}">${dots}</g>` +
    files.map(p => `<path d="${curve(p)}" stroke="${t.confirmed}" stroke-width="2.4" fill="none"/>`).join('') +
    `<path d="${curve(next)}" stroke="${t.action}" stroke-width="2.4" stroke-dasharray="2 7" stroke-linecap="round" fill="none"/>` +
    files.map(p => `<circle cx="${p.x}" cy="${p.y}" r="7.5" fill="${t.bg}" stroke="${t.confirmed}" stroke-width="2.8"/>`).join('') +
    `<circle cx="${next.x}" cy="${next.y}" r="9" fill="${t.bg}" stroke="${t.action}" stroke-width="2.8" stroke-dasharray="3 3.3"/>` +
    `<circle cx="${origin.x}" cy="${origin.y}" r="12" fill="${t.fg}"/>` +
    text(origin.x - 8, origin.y + 34, 13, t.muted, 'Merged PR #9', 400, 'text-anchor="end"') +
    text(origin.x - 8, origin.y + 53, 14.5, t.fg, '@Numxhaux', 600, 'text-anchor="end"', mono) +
    files.map(p => tag(p, t.confirmed)).join('') + tag(next, t.action, sans) + '</g>';
};
const footer = (w, h, pad) => `<path d="M${pad} ${h - pad - 44}H${w - pad}" stroke="${t.rule}"/>` +
  star(pad + 9, h - pad - 7, 10, t.lime) + text(pad + 28, h - pad, 19, t.fg, 'Star github.com/xukobong/nodedots', 500) +
  text(w - pad, h - pad, 19, t.muted, 'nodedots.com', 500, 'text-anchor="end"');

const W1 = 1200, H1 = 675, P1 = 72;
const landscape = svg(W1, H1, `<rect width="${W1}" height="${H1}" fill="${t.bg}"/>` +
  graphic(620, 125, 1) +
  lockup(P1 + 2, P1 + 26) +
  headline(P1, 236, 64, ['Our first', 'contributor.']) +
  text(P1 + 2, 352, 22, t.muted, '@Numxhaux taught NodeDots') + text(P1 + 2, 384, 22, t.muted, 'to read .mts and .cts files. Thank you!') +
  text(P1, 468, 34, t.fg, 'Your dot is next.', 600, 'letter-spacing="-1.2"') +
  text(P1 + 2, 506, 19, t.muted, 'Pick up issue #5 or #6, or star the repo.') +
  footer(W1, H1, P1));

const W2 = 1080, H2 = 1350, P2 = 72, S2 = 1.3;
const portrait = svg(W2, H2, `<rect width="${W2}" height="${H2}" fill="${t.bg}"/>` +
  lockup(P2 + 2, P2 + 26) +
  headline(P2, 268, 92, ['Our first', 'contributor.']) +
  text(P2 + 3, 436, 28, t.muted, '@Numxhaux taught NodeDots to read') + text(P2 + 3, 474, 28, t.muted, '.mts and .cts files. Thank you!') +
  graphic(Math.round((W2 - 552 * S2) / 2 + 40 * S2), 550, S2) +
  text(P2, 1128, 48, t.fg, 'Your dot is next.', 600, 'letter-spacing="-1.8"') +
  text(P2 + 3, 1176, 24, t.muted, 'Pick up issue #5 or #6, or star the repo.') +
  footer(W2, H2, P2));

const outputs = [['first-contributor-flyer', W1, H1, landscape], ['first-contributor-flyer-portrait', W2, H2, portrait]];
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ deviceScaleFactor: Number(process.env.SCALE || 2) });
  const fontDir = path.join(process.cwd(), 'node_modules', 'next', 'dist', 'next-devtools', 'server', 'font');
  const face = (family, file) => fs.existsSync(path.join(fontDir, file)) ? `@font-face{font-family:'${family}';font-weight:100 900;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(fontDir, file)).toString('base64')}) format('woff2')}` : '';
  const fonts = face('Geist', 'geist-latin.woff2') + face('Geist Mono', 'geist-mono-latin.woff2');
  for (const [name, w, h, source] of outputs) {
    fs.writeFileSync(path.join(out, name + '.svg'), source + '\n');
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<html><head><style>${fonts}</style></head><body style="margin:0">${source}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, name + '.png') });
  }
  await browser.close();
  console.log('Wrote', outputs.map(o => o[0]).join(', '));
})().catch(e => { console.error(e); process.exitCode = 1; });
