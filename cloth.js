const clothCache = document.createElement('canvas');
const clothCacheCtx = clothCache.getContext('2d');
let clothCacheKey = '';

function shadeRgb(rgb, factor) {
  const r = Math.max(0, Math.min(255, Math.round(rgb[0] * factor)));
  const g = Math.max(0, Math.min(255, Math.round(rgb[1] * factor)));
  const b = Math.max(0, Math.min(255, Math.round(rgb[2] * factor)));
  return `rgb(${r},${g},${b})`;
}

function drawYarnCell(g, px, py, cell, isWarp, yarn, floatLen, posInFloat, tension, epi, seed) {
  const density = Math.max(0.55, Math.min(0.96, 0.56 + ((epi - 12) / 28) * 0.36));
  const thick = cell * density;
  const pad = (cell - thick) * 0.5;

  // Long floats sag slightly when warp tension is low
  const sagMag = floatLen >= 4 ? (1.0 - tension) * Math.min(3.5, (floatLen - 3) * 0.55) : 0;
  const midFrac = floatLen > 1 ? Math.sin(((posInFloat + 0.5) / floatLen) * Math.PI) : 0;
  const sag = sagMag * midFrac;

  // Crimp brightness: peaks in the middle of a float, dips at interlacement crossings
  const atStart = posInFloat === 0;
  const atEnd = posInFloat === floatLen - 1;
  const crimpDip = 0.76 + tension * 0.10;
  const crest = 1.06 + (floatLen >= 3 ? 0.04 : 0);

  const jitter = 0.96 + ((seed * 17) % 9) * 0.01;

  g.save();
  if (isWarp) {
    const x0 = px + pad + sag * 0.35;
    const y0 = py;
    const w = thick;
    const h = cell;

    g.fillStyle = 'rgba(20, 17, 14, 0.24)';
    g.fillRect(x0 + 1.1, y0, w, h);

    const gradX = g.createLinearGradient(x0, y0, x0 + w, y0);
    gradX.addColorStop(0, shadeRgb(yarn.rgb, 0.76 * jitter));
    gradX.addColorStop(0.38, shadeRgb(yarn.rgb, crest * jitter));
    gradX.addColorStop(0.72, shadeRgb(yarn.rgb, 0.96 * jitter));
    gradX.addColorStop(1, shadeRgb(yarn.rgb, 0.68 * jitter));
    g.fillStyle = gradX;
    g.fillRect(x0, y0, w, h);

    if (atStart || atEnd) {
      const gradY = g.createLinearGradient(x0, y0, x0, y0 + h);
      gradY.addColorStop(0, atStart ? `rgba(18, 15, 12, ${(1 - crimpDip).toFixed(2)})` : 'rgba(0,0,0,0)');
      gradY.addColorStop(0.32, 'rgba(0,0,0,0)');
      gradY.addColorStop(0.68, 'rgba(0,0,0,0)');
      gradY.addColorStop(1, atEnd ? `rgba(18, 15, 12, ${(1 - crimpDip).toFixed(2)})` : 'rgba(0,0,0,0)');
      g.fillStyle = gradY;
      g.fillRect(x0, y0, w, h);
    }

    if (cell >= 9) {
      const dir = yarn.twist === 'S' ? -1 : 1;
      g.strokeStyle = 'rgba(255, 252, 244, 0.14)';
      g.lineWidth = Math.max(0.7, cell * 0.06);
      g.beginPath();
      for (let t = 0.2; t <= 0.85; t += 0.32) {
        const yy = y0 + h * t;
        g.moveTo(x0 + w * 0.15, yy - dir * 1.4);
        g.lineTo(x0 + w * 0.85, yy + dir * 1.4);
      }
      g.stroke();
    }
  } else {
    const x0 = px;
    const y0 = py + pad + sag;
    const w = cell;
    const h = thick;

    g.fillStyle = 'rgba(20, 17, 14, 0.24)';
    g.fillRect(x0, y0 + 1.1, w, h);

    const gradY = g.createLinearGradient(x0, y0, x0, y0 + h);
    gradY.addColorStop(0, shadeRgb(yarn.rgb, 0.78 * jitter));
    gradY.addColorStop(0.38, shadeRgb(yarn.rgb, crest * jitter));
    gradY.addColorStop(0.72, shadeRgb(yarn.rgb, 0.95 * jitter));
    gradY.addColorStop(1, shadeRgb(yarn.rgb, 0.66 * jitter));
    g.fillStyle = gradY;
    g.fillRect(x0, y0, w, h);

    if (atStart || atEnd) {
      const gradX = g.createLinearGradient(x0, y0, x0 + w, y0);
      gradX.addColorStop(0, atStart ? `rgba(18, 15, 12, ${(1 - crimpDip).toFixed(2)})` : 'rgba(0,0,0,0)');
      gradX.addColorStop(0.32, 'rgba(0,0,0,0)');
      gradX.addColorStop(0.68, 'rgba(0,0,0,0)');
      gradX.addColorStop(1, atEnd ? `rgba(18, 15, 12, ${(1 - crimpDip).toFixed(2)})` : 'rgba(0,0,0,0)');
      g.fillStyle = gradX;
      g.fillRect(x0, y0, w, h);
    }

    if (cell >= 9) {
      const dir = yarn.twist === 'S' ? -1 : 1;
      g.strokeStyle = 'rgba(255, 252, 244, 0.14)';
      g.lineWidth = Math.max(0.7, cell * 0.06);
      g.beginPath();
      for (let t = 0.2; t <= 0.85; t += 0.32) {
        const xx = x0 + w * t;
        g.moveTo(xx - dir * 1.4, y0 + h * 0.15);
        g.lineTo(xx + dir * 1.4, y0 + h * 0.85);
      }
      g.stroke();
    }
  }
  g.restore();
}

