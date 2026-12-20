function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export const artifactThemes = ['editorial', 'professional', 'minimal'];

export function buildPage(prompt) {
  const name = prompt.match(/(?:called|named|titled)\s+["“']?([^\n"”'!?]{1,55})/i)?.[1].replace(/[.,;:]+$/, '').trim();
  const cafe = /caf[eé]|coffee|restaurant|bakery/i.test(prompt);
  if (cafe) return {
    title: name || 'Northwind', category: 'Coastal café', side: 'Est. Morning', sectionTitle: 'Menu',
    description: 'A quiet room for a slow breakfast. Twenty seats, a short menu, light off the water.',
    rows: [
      ['Citrus oats', 'Yogurt, olive oil, winter fruit', '9'],
      ['Soft egg', 'Toast, herbs, a little chili', '12'],
      ['Pot of tea', 'For the table, refilled once', '6'],
    ],
    note: 'Book before noon if you want the window.',
  };
  const studio = /studio|portfolio|creative|design/i.test(prompt);
  return {
    title: name || (studio ? 'Fieldwork' : 'Your new site'),
    category: studio ? 'Independent studio' : 'An introduction',
    side: studio ? 'Selected work' : 'Welcome',
    sectionTitle: studio ? 'Selected services' : 'Overview',
    description: studio ? 'A small studio for thoughtful design, useful ideas, and work made to last.' : 'A clear starting point for your idea, with space to tell people what you do and how to get involved.',
    rows: studio
      ? [['Identity', 'Words, marks, and systems with a point of view.'], ['Digital', 'Thoughtful experiences for the web.'], ['Editorial', 'Ideas given a shape of their own.']]
      : [['About', 'Introduce the people or purpose behind the project.'], ['What we do', 'Share the work, services, or ideas you want people to find.'], ['Get in touch', 'Give readers a simple way to take the next step.']],
    note: studio ? 'Available for new collaborations.' : 'A first draft, ready for your next prompt.',
  };
}

export function artifactHtml(page, embedded = false) {
  const theme = artifactThemes.includes(page.theme) ? page.theme : 'editorial';
  const heading = page.headline?.trim() || page.title;
  const hasSeparateHeadline = heading !== page.title;
  const brand = hasSeparateHeadline ? page.title : (page.category || page.title);
  const compactRows = page.rows.some(([, , detail]) => detail);
  const sectionTitle = page.sectionTitle || (compactRows ? 'Details' : 'What we offer');
  const chartTitle = page.chartTitle || 'Data overview';
  const rows = page.rows.map(([title, description, detail]) =>
    '          <li><div><h3>' + escapeHtml(title) + '</h3><p>' + escapeHtml(description) +
    '</p></div>' + (detail ? '<span class="row-detail">' + escapeHtml(detail) + '</span>' : '') + '</li>');
  const policy = embedded
    ? '  <meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; form-action \'none\'">\n'
    : '';
  const bars = (page.bars || []).filter(([, value]) => Number.isFinite(value) && value >= 0);
  const maximum = Math.max(1, ...bars.map(([, value]) => value));
  const action = rows.length ? { target: '#details', text: 'Explore details' }
    : bars.length ? { target: '#data', text: 'View data' } : null;
  return [
    '<!doctype html>', '<html lang="en">', '<head>', '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    policy + '  <title>' + escapeHtml(page.title) + '</title>',
    '  <style>',
    '    * { box-sizing: border-box; }',
    '    body { --page: #f3f0e7; --panel: #fcfaf4; --hero: #e8ebdf; --ink: #202b23; --muted: #495348; --line: #cdd1c2; --accent: #254536; --accent-ink: #fffdf4; --heading: Georgia, serif; --weight: 400; margin: 0; background: var(--page); color: var(--ink); font: 15px/1.55 system-ui, sans-serif; }',
    '    .professional { --page: #eef3f8; --panel: #fbfdff; --hero: #e3edf6; --ink: #142b46; --muted: #38506b; --line: #c6d4e2; --accent: #173b60; --accent-ink: #fff; --heading: system-ui, sans-serif; --weight: 690; }',
    '    .minimal { --page: #f5f5f3; --panel: #fff; --hero: #ebeeeb; --ink: #222823; --muted: #465148; --line: #ccd2cc; --accent: #26392d; --accent-ink: #fff; --heading: system-ui, sans-serif; --weight: 650; }',
    '    a { color: inherit; }',
    '    a:focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; }',
    '    .shell { width: min(calc(100% - 32px), 920px); margin-inline: auto; }',
    '    header { display: flex; justify-content: space-between; flex-wrap: wrap; align-items: baseline; gap: 6px 18px; padding-block: 17px; }',
    '    .brand { font-size: 1rem; font-weight: 720; overflow-wrap: anywhere; }',
    '    .descriptor { color: var(--muted); font-size: .8rem; overflow-wrap: anywhere; }',
    '    main { display: grid; gap: clamp(18px, 3vw, 29px); padding-bottom: clamp(20px, 5vw, 48px); }',
    '    .hero { padding: clamp(23px, 5.2vw, 56px); border: 1px solid var(--line); border-radius: 18px; background: var(--hero); }',
    '    .eyebrow { margin: 0 0 11px; color: var(--muted); font-size: .72rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }',
    '    h1, h2, h3, p { overflow-wrap: anywhere; }',
    '    h1, h2 { font-family: var(--heading); font-weight: var(--weight); }',
    '    h1 { max-width: 22ch; margin: 0 0 13px; font-size: clamp(32px, 6vw, 61px); line-height: 1.07; letter-spacing: -.04em; text-wrap: balance; }',
    '    h2 { margin: 0 0 12px; font-size: clamp(23px, 3.4vw, 34px); line-height: 1.17; letter-spacing: -.02em; }',
    '    h3, p { margin: 0; }',
    '    h3 { font-size: 1rem; line-height: 1.35; }',
    '    .intro { max-width: 57ch; color: var(--muted); font-size: clamp(15px, 2vw, 18px); }',
    '    .hero-action { display: inline-block; max-width: 100%; margin-top: 18px; padding: 9px 14px; border-radius: 7px; background: var(--accent); color: var(--accent-ink); font-size: .85rem; font-weight: 650; text-decoration: none; overflow-wrap: anywhere; }',
    '    .hero-action:hover { text-decoration: underline; }',
    '    .detail-list, .chart-list { display: grid; gap: 8px; list-style: none; margin: 0; padding: 0; }',
    '    .detail-list.cards { grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr)); }',
    '    .detail-list li { display: flex; align-items: start; justify-content: space-between; gap: 10px; min-width: 0; padding: 14px 16px; border: 1px solid var(--line); border-radius: 9px; background: var(--panel); }',
    '    .detail-list li p { margin-top: 5px; color: var(--muted); }',
    '    .row-detail { max-width: 42%; color: var(--accent); font-weight: 650; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; text-align: end; }',
    '    .chart { padding: 16px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }',
    '    .chart-list li { display: grid; grid-template-columns: minmax(0, 1fr) minmax(36px, 1fr) auto; gap: 12px; align-items: center; padding-block: 6px; font-size: .9rem; overflow-wrap: anywhere; }',
    '    meter { width: 100%; height: 12px; accent-color: var(--accent); }',
    '    meter::-webkit-meter-optimum-value { background: var(--accent); }',
    '    meter::-moz-meter-bar { background: var(--accent); }',
    '    .chart-value { text-align: end; font-variant-numeric: tabular-nums; }',
    '    .note { padding: 14px 16px; border-inline-start: 4px solid var(--accent); background: var(--hero); color: var(--ink); }',
    '    @media (max-width: 440px) { .chart-list li { grid-template-columns: minmax(0, 1fr) auto; gap: 3px 10px; } .chart-list meter { grid-column: 1 / -1; grid-row: 2; } }',
    '  </style>', '</head>', theme === 'editorial' ? '<body>' : '<body class="' + theme + '">',
    '  <header class="shell"><span class="brand">' + escapeHtml(brand) + '</span>' +
      (page.side ? '<span class="descriptor">' + escapeHtml(page.side) + '</span>' : '') + '</header>',
    '  <main class="shell">',
    '    <section class="hero" aria-labelledby="page-title">',
    ...(hasSeparateHeadline && page.category && page.category !== brand
      ? ['      <p class="eyebrow">' + escapeHtml(page.category) + '</p>'] : []),
    '      <h1 id="page-title">' + escapeHtml(heading) + '</h1>',
    ...(page.description ? ['      <p class="intro">' + escapeHtml(page.description) + '</p>'] : []),
    ...(action ? ['      <a class="hero-action" href="' + action.target + '">' + escapeHtml(action.text) + '</a>'] : []),
    '    </section>',
    ...(rows.length ? [
      '    <section id="details" aria-labelledby="details-title">',
      '      <h2 id="details-title">' + escapeHtml(sectionTitle) + '</h2>',
      '      <ul class="detail-list' + (compactRows ? '' : ' cards') + '" role="list">',
      ...rows,
      '      </ul>',
      '    </section>',
    ] : []),
    ...(bars.length ? [
      '    <section class="chart" id="data" aria-labelledby="chart-title">',
      '      <h2 id="chart-title">' + escapeHtml(chartTitle) + '</h2>',
      '      <ul class="chart-list" aria-label="Bar chart" role="list">',
      ...bars.map(([label, value]) => '        <li><span>' + escapeHtml(label) + '</span><meter min="0" max="' + maximum +
        '" value="' + value + '" aria-hidden="true"></meter><span class="chart-value">' + value + '</span></li>'),
      '      </ul>',
      '    </section>',
    ] : []),
    ...(page.note ? ['    <aside class="note"><p>' + escapeHtml(page.note) + '</p></aside>'] : []),
    '  </main>', '</body>', '</html>',
  ].join('\n');
}
