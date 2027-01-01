import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const DATA_PATH = path.join(ROOT, 'profile', 'data', 'github.json');
const CARDS_DIR = path.join(ROOT, 'profile', 'cards');
const README_PATH = path.join(ROOT, 'README.md');

const FONT_400_PATH = path.join(
  ROOT,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-400-normal.woff2'
);
const FONT_700_PATH = path.join(
  ROOT,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-700-normal.woff2'
);

const THEMES = {
  light: {
    bg: '#ffffff',
    cardBg: '#f6f8fa',
    tileBg: '#ffffff',
    border: '#d0d7de',
    text: '#1f2328',
    muted: '#656d76',
    emptySq: '#ebedf0',
    emptyStroke: '#e1e4e8',
    accent: '#2da44e',
    accentSoft: '#dafbe1',
    accentText: '#116329',
    graphLevels: ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'],
    avatarShades: ['#aceebb', '#7fe097', '#4ac26b', '#2da44e', '#1a7f37', '#116329', '#09441b'],
  },
  dark: {
    bg: '#0d1117',
    cardBg: '#161b22',
    tileBg: '#0d1117',
    border: '#30363d',
    text: '#e6edf3',
    muted: '#8b949e',
    emptySq: '#161b22',
    emptyStroke: '#21262d',
    accent: '#39d353',
    accentSoft: '#0e4429',
    accentText: '#39d353',
    graphLevels: ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'],
    avatarShades: ['#0e4429', '#145a36', '#006d32', '#198744', '#26a641', '#39d353', '#6ee787'],
  },
};

// 5x7 pixel font for header name
const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

const STACK_ICON_MAP = {
  Python: 'siPython',
  C: 'siC',
  'C++': 'siCplusplus',
  JavaScript: 'siJavascript',
  React: 'siReact',
  FastAPI: 'siFastapi',
  Streamlit: 'siStreamlit',
  MongoDB: 'siMongodb',
  Redis: 'siRedis',
  Cassandra: 'siApachecassandra',
  Neo4j: 'siNeo4j',
  Hadoop: 'siApachehadoop',
  Spark: 'siApachespark',
  TensorFlow: 'siTensorflow',
  Docker: 'siDocker',
  Linux: 'siLinux',
};

const LINK_ICON_MAP = {
  instagram: 'siInstagram',
  github: 'siGithub',
};

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function shortSha(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getLineIcon(name, strokeColor) {
  const key = name.toLowerCase();
  if (key === 'linkedin') {
    return `<g fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="4"/>
      <line x1="8" y1="11" x2="8" y2="16"/>
      <line x1="8" y1="8" x2="8.01" y2="8"/>
      <path d="M12 16v-5m0 2a2 2 0 0 1 4 0v3"/>
    </g>`;
  }
  if (key === 'email') {
    return `<g fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="3"/>
      <path d="M3 6l9 7 9-7"/>
    </g>`;
  }
  if (key === 'location') {
    return `<g fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 21s-6-5.33-6-10a6 6 0 1 1 12 0c0 4.67-6 10-6 10z"/>
      <circle cx="12" cy="11" r="2"/>
    </g>`;
  }
  return `<g fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="4" y="4" width="16" height="16" rx="3"/>
    <path d="M9 9h6v6H9z"/>
  </g>`;
}

function renderIcon(iconKey, fillColor, size = 24, x = 0, y = 0) {
  const siKey = STACK_ICON_MAP[iconKey] || LINK_ICON_MAP[iconKey?.toLowerCase()];
  const icon = siKey ? simpleIcons[siKey] : null;
  const scale = size / 24;
  if (icon && icon.path) {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${icon.path}" fill="${fillColor}"/></g>`;
  }
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">${getLineIcon(iconKey, fillColor)}</g>`;
}

async function buildFontCss(font400, font700, textContent) {
  const chars = Array.from(new Set(textContent + ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,:-_()/@')).join('');
  const [sub400, sub700] = await Promise.all([
    subsetFont(font400, chars, { targetFormat: 'woff2' }),
    subsetFont(font700, chars, { targetFormat: 'woff2' }),
  ]);
  return `@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url(data:font/woff2;base64,${Buffer.from(sub400).toString('base64')}) format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url(data:font/woff2;base64,${Buffer.from(sub700).toString('base64')}) format('woff2');
}`;
}

async function loadAvatarGrid(avatarPath) {
  const size = 40;
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  try {
    const absPath = path.join(ROOT, avatarPath);
    await fs.access(absPath);
    const { data } = await sharp(absPath)
      .resize(size, size, { fit: 'cover', position: 'attention' })
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true });

    // Estimate plain background luminance from the 4 corners
    const corners = [
      data[0],
      data[size - 1],
      data[(size - 1) * size],
      data[size * size - 1],
    ];
    const bgLum = corners.reduce((a, b) => a + b, 0) / corners.length;
    const isLightBg = bgLum > 200;
    const isDarkBg = bgLum < 35;

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const lum = data[r * size + c];
        if ((isLightBg && Math.abs(lum - bgLum) < 22) || (isDarkBg && Math.abs(lum - bgLum) < 18)) {
          grid[r][c] = 0;
        } else {
          // 1..7 shade index (1 = brightest, 7 = darkest)
          const level = Math.min(7, Math.max(1, Math.ceil(((255 - lum) / 255) * 7)));
          grid[r][c] = level;
        }
      }
    }
    return { grid, fromImage: true };
  } catch {
    // Deterministic 40x40 geometric portrait silhouette fallback if avatar.jpg is not present yet
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const dx = c - 19.5;
        const dyHead = r - 14.5;
        const inHead = dx * dx + dyHead * dyHead <= 72;
        const dyBody = r - 35;
        const inBody = r >= 24 && (dx * dx) / 170 + (dyBody * dyBody) / 130 <= 1;
        if (inHead || inBody) {
          const dist = Math.sqrt(dx * dx + (r - 18) * (r - 18));
          const level = Math.min(7, Math.max(1, Math.round(7 - (dist / 22) * 5)));
          grid[r][c] = level;
        }
      }
    }
    return { grid, fromImage: false };
  }
}

