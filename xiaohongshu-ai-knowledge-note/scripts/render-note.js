#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const W = 1080;
const H = 1440;
const font = 'PingFang SC, Hiragino Sans GB, Arial Unicode MS, sans-serif';
const mono = 'SFMono-Regular, Menlo, Monaco, monospace';
const C = {
  ink: '#141820', blue: '#0867F5', cyan: '#23B7FF', pale: '#EAF2FF',
  pale2: '#DDF6FF', muted: '#667085', weak: '#98A2B3', line: '#D9E2F2',
  white: '#FFFFFF', paper: '#F7F9FB',
};

function args() {
  const result = {};
  for (let i = 2; i < process.argv.length; i += 1) {
    const key = process.argv[i];
    if (key.startsWith('--')) result[key.slice(2)] = process.argv[++i];
  }
  if (!result.content || !result.output) {
    throw new Error('Usage: render-note.js --content /abs/content.json --output /abs/output');
  }
  return result;
}

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function strings(value) {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
  return [];
}

function visibleCount(value) {
  return strings(value).join('').replace(/\s/g, '').length;
}

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

function validate(d) {
  ensure(d.meta && d.cover && d.what && d.why && d.how && d.boundary, 'Missing top-level page data');
  ensure(d.meta.series === '大禹 AI 产品思考录', 'meta.series must remain 大禹 AI 产品思考录');
  ensure(Array.isArray(d.what.steps) && d.what.steps.length === 5, 'what.steps must have 5 items');
  ensure(Array.isArray(d.how.items) && d.how.items.length === 6, 'how.items must have 6 items');
  ensure(Array.isArray(d.boundary.items) && d.boundary.items.length === 4, 'boundary.items must have 4 items');
  ensure((d.what.storyLines || []).length <= 3, 'what.storyLines supports at most 3 lines');
  ensure((d.what.summaryLines || []).length <= 3, 'what.summaryLines supports at most 3 lines');
  ensure((d.why.left?.bullets || []).length <= 4 && (d.why.right?.bullets || []).length <= 4, 'why bullets support at most 4 per panel');
  ensure((d.how.exampleLines || []).length <= 3, 'how.exampleLines supports at most 3 lines');
  ensure((d.how.takeawayLines || []).length <= 2, 'how.takeawayLines supports at most 2 lines');
  ensure((d.boundary.contrastLines || []).length <= 2, 'boundary.contrastLines supports at most 2 lines');
  ensure((d.boundary.closingLines || []).length <= 3, 'boundary.closingLines supports at most 3 lines');

  const shared = { series: d.meta.series, issue: d.meta.issue };
  const pageValues = {
    cover: { ...shared, footer: d.meta.footer, ...d.cover },
    what: { ...shared, ...d.what }, why: { ...shared, ...d.why },
    how: { ...shared, ...d.how }, boundary: { ...shared, ...d.boundary },
  };
  for (const [name, value] of Object.entries(pageValues)) {
    const count = visibleCount(value);
    ensure(count <= 200, `${name} visible text count ${count} exceeds 200`);
    process.stdout.write(`${name}: ${count} visible characters\n`);
  }
}

function tone(value) {
  return C[value] || C.ink;
}

function lineObjects(lines) {
  return (lines || []).map((line) => typeof line === 'string' ? { text: line } : line);
}

function renderLines(lines, x, y, size, lineHeight, defaultWeight = 400, defaultTone = 'ink', anchor = 'start') {
  return lineObjects(lines).map((line, index) => {
    const fill = tone(line.tone || defaultTone);
    const weight = line.weight || defaultWeight;
    return `<text x="${x}" y="${y + index * lineHeight}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(line.text)}</text>`;
  }).join('');
}

function estimatedUnits(text, cjkFactor = 0.82) {
  let result = 0;
  for (const ch of String(text)) result += /[\x00-\xff]/.test(ch) ? 0.56 : cjkFactor;
  return Math.max(result, 1);
}

function fitSize(text, maxWidth, preferred, min, cjkFactor = 0.82) {
  return Math.max(min, Math.min(preferred, Math.floor(maxWidth / estimatedUnits(text, cjkFactor))));
}

const defs = `
  <defs>
    <pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r="0.7" fill="#C6D0DC" opacity="0.72"/>
    </pattern>
    <pattern id="grid" width="240" height="240" patternUnits="userSpaceOnUse">
      <path d="M240 0H0V240" fill="none" stroke="#23B7FF" stroke-opacity="0.16" stroke-width="1"/>
    </pattern>
    <filter id="softShadow" x="-20%" y="-20%" width="140%" height="160%">
      <feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#426790" flood-opacity="0.08"/>
    </filter>
  </defs>`;

