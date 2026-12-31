function nearestPaletteIndex(r, g, b) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < YARN_PALETTE.length; i++) {
    const p = YARN_PALETTE[i].rgb;
    const dr = p[0] - r;
    const dg = p[1] - g;
    const db = p[2] - b;
    const d = dr * dr + dg * dg + db * db;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function exportWIF(d) {
  const lines = [];
  lines.push('[WIF]');
  lines.push('Version=1.1');
  lines.push('Date=' + new Date().toISOString().slice(0, 10));
  lines.push('Developers=loom');
  lines.push('Source Program=loom');
  lines.push('');

  lines.push('[CONTENTS]');
  lines.push('COLOR PALETTE=yes');
  lines.push('TEXT=yes');
  lines.push('WEAVING=yes');
  lines.push('WARP=yes');
  lines.push('WEFT=yes');
  lines.push('COLOR TABLE=yes');
  lines.push('THREADING=yes');
  if (d.useLiftplan) {
    lines.push('LIFTPLAN=yes');
  } else {
    lines.push('TIEUP=yes');
    lines.push('TREADLING=yes');
  }
  lines.push('WARP COLORS=yes');
  lines.push('WEFT COLORS=yes');
  lines.push('');

  lines.push('[TEXT]');
  lines.push('Title=' + (d.name || 'Untitled'));
  lines.push('');

  lines.push('[WEAVING]');
  lines.push('Shafts=' + d.shafts);
  lines.push('Treadles=' + d.treadles);
  lines.push('Rising Shed=' + (d.risingShed ? 'yes' : 'no'));
  lines.push('');

  lines.push('[WARP]');
  lines.push('Threads=' + d.warpCount);
  lines.push('Units=inches');
  lines.push('Spacing=' + (1 / d.epi).toFixed(4));
  lines.push('Color=1');
  lines.push('');

  lines.push('[WEFT]');
  lines.push('Threads=' + d.weftCount);
  lines.push('Units=inches');
  lines.push('Spacing=' + (1 / d.ppi).toFixed(4));
  lines.push('Color=2');
  lines.push('');

  lines.push('[COLOR PALETTE]');
  lines.push('Entries=' + YARN_PALETTE.length);
  lines.push('Range=0,999');
  lines.push('');

  lines.push('[COLOR TABLE]');
  for (let i = 0; i < YARN_PALETTE.length; i++) {
    const rgb = YARN_PALETTE[i].rgb;
    const r = Math.round((rgb[0] / 255) * 999);
    const g = Math.round((rgb[1] / 255) * 999);
    const b = Math.round((rgb[2] / 255) * 999);
    lines.push((i + 1) + '=' + r + ',' + g + ',' + b);
  }
  lines.push('');

  lines.push('[THREADING]');
  for (let x = 0; x < d.warpCount; x++) {
    if (d.threading[x] >= 0) lines.push((x + 1) + '=' + (d.threading[x] + 1));
  }
  lines.push('');

  if (d.useLiftplan) {
    lines.push('[LIFTPLAN]');
    for (let y = 0; y < d.weftCount; y++) {
      const lifted = [];
      for (let s = 0; s < d.shafts; s++) {
        if (d.liftplan[y * d.shafts + s]) lifted.push(s + 1);
      }
      if (lifted.length) lines.push((y + 1) + '=' + lifted.join(','));
    }
    lines.push('');
  } else {
    lines.push('[TIEUP]');
    for (let t = 0; t < d.treadles; t++) {
      const tied = [];
      for (let s = 0; s < d.shafts; s++) {
        if (d.tieup[s * d.treadles + t]) tied.push(s + 1);
      }
      if (tied.length) lines.push((t + 1) + '=' + tied.join(','));
    }
    lines.push('');

    lines.push('[TREADLING]');
    for (let y = 0; y < d.weftCount; y++) {
      if (d.treadling[y] >= 0) lines.push((y + 1) + '=' + (d.treadling[y] + 1));
    }
    lines.push('');
  }

  lines.push('[WARP COLORS]');
  for (let x = 0; x < d.warpCount; x++) {
    lines.push((x + 1) + '=' + (d.warpColors[x] + 1));
  }
  lines.push('');

  lines.push('[WEFT COLORS]');
  for (let y = 0; y < d.weftCount; y++) {
    lines.push((y + 1) + '=' + (d.weftColors[y] + 1));
  }
  lines.push('');

  return lines.join('\n');
}

function parseWIF(text) {
  const sections = Object.create(null);
  let cur = null;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith(';')) continue;
    if (line.startsWith('[') && line.endsWith(']')) {
      cur = line.slice(1, -1).trim().toUpperCase();
      if (!sections[cur]) sections[cur] = Object.create(null);
      continue;
    }
    if (!cur) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim();
    sections[cur][k] = v;
  }

  const weav = sections.WEAVING || {};
  const warpSec = sections.WARP || {};
  const weftSec = sections.WEFT || {};
  const textSec = sections.TEXT || {};
  const palSec = sections['COLOR PALETTE'] || {};
  const colTable = sections['COLOR TABLE'] || {};

  const shafts = Math.max(2, Math.min(16, parseInt(weav.Shafts, 10) || 8));
  const treadles = Math.max(2, Math.min(16, parseInt(weav.Treadles, 10) || shafts));
  const warpCount = Math.max(8, Math.min(96, parseInt(warpSec.Threads, 10) || 48));
  const weftCount = Math.max(8, Math.min(96, parseInt(weftSec.Threads, 10) || 48));
  const risingShed = (weav['Rising Shed'] || 'yes').toLowerCase() !== 'no';
  const hasLiftplan = Boolean(sections.LIFTPLAN && !sections.TREADLING);

  const spacing = parseFloat(warpSec.Spacing);
  const epi = spacing > 0 ? Math.max(12, Math.min(40, Math.round(1 / spacing))) : 24;

  const d = createDraft({
    name: textSec.Title || 'Imported WIF',
    warpCount,
    weftCount,
    shafts,
    treadles,
    risingShed,
    useLiftplan: hasLiftplan,
    epi
  });

  // Map WIF color table entries to closest local yarn swatch
  let maxRange = 999;
  if (palSec.Range) {
    const parts = palSec.Range.split(',');
    const hi = parseFloat(parts[1]);
    if (hi > 0) maxRange = hi;
  }
  const colorMap = Object.create(null);
  for (const k of Object.keys(colTable)) {
    const vals = colTable[k].split(',').map((s) => parseFloat(s.trim()));
    if (vals.length >= 3) {
      const r = Math.round((vals[0] / maxRange) * 255);
      const g = Math.round((vals[1] / maxRange) * 255);
      const b = Math.round((vals[2] / maxRange) * 255);
      colorMap[k] = nearestPaletteIndex(r, g, b);
    }
  }

  const defWarpC = colorMap[warpSec.Color] !== undefined ? colorMap[warpSec.Color] : 0;
  const defWeftC = colorMap[weftSec.Color] !== undefined ? colorMap[weftSec.Color] : 1;
  d.warpColors.fill(defWarpC);
  d.weftColors.fill(defWeftC);

  const thr = sections.THREADING || {};
  for (const k of Object.keys(thr)) {
    const x = parseInt(k, 10) - 1;
    const s = parseInt(thr[k], 10) - 1;
    if (x >= 0 && x < warpCount && s >= 0 && s < shafts) d.threading[x] = s;
  }

  if (sections.TIEUP) {
    for (const k of Object.keys(sections.TIEUP)) {
      const t = parseInt(k, 10) - 1;
      if (t < 0 || t >= treadles) continue;
      for (const tok of sections.TIEUP[k].split(',')) {
        const s = parseInt(tok.trim(), 10) - 1;
        if (s >= 0 && s < shafts) d.tieup[s * treadles + t] = 1;
      }
    }
  }

  if (sections.TREADLING) {
    for (const k of Object.keys(sections.TREADLING)) {
      const y = parseInt(k, 10) - 1;
      const t = parseInt(sections.TREADLING[k].split(',')[0], 10) - 1;
      if (y >= 0 && y < weftCount && t >= 0 && t < treadles) d.treadling[y] = t;
    }
  }

  if (sections.LIFTPLAN) {
    for (const k of Object.keys(sections.LIFTPLAN)) {
      const y = parseInt(k, 10) - 1;
      if (y < 0 || y >= weftCount) continue;
      for (const tok of sections.LIFTPLAN[k].split(',')) {
        const s = parseInt(tok.trim(), 10) - 1;
        if (s >= 0 && s < shafts) d.liftplan[y * shafts + s] = 1;
      }
    }
    if (!sections.TREADLING) deriveTieupFromLiftplan(d);
  } else {
    syncLiftplanFromTieup(d);
  }

  if (sections['WARP COLORS']) {
    for (const k of Object.keys(sections['WARP COLORS'])) {
      const x = parseInt(k, 10) - 1;
      const mapped = colorMap[sections['WARP COLORS'][k]];
      if (x >= 0 && x < warpCount && mapped !== undefined) d.warpColors[x] = mapped;
    }
  }

  if (sections['WEFT COLORS']) {
    for (const k of Object.keys(sections['WEFT COLORS'])) {
      const y = parseInt(k, 10) - 1;
      const mapped = colorMap[sections['WEFT COLORS'][k]];
      if (y >= 0 && y < weftCount && mapped !== undefined) d.weftColors[y] = mapped;
    }
  }

  computeDrawdown(d);
  return d;
}