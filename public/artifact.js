function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

// Each palette: page, panel, tint, ink, muted, line, accent, text on accent, deep band, text on deep, muted on deep, glow.
export const palettes = {
  blue: ['#ffffff', '#ffffff', '#f1f6fe', '#0f1c33', '#4b5a73', '#dfe7f3', '#1d5fd6', '#ffffff', '#0b1f44', '#ffffff', '#b9c9e6', '#7db4ff'],
  teal: ['#ffffff', '#ffffff', '#eef8f7', '#0c2a2c', '#47605f', '#d8e9e7', '#0b7572', '#ffffff', '#07363a', '#ffffff', '#b3d4d2', '#6fd3c5'],
  green: ['#fefffc', '#ffffff', '#f1f7ee', '#16291c', '#4d6152', '#dde8d9', '#2c6e3f', '#ffffff', '#143421', '#ffffff', '#bcd5c2', '#b5d977'],
  amber: ['#fffdf9', '#ffffff', '#fbf3e6', '#2c2013', '#6a5a48', '#eee0cb', '#a35208', '#ffffff', '#35210f', '#fffaf2', '#dfcbb2', '#f6b951'],
  terracotta: ['#fffcfa', '#ffffff', '#faeee8', '#2f1c16', '#6e564d', '#f0ddd3', '#b1432a', '#ffffff', '#3d1c14', '#fff8f4', '#e5c8bd', '#f3a27d'],
  rose: ['#fffdfe', '#ffffff', '#fdf0f4', '#331722', '#705563', '#f3dce5', '#b3305e', '#ffffff', '#421427', '#ffffff', '#ebc3d2', '#f7a3be'],
  violet: ['#ffffff', '#ffffff', '#f5f2fe', '#1d1736', '#575070', '#e5dff6', '#6237d1', '#ffffff', '#1f1447', '#ffffff', '#cabff0', '#b197ff'],
  slate: ['#ffffff', '#ffffff', '#f4f5f7', '#16181d', '#545a66', '#e2e5ea', '#23272f', '#ffffff', '#14161a', '#ffffff', '#bcc1cb', '#a9b6cf'],
  gold: ['#fdfbf6', '#fffefb', '#f5f0e4', '#211d15', '#625a49', '#e6ddc9', '#7a5c16', '#ffffff', '#1d1a13', '#fffaf0', '#cfc5ae', '#dcb75c'],
  midnight: ['#0b0e17', '#141927', '#10141f', '#f3f5fb', '#a9b2c7', '#262d40', '#8fa8ff', '#0b0e17', '#1a2140', '#ffffff', '#c1cae6', '#5fe0d0'],
};
export const pageStyles = ['modern', 'elegant', 'bold', 'warm', 'minimal'];
export const pageLayouts = ['split', 'center', 'cover'];

// 24-unit line icons, drawn for Morphly.
const icons = {
  check: 'M5 12.5l4.5 4.5L19 7.5', star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
  heart: 'M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z',
  leaf: 'M5 19C5 9 11 5 20 4c0 10-4 15-12 14M5 19c2-5 5-8 9-9.5', cup: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2.5 2.5 0 0 1 0 5h-2M8.5 3v2.5M12.5 3v2.5',
  food: 'M7 3v7M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10v11M17 21v-7M17 14c-3 0-3.5-10 0-11z', shield: 'M12 3l7.5 3v5.5c0 4.5-3 8-7.5 9.5-4.5-1.5-7.5-5-7.5-9.5V6zM9 12l2.2 2.2L15.3 10',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2', calendar: 'M4.5 6h15v14h-15zM4.5 10.5h15M8.5 3.5V7M15.5 3.5V7',
  phone: 'M6 3.5h3l1.5 4.5-2 1.5a12 12 0 0 0 6 6l1.5-2 4.5 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4 5.7 2 2 0 0 1 6 3.5z', mail: 'M3.5 6h17v12.5h-17zM4 6.5l8 6.5 8-6.5',
  pin: 'M12 21s-7-6-7-11.5a7 7 0 0 1 14 0C19 15 12 21 12 21zM12 7.2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', truck: 'M3 6.5h11V16H3zM14 10h4l3 3v3h-7M7 15.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM17 15.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  bag: 'M5 8h14l1 12.5H4zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5', tag: 'M4 4h8l8.5 8.5-8 8L4 12zM8.2 7.2v2M7.2 8.2h2',
  book: 'M12 6.5C10 5 7 4.5 3.5 4.5v13.5c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.5C17 4.5 14 5 12 6.5zM12 6.5V20', school: 'M12 4.5L2.5 9.5l9.5 5 9.5-5zM6.5 12v5c3 2.5 8 2.5 11 0v-5M21.5 9.5V15',
  code: 'M8.5 7l-5 5 5 5M15.5 7l5 5-5 5M13.5 5l-3 14', chart: 'M4 20h16M6.5 16.5v-5M12 16.5V6M17.5 16.5V9', bolt: 'M13 3L5 13.5h6L10 21l9-11.5h-6.5z',
  tools: 'M14.5 6.5a4 4 0 0 1 5-2.5l-2.5 2.5.7 2 2 .5L22 6.7a4 4 0 0 1-5.5 4.5L8 20l-3.5-3.5L13.3 8a4 4 0 0 1 1.2-1.5z', home: 'M3.5 11.5L12 4l8.5 7.5M6 10v10h12V10M10 20v-5.5h4V20',
  building: 'M5 20.5V4h9v16.5M14 9h5v11.5M3 20.5h18M8 8h3M8 12h3M8 16h3', camera: 'M3.5 7.5H8L9.5 5h5L16 7.5h4.5V19h-17zM12 9.7a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z',
  palette: 'M12 3.5a8.5 8.5 0 1 0 0 17c2 0 1.5-1.7 1-2.7-.6-1.3.3-2.6 1.8-2.6H17a3.5 3.5 0 0 0 3.5-3.7c0-4.5-4-8-8.5-8zM8 10h.01M12 7.5h.01M16 10h.01M7.5 14h.01',
  music: 'M9 18V5.5l10.5-2V16M6.5 15.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 2.5-2.5zM17 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 2.5-2.5z', users: 'M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 5.5a3.3 3.3 0 0 1 0 6.3M18 14.5c2.2.8 3.5 2.7 3.5 5.5',
  globe: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5c5 5 5 12 0 17-5-5-5-12 0-17z', plane: 'M3 13.5l18-9-6 16-3.5-6.5zM11.5 14L21 4.5', car: 'M4 16.5v-4l2-5.5h12l2 5.5v4zM4 12.5h16M6 16.5V19M18 16.5V19M7.5 14.5h.01M16.5 14.5h.01',
  fitness: 'M3 10v4M6 7.5v9M18 7.5v9M21 10v4M6 12h12', scissors: 'M6 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 9.5l12 8M8 14.5l12-8',
  spark: 'M12 3.5l2 6.5 6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z', lock: 'M5.5 10.5h13V20h-13zM8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3M12 14v2.5', wallet: 'M4 6.5h14V9M4 6.5V19h16V9H5.5A1.5 1.5 0 0 1 4 7.5M16 14h.01',
  chat: 'M4 5h16v11.5h-8.5L7 20.5v-4H4zM8 9.5h8M8 12.5h5', health: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z', smile: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM8 14c1.8 2.7 6.2 2.7 8 0M9 9.5h.01M15 9.5h.01',
  scale: 'M12 4v16M7 20h10M5 7h14M5 7l-2.5 6.5h5zM19 7l-2.5 6.5h5z', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7',
};
export const iconNames = Object.keys(icons);

const iconHints = [
  [/tooth|dental|smile|whiten|brace|family|kid|child/i, 'smile'], [/health|medic|clinic|care|doctor|implant|therapy/i, 'health'],
  [/coffee|tea|caf|drink|latte/i, 'cup'], [/food|menu|meal|dish|cater|kitchen|dining|breakfast|lunch|dinner/i, 'food'],
  [/deliver|shipping|pickup|transport|logistic/i, 'truck'], [/secur|safe|insur|protect|guarantee|trust/i, 'shield'],
  [/hour|fast|quick|time|emergenc|24/i, 'clock'], [/book|appoint|schedule|event|visit/i, 'calendar'],
  [/phone|call|whatsapp/i, 'phone'], [/mail/i, 'mail'], [/address|location|find us|where|local/i, 'pin'],
  [/pay|price|cost|budget|bank|finance|loan|account/i, 'wallet'], [/shop|store|order|product|collection/i, 'bag'],
  [/learn|course|train|lesson|class|teach|school/i, 'school'], [/code|software|develop|app|api|web/i, 'code'],
  [/report|analy|data|growth|track|market/i, 'chart'], [/repair|install|maint|build|construct|plumb|engine/i, 'tools'],
  [/home|house|room|interior|propert|estate/i, 'home'], [/office|commercial|business|corporate/i, 'building'],
  [/photo|video|film|portrait/i, 'camera'], [/design|brand|art|identity|colou?r|paint/i, 'palette'], [/music|sound|audio/i, 'music'],
  [/team|people|communit|support|staff|consult/i, 'users'], [/travel|flight|tour|trip/i, 'plane'], [/car|auto|vehicle|drive/i, 'car'],
  [/gym|fit|strength|workout|muscle/i, 'fitness'], [/hair|cut|barber|salon|beard/i, 'scissors'], [/organic|eco|green|garden|natur|plant|farm/i, 'leaf'],
  [/legal|law|court/i, 'scale'], [/solar|energy|power|electric/i, 'sun'], [/chat|talk|contact|question/i, 'chat'], [/quality|best|premium/i, 'star'],
];
const spareIcons = ['spark', 'star', 'check', 'heart', 'bolt', 'globe'];

