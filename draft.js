const YARN_PALETTE = [
  { name: 'Unbleached Ecru', hex: '#ece6d8', rgb: [236, 230, 216], twist: 'Z' },
  { name: 'Charcoal Wool', hex: '#282624', rgb: [40, 38, 36], twist: 'Z' },
  { name: 'Indigo Vat', hex: '#263d5c', rgb: [38, 61, 92], twist: 'Z' },
  { name: 'Madder Rust', hex: '#9e3b2e', rgb: [158, 59, 46], twist: 'S' },
  { name: 'Ochre Weld', hex: '#c89634', rgb: [200, 150, 52], twist: 'Z' },
  { name: 'Lichen Moss', hex: '#546b47', rgb: [84, 107, 71], twist: 'S' },
  { name: 'Raw Flax', hex: '#bfa984', rgb: [191, 169, 132], twist: 'Z' },
  { name: 'Slate Heather', hex: '#5d6770', rgb: [93, 103, 112], twist: 'Z' },
  { name: 'Walnut Bark', hex: '#5c402c', rgb: [92, 64, 44], twist: 'S' },
  { name: 'Woad Mist', hex: '#7691a6', rgb: [118, 145, 166], twist: 'Z' },
  { name: 'Cochineal Plum', hex: '#6e2d44', rgb: [110, 45, 68], twist: 'S' },
  { name: 'Chalk Linen', hex: '#f7f4ec', rgb: [247, 244, 236], twist: 'Z' }
];

function createDraft(opts) {
  const cfg = opts || {};
  const warpCount = cfg.warpCount || 48;
  const weftCount = cfg.weftCount || 48;
  const shafts = cfg.shafts || 8;
  const treadles = cfg.treadles || 8;

  const d = {
    name: cfg.name || 'Untitled',
    warpCount,
    weftCount,
    shafts,
    treadles,
    threading: new Int16Array(warpCount),
    tieup: new Uint8Array(shafts * treadles),
    treadling: new Int16Array(weftCount),
    liftplan: new Uint8Array(weftCount * shafts),
    warpColors: new Uint8Array(warpCount),
    weftColors: new Uint8Array(weftCount),
    drawdown: new Uint8Array(weftCount * warpCount),
    risingShed: cfg.risingShed !== undefined ? Boolean(cfg.risingShed) : true,
    useLiftplan: Boolean(cfg.useLiftplan),
    epi: cfg.epi || 24,
    ppi: cfg.ppi || cfg.epi || 24,
    tension: cfg.tension !== undefined ? cfg.tension : 0.75
  };

  d.threading.fill(-1);
  d.treadling.fill(-1);
  d.warpColors.fill(0);
  d.weftColors.fill(1);
  return d;
}

function cloneDraft(d) {
  return {
    name: d.name,
    warpCount: d.warpCount,
    weftCount: d.weftCount,
    shafts: d.shafts,
    treadles: d.treadles,
    threading: new Int16Array(d.threading),
    tieup: new Uint8Array(d.tieup),
    treadling: new Int16Array(d.treadling),
    liftplan: new Uint8Array(d.liftplan),
    warpColors: new Uint8Array(d.warpColors),
    weftColors: new Uint8Array(d.weftColors),
    drawdown: new Uint8Array(d.drawdown),
    risingShed: d.risingShed,
    useLiftplan: d.useLiftplan,
    epi: d.epi,
    ppi: d.ppi,
    tension: d.tension
  };
}

function syncLiftplanFromTieup(d) {
  const S = d.shafts;
  const T = d.treadles;
  d.liftplan.fill(0);
  for (let y = 0; y < d.weftCount; y++) {
    const tr = d.treadling[y];
    if (tr < 0 || tr >= T) continue;
    const rowOff = y * S;
    for (let s = 0; s < S; s++) {
      d.liftplan[rowOff + s] = d.tieup[s * T + tr];
    }
  }
}