function loadFallbackCalendar() {
  const weeks = [];
  const rand = seededRand(20260101);
  const now = new Date('2026-12-31T00:00:00Z');
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - 52 * 7);
  for (let w = 0; w < 53; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start);
      dt.setUTCDate(start.getUTCDate() + w * 7 + d);
      const r = rand();
      const count = r > 0.78 ? Math.floor(r * 10) : r > 0.5 ? 2 : r > 0.32 ? 1 : 0;
      contributionDays.push({
        date: dt.toISOString().slice(0, 10),
        contributionCount: count,
      });
    }
    weeks.push({ contributionDays });
  }
  return { totalContributions: 0, weeks };
}

function computeStreaks(calendar) {
  const days = [];
  for (const w of calendar.weeks || []) {
    for (const d of w.contributionDays || []) {
      days.push(d);
    }
  }
  let longest = 0;
  let longestStart = -1;
  let longestEnd = -1;
  let cur = 0;
  let curStart = 0;

  for (let i = 0; i < days.length; i++) {
    if ((days[i].contributionCount || 0) > 0) {
      if (cur === 0) curStart = i;
      cur++;
      if (cur > longest) {
        longest = cur;
        longestStart = curStart;
        longestEnd = i;
      }
    } else {
      cur = 0;
    }
  }

  // Current streak from the end (allow today being 0 if yesterday > 0)
  let currentStreak = 0;
  let idx = days.length - 1;
  if (idx >= 0 && (days[idx].contributionCount || 0) === 0) idx--;
  while (idx >= 0 && (days[idx].contributionCount || 0) > 0) {
    currentStreak++;
    idx--;
  }

  const total =
    calendar.totalContributions ||
    days.reduce((sum, d) => sum + (d.contributionCount || 0), 0);

  return { days, longest, longestStart, longestEnd, currentStreak, total };
}

