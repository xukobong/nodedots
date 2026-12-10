/* Deterministic, editable brand graphics. Run with Playwright available, or
 * set NODEDOTS_PLAYWRIGHT_MODULE to an installed Playwright module path. */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.NODEDOTS_PLAYWRIGHT_MODULE || 'playwright');
const out = path.join(process.cwd(), 'public', 'brand');
fs.mkdirSync(out, { recursive: true });
const ink = '#1a1030', paper = '#fbfafd', lime = '#d5ef79', muted = '#b8adc9';
// The mark ("trace"): a solid block with a node and its edge cut through to
// the corner. Drawn on a 48-unit grid (6..42) and centered in the 64-unit box
// the layouts below use. Each use gets its own mask id.
let markCount = 0;
const markShape = color => {
  const id = `trace${(markCount += 1)}`;
  return `<defs><mask id="${id}"><rect width="48" height="48" fill="#fff"/><circle cx="19.5" cy="28.5" r="9" fill="#000"/><path d="M19.5 28.5L44 4" stroke="#000" stroke-width="3"/></mask></defs><rect x="6" y="6" width="36" height="36" rx="9" fill="${color}" mask="url(#${id})"/>`;
};
const mark = (x, y, size, color) => `<g transform="translate(${x} ${y}) scale(${size / 64})"><g transform="translate(12 12) scale(.8333)">${markShape(color)}</g></g>`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><title>NodeDots</title>${body}</svg>`;
const sans = 'Geist, Inter, Arial, Helvetica, sans-serif';
const mono = '\'Geist Mono\', \'DejaVu Sans Mono\', Menlo, monospace';
const esc = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, size, color, content, weight = 400, extra = '', family = sans) => `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${color}" ${extra}>${esc(content)}</text>`;

// Two themes, matching the site's light and dark palettes. State colors are
// the finding states used in the product: confirmed, missing, conflicting, action.
const themes = {
  dark: { bg: ink, fg: '#ffffff', muted: '#a69dbd', dot: '#3a2e54', rule: '#2f2547', card: '#221839', cardLine: '#3a2e54', confirmed: '#3fbf8a', missing: '#e6a23c', conflicting: '#ff8a7a', action: '#b4a2ff' },
  light: { bg: '#ffffff', fg: ink, muted: '#5c566e', dot: '#d6d1e3', rule: '#e6e3ee', card: '#ffffff', cardLine: '#e6e3ee', confirmed: '#1e7a55', missing: '#a86400', conflicting: '#c23b2e', action: '#5b3fd6' },
};

// The signature: a field of dots, one changed node, and the traces it draws to
// the files that have to move with it. Same geometry as the home-page hero
// (a 40-unit grid; origin at 180,220).
const traces = [
  { x: 460, y: 60, file: 'billing/lookup.ts', note: 'Still reads session.uid', state: 'conflicting', d: 'M180 220C300 220 330 60 460 60' },
  { x: 500, y: 180, file: 'login/page.ts', note: 'Uses the new session', state: 'confirmed', d: 'M180 220C320 220 360 180 500 180' },
  { x: 460, y: 300, file: '.env.example', note: 'CLERK_SECRET_KEY not listed', state: 'missing', d: 'M180 220C300 220 340 300 460 300' },
  { x: 380, y: 380, file: 'auth.test.ts', note: 'Tests the old session shape', state: 'action', d: 'M180 220C260 220 280 380 380 380' },
];
const field = (t, x, y, scale, { cols = 16, rows = 11, firstCol = 0, labels = true, originLabel = true } = {}) => {
  const hit = new Set(traces.map(p => `${p.x},${p.y}`).concat('180,220'));
  let dots = '';
  for (let r = 0; r < rows; r += 1) for (let c = firstCol; c < cols; c += 1) {
    const cx = 20 + c * 40, cy = 20 + r * 40;
    if (!hit.has(`${cx},${cy}`)) dots += `<circle cx="${cx}" cy="${cy}" r="2.4"/>`;
  }
  const lines = traces.map(p => `<path d="${p.d}" stroke="${t[p.state]}" stroke-width="2.4" fill="none"/>`).join('');
  const nodes = traces.map(p => `<circle cx="${p.x}" cy="${p.y}" r="7.5" fill="${t.bg}" stroke="${t[p.state]}" stroke-width="2.8"/>`).join('');
  const tags = labels ? traces.map(p => {
    const width = Math.max(p.file.length * 9.1, p.note.length * 7.5) + 28;
    return `<g transform="translate(${p.x + 18} ${p.y - 25})"><rect width="${width}" height="50" rx="7" fill="${t.card}" stroke="${t.cardLine}"/><rect width="3" height="50" rx="1.5" fill="${t[p.state]}"/>` +
      text(14, 20, 15, t.fg, p.file, 500, '', mono) + text(14, 38, 13.5, t.muted, p.note) + '</g>';
  }).join('') : '';
  const origin = `<circle cx="180" cy="220" r="12" fill="${t.fg}"/>` + (originLabel ? text(180, 262, 13, t.muted, 'Changed', 400, 'text-anchor="middle"') + text(180, 281, 14.5, t.fg, 'lib/auth.ts', 600, 'text-anchor="middle"', mono) : '');
  return `<g transform="translate(${x} ${y}) scale(${scale})"><g fill="${t.dot}">${dots}</g>${lines}${nodes}${origin}${tags}</g>`;
};

