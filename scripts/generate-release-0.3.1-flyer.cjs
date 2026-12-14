/* nodedots 0.3.1 contributors flyer (monchorox, Furox-Art, flaviomartil, Aaryanvyas), in the brand-asset style. Writes SVG + PNG pairs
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
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><title>NodeDots 0.3.1: built by four contributors</title>${body}</svg>`;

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

// Six contributions, traced: each contributor at an origin, lines to what
// their merged PRs changed, and one open node for whoever comes next.
// Local coordinates on a 40-unit grid.
const people = [
  { x: 60, y: 60, name: '@monchorox', label: 'Merged #36 and #37', files: [
    { x: 260, y: 20, file: 'HEAD and OPTIONS', note: 'Handled the way Next.js does' },
    { x: 300, y: 100, file: '[...slug] routes', note: 'Catch-alls now match' },
  ] },
  { x: 60, y: 180, name: '@Furox-Art', label: 'Merged #32', files: [
    { x: 260, y: 180, file: 'export * barrels', note: 'Removed exports traced' },
  ] },
  { x: 60, y: 260, name: '@flaviomartil', label: 'Merged #35', files: [
    { x: 300, y: 260, file: 'pages/api routes', note: 'Pages Router recognized' },
  ] },
  { x: 60, y: 340, name: '@Aaryanvyas', label: 'Merged #46 and #47', files: [
    { x: 260, y: 340, file: 'barrel edge cases', note: 'Fewer false alarms' },
  ] },
];
const next = { x: 220, y: 420, file: 'Your change', note: 'Issues #45 and #7 are open' };
const curve = (o, p) => `M${o.x} ${o.y}C${o.x + 100} ${o.y} ${p.x - 100} ${p.y} ${p.x} ${p.y}`;
const tag = (p, color, fileFamily = mono) => {
  const width = Math.max(p.file.length * 9.1, p.note.length * 7.5) + 28;
  return `<g transform="translate(${p.x + 18} ${p.y - 25})"><rect width="${width}" height="50" rx="7" fill="${t.card}" stroke="${t.cardLine}"/><rect width="3" height="50" rx="1.5" fill="${color}"/>` +
    text(14, 20, 15, t.fg, p.file, 500, 'style="font-variant-ligatures:none;font-feature-settings:\'liga\' 0,\'calt\' 0"', fileFamily) + text(14, 38, 13.5, t.muted, p.note) + '</g>';
};
const graphic = (x, y, s) => {
  const files = people.flatMap(o => o.files);
  const hit = new Set([...people, next, ...files].map(p => `${p.x},${p.y}`));
  let dots = '';
  for (let cy = 20; cy <= 420; cy += 40) for (let cx = 20; cx <= 500; cx += 40) if (!hit.has(`${cx},${cy}`)) dots += `<circle cx="${cx}" cy="${cy}" r="2.4"/>`;
  const last = people[people.length - 1];
  return `<g transform="translate(${x} ${y}) scale(${s})"><g fill="${t.dot}">${dots}</g>` +
    people.map(o => o.files.map(p => `<path d="${curve(o, p)}" stroke="${t.confirmed}" stroke-width="2.4" fill="none"/>`).join('')).join('') +
    `<path d="${curve(last, next)}" stroke="${t.action}" stroke-width="2.4" stroke-dasharray="2 7" stroke-linecap="round" fill="none"/>` +
    files.map(p => `<circle cx="${p.x}" cy="${p.y}" r="7.5" fill="${t.bg}" stroke="${t.confirmed}" stroke-width="2.8"/>`).join('') +
    `<circle cx="${next.x}" cy="${next.y}" r="9" fill="${t.bg}" stroke="${t.action}" stroke-width="2.8" stroke-dasharray="3 3.3"/>` +
    people.map(o => `<circle cx="${o.x}" cy="${o.y}" r="12" fill="${t.fg}"/>` +
      text(o.x - 8, o.y + 34, 13, t.muted, o.label, 400, 'text-anchor="end"') +
      text(o.x - 8, o.y + 53, 14.5, t.fg, o.name, 600, 'text-anchor="end"', mono)).join('') +
    files.map(p => tag(p, t.confirmed)).join('') + tag(next, t.action, sans) + '</g>';
};
const footer = (w, h, pad) => `<path d="M${pad} ${h - pad - 44}H${w - pad}" stroke="${t.rule}"/>` +
  star(pad + 9, h - pad - 7, 10, t.lime) + text(pad + 28, h - pad, 19, t.fg, 'Star github.com/xukobong/nodedots', 500) +
  text(w - pad, h - pad, 19, t.muted, 'nodedots.com', 500, 'text-anchor="end"');

const W1 = 1200, H1 = 675, P1 = 72;
const landscape = svg(W1, H1, `<rect width="${W1}" height="${H1}" fill="${t.bg}"/>` +
  graphic(612, 118, .95) +
  lockup(P1 + 2, P1 + 26) +
  headline(P1, 236, 52, ['Four contributors.', 'One release.']) +
  text(P1 + 2, 340, 22, t.muted, 'Every fix in nodedots 0.3.1 came from') + text(P1 + 2, 372, 22, t.muted, 'a first-time contributor. Thank you!') + text(P1 + 2, 412, 19, t.fg, 'npx nodedots@0.3.1 check', 500, '', mono) +
  text(P1, 486, 34, t.fg, 'Your dot is next.', 600, 'letter-spacing="-1.2"') +
  text(P1 + 2, 522, 19, t.muted, 'Pick up issue #45 or #7, or star the repo.') +
  footer(W1, H1, P1));

const W2 = 1080, H2 = 1350, P2 = 72, S2 = 1.1;
const portrait = svg(W2, H2, `<rect width="${W2}" height="${H2}" fill="${t.bg}"/>` +
  lockup(P2 + 2, P2 + 26) +
  headline(P2, 250, 80, ['Four contributors.', 'One release.']) +
  text(P2 + 3, 404, 28, t.muted, 'Every fix in nodedots 0.3.1 came from a') + text(P2 + 3, 442, 28, t.muted, 'first-time contributor. Thank you!') + text(P2 + 3, 492, 24, t.fg, 'npx nodedots@0.3.1 check', 500, '', mono) +
  graphic(Math.round((W2 - 552 * S2) / 2 + 70 * S2), 580, S2) +
  text(P2, 1150, 48, t.fg, 'Your dot is next.', 600, 'letter-spacing="-1.8"') +
  text(P2 + 3, 1196, 24, t.muted, 'Pick up issue #45 or #7, or star the repo.') +
  footer(W2, H2, P2));

const outputs = [['release-0.3.1-contributors-flyer', W1, H1, landscape], ['release-0.3.1-contributors-flyer-portrait', W2, H2, portrait]];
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