async function wrapSvg({ width, height, duration = 12, body, extraCss = '', textContent = '', font400, font700 }) {
  const fontCss = await buildFontCss(font400, font700, textContent);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
  <style>
    ${fontCss}
    svg {
      font-family: 'JetBrains Mono', monospace;
    }
    .pop {
      transform-box: fill-box;
      transform-origin: center;
      animation: sq-loop ${duration}s ease-in-out infinite;
    }
    @keyframes sq-loop {
      0%, 70% { opacity: 1; transform: scale(1); }
      76%, 81% { opacity: 0; transform: scale(0.25); }
      92%, 100% { opacity: 1; transform: scale(1); }
    }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>
  ${body}
</svg>
`;
}

// 1. HEADER CARD (1280x420)
async function renderHeader(config, avatarGrid, themeName, fonts) {
  const t = THEMES[themeName];
  const width = 1280;
  const height = 420;
  const duration = 12;

  // Left 40x40 portrait grid
  const avCell = 8;
  const avSq = 6.5;
  const avX = 44;
  const avY = 50;
  const shades = themeName === 'dark' ? [...t.avatarShades].reverse() : t.avatarShades;

  let avatarSvg = '';
  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      const level = avatarGrid[r][c];
      const x = avX + c * avCell;
      const y = avY + r * avCell;
      if (level === 0) {
        avatarSvg += `<rect x="${x}" y="${y}" width="${avSq}" height="${avSq}" rx="1.5" fill="${t.emptySq}"/>`;
      } else {
        const fill = shades[level - 1];
        const delay = ((r + c) * 0.015).toFixed(3);
        avatarSvg += `<rect class="pop" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${avSq}" height="${avSq}" rx="1.5" fill="${fill}"/>`;
      }
    }
  }

  // Right 5x7 pixel font name on contribution grid (39x9)
  const name = (config.name || 'TAHIRI').toUpperCase();
  const cols = 39;
  const rows = 9;
  const gCell = 19;
  const gSq = 15;
  const gX = 408;
  const gY = 48;

  const letterCols = name.length * 5 + Math.max(0, name.length - 1);
  const offsetCol = Math.max(1, Math.floor((cols - letterCols) / 2));
  const offsetRow = 1;

  const isLetterPixel = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (let i = 0; i < name.length; i++) {
    const glyph = PIXEL_FONT[name[i]] || PIXEL_FONT[' '];
    const startC = offsetCol + i * 6;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] === '1' && startC + c < cols && offsetRow + r < rows) {
          isLetterPixel[offsetRow + r][startC + c] = true;
        }
      }
    }
  }

  const rand = seededRand(4242);
  let gridSvg = '';
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const x = gX + c * gCell;
      const y = gY + r * gCell;
      const delay = (c * 0.028 + r * 0.012).toFixed(3);
      const randLevel = Math.floor(rand() * 4) + 1;
      const randFill = t.graphLevels[randLevel];
      if (isLetterPixel[r][c]) {
        gridSvg += `<rect class="px-lit" style="--bg-col:${randFill};animation-delay:${delay}s" x="${x}" y="${y}" width="${gSq}" height="${gSq}" rx="3" fill="${t.accent}"/>`;
      } else {
        gridSvg += `<rect class="px-dim" style="--bg-col:${randFill};animation-delay:${delay}s" x="${x}" y="${y}" width="${gSq}" height="${gSq}" rx="3" fill="${t.emptySq}"/>`;
      }
    }
  }

  const roleLines = wrapText(config.role, 56);
  const roleY = 258;
  const roleSvg = roleLines
    .map(
      (line, idx) =>
        `<text x="${gX}" y="${roleY + idx * 28}" font-size="18" font-weight="400" fill="${t.text}">${esc(line)}</text>`
    )
    .join('\n');

  const locY = roleY + roleLines.length * 28 + 26;
  const textContent = `${config.name} ${config.role} ${config.location} @${config.username}`;

  const extraCss = `
    .px-lit {
      transform-box: fill-box;
      transform-origin: center;
      animation: lit-sweep ${duration}s ease-in-out infinite;
    }
    .px-dim {
      animation: dim-sweep ${duration}s ease-in-out infinite;
    }
    @keyframes lit-sweep {
      0%, 68% { fill: ${t.accent}; opacity: 1; transform: scale(1); }
      74%, 80% { fill: var(--bg-col, ${t.graphLevels[2]}); opacity: 0.55; transform: scale(0.85); }
      90%, 100% { fill: ${t.accent}; opacity: 1; transform: scale(1); }
    }
    @keyframes dim-sweep {
      0%, 68% { fill: var(--bg-col, ${t.emptySq}); opacity: 0.25; }
      74%, 80% { fill: var(--bg-col, ${t.graphLevels[1]}); opacity: 0.85; }
      90%, 100% { fill: var(--bg-col, ${t.emptySq}); opacity: 0.25; }
    }
  `;

  const body = `
    <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${t.cardBg}" stroke="${t.border}"/>
    <rect x="${avX - 10}" y="${avY - 10}" width="340" height="340" rx="10" fill="${t.tileBg}" stroke="${t.border}"/>
    ${avatarSvg}
    ${gridSvg}
    ${roleSvg}
    <g transform="translate(${gX}, ${locY - 16})">
      ${getLineIcon('location', t.accent)}
    </g>
    <text x="${gX + 30}" y="${locY}" font-size="15" font-weight="400" fill="${t.muted}">${esc(config.location)}</text>
    <rect x="${width - 230}" y="${locY - 20}" width="186" height="28" rx="6" fill="${t.accentSoft}"/>
    <text x="${width - 137}" y="${locY - 1}" text-anchor="middle" font-size="13" font-weight="700" fill="${t.accentText}">@${esc(config.username)}</text>
  `;

  return wrapSvg({ width, height, duration, body, extraCss, textContent, ...fonts });
}