function background() {
  return `<rect width="${W}" height="${H}" fill="${C.paper}"/><rect width="${W}" height="${H}" fill="url(#dots)"/><rect width="${W}" height="${H}" fill="url(#grid)"/>`;
}

function header(meta) {
  return `<g font-family="${font}">
    <rect x="60" y="54" width="252" height="42" rx="9" fill="${C.pale}" stroke="${C.blue}"/>
    <text x="186" y="83" text-anchor="middle" font-size="20" font-weight="500" fill="${C.blue}">${esc(meta.series)}</text>
    <rect x="330" y="54" width="72" height="42" rx="9" fill="#EEF1F5" stroke="#C9D2DE"/>
    <text x="366" y="83" text-anchor="middle" font-family="${mono}" font-size="21" fill="${C.ink}">${esc(meta.issue)}</text>
    <path d="M0 150H1080" stroke="#DDE4EC" stroke-width="1"/></g>`;
}

function titleBlock(data) {
  const kickerWidth = Math.max(312, Math.min(520, 58 + estimatedUnits(data.kicker, 1) * 29));
  const titleSize = fitSize(data.title, 960, 64, 50, 0.82);
  return `<g font-family="${font}">
    <rect x="60" y="214" width="${kickerWidth}" height="66" fill="${C.blue}"/>
    <text x="84" y="259" font-family="${mono}" font-size="31" font-weight="500" fill="${C.white}">${esc(data.kicker)}</text>
    <text x="60" y="378" font-size="${titleSize}" font-weight="500" fill="${C.ink}">${esc(data.title)}</text>
  </g>`;
}

function page(meta, data, body) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs}${background()}${header(meta)}${titleBlock(data)}${body}</svg>`);
}

function coverSvg(d) {
  const topicSize = fitSize(d.cover.topic, 990, 162.5, 112, 0.70);
  const eyebrowSize = fitSize(d.cover.eyebrow, 800, 122.5, 90, 0.78);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    ${defs}${background()}
    <g fill="none" stroke="#23B7FF" stroke-opacity="0.35" stroke-width="1">
      <path d="M0 250L310 308L535 256L820 338L1080 286"/><path d="M0 850L210 760L420 884L690 764L1080 900"/>
      <path d="M95 250L210 760M310 308L420 884M535 256L690 764M820 338L940 840"/>
    </g>
    <g fill="#23B7FF"><circle cx="65.5" cy="78.5" r="4.5"/><circle cx="1014.5" cy="78.5" r="4.5"/>
      <circle cx="113" cy="995" r="11"/><circle cx="920" cy="706" r="10"/><circle cx="856" cy="1114" r="14"/><circle cx="230" cy="1237" r="9"/></g>
    <g font-family="${font}">
      <rect x="369" y="74" width="252" height="48" rx="10" fill="${C.pale}" stroke="${C.blue}"/>
      <text x="495" y="108" text-anchor="middle" font-size="23" font-weight="500" fill="${C.blue}">${esc(d.meta.series)}</text>
      <rect x="639" y="74" width="72" height="48" rx="10" fill="#EEF1F5" stroke="#C9D2DE"/>
      <text x="675" y="107" text-anchor="middle" font-family="${mono}" font-size="23" fill="${C.ink}">${esc(d.meta.issue)}</text>
      <text x="540" y="375" text-anchor="middle" font-size="${eyebrowSize}" font-weight="600" fill="${C.ink}">${esc(d.cover.eyebrow)}</text>
      <text x="540" y="585" text-anchor="middle" font-size="${topicSize}" font-weight="600" fill="${C.blue}">${esc(d.cover.topic)}</text>
      <text x="540" y="1380" text-anchor="middle" font-family="${mono}" font-size="24" font-weight="500" fill="${C.ink}">${esc(d.meta.footer || 'DAYU AI')}</text>
    </g></svg>`);
}