function deriveTieupFromLiftplan(d) {
  const S = d.shafts;
  const patterns = [];
  const keyToTreadle = Object.create(null);

  for (let y = 0; y < d.weftCount; y++) {
    const rowOff = y * S;
    let key = '';
    let any = false;
    for (let s = 0; s < S; s++) {
      const bit = d.liftplan[rowOff + s] ? '1' : '0';
      if (bit === '1') any = true;
      key += bit;
    }
    if (!any) {
      d.treadling[y] = -1;
      continue;
    }
    if (keyToTreadle[key] === undefined) {
      if (patterns.length < 16) {
        keyToTreadle[key] = patterns.length;
        patterns.push(key);
      } else {
        keyToTreadle[key] = 0;
      }
    }
    d.treadling[y] = keyToTreadle[key];
  }

  const nextT = Math.max(d.treadles, patterns.length, 4);
  if (nextT !== d.treadles) {
    d.treadles = Math.min(16, nextT);
    d.tieup = new Uint8Array(S * d.treadles);
  } else {
    d.tieup.fill(0);
  }

  for (let t = 0; t < patterns.length && t < d.treadles; t++) {
    const pat = patterns[t];
    for (let s = 0; s < S; s++) {
      d.tieup[s * d.treadles + t] = pat[s] === '1' ? 1 : 0;
    }
  }
}

function computeDrawdown(d) {
  const W = d.warpCount;
  const H = d.weftCount;
  const S = d.shafts;
  const T = d.treadles;
  const dd = d.drawdown;
  const threading = d.threading;
  const rising = d.risingShed;

  if (d.useLiftplan) {
    const lp = d.liftplan;
    for (let y = 0; y < H; y++) {
      const lpRow = y * S;
      const ddRow = y * W;
      for (let x = 0; x < W; x++) {
        const s = threading[x];
        let marked = 0;
        if (s >= 0 && s < S) marked = lp[lpRow + s];
        dd[ddRow + x] = rising ? marked : (marked ? 0 : 1);
      }
    }
    return dd;
  }

  const tie = d.tieup;
  const treadling = d.treadling;
  for (let y = 0; y < H; y++) {
    const tr = treadling[y];
    const ddRow = y * W;
    for (let x = 0; x < W; x++) {
      const s = threading[x];
      let marked = 0;
      if (s >= 0 && s < S && tr >= 0 && tr < T) {
        marked = tie[s * T + tr];
      }
      dd[ddRow + x] = rising ? marked : (marked ? 0 : 1);
    }
  }
  return dd;
}

function setThreading(d, x, shaft) {
  if (x < 0 || x >= d.warpCount || shaft < -1 || shaft >= d.shafts) return false;
  if (d.threading[x] === shaft) return false;
  d.threading[x] = shaft;
  return true;
}

function setTreadling(d, y, treadle) {
  if (y < 0 || y >= d.weftCount || treadle < -1 || treadle >= d.treadles) return false;
  if (d.treadling[y] === treadle) return false;
  d.treadling[y] = treadle;
  if (!d.useLiftplan) syncLiftplanFromTieup(d);
  return true;
}

function setTieup(d, shaft, treadle, val) {
  if (shaft < 0 || shaft >= d.shafts || treadle < 0 || treadle >= d.treadles) return false;
  const idx = shaft * d.treadles + treadle;
  const next = val ? 1 : 0;
  if (d.tieup[idx] === next) return false;
  d.tieup[idx] = next;
  if (!d.useLiftplan) syncLiftplanFromTieup(d);
  return true;
}

function setLift(d, y, shaft, val) {
  if (y < 0 || y >= d.weftCount || shaft < 0 || shaft >= d.shafts) return false;
  const idx = y * d.shafts + shaft;
  const next = val ? 1 : 0;
  if (d.liftplan[idx] === next) return false;
  d.liftplan[idx] = next;
  return true;
}

function setWarpColor(d, x, colorIdx) {
  if (x < 0 || x >= d.warpCount || colorIdx < 0 || colorIdx >= YARN_PALETTE.length) return false;
  if (d.warpColors[x] === colorIdx) return false;
  d.warpColors[x] = colorIdx;
  return true;
}

function setWeftColor(d, y, colorIdx) {
  if (y < 0 || y >= d.weftCount || colorIdx < 0 || colorIdx >= YARN_PALETTE.length) return false;
  if (d.weftColors[y] === colorIdx) return false;
  d.weftColors[y] = colorIdx;
  return true;
}

function fillSequence(arr, seq) {
  if (!seq.length) return;
  for (let i = 0; i < arr.length; i++) {
    arr[i] = seq[i % seq.length];
  }
}