// 2. ABOUT CARD (git log --graph, 1280 wide)
async function renderAbout(config, themeName, fonts) {
  const t = THEMES[themeName];
  const width = 1280;
  const rowH = 54;
  const padTop = 64;
  const items = config.about || [];
  const height = padTop + items.length * rowH + 28;
  const duration = 12;

  const lineX = 54;
  const lineTop = padTop + 14;
  const lineBottom = padTop + (items.length - 1) * rowH + 14;
  const lineLen = Math.max(10, lineBottom - lineTop);

  let rowsSvg = '';
  let textContent = 'git log --graph --oneline (HEAD -> main) ';

  items.forEach((item, idx) => {
    const y = padTop + idx * rowH;
    const sha = shortSha(item.message);
    const isHead = idx === 0;
    const delay = (idx * 0.14).toFixed(2);
    textContent += `${sha} ${item.message} ${item.date} `;

    rowsSvg += `
      <g class="pop" style="animation-delay:${delay}s">
        <rect x="${lineX - 7}" y="${y + 7}" width="14" height="14" rx="3" fill="${isHead ? t.accent : t.cardBg}" stroke="${t.accent}" stroke-width="2.5"/>
        <text x="84" y="${y + 19}" font-size="14" font-weight="700" fill="${t.accent}">${sha}</text>
        ${isHead ? `<rect x="156" y="${y + 4}" width="128" height="22" rx="4" fill="${t.accentSoft}"/><text x="220" y="${y + 19}" text-anchor="middle" font-size="12" font-weight="700" fill="${t.accentText}">HEAD -&gt; main</text>` : ''}
        <text x="${isHead ? 298 : 156}" y="${y + 19}" font-size="14" font-weight="400" fill="${t.text}">${esc(item.message)}</text>
        <rect x="${width - 102}" y="${y + 4}" width="66" height="22" rx="4" fill="${t.tileBg}" stroke="${t.border}"/>
        <text x="${width - 69}" y="${y + 19}" text-anchor="middle" font-size="12" font-weight="700" fill="${t.muted}">${esc(item.date)}</text>
      </g>
    `;
  });

  const extraCss = `
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: draw-line ${duration}s ease-in-out infinite;
    }
    @keyframes draw-line {
      0%, 70% { stroke-dashoffset: 0; }
      76%, 81% { stroke-dashoffset: ${lineLen}; }
      92%, 100% { stroke-dashoffset: 0; }
    }
  `;

  const body = `
    <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${t.cardBg}" stroke="${t.border}"/>
    <rect x="28" y="20" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="50" y="31" font-size="14" font-weight="700" fill="${t.muted}">$ git log --graph --oneline</text>
    <line class="branch-line" x1="${lineX}" y1="${lineTop}" x2="${lineX}" y2="${lineBottom}" stroke="${t.accent}" stroke-width="2.5" stroke-linecap="round"/>
    ${rowsSvg}
  `;

  return wrapSvg({ width, height, duration, body, extraCss, textContent, ...fonts });
}

// 3. STACK CARD (8 square tiles per row, 1280 wide)
async function renderStack(config, themeName, fonts) {
  const t = THEMES[themeName];
  const width = 1280;
  const cols = 8;
  const stack = config.stack || [];
  const rows = Math.ceil(stack.length / cols);
  const padX = 36;
  const padTop = 64;
  const gap = 16;
  const tileSize = Math.floor((width - padX * 2 - gap * (cols - 1)) / cols);
  const height = padTop + rows * tileSize + (rows - 1) * gap + 32;
  const duration = 11;

  let tilesSvg = '';
  let textContent = 'TECH STACK ';

  stack.forEach((tech, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = padX + c * (tileSize + gap);
    const y = padTop + r * (tileSize + gap);
    const delay = (idx * 0.055).toFixed(3);
    textContent += tech + ' ';

    tilesSvg += `
      <g class="flip" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileSize}" height="${tileSize}" rx="10" fill="${t.tileBg}" stroke="${t.border}"/>
        <rect x="${x + 10}" y="${y + 10}" width="8" height="8" rx="2" fill="${t.accent}" opacity="0.7"/>
        ${renderIcon(tech, t.text, 34, x + (tileSize - 34) / 2, y + 32)}
        <text x="${x + tileSize / 2}" y="${y + tileSize - 22}" text-anchor="middle" font-size="13" font-weight="700" fill="${t.text}">${esc(tech)}</text>
      </g>
    `;
  });

  const extraCss = `
    .flip {
      transform-box: fill-box;
      transform-origin: center;
      animation: tile-flip ${duration}s ease-in-out infinite;
    }
    @keyframes tile-flip {
      0%, 70% { opacity: 1; transform: scaleX(1) scaleY(1); }
      76%, 81% { opacity: 0; transform: scaleX(0.15) scaleY(0.85); }
      92%, 100% { opacity: 1; transform: scaleX(1) scaleY(1); }
    }
  `;

  const body = `
    <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${t.cardBg}" stroke="${t.border}"/>
    <rect x="36" y="22" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="58" y="33" font-size="14" font-weight="700" fill="${t.muted}">TECH STACK</text>
    ${tilesSvg}
  `;

  return wrapSvg({ width, height, duration, body, extraCss, textContent, ...fonts });
}