function whatPage(d) {
  const a = d.what;
  const story = renderLines(a.storyLines, 96, 568, 28, 49);
  const summary = renderLines(a.summaryLines, 96, 1124, 29, 51);
  const steps = a.steps.map((step, i) => {
    const x = 96 + i * 184;
    const fill = i % 2 === 0 ? C.pale : C.pale2;
    const arrow = i < 4 ? `<text x="${x + 154}" y="887" fill="${C.weak}">→</text>` : '';
    return `<rect x="${x}" y="842" width="132" height="70" rx="16" fill="${fill}"/><text x="${x + 66}" y="887" text-anchor="middle" fill="${C.blue}">${esc(step)}</text>${arrow}`;
  }).join('');
  const body = `<g font-family="${font}">
    <rect x="60" y="450" width="960" height="250" rx="12" fill="${C.white}" filter="url(#softShadow)"/>
    <text x="96" y="504" font-family="${mono}" font-size="22" font-weight="500" fill="${C.muted}">${esc(a.caseLabel)}</text>${story}
    <rect x="60" y="736" width="960" height="274" rx="12" fill="${C.white}" filter="url(#softShadow)"/>
    <text x="96" y="792" font-family="${mono}" font-size="22" font-weight="500" fill="${C.muted}">LOOP / 概念的工作循环</text>
    <g font-size="25" font-weight="500">${steps}</g>
    <path d="M898 933C898 976 162 976 162 933" fill="none" stroke="${C.cyan}" stroke-width="2"/><path d="M162 933l-7 10h14z" fill="${C.cyan}"/>
    <rect x="60" y="1050" width="960" height="230" rx="12" fill="${C.white}" filter="url(#softShadow)"/>${summary}
  </g>`;
  return page(d.meta, a, body);
}

function bulletList(items, x, startY, color, gap = 78) {
  return (items || []).map((item, i) => `<circle cx="${x}" cy="${startY + i * gap - 9}" r="5" fill="${color}"/><text x="${x + 20}" y="${startY + i * gap}" font-size="27" fill="${C.ink}">${esc(item)}</text>`).join('');
}

function whyPage(d) {
  const a = d.why;
  const leftStart = a.left.headline ? 717 : 650;
  const body = `<g font-family="${font}">
    <rect x="60" y="460" width="460" height="600" rx="18" fill="${C.white}" stroke="${C.line}"/>
    <rect x="560" y="460" width="460" height="600" rx="18" fill="${C.pale}" stroke="#BFD7FA"/>
    <rect x="94" y="498" width="156" height="52" rx="12" fill="#F1F3F6"/><text x="172" y="533" text-anchor="middle" font-size="24" font-weight="500" fill="${C.ink}">${esc(a.left.label)}</text>
    <rect x="594" y="498" width="156" height="52" rx="12" fill="${C.blue}"/><text x="672" y="533" text-anchor="middle" font-size="24" font-weight="500" fill="${C.white}">${esc(a.right.label)}</text>
    ${a.left.headline ? `<text x="94" y="625" font-size="33" font-weight="500" fill="${C.ink}">${esc(a.left.headline)}</text>` : ''}
    ${bulletList(a.left.bullets, 104, leftStart, C.weak)}${bulletList(a.right.bullets, 604, 649, C.blue)}
    <text x="290" y="1010" text-anchor="middle" font-size="23" font-weight="500" fill="${C.muted}">${esc(a.left.footer)}</text>
    <text x="790" y="1010" text-anchor="middle" font-size="23" font-weight="500" fill="${C.blue}">${esc(a.right.footer)}</text>
    <rect x="60" y="1105" width="960" height="220" rx="12" fill="${C.white}" filter="url(#softShadow)"/>
    ${renderLines(a.summaryLines, 96, 1182, 29, 51)}
  </g>`;
  return page(d.meta, a, body);
}

function infoCard(item, x, y, index) {
  return `<g font-family="${font}"><rect x="${x}" y="${y}" width="300" height="174" rx="15" fill="${C.white}" filter="url(#softShadow)"/>
    <rect x="${x + 24}" y="${y + 24}" width="74" height="40" rx="10" fill="${C.pale}"/>
    <text x="${x + 61}" y="${y + 52}" text-anchor="middle" font-family="${mono}" font-size="18" font-weight="500" fill="${C.blue}">${String(index + 1).padStart(2, '0')}</text>
    <text x="${x + 24}" y="${y + 106}" font-size="28" font-weight="500" fill="${C.ink}">${esc(item.title)}</text>
    <text x="${x + 24}" y="${y + 146}" font-size="21" fill="${C.muted}">${esc(item.desc)}</text></g>`;
}

function howPage(d) {
  const a = d.how;
  const cards = a.items.map((item, i) => infoCard(item, 60 + (i % 3) * 330, 450 + Math.floor(i / 3) * 200, i)).join('');
  const body = `${cards}<g font-family="${font}">
    <rect x="60" y="870" width="960" height="280" rx="14" fill="${C.white}" filter="url(#softShadow)"/>
    <text x="96" y="930" font-family="${mono}" font-size="22" font-weight="500" fill="${C.muted}">${esc(a.exampleLabel)}</text>
    ${renderLines(a.exampleLines, 96, 990, 27, 52)}
    <rect x="60" y="1190" width="960" height="150" rx="12" fill="${C.pale}" stroke="#BFD7FA"/>
    ${renderLines(a.takeawayLines, 96, 1262, 29, 48)}
  </g>`;
  return page(d.meta, a, body);
}