function pickIcon(name, words = '', index = 0) {
  if (Object.hasOwn(icons, name ?? '')) return name;
  return iconHints.find(([pattern]) => pattern.test(name || '') || pattern.test(words))?.[1] ?? spareIcons[index % spareIcons.length];
}

function iconSvg(name) {
  return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[name] + '"/></svg>';
}

function sequence(text) {
  let state = 2166136261;
  for (const character of text) state = Math.imul(state ^ character.codePointAt(0), 16777619);
  return limit => {
    state = Math.imul(state ^ (state >>> 15), 2246822519) + 1640531527 | 0;
    return ((state ^ (state >>> 13)) >>> 0) % limit;
  };
}

// Geometric artwork stands in for photography, so a page needs no external files.
function mosaic(name, seed) {
  const next = sequence(seed);
  const size = 120;
  const fills = [['f-tint', 'f-accent'], ['f-accent', 'f-glow'], ['f-deep', 'f-glow'], ['f-glow', 'f-deep'], ['f-tint', 'f-glow'], ['f-deep', 'f-accent']];
  const parts = [];
  const large = [[1, 1], [0, 1], [1, 0]][next(3)];
  let previous = -1;
  for (let row = 0; row < 4; row++) for (let column = 0; column < 4; column++) {
    if (column >= large[0] && column < large[0] + 2 && row >= large[1] && row < large[1] + 2) continue;
    let color = next(fills.length);
    if (color === previous) color = (color + 1) % fills.length;
    previous = color;
    const [back, front] = fills[color];
    const shape = [
      'M0 0H120A120 120 0 0 1 0 120z', 'M120 120H0A120 120 0 0 1 120 0z', 'M0 60A60 60 0 0 1 120 60z M0 120A60 60 0 0 1 120 120z',
      'M60 18a42 42 0 1 0 0 84 42 42 0 0 0 0-84z', 'M0 0L120 120H0z', 'M0 0H120V24H0zM0 48H120V72H0zM0 96H120V120H0z', 'M60 0A60 60 0 0 1 60 120z M0 0A60 60 0 0 1 0 120z',
    ][next(7)];
    parts.push('<g transform="translate(' + column * size + ' ' + row * size + ')"><path class="' + back + '" d="M-.5-.5H120.5V120.5H-.5z"/><path class="' + front + '" d="' + shape + '"/></g>');
  }
  parts.push('<g transform="translate(' + large[0] * size + ' ' + large[1] * size + ')"><path class="f-accent" d="M-.5-.5H240.5V240.5H-.5z"/><circle class="f-page" cx="120" cy="120" r="88"/>' +
    '<g class="drawn" transform="translate(63 63) scale(4.75)"><path d="' + icons[name] + '"/></g></g>');
  return '<svg class="art" viewBox="0 0 480 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + parts.join('') + '</svg>';
}

function tile(name, seed) {
  const next = sequence(seed);
  const [back, one, two] = [['f-accent', 'f-glow', 'f-deep'], ['f-deep', 'f-accent', 'f-glow'], ['f-glow', 'f-tint', 'f-accent']][next(3)];
  const x = 60 + next(5) * 50;
  const shapes = [
    '<circle class="' + one + '" cx="' + x + '" cy="250" r="150"/><circle class="' + two + '" cx="' + (x + 170) + '" cy="60" r="72"/>',
    '<path class="' + one + '" d="M0 170C90 110 170 220 260 160S370 130 400 150V260H0z"/><path class="' + two + '" d="M0 215C100 175 190 250 290 205S380 190 400 195V260H0z"/>',
    '<path class="' + one + '" d="M0 260V130A130 130 0 0 1 130 260z"/><path class="' + two + '" d="M400 0V150A150 150 0 0 1 250 0z"/>',
  ][next(3)];
  return '<svg class="art" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path class="' + back + '" d="M0 0H400V260H0z"/>' + shapes +
    '<circle class="f-page" cx="200" cy="130" r="58"/><g class="drawn" transform="translate(166 96) scale(2.833)"><path d="' + icons[name] + '"/></g></svg>';
}

const ripples = (name = '') => '<svg class="ripples" viewBox="0 0 800 800" aria-hidden="true">' +
  [110, 190, 270, 350, 430, 510].map(radius => '<circle cx="400" cy="400" r="' + radius + '"/>').join('') +
  (name && '<g class="drawn" transform="translate(340 340) scale(5)"><path d="' + icons[name] + '"/></g>') + '</svg>';