// 4. STATS CARD (630x340, half width, towers of stacked blocks on log scale)
async function renderStats(stats, themeName, fonts) {
  const t = THEMES[themeName];
  const width = 630;
  const height = 340;
  const duration = 12;

  const metrics = [
    { label: 'Commits', value: stats.commits ?? 0 },
    { label: 'PRs', value: stats.prs ?? 0 },
    { label: 'Issues', value: stats.issues ?? 0 },
    { label: 'Stars', value: stats.stars ?? 0 },
    { label: 'Repos', value: stats.repos ?? 0 },
  ];

  const maxBlocks = 9;
  const blockW = 54;
  const blockH = 18;
  const blockGap = 4;
  const baseLineY = 278;
  const startX = 65;
  const colStep = 110;

  let towersSvg = '';
  let textContent = 'GITHUB STATS ';

  metrics.forEach((m, idx) => {
    const cx = startX + idx * colStep;
    const count = m.value > 0 ? Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(m.value + 1) * 2.6))) : 1;
    textContent += `${m.label} ${m.value} `;

    // Ghost background blocks
    for (let b = 0; b < maxBlocks; b++) {
      const y = baseLineY - (b + 1) * (blockH + blockGap);
      towersSvg += `<rect x="${cx - blockW / 2}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${t.emptySq}" opacity="0.45"/>`;
    }

    // Active stacked blocks
    for (let b = 0; b < count; b++) {
      const y = baseLineY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, Math.max(1, Math.ceil(((b + 1) / maxBlocks) * 4)));
      const fill = t.graphLevels[shadeIdx];
      const delay = (idx * 0.08 + b * 0.05).toFixed(3);
      towersSvg += `<rect class="pop" style="animation-delay:${delay}s" x="${cx - blockW / 2}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${fill}"/>`;
    }

    const topY = baseLineY - count * (blockH + blockGap) - 10;
    const valDelay = (idx * 0.08 + count * 0.05).toFixed(3);
    towersSvg += `
      <text class="pop" style="animation-delay:${valDelay}s" x="${cx}" y="${topY}" text-anchor="middle" font-size="16" font-weight="700" fill="${t.text}">${m.value}</text>
      <text x="${cx}" y="${baseLineY + 24}" text-anchor="middle" font-size="13" font-weight="700" fill="${t.muted}">${esc(m.label)}</text>
    `;
  });

  const body = `
    <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${t.cardBg}" stroke="${t.border}"/>
    <rect x="28" y="22" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="50" y="33" font-size="14" font-weight="700" fill="${t.muted}">GITHUB STATS (LOG SCALE)</text>
    ${towersSvg}
  `;

  return wrapSvg({ width, height, duration, body, textContent, ...fonts });
}