function boundaryCard(item, x, y) {
  return `<g font-family="${font}"><rect x="${x}" y="${y}" width="460" height="184" rx="16" fill="${C.white}" filter="url(#softShadow)"/>
    <circle cx="${x + 58}" cy="${y + 58}" r="28" fill="${C.pale}"/><text x="${x + 58}" y="${y + 67}" text-anchor="middle" font-size="26">${esc(item.icon)}</text>
    <text x="${x + 104}" y="${y + 62}" font-size="27" font-weight="500" fill="${C.ink}">${esc(item.problem)}</text>
    <text x="${x + 104}" y="${y + 121}" font-family="${mono}" font-size="22" font-weight="500" fill="${C.blue}">${esc(item.solution)}</text></g>`;
}

function boundaryPage(d) {
  const a = d.boundary;
  const cards = a.items.map((item, i) => boundaryCard(item, 60 + (i % 2) * 500, 450 + Math.floor(i / 2) * 215)).join('');
  const body = `${cards}<g font-family="${font}">
    <rect x="60" y="910" width="960" height="188" rx="14" fill="${C.pale}" stroke="#BFD7FA"/>
    ${renderLines(a.contrastLines, 96, 990, 30, 54)}
    <rect x="60" y="1135" width="960" height="205" rx="14" fill="${C.white}" filter="url(#softShadow)"/>
    ${renderLines(a.closingLines, 96, 1207, 28, 53)}
  </g>`;
  return page(d.meta, a, body);
}

function publishMarkdown(d) {
  const sources = (d.meta.sources || []).map((source) => `- ${source.title}\n  ${source.url}`).join('\n');
  const hashtags = (d.meta.hashtags || []).join(' ');
  return `# 小红书标题\n\n${d.meta.postTitle}\n\n# 小红书正文\n\n${d.meta.postBody}\n\n${hashtags}\n\n# 图片顺序\n\n1. 封面：${d.cover.eyebrow}${d.cover.topic}\n2. 是什么：${d.what.title}\n3. 为什么：${d.why.title}\n4. 怎么做：${d.how.title}\n5. 边界／总结：${d.boundary.title}\n\n# 来源\n\n${sources}\n`;
}

async function main() {
  const options = args();
  const contentPath = path.resolve(options.content);
  const outDir = path.resolve(options.output);
  const d = JSON.parse(fs.readFileSync(contentPath, 'utf8'));
  validate(d);
  fs.mkdirSync(outDir, { recursive: true });

  const robotPath = path.resolve(__dirname, '../assets/robot-ip-transparent-v2.png');
  ensure(fs.existsSync(robotPath), `Missing robot asset: ${robotPath}`);
  const robot = await sharp(robotPath).resize({ width: 590, withoutEnlargement: true }).png().toBuffer();
  const coverBase = await sharp(coverSvg(d), { density: 144 }).resize(W, H).png().toBuffer();
  await sharp(coverBase).composite([
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1440"><ellipse cx="540" cy="1242" rx="195" ry="22" fill="#EAF2FF"/></svg>`), left: 0, top: 0 },
    { input: robot, left: 245, top: 620 },
  ]).png().toFile(path.join(outDir, '01-cover.png'));

  const pages = [
    ['02-what.png', whatPage(d)], ['03-why.png', whyPage(d)],
    ['04-how.png', howPage(d)], ['05-boundary-summary.png', boundaryPage(d)],
  ];
  for (const [filename, svg] of pages) {
    await sharp(svg, { density: 144 }).resize(W, H).png().toFile(path.join(outDir, filename));
  }

  const names = ['01-cover.png', '02-what.png', '03-why.png', '04-how.png', '05-boundary-summary.png'];
  const thumbs = await Promise.all(names.map((name) => sharp(path.join(outDir, name)).resize(810, 1080).png().toBuffer()));
  await sharp({ create: { width: 4110, height: 1200, channels: 4, background: '#E8EDF4' } })
    .composite(thumbs.map((input, i) => ({ input, left: 30 + i * 816, top: 60 })))
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(path.join(outDir, 'preview-contact-sheet.png'));

  fs.writeFileSync(path.join(outDir, '发布文案与来源.md'), publishMarkdown(d), 'utf8');
  fs.copyFileSync(contentPath, path.join(outDir, '内容配置.json'));
  process.stdout.write(`Rendered 5 pages to ${outDir}\n`);
}

main().catch((error) => {
  console.error(error.stack || error.message || error);
  process.exitCode = 1;
});