const paletteVars = ['page', 'panel', 'tint', 'ink', 'muted', 'line', 'accent', 'on-accent', 'deep', 'on-deep', 'deep-muted', 'glow'];
const paletteRule = (selector, name) => selector + ' { ' + palettes[name].map((color, index) => '--' + paletteVars[index] + ': ' + color).join('; ') + '; }';
const styles = [
  '* { box-sizing: border-box; }',
  'html { scroll-behavior: smooth; -webkit-text-size-adjust: 100%; }',
  'body { --sans: "Avenir Next", "Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif; --serif: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; --heading: var(--sans); --weight: 700; --track: -.03em; --radius: 16px; --button: 10px; --gap: clamp(52px, 7.5vw, 96px); margin: 0; background: var(--page); color: var(--ink); font: 400 16px/1.65 var(--sans); }',
  '.s-elegant { --heading: var(--serif); --weight: 500; --track: -.015em; --radius: 3px; --button: 2px; }',
  '.s-bold { --weight: 850; --track: -.045em; --radius: 8px; --button: 999px; }',
  '.s-warm { --heading: var(--serif); --weight: 650; --track: -.02em; --radius: 26px; --button: 999px; }',
  '.s-minimal { --weight: 600; --track: -.03em; --radius: 6px; --button: 6px; }',
  'h1, h2, h3, p, ul, ol, dl, dd, blockquote, figure { margin: 0; padding: 0; }',
  'ul, ol { list-style: none; }',
  'h1, h2, h3, p, a, dt, dd, summary { overflow-wrap: anywhere; }',
  'h1, h2 { font-family: var(--heading); font-weight: var(--weight); letter-spacing: var(--track); text-wrap: balance; }',
  'h1 { font-size: clamp(38px, 6.4vw, 70px); line-height: 1.04; }',
  'h2 { font-size: clamp(28px, 4.2vw, 44px); line-height: 1.12; }',
  'h3 { font-size: 1.12rem; font-weight: 650; line-height: 1.35; }',
  'a { color: inherit; }',
  'a:focus-visible, summary:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }',
  '.wrap { width: min(calc(100% - 40px), 1120px); margin-inline: auto; }',
  '.icon { display: block; width: 1.5em; height: 1.5em; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }',
  '.site-header { position: sticky; top: 0; z-index: 2; border-bottom: 1px solid var(--line); background: var(--page); }',
  '.site-header .wrap { display: flex; align-items: center; gap: 24px; min-height: 70px; }',
  '.brand { display: flex; align-items: center; gap: 11px; min-width: 0; margin-right: auto; font-family: var(--heading); font-size: 1.2rem; font-weight: 700; letter-spacing: -.02em; line-height: 1.2; text-decoration: none; }',
  '.brand-mark { display: grid; place-items: center; flex: 0 0 auto; width: 36px; height: 36px; border-radius: min(var(--radius), 11px); background: var(--accent); color: var(--on-accent); font-size: 14px; }',
  '.site-nav { display: flex; gap: 24px; color: var(--muted); font-size: .92rem; }',
  '.site-nav a { text-decoration: none; white-space: nowrap; }',
  '.site-nav a:hover { color: var(--accent); }',
  '.button { display: inline-flex; align-items: center; justify-content: center; min-height: 50px; padding: 11px 24px; border: 1px solid var(--accent); border-radius: var(--button); background: var(--accent); color: var(--on-accent); font-weight: 650; line-height: 1.25; text-align: center; text-decoration: none; transition: transform .16s, box-shadow .16s; }',
  '.button:hover { transform: translateY(-2px); box-shadow: 0 12px 24px -14px var(--accent); }',
  '.button.small { min-height: 40px; padding: 7px 17px; font-size: .9rem; white-space: nowrap; }',
  '.button.plain { border-color: var(--muted); background: transparent; color: var(--ink); }',
  '.eyebrow { display: inline-block; margin-bottom: 18px; color: var(--accent); font-size: .8rem; font-weight: 700; letter-spacing: .1em; line-height: 1.4; text-transform: uppercase; }',
  '.hero { position: relative; overflow: hidden; padding-block: clamp(44px, 7vw, 92px); background: var(--tint); }',
  '.hero .wrap { position: relative; display: grid; align-items: center; gap: clamp(32px, 5vw, 72px); }',
  '.hero.split .wrap { grid-template-columns: minmax(0, 1.12fr) minmax(0, .88fr); }',
  '.lead { max-width: 56ch; margin-top: 20px; color: var(--muted); font-size: clamp(1.05rem, 1.7vw, 1.22rem); line-height: 1.6; }',
  '.actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 30px; }',
  '.ticks { display: flex; flex-wrap: wrap; gap: 10px 22px; margin-top: 28px; color: var(--muted); font-size: .92rem; }',
  '.ticks li, .points li { display: flex; align-items: flex-start; gap: 9px; }',
  '.ticks .icon, .points .icon { flex: 0 0 auto; width: 1.35em; height: 1.35em; margin-top: .14em; color: var(--accent); stroke-width: 2.4; }',
  '.frame { overflow: hidden; border-radius: var(--radius); }',
  '.hero .frame { aspect-ratio: 1; box-shadow: 0 34px 60px -38px var(--deep); }',
  '.art { display: block; width: 100%; height: 100%; object-fit: cover; }',
  '.f-page { fill: var(--page); } .f-tint { fill: var(--tint); } .f-accent { fill: var(--accent); } .f-glow { fill: var(--glow); } .f-deep { fill: var(--deep); }',
  '.drawn { fill: none; stroke: var(--accent); stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }',
  '.ripples { position: absolute; top: 50%; left: 50%; width: 1100px; max-width: none; overflow: visible; transform: translate(-50%, -50%); fill: none; stroke: var(--accent); stroke-opacity: .16; stroke-width: 1.5; }',
  '.hero.center { padding-block: clamp(64px, 10vw, 136px); text-align: center; }',
  '.hero.center .wrap { justify-items: center; }',
  '.hero.center h1 { max-width: 18ch; margin-inline: auto; }',
  '.hero.center .lead { margin-inline: auto; }',
  '.hero.center :is(.actions, .ticks) { justify-content: center; }',
  '.hero.cover, .cta-band { background: var(--deep); color: var(--on-deep); }',
  '.hero.cover { padding-block: clamp(76px, 12vw, 164px); }',
  '.hero.cover h1 { max-width: 17ch; }',
  '.hero.cover :is(.lead, .ticks), .cta-band p { color: var(--deep-muted); }',
  '.hero.cover :is(.eyebrow, .ticks .icon) { color: var(--glow); }',
  '.hero.cover .ripples { left: 80%; width: 940px; stroke: var(--glow); stroke-opacity: .28; } .hero.cover .drawn { stroke: var(--glow); }',
  '.backdrop { position: absolute; inset: 0; } .backdrop::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, var(--deep) 32%, transparent 145%); }',
  '.hero.center .frame { width: 100%; margin-top: clamp(8px, 2vw, 20px); aspect-ratio: 2 / 1; }',
  ':is(.hero.cover, .cta-band) .button { border-color: var(--on-deep); background: var(--on-deep); color: var(--deep); }',
  '.hero.cover .button.plain { background: transparent; color: var(--on-deep); }',
  '.section { padding-block: var(--gap); scroll-margin-top: 60px; }',
  '.section.tinted { background: var(--tint); }',
  '.section-head { max-width: 650px; margin-bottom: clamp(28px, 4.5vw, 52px); }',
  '.section-head p { margin-top: 14px; color: var(--muted); font-size: 1.08rem; }',
  '.grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }',
  '.grid.n1 { grid-template-columns: minmax(0, 1fr); }',
  '.grid.n2, .grid.n4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }',
  '.grid.n5 { grid-template-columns: repeat(6, minmax(0, 1fr)); }',
  '.grid.n5 > * { grid-column: span 2; } .grid.n5 > :nth-child(-n+2) { grid-column: span 3; }',
  '.card { padding: clamp(22px, 2.7vw, 32px); border: 1px solid var(--line); border-radius: var(--radius); background: var(--panel); transition: transform .18s, box-shadow .18s; }',
  '.card:hover { transform: translateY(-3px); box-shadow: 0 24px 40px -32px var(--deep); }',
  '.card p, .lines p, .steps p { margin-top: 8px; color: var(--muted); }',
  '.badge { display: grid; place-items: center; width: 48px; height: 48px; margin-bottom: 20px; border-radius: min(var(--radius), 14px); background: var(--tint); color: var(--accent); font-size: 16px; }',
  '.s-minimal .card { padding-inline: 0; border-width: 1px 0 0; border-radius: 0; background: transparent; }',
  '.s-minimal .card:hover { transform: none; box-shadow: none; }',
  '.aside { display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1.2fr); gap: clamp(28px, 6vw, 84px); }',
  '.aside .section-head { margin: 0; }',
  '.lines > li { display: flex; align-items: flex-start; gap: 18px; padding-block: 22px; border-top: 1px solid var(--line); }',
  '.lines > li:first-child { padding-top: 0; border: 0; }',
  '.lines .badge { flex: 0 0 auto; margin: 0; } .tinted .lines .badge { background: var(--panel); }',
  '.about { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: clamp(30px, 6vw, 80px); }',
  '.about .frame { aspect-ratio: 5 / 4; }',
  '.about.flip .frame { order: -1; }',
  '.about p { margin-top: 18px; color: var(--muted); font-size: 1.06rem; }',
  '.points { display: grid; gap: 12px; margin-top: 24px; }',
  '.steps { counter-reset: step; row-gap: 38px; }',
  '.steps li { counter-increment: step; padding-top: 22px; border-top: 2px solid var(--accent); }',
  '.steps li::before { content: "0" counter(step); display: block; margin-bottom: 14px; color: var(--accent); font-family: var(--heading); font-size: 1.9rem; font-weight: var(--weight); line-height: 1; }',
  '.menu { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: clamp(28px, 6vw, 72px); }',
  '.menu li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 3px 18px; padding-block: 20px; border-bottom: 1px solid var(--line); }',
  '.menu p { grid-column: 1; color: var(--muted); }',
  '.price { max-width: 14ch; color: var(--accent); font-weight: 700; font-variant-numeric: tabular-nums; text-align: end; }',
  '.plan { display: flex; flex-direction: column; }',
  '.plan .amount { margin: 12px 0 2px; color: var(--ink); font-family: var(--heading); font-size: 2.1rem; font-weight: var(--weight); letter-spacing: var(--track); line-height: 1.15; }',
  '.plan .points { margin: 20px 0 26px; font-size: .95rem; } .plan .button { margin-top: auto; }',
  '.gallery .frame { aspect-ratio: 4 / 3; } .gallery figcaption { margin-top: 14px; font-weight: 650; }',
  '.gallery figcaption span { display: block; color: var(--muted); font-size: .94rem; font-weight: 400; }',
  '.quote p { color: var(--ink); font-family: var(--heading); font-size: 1.18rem; line-height: 1.5; } .quote footer { margin-top: 18px; color: var(--muted); font-size: .92rem; }',
  '.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 1fr)); gap: 28px; }',
  '.stats dt { color: var(--muted); } .stats div { display: flex; flex-direction: column-reverse; justify-content: flex-end; }',
  '.stats dd { color: var(--accent); font-family: var(--heading); font-size: clamp(34px, 5vw, 54px); font-weight: var(--weight); letter-spacing: var(--track); line-height: 1.15; }',
  '.faq { border-top: 1px solid var(--line); }',
  '.faq details { border-bottom: 1px solid var(--line); }',
  '.faq summary { padding-block: 20px; font-size: 1.08rem; font-weight: 650; cursor: pointer; }',
  '.faq p { padding-bottom: 22px; color: var(--muted); }',
  '.chart-list { display: grid; gap: 14px; max-width: 800px; }',
  '.chart-list li { display: grid; grid-template-columns: minmax(0, 1fr) minmax(60px, 2fr) auto; gap: 16px; align-items: center; }',
  'meter { width: 100%; height: 16px; accent-color: var(--accent); }',
  'meter::-webkit-meter-optimum-value { background: var(--accent); } meter::-moz-meter-bar { background: var(--accent); }',
  '.chart-value { font-weight: 650; text-align: end; font-variant-numeric: tabular-nums; }',
  '.contact { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); gap: 20px; }',
  '.contact dt { color: var(--muted); font-size: .92rem; } .contact dd { margin-top: 3px; font-size: 1.06rem; font-weight: 650; }',
  '.cta-band { position: relative; overflow: hidden; padding-block: clamp(60px, 9vw, 104px); text-align: center; }',
  '.cta-band .wrap { position: relative; } .cta-band h2 { max-width: 22ch; margin-inline: auto; } .cta-band p { max-width: 54ch; margin: 16px auto 0; font-size: 1.08rem; }',
  '.cta-band .button { margin-top: 28px; } .cta-band .ripples { stroke: var(--glow); stroke-opacity: .2; }',
  '.site-footer { padding-block: 34px; border-top: 1px solid var(--line); color: var(--muted); font-size: .92rem; }',
  '.site-footer .wrap { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 28px; } .site-footer .brand { margin: 0; color: var(--ink); }',
  '.page-top { padding-block: clamp(40px, 6vw, 76px); background: var(--tint); }',
  '.page-top h1 { font-size: clamp(34px, 5vw, 56px); } .page-top .lead { margin-top: 14px; }',
  '.site-nav a[aria-current] { color: var(--accent); font-weight: 650; }',
  '.more { display: inline-block; margin-top: 30px; color: var(--accent); font-weight: 650; text-underline-offset: 4px; }',
  '.menu-toggle { display: none; position: relative; } .menu-toggle summary { padding: 8px 14px; border: 1px solid var(--line); border-radius: var(--button); font-size: .9rem; font-weight: 650; cursor: pointer; list-style: none; } .menu-toggle summary::-webkit-details-marker { display: none; }',
  '.menu-toggle nav { position: absolute; top: calc(100% + 10px); right: 0; display: grid; min-width: 210px; padding: 8px; border: 1px solid var(--line); border-radius: min(var(--radius), 14px); background: var(--panel); box-shadow: 0 24px 40px -24px var(--deep); } .menu-toggle nav a { padding: 10px 12px; text-decoration: none; } .menu-toggle nav a[aria-current] { color: var(--accent); font-weight: 650; }',
  '.site-footer nav { display: flex; flex-wrap: wrap; gap: 8px 20px; } .site-footer nav a { text-decoration: none; } .site-footer nav a:hover { color: var(--accent); }',
  'img { max-width: 100%; }',
  '@media (max-width: 860px) { .grid, .grid.n5 { grid-template-columns: repeat(2, minmax(0, 1fr)); } .grid.n5 > *, .grid.n5 > :nth-child(-n+2) { grid-column: auto; } :is(.grid.n3, .grid.n5) > :last-child { grid-column: 1 / -1; } .aside { grid-template-columns: minmax(0, 1fr); } .grid.steps.n3 { grid-template-columns: repeat(3, minmax(0, 1fr)); } .grid.steps.n3 > :last-child { grid-column: auto; } .site-nav { display: none; } .menu-toggle { display: block; } }',
  '@media (max-width: 620px) { .site-header .button { display: none; } .hero.split .wrap, .about, .menu, .grid, .grid.steps.n3, .grid.n2, .grid.n4, .grid.n5 { grid-template-columns: minmax(0, 1fr); } .hero .frame, .hero.center .frame { aspect-ratio: 4 / 3; } .backdrop::after { background: var(--deep); opacity: .8; } .about.flip .frame { order: 0; } .hero .button { width: 100%; } .chart-list li { grid-template-columns: minmax(0, 1fr) auto; } .chart-list meter { grid-column: 1 / -1; grid-row: 2; } }',
  '@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } .button, .card { transition: none; } }',
];