// 5. LANGUAGES CARD (630x340, half width, 10x10 grid = 1% per square + legend)
async function renderLanguages(languages, themeName, fonts) {
  const t = THEMES[themeName];
  const width = 630;
  const height = 340;
  const duration = 13;

  const topLangs = (languages && languages.length > 0)
    ? languages.slice(0, 5)
    : [
        { name: 'Python', color: '#3572A5', percent: 48 },
        { name: 'JavaScript', color: '#f1e05a', percent: 30 },
        { name: 'C', color: '#555555', percent: 12 },
        { name: 'HTML', color: '#e34c26', percent: 10 },
      ];

  const totalTop = topLangs.reduce((s, l) => s + l.percent, 0) || 100;
  const normalized = topLangs.map((l) => ({
    ...l,
    squares: Math.round((l.percent / totalTop) * 100),
  }));
  // Adjust rounding to sum exactly to 100
  let sumSq = normalized.reduce((s, l) => s + l.squares, 0);
  if (normalized.length > 0 && sumSq !== 100) {
    normalized[0].squares += 100 - sumSq;
  }

  const squareColors = [];
  for (const lang of normalized) {
    for (let i = 0; i < lang.squares; i++) {
      squareColors.push(lang.color || t.accent);
    }
  }

  const gridX = 36;
  const gridY = 66;
  const cell = 24;
  const sq = 20;
  let gridSvg = '';

  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gridX + c * cell;
    const y = gridY + r * cell;
    const fill = squareColors[i] || t.emptySq;
    const delay = (i * 0.015).toFixed(3);
    gridSvg += `<rect class="pop" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${fill}"/>`;
  }

  let legendSvg = '';
  let textContent = 'TOP LANGUAGES ';
  const legX = 314;
  const legY = 82;

  normalized.forEach((lang, idx) => {
    const y = legY + idx * 44;
    const pct = lang.percent.toFixed(1);
    textContent += `${lang.name} ${pct}% `;
    const delay = (idx * 0.1).toFixed(2);
    legendSvg += `
      <g class="pop" style="animation-delay:${delay}s">
        <rect x="${legX}" y="${y}" width="16" height="16" rx="4" fill="${lang.color || t.accent}"/>
        <text x="${legX + 28}" y="${y + 13}" font-size="15" font-weight="700" fill="${t.text}">${esc(lang.name)}</text>
        <text x="${width - 36}" y="${y + 13}" text-anchor="end" font-size="14" font-weight="400" fill="${t.muted}">${pct}%</text>
      </g>
    `;
  });

  const body = `
    <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${t.cardBg}" stroke="${t.border}"/>
    <rect x="28" y="22" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="50" y="33" font-size="14" font-weight="700" fill="${t.muted}">TOP LANGUAGES (10x10 = 100%)</text>
    ${gridSvg}
    ${legendSvg}
  `;

  return wrapSvg({ width, height, duration, body, textContent, ...fonts });
}

// 6. STREAK CARD (1280 wide, full year graph + longest streak lighting up one by one)
async function renderStreak(calendar, themeName, fonts) {
  const t = THEMES[themeName];
  const width = 1280;
  const height = 280;
  const duration = 14;

  const { days, longest, longestStart, longestEnd, currentStreak, total } = computeStreaks(calendar);
  const weeks = calendar.weeks || [];
  const startX = 42;
  const startY = 74;
  const cell = 22.6;
  const sq = 18;

  let gridSvg = '';
  let flatIdx = 0;

  for (let w = 0; w < Math.min(53, weeks.length); w++) {
    const colDays = weeks[w].contributionDays || [];
    for (let d = 0; d < colDays.length; d++) {
      const day = colDays[d];
      const count = day.contributionCount || 0;
      const lvl = count === 0 ? 0 : count >= 8 ? 4 : count >= 4 ? 3 : count >= 2 ? 2 : 1;
      const fill = t.graphLevels[lvl];
      const x = (startX + w * cell).toFixed(1);
      const y = (startY + d * cell).toFixed(1);
      const inLongest = flatIdx >= longestStart && flatIdx <= longestEnd && longest > 0;

      if (inLongest) {
        const streakOffset = flatIdx - longestStart;
        const delay = (streakOffset * 0.045).toFixed(3);
        gridSvg += `<rect class="streak-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3.5" fill="${t.accent}" stroke="${t.text}" stroke-width="1"/>`;
      } else {
        gridSvg += `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3.5" fill="${fill}"/>`;
      }
      flatIdx++;
    }
  }

  const textContent = `CONTRIBUTION STREAK Total: ${total} Current: ${currentStreak}d Longest: ${longest}d`;
  const extraCss = `
    .streak-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: streak-pop ${duration}s ease-in-out infinite;
    }
    @keyframes streak-pop {
      0%, 68% { opacity: 1; transform: scale(1); }
      74%, 80% { opacity: 0.2; transform: scale(0.5); }
      90%, 100% { opacity: 1; transform: scale(1); }
    }
  `;

  const body = `
    <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${t.cardBg}" stroke="${t.border}"/>
    <rect x="42" y="24" width="12" height="12" rx="2" fill="${t.accent}"/>
    <text x="64" y="35" font-size="14" font-weight="700" fill="${t.muted}">CONTRIBUTION STREAK</text>
    <text x="${width - 42}" y="35" text-anchor="end" font-size="14" font-weight="700" fill="${t.text}">Total: <tspan fill="${t.accent}">${total}</tspan>   Current: <tspan fill="${t.accent}">${currentStreak}d</tspan>   Longest: <tspan fill="${t.accent}">${longest}d</tspan></text>
    ${gridSvg}
  `;

  return wrapSvg({ width, height, duration, body, extraCss, textContent, ...fonts });
}