function detectLeadingSpan(arr, emptyVal) {
  let last = -1;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] !== emptyVal) last = i;
  }
  if (last < 0) return 0;
  // If the full array is already filled, detect its shortest period instead
  if (last === arr.length - 1) {
    for (let p = 1; p <= Math.floor(arr.length / 2); p++) {
      let ok = true;
      for (let i = p; i < arr.length; i++) {
        if (arr[i] !== arr[i % p]) {
          ok = false;
          break;
        }
      }
      if (ok) return p;
    }
    return Math.min(8, arr.length);
  }
  return last + 1;
}

function repeatQuadrant(d, zone) {
  if (zone === 'threading') {
    const span = detectLeadingSpan(d.threading, -1);
    if (span <= 0) return false;
    for (let x = span; x < d.warpCount; x++) {
      d.threading[x] = d.threading[x % span];
    }
    return true;
  }
  if (zone === 'treadling') {
    if (d.useLiftplan) {
      const S = d.shafts;
      let lastRow = -1;
      for (let y = 0; y < d.weftCount; y++) {
        for (let s = 0; s < S; s++) {
          if (d.liftplan[y * S + s]) {
            lastRow = y;
            break;
          }
        }
      }
      if (lastRow < 0) return false;
      const span = lastRow === d.weftCount - 1 ? Math.min(8, d.weftCount) : lastRow + 1;
      for (let y = span; y < d.weftCount; y++) {
        const src = (y % span) * S;
        const dst = y * S;
        for (let s = 0; s < S; s++) d.liftplan[dst + s] = d.liftplan[src + s];
      }
      return true;
    }
    const span = detectLeadingSpan(d.treadling, -1);
    if (span <= 0) return false;
    for (let y = span; y < d.weftCount; y++) {
      d.treadling[y] = d.treadling[y % span];
    }
    syncLiftplanFromTieup(d);
    return true;
  }
  if (zone === 'warpColor') {
    const bg = d.warpColors[d.warpCount - 1];
    const span = detectLeadingSpan(d.warpColors, bg);
    if (span <= 0) return false;
    for (let x = span; x < d.warpCount; x++) d.warpColors[x] = d.warpColors[x % span];
    return true;
  }
  if (zone === 'weftColor') {
    const bg = d.weftColors[d.weftCount - 1];
    const span = detectLeadingSpan(d.weftColors, bg);
    if (span <= 0) return false;
    for (let y = span; y < d.weftCount; y++) d.weftColors[y] = d.weftColors[y % span];
    return true;
  }
  return false;
}

function invertTieup(d) {
  if (d.useLiftplan) {
    for (let i = 0; i < d.liftplan.length; i++) d.liftplan[i] = d.liftplan[i] ? 0 : 1;
  } else {
    for (let i = 0; i < d.tieup.length; i++) d.tieup[i] = d.tieup[i] ? 0 : 1;
    syncLiftplanFromTieup(d);
  }
}

function mirrorThreading(d) {
  const half = Math.floor(d.warpCount / 2);
  for (let x = 0; x < half; x++) {
    const r = d.warpCount - 1 - x;
    const tmp = d.threading[x];
    d.threading[x] = d.threading[r];
    d.threading[r] = tmp;
  }
}

function shiftPattern(d, dx, dy) {
  if (dx) {
    const W = d.warpCount;
    const copyT = new Int16Array(d.threading);
    const copyC = new Uint8Array(d.warpColors);
    for (let x = 0; x < W; x++) {
      const sx = ((x - dx) % W + W) % W;
      d.threading[x] = copyT[sx];
      d.warpColors[x] = copyC[sx];
    }
  }
  if (dy) {
    const H = d.weftCount;
    const S = d.shafts;
    const copyTr = new Int16Array(d.treadling);
    const copyC = new Uint8Array(d.weftColors);
    const copyLp = new Uint8Array(d.liftplan);
    for (let y = 0; y < H; y++) {
      const sy = ((y - dy) % H + H) % H;
      d.treadling[y] = copyTr[sy];
      d.weftColors[y] = copyC[sy];
      for (let s = 0; s < S; s++) d.liftplan[y * S + s] = copyLp[sy * S + s];
    }
  }
}