function clean(value, limit) {
  if (typeof value === 'number' && Number.isFinite(value)) value = String(value);
  if (typeof value !== 'string') return '';
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= limit) return text;
  return text.slice(0, limit).replace(/\s+\S*$/, '').replace(/[\s,;:.–-]+$/, '') + '…';
}

const list = value => Array.isArray(value) ? value : [];
const choice = (value, options, fallback) => {
  const name = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return options.includes(name) ? name : fallback;
};
const kinds = {
  features: { limit: 6, nav: 'Services', item: ([title, text, icon]) => Object.hasOwn(icons, String(title).toLowerCase()) && text && !icon
    // Models sometimes put the icon first and leave out the name.
    ? [clean(text, 70), '', String(title).toLowerCase()] : [clean(title, 70), clean(text, 220), clean(icon, 20).toLowerCase()] },
  steps: { limit: 6, nav: 'How it works', item: ([title, text]) => [clean(title, 70), clean(text, 220)] },
  prices: { limit: 10, nav: 'Prices', item: ([title, text, price]) => [clean(title, 70), clean(text, 180), clean(price, 30)] },
  plans: { limit: 3, nav: 'Plans', item: ([title, price, text, points]) => [clean(title, 50), clean(price, 30), clean(text, 160), list(points).map(point => clean(point, 80)).filter(Boolean).slice(0, 6)] },
  gallery: { limit: 6, nav: 'Work', item: ([title, text, icon, photo]) => {
    // Models sometimes leave out the icon, which puts the photo description in its place.
    const shifted = !photo && /\S+\s+\S+\s+\S+/.test(icon ?? '');
    const description = clean(shifted ? icon : photo, 240);
    return [clean(title, 70), clean(text, 120), shifted ? '' : clean(icon, 20).toLowerCase(), ...(description ? [description] : [])];
  } },
  quotes: { limit: 3, nav: 'Reviews', item: ([text, name]) => [clean(text, 300), clean(name, 80)] },
  stats: { limit: 4, nav: 'Results', item: ([value, label]) => [clean(value, 16), clean(label, 60)] },
  faq: { limit: 6, nav: 'Questions', item: ([question, answer]) => [clean(question, 140), clean(answer, 400)] },
  chart: { limit: 8, nav: 'Data', item: ([label, value]) => [clean(label, 80), value] },
  contact: { limit: 6, nav: 'Contact', item: ([label, value]) => [clean(label, 40), clean(value, 120)] },
  values: { limit: 6, nav: 'Values', item: ([title, text, icon]) => [clean(title, 70), clean(text, 220), clean(icon, 20).toLowerCase()] },
  about: { nav: 'About' }, cta: { nav: 'Get started' },
};

function normalizeSection(raw) {
  const type = choice(raw?.type, Object.keys(kinds), null);
  if (!type) return null;
  const section = { type };
  for (const [field, limit] of [['title', 90], ['text', type === 'about' ? 600 : 240], ['nav', 18], ['button', 32], ['icon', 20], ...(type === 'about' ? [['photo', 240]] : [])]) {
    const value = clean(raw[field], limit);
    if (value) section[field] = field === 'icon' ? value.toLowerCase() : value;
  }
  if (type === 'about') section.points = list(raw.points).map(point => clean(point, 100)).filter(Boolean).slice(0, 5);
  const kind = kinds[type];
  if (!kind.item) return section.title ? section : null;
  section.items = list(raw.items).filter(Array.isArray).map(kind.item).filter(([first, second]) => first &&
    (type !== 'chart' || Number.isFinite(second) && second >= 0 && second <= 1e12) &&
    (!['faq', 'contact', 'stats'].includes(type) || second)).slice(0, kind.limit);
  return section.items.length ? section : null;
}

// Build makes static pages. These requests need accounts, stored data or a payment service behind the site.
export function needsBackend(text) {
  return /\b(?:log-?\s?in|sign-?\s?(?:in|up)|user accounts?|customer accounts?|members? (?:area|portal)|authentication|passwords?|back-?end|database|dashboard|admin|check-?out|shopping cart|(?:online|card) payments?|pay online|paystack|flutterwave|stripe|online (?:booking|ordering|orders?)|book online|order online|live chat)\b/i.test(text);
}

const pictureName = /^(?:hero|about|work-[1-6])$/;
const pictureId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

// The photos a page asks for. Names match the image files in an exported site.
export function pagePhotos(raw) {
  const page = normalizePage(raw);
  if (!page) return [];
  const about = page.sections.find(section => section.type === 'about');
  const gallery = page.sections.find(section => section.type === 'gallery');
  return [
    { name: 'hero', text: page.photo, size: page.layout === 'split' ? '1024*1024' : '1280*720' },
    { name: 'about', text: about?.photo, size: '1024*768' },
    // Models often skip the gallery descriptions. The title and detail say enough, unless the page has no photos at all.
    ...(gallery?.items ?? []).map(([title, copy, , description], index) => ({
      name: 'work-' + (index + 1), text: description || page.photo && [title, copy].filter(Boolean).join(', '), size: '1024*768',
    })),
  ].filter(photo => photo.text);
}

// Accepts the current shape or a page saved before sections existed. Returns null when there is nothing to show.
export function normalizePage(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const title = clean(raw.title, 80);
  if (!title) return null;
  if (!Array.isArray(raw.sections)) {
    if (!Array.isArray(raw.rows)) return null;
    const theme = choice(raw.theme, ['editorial', 'professional', 'minimal'], 'editorial');
    const rows = raw.rows.filter(Array.isArray);
    return normalizePage({
      title, tagline: raw.category || raw.side, headline: raw.headline || raw.title, text: raw.description,
      style: { editorial: 'elegant', professional: 'modern', minimal: 'minimal' }[theme],
      color: { editorial: 'green', professional: 'blue', minimal: 'slate' }[theme], layout: 'split',
      sections: [
        { type: rows.some(row => row[2]) ? 'prices' : 'features', title: raw.sectionTitle || 'What we offer', nav: 'Details', items: rows },
        { type: 'chart', title: raw.chartTitle || 'Data overview', items: raw.bars },
        { type: 'cta', title: raw.note },
      ],
    });
  }
  const page = {
    title, style: choice(raw.style, pageStyles, 'modern'), color: choice(raw.color, Object.keys(palettes), 'blue'),
    layout: choice(raw.layout, pageLayouts, 'split'), headline: clean(raw.headline, 110) || title,
    sections: raw.sections.map(normalizeSection).filter(Boolean).slice(0, 9),
  };
  for (const [field, limit] of [['tagline', 60], ['text', 300], ['button', 32], ['button2', 32], ['icon', 20], ['photo', 240]]) {
    const value = clean(raw[field], limit);
    if (value) page[field] = field === 'icon' ? value.toLowerCase() : value;
  }
  if (choice(raw.pages, ['one'], '')) page.pages = 'one';
  page.points = list(raw.points).map(point => clean(point, 60)).filter(Boolean).slice(0, 3);
  const next = list(raw.next).filter(Array.isArray).map(([label, question, details]) => [clean(label, 70).replace(/[.?!:]+$/, ''), clean(question, 160), ...(details ? [clean(details, 300)] : [])])
    .filter(([label, question]) => label && question && !needsBackend(label)).slice(0, 3);
  if (next.length) page.next = next;
  if (raw.pictures && typeof raw.pictures === 'object') {
    const saved = Object.entries(raw.pictures).filter(([name, id]) => pictureName.test(name) && pictureId.test(id));
    if (saved.length) page.pictures = Object.fromEntries(saved);
  }
  return page.sections.length || page.text ? page : null;
}