// 7. PROJECT CARDS (630x220 each)
async function renderProject(project, index, themeName, fonts) {
  const t = THEMES[themeName];
  const width = 630;
  const height = 220;
  const duration = 11 + (index % 3);

  const descLines = wrapText(project.description, 54).slice(0, 3);
  let descSvg = '';
  descLines.forEach((line, i) => {
    descSvg += `<text x="32" y="${88 + i * 24}" font-size="14" font-weight="400" fill="${t.muted}">${esc(line)}</text>`;
  });

  // Tags as square pills
  let tagX = 32;
  const tagY = 166;
  let tagsSvg = '';
  let textContent = `${project.name} ${project.description} ${project.language} `;
  (project.tags || []).forEach((tag, i) => {
    const tagW = tag.length * 8.5 + 22;
    const delay = (i * 0.08).toFixed(2);
    textContent += tag + ' ';
    tagsSvg += `
      <g class="pop" style="animation-delay:${delay}s">
        <rect x="${tagX}" y="${tagY}" width="${tagW}" height="26" rx="5" fill="${t.tileBg}" stroke="${t.border}"/>
        <text x="${tagX + tagW / 2}" y="${tagY + 17}" text-anchor="middle" font-size="12" font-weight="700" fill="${t.text}">${esc(tag)}</text>
      </g>
    `;
    tagX += tagW + 10;
  });

  // Decorative 4x2 square accent matrix in top-right
  let cornerSvg = '';
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const delay = ((r * 4 + c) * 0.05).toFixed(2);
      const fill = (r + c) % 2 === 0 ? t.accent : t.emptySq;
      cornerSvg += `<rect class="pop" style="animation-delay:${delay}s" x="${width - 84 + c * 14}" y="${24 + r * 14}" width="10" height="10" rx="2" fill="${fill}"/>`;
    }
  }

  const body = `
    <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${t.cardBg}" stroke="${t.border}"/>
    <rect x="32" y="28" width="14" height="14" rx="3" fill="${t.accent}"/>
    <text x="56" y="41" font-size="19" font-weight="700" fill="${t.text}">${esc(project.name)}</text>
    ${cornerSvg}
    ${descSvg}
    ${tagsSvg}
    <rect x="${width - 122}" y="${tagY + 6}" width="10" height="10" rx="2" fill="${t.accent}"/>
    <text x="${width - 104}" y="${tagY + 16}" font-size="13" font-weight="700" fill="${t.muted}">${esc(project.language)}</text>
  `;

  return wrapSvg({ width, height, duration, body, textContent, ...fonts });
}

// 8. LINK CARDS (300x84 each)
async function renderLink(link, index, themeName, fonts) {
  const t = THEMES[themeName];
  const width = 300;
  const height = 84;
  const duration = 10 + (index % 3);

  let dotsSvg = '';
  for (let i = 0; i < 3; i++) {
    const delay = (i * 0.08).toFixed(2);
    dotsSvg += `<rect class="pop" style="animation-delay:${delay}s" x="${width - 54 + i * 12}" y="37" width="8" height="8" rx="2" fill="${i === 2 ? t.accent : t.emptySq}"/>`;
  }

  const body = `
    <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${t.cardBg}" stroke="${t.border}"/>
    <rect x="18" y="18" width="48" height="48" rx="10" fill="${t.tileBg}" stroke="${t.border}"/>
    ${renderIcon(link.icon || link.label, t.accent, 26, 29, 29)}
    <text x="82" y="48" font-size="17" font-weight="700" fill="${t.text}">${esc(link.label)}</text>
    ${dotsSvg}
  `;

  return wrapSvg({ width, height, duration, body, textContent: link.label, ...fonts });
}

function pictureTag(name, alt, widthAttr) {
  return `<picture>
    <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg">
    <img src="profile/cards/${name}-light.svg" alt="${esc(alt)}" width="${widthAttr}">
  </picture>`;
}