const lockup = (t, x, y, size = 30) => mark(x - size * .4, y - size * 1.4, size * 2.13, t.fg) + text(x + size * 1.72, y, size, t.fg, 'NodeDots', 600, 'letter-spacing="-.03em"');
const headline = (t, x, y, size, lines) => lines.map((line, i) => text(x, y + i * size * 1.06, size, t.fg, line, 650, `letter-spacing="${-size * .045}"`)).join('');
const prompt = (t, x, y, size, command, anchor = 'start') => `<text x="${x}" y="${y}" font-family="${mono}" font-size="${size}" text-anchor="${anchor}" fill="${t.fg}"><tspan fill="${t.muted}">$ </tspan>${esc(command)}</text>`;

// A 1200 × 630-style card: lockup, headline, subline, the field, and a footer.
const card = (w, h, { theme = 'dark', lines, sub, left = 'nodedots.com', right = 'npx nodedots check', size = 66 }) => {
  const t = themes[theme];
  const pad = Math.round(w * .06);
  const s = .8;
  const top = Math.round(h * .37);
  const last = top + size * .5 + size * 1.06 * (lines.length - 1);
  // The changed node sits just past the end of the headline.
  return svg(w, h, `<rect width="${w}" height="${h}" fill="${t.bg}"/>` +
    field(t, pad + size * 9.2 - 180 * s, (h - 440 * s) / 2 - h * .045, s, { firstCol: 3 }) +
    lockup(t, pad + 2, pad + 26) +
    headline(t, pad, top + size * .5, size, lines) +
    text(pad + 2, last + size * .82, Math.round(size * .34), t.muted, sub) +
    `<path d="M${pad} ${h - pad - 44}H${w - pad}" stroke="${t.rule}"/>` +
    text(pad, h - pad, 19, t.fg, left, 500) + prompt(t, w - pad, h - pad, 18, right, 'end'));
};