const splitList = value => value.split(/\s*[;•]\s*/).filter(Boolean);

// The model writes a short outline: a "# type" line, "key: value" lines, then "- a | b | c" items.
// Each line stands alone, so a slip or a reply that is cut off costs one line instead of the page.
function parseBlocks(text) {
  const blocks = [];
  let block = null;
  for (const line of text.split(/\r?\n/)) {
    const heading = /^\s*#{1,4}\s*\**([a-z]+)\b/i.exec(line);
    if (heading) {
      block = { type: heading[1].toLowerCase(), items: [] };
      blocks.push(block);
      continue;
    }
    if (!block) continue;
    const item = /^\s*(?:[-*•]|\d+[.)])\s+(.+)$/.exec(line);
    const field = /^\s*\**([a-z]+2?)\**\s*:\**\s*(.+)$/i.exec(line);
    if (item) block.items.push(item[1].split('|').map(part => part.replace(/\*\*/g, '').trim()));
    else if (field && field[1].toLowerCase() !== 'items') block[field[1].toLowerCase()] = field[2].replace(/\*\*/g, '').trim();
  }
  for (const entry of blocks) {
    const points = typeof entry.points === 'string' ? entry.points.split(/\s*[|;•]\s*/).filter(Boolean) : [];
    entry.points = points.length ? points : entry.items.map(([point]) => point);
    if (entry.type === 'plans') entry.items = entry.items.map(([title, price, copy, included = '']) => [title, price, copy, splitList(included)]);
    if (entry.type === 'chart') entry.items = entry.items.map(([label, value = '']) => [label, value === '' ? NaN : Number(value.replace(/[,%\s]/g, ''))]);
  }
  return blocks;
}

function parseOutline(text) {
  const [site, ...sections] = parseBlocks(text);
  return site?.type === 'site' ? { ...site, sections } : null;
}

export function parsePage(text) {
  if (typeof text !== 'string') return null;
  const outline = parseOutline(text);
  if (outline) return normalizePage({ ...outline, next: outline.sections.find(section => section.type === 'next')?.items });
  try { return normalizePage(JSON.parse(text.replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi, ''))); } catch { return null; }
}

export function pageOutline(raw) {
  const page = normalizePage(raw);
  if (!page) return '';
  return outlineBlocks([{ type: 'site', ...page }, ...page.sections]);
}

function outlineBlocks(blocks) {
  const cell = value => String(value).replace(/\|/g, '/');
  return blocks.map(({ type, items = [], points = [], sections, pictures, next, ...fields }) => [
    '# ' + type, ...Object.entries(fields).map(([key, value]) => key + ': ' + value),
    ...(points.length ? ['points: ' + points.map(cell).join(' | ')] : []),
    ...items.map(item => '- ' + item.map(value => cell(Array.isArray(value) ? value.join('; ') : value)).join(' | ')),
  ].join('\n')).join('\n\n');
}

// The parts of a page the owner can select in the preview. Section -1 is the top of the site: its name, headline and look.
export const editPieces = ['photo', 'heading', 'button', 'icon', 'text'];
export const editTypes = ['site', ...Object.keys(kinds)];

// Reads a mark from the preview, such as "3.1" for the second item of the fourth section.
export function partFromMark(raw, mark, piece) {
  const [section, item] = mark.split('.').map(Number);
  const type = section < 0 ? 'site' : normalizePage(raw)?.sections[section]?.type;
  if (!type) return null;
  const part = { section, type, ...(item !== undefined && { item }), ...(piece && { piece }) };
  return { ...part, label: clean(partLabel(raw, part), 80) };
}

// Finds the selected part again. A later change can move a section, so its type must still match.
export function findPart(raw, edit) {
  const page = normalizePage(raw);
  if (!page || !edit) return null;
  if (edit.type === 'site') return { page, index: -1, block: { type: 'site', ...page } };
  const index = page.sections[edit.section]?.type === edit.type ? edit.section : page.sections.findIndex(section => section.type === edit.type);
  return index < 0 ? null : { page, index, block: page.sections[index], item: page.sections[index].items?.[edit.item] };
}

export function partLabel(raw, edit) {
  const part = findPart(raw, edit);
  if (!part) return '';
  const { block, item } = part;
  const name = part.index < 0 ? 'Top of the site' : block.nav || kinds[block.type].nav;
  const short = value => String(value).length > 44 ? String(value).slice(0, 43).trimEnd() + '…' : String(value);
  return [name, item && short(item[0]), edit.piece].filter(Boolean).join(' › ');
}

export function partOutline(raw, edit) {
  const part = findPart(raw, edit);
  return part ? outlineBlocks([part.block]) : '';
}

// Puts the model's reply for one part into the saved page. Everything outside that part stays as it was.
export function applyEdit(raw, edit, text) {
  const part = findPart(raw, edit);
  if (!part || typeof text !== 'string') return null;
  const { page, index, block, item } = part;
  const blocks = parseBlocks(text);
  // A field the reply leaves out is kept. "none" removes it.
  const merge = (before, after, fields) => {
    const result = { ...before };
    for (const field of fields) if (typeof after[field] === 'string') {
      if (/^none\.?$/i.test(after[field])) delete result[field];
      else result[field] = after[field];
    }
    if (['about', 'site'].includes(after.type) && after.points?.length) result.points = /^none\.?$/i.test(after.points[0]) ? [] : after.points;
    return result;
  };
  const site = index < 0 && blocks.find(entry => entry.type === 'site');
  const next = !site ? page : merge(page, site, ['title', 'tagline', 'headline', 'text', 'button', 'button2', 'icon', 'photo', 'style', 'color', 'layout']);
  // An unknown style or color keeps the current one.
  for (const [field, options] of [['style', pageStyles], ['color', Object.keys(palettes)], ['layout', pageLayouts]]) next[field] = choice(next[field], options, page[field]);
  const sections = [...page.sections];
  const added = blocks.filter(entry => Object.hasOwn(kinds, entry.type) && entry.type !== block.type && !page.sections.some(section => section.type === entry.type));
  let removed = 0;
  if (index >= 0) {
    const reply = blocks.find(entry => entry.type === block.type);
    if (reply) {
      const changed = merge(block, reply, ['title', 'text', 'nav', 'button', 'icon', 'photo']);
      const items = reply.items ?? [];
      // Models sometimes return only the selected item.
      if (kinds[block.type].item && items.length) changed.items = item && items.length === 1 && block.items.length > 1
        ? block.items.map(entry => entry === item ? items[0] : entry) : items;
      sections[index] = changed;
    } else if (blocks.some(entry => entry.type === 'remove')) {
      sections.splice(index, 1);
      removed = 1;
    }
  }
  sections.splice(index + 1 - removed, 0, ...added);
  const { pictures, ...result } = normalizePage({ ...next, sections }) ?? {};
  const { pictures: before, ...current } = page;
  return result.title && JSON.stringify(result) !== JSON.stringify(current) ? result : null;
}

export function editSummary(raw, edit) {
  const [name] = partLabel(raw, edit).split(' › ');
  return 'I updated this part of your website: ' + (name || 'the selected part') + '. The other sections stayed the same.';
}