function buildReadme(config) {
  const projects = config.projects || [];
  const links = config.links || [];

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((p, j) => {
      const idx = i + j + 1;
      return `<a href="${esc(p.url)}">${pictureTag(`project-${idx}`, `${p.name}: ${p.description}`, '49%')}</a>`;
    });
    projectRows.push(`<p align="center">\n  ${pair.join('\n  ')}\n</p>`);
  }

  const linkItems = links.map(
    (l) => `<a href="${esc(l.url)}">${pictureTag(`link-${l.icon || l.label.toLowerCase()}`, `${l.label} link`, '23%')}</a>`
  );

  return `<p align="center">
  ${pictureTag('header', `${config.name} - ${config.role}`, '100%')}
</p>

<p align="center">
  ${pictureTag('about', `${config.name} developer journey git log`, '100%')}
</p>

<p align="center">
  ${pictureTag('stack', `${config.name} tech stack`, '100%')}
</p>

<p align="center">
  ${pictureTag('stats', `${config.username} GitHub statistics`, '49%')}
  ${pictureTag('languages', `${config.username} top programming languages`, '49%')}
</p>

<p align="center">
  ${pictureTag('streak', `${config.username} GitHub contribution streak`, '100%')}
</p>

${projectRows.join('\n\n')}

<p align="center">
  ${linkItems.join('\n  ')}
</p>
`;
}

async function main() {
  const [configRaw, font400, font700] = await Promise.all([
    fs.readFile(CONFIG_PATH, 'utf8'),
    fs.readFile(FONT_400_PATH),
    fs.readFile(FONT_700_PATH),
  ]);
  const config = JSON.parse(configRaw);
  const fonts = { font400, font700 };

  let ghData = null;
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    ghData = JSON.parse(raw);
  } catch {
    console.log('No profile/data/github.json found; using fallback stats and calendar.');
  }

  const stats = ghData?.stats ?? { commits: 0, prs: 0, issues: 0, stars: 0, repos: 0, followers: 0 };
  const languages = ghData?.languages ?? [];
  const calendar = ghData?.calendar?.weeks?.length ? ghData.calendar : loadFallbackCalendar();

  const { grid: avatarGrid, fromImage } = await loadAvatarGrid(config.avatar || 'profile/avatar.jpg');
  if (!fromImage) {
    console.log(`Note: ${config.avatar || 'profile/avatar.jpg'} not found; using geometric portrait placeholder.`);
  }

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const jobs = [];
  for (const themeName of ['light', 'dark']) {
    jobs.push(
      renderHeader(config, avatarGrid, themeName, fonts).then((svg) =>
        fs.writeFile(path.join(CARDS_DIR, `header-${themeName}.svg`), svg, 'utf8')
      ),
      renderAbout(config, themeName, fonts).then((svg) =>
        fs.writeFile(path.join(CARDS_DIR, `about-${themeName}.svg`), svg, 'utf8')
      ),
      renderStack(config, themeName, fonts).then((svg) =>
        fs.writeFile(path.join(CARDS_DIR, `stack-${themeName}.svg`), svg, 'utf8')
      ),
      renderStats(stats, themeName, fonts).then((svg) =>
        fs.writeFile(path.join(CARDS_DIR, `stats-${themeName}.svg`), svg, 'utf8')
      ),
      renderLanguages(languages, themeName, fonts).then((svg) =>
        fs.writeFile(path.join(CARDS_DIR, `languages-${themeName}.svg`), svg, 'utf8')
      ),
      renderStreak(calendar, themeName, fonts).then((svg) =>
        fs.writeFile(path.join(CARDS_DIR, `streak-${themeName}.svg`), svg, 'utf8')
      )
    );

    (config.projects || []).forEach((project, idx) => {
      jobs.push(
        renderProject(project, idx, themeName, fonts).then((svg) =>
          fs.writeFile(path.join(CARDS_DIR, `project-${idx + 1}-${themeName}.svg`), svg, 'utf8')
        )
      );
    });

    (config.links || []).forEach((link, idx) => {
      const slug = (link.icon || link.label).toLowerCase();
      jobs.push(
        renderLink(link, idx, themeName, fonts).then((svg) =>
          fs.writeFile(path.join(CARDS_DIR, `link-${slug}-${themeName}.svg`), svg, 'utf8')
        )
      );
    });
  }

  await Promise.all(jobs);
  await fs.writeFile(README_PATH, buildReadme(config), 'utf8');
  console.log(`Rendered ${jobs.length} SVG cards to profile/cards/ and updated README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