const tagline = ['Connect the dots', 'before you act.'];
const subline = 'Trace a change through code, config, and tests.';
const files = [
  ['mark-dark', 64, 64, svg(64, 64, mark(0, 0, 64, ink))],
  ['mark-light', 64, 64, svg(64, 64, mark(0, 0, 64, paper))],
  ['mark-lemon', 64, 64, svg(64, 64, mark(0, 0, 64, lime))],
  ['logo-dark', 450, 100, svg(450, 100, mark(0, 0, 100, ink) + text(106, 69, 58, ink, 'NodeDots', 600, 'letter-spacing="-2"'))],
  ['logo-light', 450, 100, svg(450, 100, mark(0, 0, 100, paper) + text(106, 69, 58, paper, 'NodeDots', 600, 'letter-spacing="-2"'))],
  ['x-avatar', 400, 400, svg(400, 400, `<rect width="400" height="400" fill="${ink}"/>` + mark(-24, -24, 448, '#ffffff'))],
  ['x-avatar-lemon', 400, 400, svg(400, 400, `<rect width="400" height="400" fill="${ink}"/>` + mark(-24, -24, 448, lime))],
  ['icon-192', 192, 192, svg(192, 192, `<rect width="192" height="192" rx="40" fill="${ink}"/>` + mark(-10, -10, 212, '#ffffff'))],
  ['icon-512', 512, 512, svg(512, 512, `<rect width="512" height="512" rx="108" fill="${ink}"/>` + mark(-28, -28, 568, '#ffffff'))],
  ['icon-maskable-512', 512, 512, svg(512, 512, `<rect width="512" height="512" fill="${ink}"/>` + mark(0, 0, 512, '#ffffff'))],
  ['apple-touch-icon', 180, 180, svg(180, 180, `<rect width="180" height="180" fill="${ink}"/>` + mark(-10, -10, 200, '#ffffff'))],
  ['favicon-32', 32, 32, svg(32, 32, `<rect width="32" height="32" rx="7" fill="${ink}"/>` + mark(-6, -6, 44, '#fff'))],
  ['favicon-16', 16, 16, svg(16, 16, `<rect width="16" height="16" rx="3" fill="${ink}"/>` + mark(-3, -3, 22, '#fff'))],
  // Sharing cards (Open Graph and X): 1200 × 630.
  ['social-card', 1200, 630, card(1200, 630, { lines: tagline, sub: subline })],
  ['social-card-light', 1200, 630, card(1200, 630, { theme: 'light', lines: tagline, sub: subline })],
  ['cli-card', 1200, 630, card(1200, 630, { lines: ['Check a change', 'before you push.'], sub: 'Pre-flight CLI for TypeScript and JavaScript.', left: 'nodedots.com/doc/pre-flight-cli', right: 'npx nodedots check --staged' })],
  ['action-card', 1200, 630, card(1200, 630, { lines: ['Trace every', 'pull request.'], sub: 'Findings inline on the lines that changed.', left: 'nodedots.com/doc/github-action', right: 'uses: xukobong/nodedots@main' })],
  ['vision-card', 1200, 630, card(1200, 630, { lines: ['Code first.', 'More to connect.'], sub: 'What works today, and what comes next.', left: 'nodedots.com/vision', right: 'npx nodedots check' })],
  // GitHub: repository social preview (1280 × 640) and README banners.
  ['github-social-preview', 1280, 640, card(1280, 640, { lines: tagline, sub: subline, left: 'github.com/xukobong/nodedots', right: 'npx nodedots check' })],
  ['readme-banner-dark', 1280, 400, svg(1280, 400, `<rect width="1280" height="400" fill="${ink}"/>` + field(themes.dark, 660, 22, .8) + lockup(themes.dark, 66, 92, 28) + headline(themes.dark, 64, 210, 60, tagline) + text(66, 322, 21, themes.dark.muted, subline))],
  ['readme-banner-light', 1280, 400, svg(1280, 400, `<rect width="1280" height="400" fill="#ffffff"/>` + field(themes.light, 660, 22, .8) + lockup(themes.light, 66, 92, 28) + headline(themes.light, 64, 210, 60, tagline) + text(66, 322, 21, themes.light.muted, subline))],
  // Social profiles. X covers crop on narrow screens and the avatar overlaps the
  // lower left, so the copy sits right of center and nothing sits bottom-left.
  ['x-pinned-post', 1200, 675, card(1200, 675, { lines: tagline, sub: subline })],
  ['x-cover', 1500, 500, svg(1500, 500, `<rect width="1500" height="500" fill="${ink}"/>` + field(themes.dark, 870, 40, .9, { labels: true }) + headline(themes.dark, 330, 196, 60, tagline) + text(333, 300, 22, themes.dark.muted, 'See what has to move with your next change.') + prompt(themes.dark, 333, 360, 19, 'npx nodedots check'))],
  ['linkedin-banner', 1584, 396, svg(1584, 396, `<rect width="1584" height="396" fill="${ink}"/>` + field(themes.dark, 980, 26, .78) + headline(themes.dark, 460, 170, 54, tagline) + text(462, 280, 20, themes.dark.muted, subline) + prompt(themes.dark, 462, 334, 18, 'npx nodedots check'))],
];
(async () => {
  const channel = process.env.NODEDOTS_BROWSER_CHANNEL;
  const browser = await chromium.launch(channel ? { channel, headless: true } : { headless: true });
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  // Render PNGs in the site's typeface. Geist ships inside the next package.
  const fontDir = path.join(process.cwd(), 'node_modules', 'next', 'dist', 'next-devtools', 'server', 'font');
  const face = (family, file) => fs.existsSync(path.join(fontDir, file)) ? `@font-face{font-family:'${family}';font-weight:100 900;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(fontDir, file)).toString('base64')}) format('woff2')}` : '';
  const fonts = face('Geist', 'geist-latin.woff2') + face('Geist Mono', 'geist-mono-latin.woff2');
  for (const [name, w, h, source] of files) {
    fs.writeFileSync(path.join(out, name + '.svg'), source + '\n');
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<html><head><style>${fonts}</style></head><body style="margin:0;background:transparent">${source}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, name + '.png'), omitBackground: true });
  }
  // ICO container with embedded PNG entries, no raster-editing dependencies.
  const sizes = [16, 32];
  const pngs = sizes.map(size => fs.readFileSync(path.join(out, `favicon-${size}.png`)));
  const header = Buffer.alloc(6 + sizes.length * 16);
  header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  sizes.forEach((size, index) => { const entry = 6 + index * 16; header[entry] = size; header[entry + 1] = size; header.writeUInt16LE(1, entry + 4); header.writeUInt16LE(32, entry + 6); header.writeUInt32LE(pngs[index].length, entry + 8); header.writeUInt32LE(offset, entry + 12); offset += pngs[index].length; });
  fs.writeFileSync(path.join(process.cwd(), 'public', 'favicon.ico'), Buffer.concat([header, ...pngs]));
  // The SVG favicon is the bare mark in one color: ink on light browser
  // chrome, white on dark. PNG/ICO fallbacks use a white mark on an ink tile.
  fs.writeFileSync(path.join(process.cwd(), 'public', 'favicon.svg'), svg(64, 64, `<style>.m{fill:${ink}}@media (prefers-color-scheme:dark){.m{fill:#fff}}</style><g class="m">` + mark(-32, -32, 128, 'inherit') + '</g>') + '\n');
  await browser.close();
  console.log(`Created ${files.length} SVG/PNG pairs and favicon.svg/favicon.ico`);
})().catch(error => { console.error(error); process.exitCode = 1; });