export function buildPage(prompt) {
  const name = prompt.match(/(?:called|named|titled)\s+["“']?([^\n"”'!?]{1,55})/i)?.[1].replace(/[.,;:]+$/, '').trim();
  if (/caf[eé]|coffee|restaurant|bakery/i.test(prompt)) return normalizePage({
    pages: /one[- ]page|single[- ]page|landing/i.test(prompt) ? 'one' : '', title: name || 'Northwind', tagline: 'Coastal café', style: 'warm', color: 'teal', layout: 'split', icon: 'cup',
    headline: 'Slow mornings by the water', text: 'A quiet room for a long breakfast. Twenty seats, a short menu, and light off the sea.',
    button: 'See the menu', button2: 'Plan a visit', points: ['Open from sunrise', 'Baked every morning', 'Dogs welcome'],
    sections: [
      { type: 'prices', nav: 'Menu', title: 'A short menu, made well', text: 'Everything is cooked to order, so there is no rush.', items: [
        ['Citrus oats', 'Yogurt, olive oil, winter fruit', '9'], ['Soft egg', 'Toast, herbs, a little chili', '12'],
        ['Pot of tea', 'For the table, refilled once', '6'], ['Morning bun', 'Cardamom, brown butter, sea salt', '5'],
      ] },
      { type: 'about', title: 'A room with a view', icon: 'sun', text: 'Large windows face the harbor, and the tables are far enough apart for a proper conversation. Bring a book, or watch the boats come in.',
        points: ['Window seats, first come', 'Local fish and dairy', 'Quiet until noon'] },
      { type: 'steps', nav: 'Visit', title: 'How to join us', items: [['Pick a morning', 'Weekdays are calm. Weekends fill up early.'], ['Book a table', 'Reserve before noon if you want the window.'], ['Stay a while', 'The second pot of tea is on us.']] },
      { type: 'cta', title: 'Save a seat by the window', text: 'Tables are held for fifteen minutes.', button: 'Book a table' },
    ],
  });
  const studio = /studio|portfolio|creative|design/i.test(prompt);
  return normalizePage(studio ? {
    pages: /one[- ]page|single[- ]page|landing/i.test(prompt) ? 'one' : '', title: name || 'Fieldwork', tagline: 'Independent design studio', style: 'bold', color: 'violet', layout: 'split', icon: 'palette',
    headline: 'Thoughtful design, made to last', text: 'A small studio for brands, websites, and printed things with a clear point of view.',
    button: 'View the work', button2: 'Start a project',
    sections: [
      { type: 'gallery', title: 'Selected work', items: [['Identity', 'Marks and systems', 'palette'], ['Digital', 'Websites and products', 'code'], ['Editorial', 'Books and print', 'book']] },
      { type: 'features', title: 'What we do', items: [['Brand identity', 'Words, marks, and systems that hold together.', 'palette'], ['Web design', 'Clear, fast sites that are easy to look after.', 'code'], ['Print', 'Ideas given a shape of their own.', 'book']] },
      { type: 'cta', title: 'Have something in mind?', text: 'Tell us what you are making and when you need it.', button: 'Start a project' },
    ],
  } : {
    title: name || 'Your new site', tagline: 'An introduction', style: 'modern', color: 'blue', layout: 'center', icon: 'spark',
    headline: 'A clear starting point for your idea', text: 'Tell people what you do, show them how it helps, and make the next step easy.', button: 'Learn more',
    sections: [
      { type: 'features', nav: 'Overview', title: 'What to include', items: [['Your story', 'Introduce the people or purpose behind the project.', 'users'], ['Your work', 'Share the services or ideas you want people to find.', 'star'], ['Your next step', 'Give readers a simple way to get in touch.', 'chat']] },
      { type: 'cta', title: 'Ready for your next prompt', text: 'Describe your business to replace this draft.' },
    ],
  });
}


const pageGroups = [
  ['services', ['features', 'steps', 'prices']], ['plans', ['plans']], ['work', ['gallery']],
  ['about', ['about', 'values', 'stats', 'quotes', 'chart']], ['contact', ['contact', 'faq']],
];
const homeTypes = ['features', 'prices', 'gallery', 'steps', 'stats', 'quotes', 'chart'];

function fileName(label, fallback, used) {
  const slug = label.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const name = slug && slug !== 'index' && slug !== 'home' ? slug : fallback;
  return used.has(name) ? fallback : name;
}

// Spreads the sections over pages. A short page or an explicit one-page request stays on a single page.
export function sitePages(raw) {
  const saved = normalizePage(raw) ?? buildPage('');
  // Each section remembers its place in the saved page, so the preview can say which part was selected.
  const page = { ...saved, sections: saved.sections.map((section, index) => ({ ...section, index })) };
  const cta = page.sections.find(section => section.type === 'cta') ?? { type: 'cta', title: page.tagline || page.title, text: page.text };
  const others = page.sections.filter(section => section.type !== 'cta');
  const groups = pageGroups.map(([name, types]) => [name, others.filter(section => types.includes(section.type))]).filter(([, sections]) => sections.length);
  if (page.pages === 'one' || others.length < 3 || groups.length < 2) return [{ name: 'index', label: 'Home', sections: [...others, cta] }];

  const used = new Set(['index']);
  const inner = groups.map(([name, sections]) => {
    const named = sections.find(section => section.type === 'features') ?? sections[0];
    const defaults = { services: named.nav || kinds[named.type].nav, plans: sections[0].nav || 'Plans', work: sections[0].nav || 'Work', about: 'About', contact: 'Contact' };
    const file = fileName(defaults[name], name, used);
    used.add(file);
    return { name: file, group: name, label: defaults[name], sections: name === 'contact' ? sections : [...sections, cta] };
  });
  if (!inner.some(entry => entry.group === 'contact')) inner.push({ name: 'contact', group: 'contact', label: 'Contact', sections: [] });
  const preview = others.filter(section => homeTypes.includes(section.type)).map(section => {
    const home = inner.find(entry => entry.sections.includes(section));
    const limit = section.type === 'prices' ? 4 : 3;
    return ['features', 'prices', 'gallery'].includes(section.type) && section.items.length > limit
      ? { ...section, items: section.items.slice(0, limit), more: home } : section;
  });
  // The home page shows a taste of the inner pages, so visitors have a reason to open them.
  const about = others.find(section => section.type === 'about');
  const home = [...preview.slice(0, 1), ...(about ? [{ ...about, points: [], more: inner.find(entry => entry.group === 'about') }] : []), ...preview.slice(1)];
  for (const entry of inner) if (entry.group === 'contact') Object.assign(entry, { title: cta.title, text: cta.text, index: cta.index });
  return [{ name: 'index', label: 'Home', sections: [...home, cta] }, ...inner];
}

function renderer(raw, embedded, photos) {
  const page = normalizePage(raw) ?? buildPage('');
  const pages = sitePages(page);
  const several = pages.length > 1;
  const contact = pages.find(entry => entry.group === 'contact');
  const text = escapeHtml;
  const lead = pickIcon(page.icon, [page.tagline, page.title, page.headline, page.text].join(' '));
  const images = new Map();
  // Exported pages load pictures from image files. The preview cannot load files, so it holds the same pictures in place.
  const photo = (name, description) => {
    const saved = photos[page.pictures?.[name]];
    if (!saved) return '';
    const path = 'images/' + name + '.' + saved.extension;
    if (!embedded) images.set(path, saved.bytes);
    return '<img class="art" src="' + escapeHtml(embedded ? saved.url : path) + '" alt="' + escapeHtml(description || '') + '">';
  };
  const picture = (name, art, description) => {
    const image = photo(name, description);
    if (image) return image;
    if (embedded) return art;
    const colors = palettes[page.color];
    const path = 'images/' + name + '.svg';
    if (!images.has(path)) images.set(path, art.replace('<svg class="art"', '<svg xmlns="http://www.w3.org/2000/svg"').replace(' aria-hidden="true"', '')
      .replace(/class="f-([a-z]+)"/g, (match, color) => 'fill="' + colors[paletteVars.indexOf(color)] + '"')
      .replace('class="drawn"', 'fill="none" stroke="' + colors[paletteVars.indexOf('accent')] + '" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"') + '\n');
    return '<img class="art" src="' + path + '" alt="">';
  };
  // A preview lives at about:srcdoc. A bare fragment there would load the workspace address and blank the page.
  const at = target => 'href="' + (embedded ? 'about:srcdoc' : '') + '#' + target + '"';
  const to = entry => embedded ? at('page-' + entry.name) : 'href="' + entry.name + '.html"';
  const mark = (index = -1, item) => embedded ? ' data-edit="' + index + (item === undefined ? '' : '.' + item) + '"' : '';
  const button = (attribute, label, kind = '') => '<a class="button' + kind + '" ' + attribute + '>' + text(label) + '</a>';

  function renderPage(entry) {
    const home = entry.name === 'index';
    const ids = new Set();
    const sections = entry.sections.map(section => {
      let id = (embedded && several ? entry.name + '-' : '') + section.type;
      for (let count = 2; ids.has(id); count++) id = (embedded && several ? entry.name + '-' : '') + section.type + '-' + count;
      ids.add(id);
      return { ...section, id };
    });
    const top = embedded && several ? 'page-' + entry.name : 'top';
    const closing = sections.find(section => section.type === 'contact') ?? sections.find(section => section.type === 'cta');
    const goal = several ? to(contact) : at(closing.id);
    const start = several ? to(pages[1]) : at(sections[0].id);
    // Sends a button to the page or section its label talks about.
    const destination = (label, fallback) => {
      const words = label.toLowerCase().match(/[\p{L}]{4,}/gu) ?? [];
      if (/\b(book|booking|contact|call|quote|talk|touch|reserve|appointment|agent|enquire|visit|join|trial|started|sign)\b/i.test(label)) return goal;
      const about = value => words.some(word => String(value).toLowerCase().includes(word.replace(/s$/, '')));
      const options = several ? pages.slice(1).map(other => [to(other), [other.label, ...other.sections.map(section => section.title)].join(' ')])
        : sections.filter(section => section.type !== 'cta').map(section => [at(section.id), (section.nav || kinds[section.type].nav) + ' ' + section.title]);
      return (options.find(([, text]) => about(text)) ?? [fallback])[0];
    };
    const link = (attribute, label, kind) => button(attribute, label, kind);
    // The sandboxed preview cannot open a dialer or mail app, so only the exported site links these.
    const reach = value => {
      const address = embedded ? '' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? 'mailto:' + value : /^\+?[\d\s().-]{7,20}$/.test(value) ? 'tel:' + value.replace(/[^\d+]/g, '') : '';
      return address ? '<a href="' + text(address) + '">' + text(value) + '</a>' : text(value);
    };
    const more = section => section.more ? '<a class="more" ' + to(section.more) + '>' + text(section.more.label) + ' &rarr;</a>' : '';
    const heading = section => section.title || section.text ? '<div class="section-head">' + (section.title ? '<h2>' + text(section.title) + '</h2>' : '') +
      (section.text ? '<p>' + text(section.text) + '</p>' : '') + '</div>' : '';
    const badge = (name, words, index) => '<span class="badge">' + iconSvg(pickIcon(name, words, index)) + '</span>';
    const ticks = (points, name) => points?.length ? '<ul class="' + name + '">' + points.map(point => '<li>' + iconSvg('check') + '<span>' + text(point) + '</span></li>').join('') + '</ul>' : '';
    const paragraph = value => value ? '<p>' + text(value) + '</p>' : '';
    const grid = (section, name, items) => '<ul class="grid n' + items.length + (name && ' ' + name) + '" role="list">' + items.join('') + '</ul>';

    let features = 0;
    let abouts = 0;
    const body = {
      features(section) {
        const compact = several && !home ? features++ % 2 === 0 && section.type === 'features' : features++ % 2 === 1;
        const items = section.items.map(([title, copy, icon], index) => (compact ? '<li' : '<li class="card"') + mark(section.index, index) + '>' + badge(icon, title + ' ' + copy, index) +
          '<div><h3>' + text(title) + '</h3>' + paragraph(copy) + '</div></li>');
        return compact ? '<div class="aside">' + '<div>' + heading(section) + more(section) + '</div><ul class="lines" role="list">' + items.join('') + '</ul></div>' : heading(section) + grid(section, '', items) + more(section);
      },
      about: section => '<div class="about' + (abouts++ % 2 ? '' : ' flip') + '"><div><h2>' + text(section.title) + '</h2>' + paragraph(section.text) + ticks(section.points, 'points') + more(section) +
        '</div><div class="frame">' + picture(section.type, tile(pickIcon(section.icon, section.title + ' ' + (section.text || '')), page.title + section.title), section.photo) + '</div></div>',
      steps: section => heading(section) + grid(section, 'steps', section.items.map(([title, copy], index) => '<li' + mark(section.index, index) + '><h3>' + text(title) + '</h3>' + paragraph(copy) + '</li>')),
      prices: section => heading(section) + '<ul class="menu" role="list">' + section.items.map(([title, copy, price], index) => '<li' + mark(section.index, index) + '><h3>' + text(title) + '</h3>' +
        (price ? '<span class="price">' + text(price) + '</span>' : '') + paragraph(copy) + '</li>').join('') + '</ul>' + more(section),
      plans: section => heading(section) + grid(section, '', section.items.map(([title, price, copy, points], index) => '<li class="card plan"' + mark(section.index, index) + '><h3>' + text(title) + '</h3>' +
        (price ? '<p class="amount">' + text(price) + '</p>' : '') + paragraph(copy) + ticks(points, 'points') + link(goal, section.button || page.button || 'Get started') + '</li>')),
      gallery: section => heading(section) + grid(section, 'gallery', section.items.map(([title, copy, icon, description], index) => '<li' + mark(section.index, index) + '><figure><div class="frame">' +
        picture('work-' + (index + 1), tile(pickIcon(icon, title + ' ' + copy, index), page.title + title + index), description) + '</div><figcaption>' + text(title) + (copy ? '<span>' + text(copy) + '</span>' : '') + '</figcaption></figure></li>')) + more(section),
      quotes: section => heading(section) + grid(section, '', section.items.map(([copy, name], index) => '<li class="card"' + mark(section.index, index) + '><blockquote class="quote"><p>' + text(copy) + '</p>' +
        (name ? '<footer>' + text(name) + '</footer>' : '') + '</blockquote></li>')),
      stats: section => heading(section) + '<dl class="stats">' + section.items.map(([value, label], index) => '<div' + mark(section.index, index) + '><dt>' + text(label) + '</dt><dd>' + text(value) + '</dd></div>').join('') + '</dl>',
      faq: section => '<div class="aside">' + heading(section) + '<div class="faq">' + section.items.map(([question, answer], index) => '<details' + mark(section.index, index) + '><summary>' + text(question) + '</summary>' + paragraph(answer) + '</details>').join('') + '</div></div>',
      chart(section) {
        const maximum = Math.max(1, ...section.items.map(([, value]) => value));
        return heading(section) + '<ul class="chart-list" aria-label="Bar chart" role="list">' + section.items.map(([label, value], index) => '<li' + mark(section.index, index) + '><span>' + text(label) +
          '</span><meter min="0" max="' + maximum + '" value="' + value + '" aria-hidden="true"></meter><span class="chart-value">' + value + '</span></li>').join('') + '</ul>';
      },
      contact: section => heading(section) + '<dl class="contact">' + section.items.map(([label, value], index) => '<div class="card"' + mark(section.index, index) + '>' + badge('', label, index) +
        '<dt>' + text(label) + '</dt><dd>' + reach(value) + '</dd></div>').join('') + '</dl>',
    };
    body.values = body.features;
    let plainSections = 0;
    const blocks = sections.map(section => {
      if (section.type === 'cta') return '    <section class="cta-band" id="' + section.id + '"' + mark(section.index) + '>' + ripples() + '<div class="wrap"><h2>' + text(section.title) + '</h2>' + paragraph(section.text) +
        (section.button ? link(several ? goal : at(top), section.button) : '') + '</div></section>';
      return '    <section class="section' + (plainSections++ % 2 ? ' tinted' : '') + '" id="' + section.id + '"' + mark(section.index) + '><div class="wrap">' + body[section.type](section) + '</div></section>';
    });
    const anchors = several ? pages.map(other => '<a ' + to(other) + (other === entry ? ' aria-current="page"' : '') + '>' + text(other.label) + '</a>').join('')
      : sections.filter(section => section.type !== 'cta').slice(0, 5).map(section => '<a ' + at(section.id) + '>' + text(section.nav || kinds[section.type].nav) + '</a>').join('');
    const brand = '<a class="brand" ' + (several ? to(pages[0]) : at(top)) + '><span class="brand-mark">' + iconSvg(lead) + '</span><span>' + text(page.title) + '</span></a>';
    const action = page.button || 'Learn more';
    const primary = destination(action, start);
    const second = page.button2 ? destination(page.button2, primary === goal ? start : goal) : '';
    const main = home && page.layout !== 'split' ? photo('hero', page.photo) : '';
    const intro = home ? [
      '    <section class="hero ' + page.layout + '"' + mark() + '>' + (page.layout === 'split' ? '' : page.layout === 'cover' && main ? '<div class="backdrop">' + main + '</div>' : ripples(page.layout === 'cover' ? lead : '')) + '<div class="wrap"><div>' +
        (page.tagline ? '<p class="eyebrow">' + text(page.tagline) + '</p>' : ''),
      '      <h1>' + text(page.headline) + '</h1>',
      (page.text ? '      <p class="lead">' + text(page.text) + '</p>' : '') + '<div class="actions">' + link(primary, action) +
        (second && second !== primary ? link(second, page.button2, ' plain') : '') + '</div>' + ticks(page.points, 'ticks') + '</div>' +
        (page.layout === 'split' ? '<div class="frame">' + picture('hero', mosaic(lead, page.title), page.photo) + '</div>' : page.layout === 'center' && main ? '<div class="frame">' + main + '</div>' : '') + '</div></section>',
    ] : ['    <section class="page-top"' + mark(entry.index ?? entry.sections[0]?.index) + '><div class="wrap"><p class="eyebrow">' + text(page.title) + '</p>',
      '      <h1>' + text(entry.title || entry.label) + '</h1>' + (entry.text ? '<p class="lead">' + text(entry.text) + '</p>' : '') + '</div></section>'];
    return [
      '  <header class="site-header"' + mark() + '><div class="wrap">' + brand + '<nav class="site-nav" aria-label="Main">' + anchors + '</nav>' +
        link(goal, primary === goal ? action : second === goal ? page.button2 : (closing?.button || contact?.label || 'Contact'), ' small') + (anchors ? '<details class="menu-toggle"><summary>Menu</summary><nav aria-label="Mobile">' + anchors + '</nav></details>' : '') + '</div></header>',
      '  <main>', ...intro, ...blocks, '  </main>',
      '  <footer class="site-footer"' + mark() + '><div class="wrap">' + brand + (several ? '<nav aria-label="Footer">' + anchors + '</nav>' : '') + (page.tagline ? '<span>' + text(page.tagline) + '</span>' : '') + '</div></footer>',
    ].join('\n');
  }
  return { page, pages, several, lead, images, renderPage };
}

const previewStyles = [
  ...Object.keys(palettes).map(name => paletteRule('.c-' + name, name)), ...styles,
  // Every page is in the preview document. The address fragment picks the visible one, so no script is needed.
  '.page { scroll-margin-top: 0; } .several .page { display: none; } .several .page:target, .several .page:has(:target) { display: block; }',
  '.several:not(:has(.page :target)):not(:has(.page:target)) .page:first-of-type { display: block; }',
].map(rule => '    ' + rule).join('\n');

// Photos are keyed by picture ID. Each has a data URL for the preview, and bytes with a file extension for the export.
export function artifactHtml(raw, photos = {}) {
  const { page, pages, several, renderPage } = renderer(raw, true, photos);
  return [
    '<!doctype html>', '<html lang="en">', '<head>', '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    '  <meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; form-action \'none\'">',
    '  <title>' + escapeHtml(page.title) + '</title>', '  <style>', previewStyles, '  </style>', '</head>',
    '<body class="s-' + page.style + ' c-' + page.color + (several ? ' several' : '') + '" id="top">',
    ...pages.map(entry => '<div class="page" id="page-' + entry.name + '">\n' + renderPage(entry) + '\n</div>'),
    '</body>', '</html>',
  ].join('\n');
}

function formatCss(rules) {
  let depth = 0;
  return rules.map(rule => rule.replace(/\s*([{};])\s*/g, (match, mark) => {
    if (mark === '{') return ' {\n' + '  '.repeat(++depth);
    if (mark === ';') return ';\n' + '  '.repeat(depth);
    depth--;
    return '\n' + '  '.repeat(depth) + '}\n' + '  '.repeat(depth);
  }).replace(/;\n\s*\n/g, ';\n').replace(/\n\s*\n/g, '\n').trimEnd()).join('\n\n') + '\n';
}

const siteScript = `// Closes the mobile menu after a choice, a click outside it, or the Escape key.
const menu = document.querySelector('.menu-toggle');

if (menu) {
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
}
`;

// A complete static website: one HTML file per page, with shared styles, script and images in their own folders.
export function siteFiles(raw, photos = {}) {
  const { page, pages, several, lead, images, renderPage } = renderer(raw, false, photos);
  const html = pages.map(entry => ({ path: entry.name + '.html', content: [
    '<!doctype html>', '<html lang="en">', '<head>', '  <meta charset="utf-8">', '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    '  <title>' + escapeHtml(entry.name === 'index' ? page.title + (page.tagline ? ' | ' + page.tagline : '') : entry.label + ' | ' + page.title) + '</title>',
    ...(page.text ? ['  <meta name="description" content="' + escapeHtml(entry.text || page.text) + '">'] : []),
    '  <link rel="icon" href="images/icon.svg" type="image/svg+xml">', '  <link rel="stylesheet" href="css/styles.css">', '  <script src="js/main.js" defer></script>', '</head>',
    '<body class="s-' + page.style + '" id="top">', renderPage(entry), '</body>', '</html>', '',
  ].join('\n') }));
  const colors = palettes[page.color];
  images.set('images/icon.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="' + colors[6] + '"/><path transform="translate(8 8)" d="' + icons[lead] +
    '" fill="none" stroke="' + colors[7] + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>\n');
  const used = styles.filter(rule => !/^\.s-/.test(rule) || rule.startsWith('.s-' + page.style + ' '));
  return [
    ...html,
    { path: 'css/styles.css', content: formatCss([paletteRule(':root', page.color), ...used]) },
    { path: 'js/main.js', content: siteScript },
    ...[...images].map(([path, content]) => ({ path, content })),
    { path: 'README.md', content: ['# ' + page.title, '', 'A static website made with Morphly. Open `index.html` in a browser to view it.', '', '## Files', '',
      ...pages.map(entry => '- `' + entry.name + '.html`: ' + entry.label + ' page'), '- `css/styles.css`: colors, type and layout. Change the values under `:root` to recolor the site.',
      '- `js/main.js`: the mobile menu', '- `images/`: ' + (page.pictures ? 'AI-made photos' : 'artwork') + ' and the browser icon. Replace these with your own photos.', '', '## Publish', '',
      'Upload the whole folder to any static host, such as Vercel, Netlify, GitHub Pages or your own web server. There is nothing to install or build.', '',
      'Check every fact in the text before you publish.', ''].join('\n') },
  ];
}

// What a prompt for a common addition asks for: the topic, the details only the owner knows, and how to use them.
const additions = [
  ['contact', /contact|phone|address|hours|location/i, ['Phone number', 'WhatsApp', 'Email', 'Address', 'Opening hours'], 'Show these on the Contact page, each with a clear label.'],
  ['prices', /price|pricing|menu|rates/i, ['Item 1 (name, short description, price)', 'Item 2 (name, short description, price)', 'Item 3 (name, short description, price)', 'More items'], 'Show them as a clear price list with the exact prices.'],
  ['packages', /package|plans?\b|membership/i, ['Package 1 (name, price, what is included)', 'Package 2 (name, price, what is included)', 'Package 3 (name, price, what is included)'], 'Show the packages side by side so visitors can compare them.'],
  ['reviews', /review|testimonial/i, ['Review 1 (their words and name)', 'Review 2 (their words and name)', 'Review 3 (their words and name)'], 'Use the exact words and names.'],
  ['team', /team|staff|\bbios?\b|meet the/i, ['Person 1 (name, role, short bio)', 'Person 2 (name, role, short bio)', 'Person 3 (name, role, short bio)', 'What the team is known for'], 'Give each person a card with their name, role and bio.'],
  ['gallery', /gallery|photo|portfolio|projects/i, ['Item 1 (name, detail, what the photo shows)', 'Item 2 (name, detail, what the photo shows)', 'Item 3 (name, detail, what the photo shows)'], 'Show them in a gallery with a photo and caption for each.'],
  ['questions', /faq|questions/i, ['Question 1 and answer', 'Question 2 and answer', 'Question 3 and answer'], 'Show them as short questions and answers.'],
  ['look', /\b(?:look|colou?rs?|style|design)\b/i, ['Main color', 'Style (modern, elegant, bold, warm or minimal)', 'What to keep', 'What to avoid'], 'Keep all the text the same.'],
];

// What to add next: details only the owner knows, ideas from the model, then common gaps.
// Each entry is a label, a question, and a prompt with blanks for the owner to fill in.
export function buildSuggestions(raw) {
  const has = (...types) => raw.sections.some(section => types.includes(section.type));
  const common = [
    [!has('prices', 'plans'), 'Add prices', 'What do you sell, and what does each item cost?'],
    [!has('quotes'), 'Add customer reviews', 'Paste two or three real reviews and the names to show.'],
    [!has('gallery'), 'Add a gallery', 'Which projects, products or places should it show?'],
    [true, 'Change the look', 'Which colors or style would you like instead?'],
  ].filter(([wanted]) => wanted).map(([, ...entry]) => entry);
  const all = [...(has('contact') ? [] : [['Add contact details', 'What are your phone number, email, address and opening hours?']]), ...raw.next ?? [], ...common];
  const topics = new Set();
  return all.flatMap(([label, question, details]) => {
    const known = additions.find(([, pattern]) => pattern.test(label));
    const topic = known?.[0] ?? label.toLowerCase();
    if (topics.has(topic)) return [];
    topics.add(topic);
    const asked = details ? details.split(/\s*;\s*/).map(detail => clean(detail, 70).replace(/[:.]+$/, '')).filter(Boolean).slice(0, 6) : [];
    const fields = asked.length > 1 ? asked : known?.[2] ?? [question.replace(/:/g, ''), 'Anything else to include'];
    const how = known?.[3] ?? 'Add it where visitors will look for it and match the design of the site.';
    return [[label, question, [label + (/^add\b/i.test(label) ? ' to my website' : '') + '.', '', ...fields.map(field => field + ': '), '', how + ' Use only the details above. Keep the rest of the website the same.'].join('\n')]];
  }).slice(0, 4);
}

// A line such as "Phone number: " that still waits for the owner's details. An answer can also start on the line below it.
const fieldLine = /^[^:]{2,200}:/;
function isBlank(lines, index) {
  return /^[^:]{2,200}: *$/.test(lines[index]) && (!lines[index + 1]?.trim() || fieldLine.test(lines[index + 1]));
}

export function nextBlank(text, from = 0) {
  const lines = text.split('\n');
  let end = 0;
  for (const [index, line] of lines.entries()) {
    end += line.length;
    if (end > from && isBlank(lines, index)) return end;
    end += 1;
  }
  return -1;
}

// Drops the blanks the owner skipped. Returns null when no detail was filled in.
export function filledPrompt(text) {
  const lines = text.split('\n');
  const kept = lines.filter((line, index) => !isBlank(lines, index));
  if (kept.length < lines.length && !kept.some(line => fieldLine.test(line))) return null;
  return kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function buildSummary(raw) {
  const pages = sitePages(raw);
  const names = pages.map(entry => entry.label);
  const made = names.length > 1 ? 'I built ' + raw.title + ' with ' + names.length + ' pages: ' + names.slice(0, -1).join(', ') + ' and ' + names.at(-1) + '.' : 'I built ' + raw.title + ' as a one-page site.';
  return made + ' Open Code to see the project files or download them.\n\nCheck the text before you publish, because I may have assumed some details.' +
    (raw.pictures ? ' The photos are AI-made examples, so replace any that should show your real work, place or team.' : '');
}