function invalidateClothCache() {
  clothCacheKey = '';
}

function ensureClothCache(d, analysis, cellPx) {
  const key = `${d.warpCount}x${d.weftCount}:${d.epi}:${d.tension.toFixed(2)}:${cellPx}`;
  if (clothCacheKey === key) return clothCache;

  const W = d.warpCount;
  const H = d.weftCount;
  clothCache.width = W * cellPx;
  clothCache.height = H * cellPx;

  const g = clothCacheCtx;
  g.fillStyle = '#1b1815';
  g.fillRect(0, 0, clothCache.width, clothCache.height);

  const dd = d.drawdown;
  const tension = d.tension;
  const epi = d.epi;

  // Compute run start indices for crimp & sag positioning
  const runPos = new Uint16Array(W * H);
  for (let x = 0; x < W; x++) {
    let run = 0;
    for (let y = 0; y < H; y++) {
      const idx = y * W + x;
      if (dd[idx] === 1) {
        runPos[idx] = run++;
      } else {
        run = 0;
      }
    }
  }
  for (let y = 0; y < H; y++) {
    const rowOff = y * W;
    let run = 0;
    for (let x = 0; x < W; x++) {
      const idx = rowOff + x;
      if (dd[idx] === 0) {
        runPos[idx] = run++;
      } else {
        run = 0;
      }
    }
  }

  // Pass 1: under-threads (gives realistic peek-through at low EPI)
  for (let y = 0; y < H; y++) {
    const rowOff = y * W;
    const weftYarn = YARN_PALETTE[d.weftColors[y]] || YARN_PALETTE[1];
    for (let x = 0; x < W; x++) {
      const idx = rowOff + x;
      const warpYarn = YARN_PALETTE[d.warpColors[x]] || YARN_PALETTE[0];
      const px = x * cellPx;
      const py = y * cellPx;
      const isWarpOver = dd[idx] === 1;
      if (isWarpOver) {
        drawYarnCell(g, px, py, cellPx, false, weftYarn, 1, 0, tension, epi, x * 13 + y * 7);
      } else {
        drawYarnCell(g, px, py, cellPx, true, warpYarn, 1, 0, tension, epi, x * 7 + y * 13);
      }
    }
  }

  // Pass 2: over-threads with crimp, occlusion shadows, and float sag
  for (let y = 0; y < H; y++) {
    const rowOff = y * W;
    const weftYarn = YARN_PALETTE[d.weftColors[y]] || YARN_PALETTE[1];
    for (let x = 0; x < W; x++) {
      const idx = rowOff + x;
      const warpYarn = YARN_PALETTE[d.warpColors[x]] || YARN_PALETTE[0];
      const px = x * cellPx;
      const py = y * cellPx;
      const isWarpOver = dd[idx] === 1;
      const fl = analysis.floatLen[idx] || 1;
      if (isWarpOver) {
        drawYarnCell(g, px, py, cellPx, true, warpYarn, fl, runPos[idx], tension, epi, x * 19 + y * 5);
      } else {
        drawYarnCell(g, px, py, cellPx, false, weftYarn, fl, runPos[idx], tension, epi, x * 5 + y * 19);
      }
    }
  }

  clothCacheKey = key;
  return clothCache;
}