const CELL = 12;
const GAP = 10;
const COLOR_BAR = 12;

function computeLayout(d) {
  const W = d.warpCount;
  const H = d.weftCount;
  const S = d.shafts;
  const rightCols = d.useLiftplan ? S : d.treadles;

  const pad = 28;
  const warpColorY = pad;
  const threadingY = warpColorY + COLOR_BAR + 4;
  const drawdownY = threadingY + S * CELL + GAP;

  const drawdownX = pad;
  const tieupX = drawdownX + W * CELL + GAP;
  const weftColorX = tieupX + rightCols * CELL + 4;

  const totalW = weftColorX + COLOR_BAR + pad;
  const totalH = drawdownY + H * CELL + pad;

  return {
    W,
    H,
    S,
    rightCols,
    warpColor: { x: drawdownX, y: warpColorY, w: W * CELL, h: COLOR_BAR },
    threading: { x: drawdownX, y: threadingY, w: W * CELL, h: S * CELL },
    tieup: { x: tieupX, y: threadingY, w: rightCols * CELL, h: S * CELL },
    drawdown: { x: drawdownX, y: drawdownY, w: W * CELL, h: H * CELL },
    treadling: { x: tieupX, y: drawdownY, w: rightCols * CELL, h: H * CELL },
    weftColor: { x: weftColorX, y: drawdownY, w: COLOR_BAR, h: H * CELL },
    totalW,
    totalH
  };
}

function hitTestLayout(layout, d, wx, wy) {
  const inRect = (r) => wx >= r.x && wx < r.x + r.w && wy >= r.y && wy < r.y + r.h;

  if (inRect(layout.threading)) {
    const col = Math.floor((wx - layout.threading.x) / CELL);
    const rowFromTop = Math.floor((wy - layout.threading.y) / CELL);
    // Shaft 0 is bottom-most (closest to drawdown) in standard drafting notation
    const shaft = d.shafts - 1 - rowFromTop;
    return { zone: 'threading', x: col, shaft };
  }
  if (!d.useLiftplan && inRect(layout.tieup)) {
    const treadle = Math.floor((wx - layout.tieup.x) / CELL);
    const rowFromTop = Math.floor((wy - layout.tieup.y) / CELL);
    const shaft = d.shafts - 1 - rowFromTop;
    return { zone: 'tieup', shaft, treadle };
  }
  if (inRect(layout.treadling)) {
    const col = Math.floor((wx - layout.treadling.x) / CELL);
    const y = Math.floor((wy - layout.treadling.y) / CELL);
    return d.useLiftplan
      ? { zone: 'liftplan', y, shaft: col }
      : { zone: 'treadling', y, treadle: col };
  }
  if (inRect(layout.warpColor)) {
    const x = Math.floor((wx - layout.warpColor.x) / CELL);
    return { zone: 'warpColor', x };
  }
  if (inRect(layout.weftColor)) {
    const y = Math.floor((wy - layout.weftColor.y) / CELL);
    return { zone: 'weftColor', y };
  }
  if (inRect(layout.drawdown)) {
    const x = Math.floor((wx - layout.drawdown.x) / CELL);
    const y = Math.floor((wy - layout.drawdown.y) / CELL);
    return { zone: 'drawdown', x, y };
  }
  return null;
}

function drawGridLines(ctx, r, cols, rows, majorEvery) {
  ctx.strokeStyle = 'rgba(84, 75, 62, 0.22)';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  for (let c = 0; c <= cols; c++) {
    const x = r.x + c * CELL;
    ctx.moveTo(x, r.y);
    ctx.lineTo(x, r.y + r.h);
  }
  for (let row = 0; row <= rows; row++) {
    const y = r.y + row * CELL;
    ctx.moveTo(r.x, y);
    ctx.lineTo(r.x + r.w, y);
  }
  ctx.stroke();

  if (majorEvery > 0) {
    ctx.strokeStyle = 'rgba(58, 51, 42, 0.36)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    for (let c = majorEvery; c < cols; c += majorEvery) {
      const x = r.x + c * CELL;
      ctx.moveTo(x, r.y);
      ctx.lineTo(x, r.y + r.h);
    }
    for (let row = majorEvery; row < rows; row += majorEvery) {
      const y = r.y + row * CELL;
      ctx.moveTo(r.x, y);
      ctx.lineTo(r.x + r.w, y);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = '#5c5346';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
}

function drawFloatHeatmap(ctx, r, d, analysis) {
  const W = d.warpCount;
  const H = d.weftCount;
  const dd = d.drawdown;
  const fl = analysis.floatLen;

  for (let y = 0; y < H; y++) {
    const rowOff = y * W;
    const py = r.y + y * CELL;
    for (let x = 0; x < W; x++) {
      const idx = rowOff + x;
      const len = fl[idx];
      let fill = '#e8e4d9';
      if (len === 2) fill = dd[idx] ? '#b8cbb6' : '#c8d6c7';
      else if (len === 3) fill = '#e5cf86';
      else if (len === 4) fill = '#e09e54';
      else if (len >= 5) fill = '#c94938';

      ctx.fillStyle = fill;
      ctx.fillRect(r.x + x * CELL, py, CELL, CELL);
    }
  }
  drawGridLines(ctx, r, W, H, 8);
}

function drawDraftMatrix(ctx, r, d) {
  const W = d.warpCount;
  const H = d.weftCount;
  const dd = d.drawdown;

  ctx.fillStyle = '#faf7f0';
  ctx.fillRect(r.x, r.y, r.w, r.h);

  ctx.fillStyle = '#24201b';
  for (let y = 0; y < H; y++) {
    const rowOff = y * W;
    const py = r.y + y * CELL;
    for (let x = 0; x < W; x++) {
      if (dd[rowOff + x]) {
        ctx.fillRect(r.x + x * CELL + 0.6, py + 0.6, CELL - 1.2, CELL - 1.2);
      }
    }
  }
  drawGridLines(ctx, r, W, H, 8);
}

function renderDesk(ctx, view, state) {
  const d = state.draft;
  const analysis = state.analysis;
  const layout = state.layout;

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = '#ede8de';
  ctx.fillRect(0, 0, view.w, view.h);

  ctx.save();
  ctx.translate(view.panX, view.panY);
  ctx.scale(view.zoom, view.zoom);

  const wc = layout.warpColor;
  for (let x = 0; x < d.warpCount; x++) {
    const yarn = YARN_PALETTE[d.warpColors[x]] || YARN_PALETTE[0];
    ctx.fillStyle = yarn.hex;
    ctx.fillRect(wc.x + x * CELL, wc.y, CELL, wc.h);
  }
  ctx.strokeStyle = '#6c6355';
  ctx.lineWidth = 0.9;
  ctx.strokeRect(wc.x, wc.y, wc.w, wc.h);

  const fc = layout.weftColor;
  for (let y = 0; y < d.weftCount; y++) {
    const yarn = YARN_PALETTE[d.weftColors[y]] || YARN_PALETTE[1];
    ctx.fillStyle = yarn.hex;
    ctx.fillRect(fc.x, fc.y + y * CELL, fc.w, CELL);
  }
  ctx.strokeStyle = '#6c6355';
  ctx.lineWidth = 0.9;
  ctx.strokeRect(fc.x, fc.y, fc.w, fc.h);

  const th = layout.threading;
  ctx.fillStyle = '#faf7f0';
  ctx.fillRect(th.x, th.y, th.w, th.h);
  ctx.fillStyle = '#27231e';
  for (let x = 0; x < d.warpCount; x++) {
    const s = d.threading[x];
    if (s >= 0 && s < d.shafts) {
      const rowFromTop = d.shafts - 1 - s;
      ctx.fillRect(th.x + x * CELL + 1.5, th.y + rowFromTop * CELL + 1.5, CELL - 3, CELL - 3);
    }
  }
  drawGridLines(ctx, th, d.warpCount, d.shafts, 8);

  const tu = layout.tieup;
  ctx.fillStyle = d.useLiftplan ? '#e6e0d4' : '#faf7f0';
  ctx.fillRect(tu.x, tu.y, tu.w, tu.h);
  if (d.useLiftplan) {
    ctx.fillStyle = '#756d60';
    ctx.font = '600 9px Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LIFT', tu.x + tu.w * 0.5, tu.y + tu.h * 0.5);
    ctx.strokeStyle = '#7d7466';
    ctx.lineWidth = 1;
    ctx.strokeRect(tu.x, tu.y, tu.w, tu.h);
  } else {
    ctx.fillStyle = '#27231e';
    for (let s = 0; s < d.shafts; s++) {
      const rowFromTop = d.shafts - 1 - s;
      for (let t = 0; t < d.treadles; t++) {
        if (d.tieup[s * d.treadles + t]) {
          ctx.fillRect(tu.x + t * CELL + 1.5, tu.y + rowFromTop * CELL + 1.5, CELL - 3, CELL - 3);
        }
      }
    }
    drawGridLines(ctx, tu, d.treadles, d.shafts, 4);
  }

  const tr = layout.treadling;
  ctx.fillStyle = '#faf7f0';
  ctx.fillRect(tr.x, tr.y, tr.w, tr.h);
  ctx.fillStyle = '#27231e';
  if (d.useLiftplan) {
    for (let y = 0; y < d.weftCount; y++) {
      const rowOff = y * d.shafts;
      for (let s = 0; s < d.shafts; s++) {
        if (d.liftplan[rowOff + s]) {
          ctx.fillRect(tr.x + s * CELL + 1.5, tr.y + y * CELL + 1.5, CELL - 3, CELL - 3);
        }
      }
    }
  } else {
    for (let y = 0; y < d.weftCount; y++) {
      const td = d.treadling[y];
      if (td >= 0 && td < d.treadles) {
        ctx.fillRect(tr.x + td * CELL + 1.5, tr.y + y * CELL + 1.5, CELL - 3, CELL - 3);
      }
    }
  }
  drawGridLines(ctx, tr, layout.rightCols, d.weftCount, 8);

  const ddRect = layout.drawdown;
  if (state.viewMode === 'cloth') {
    const tex = ensureClothCache(d, analysis, CELL, state.showBack);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(tex, ddRect.x, ddRect.y, ddRect.w, ddRect.h);
    ctx.strokeStyle = '#5c5346';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(ddRect.x, ddRect.y, ddRect.w, ddRect.h);
  } else if (state.viewMode === 'floats') {
    drawFloatHeatmap(ctx, ddRect, d, analysis);
  } else {
    drawDraftMatrix(ctx, ddRect, d);
  }

  ctx.strokeStyle = 'rgba(148, 59, 46, 0.72)';
  ctx.lineWidth = 1.3;
  if (analysis.warpRepeat < d.warpCount) {
    const rx = ddRect.x + analysis.warpRepeat * CELL;
    ctx.beginPath();
    ctx.moveTo(ddRect.x, wc.y - 5);
    ctx.lineTo(rx, wc.y - 5);
    ctx.moveTo(ddRect.x, wc.y - 8);
    ctx.lineTo(ddRect.x, wc.y - 2);
    ctx.moveTo(rx, wc.y - 8);
    ctx.lineTo(rx, wc.y - 2);
    ctx.stroke();
  }
  if (analysis.weftRepeat < d.weftCount) {
    const ry = ddRect.y + analysis.weftRepeat * CELL;
    ctx.beginPath();
    ctx.moveTo(ddRect.x - 10, ddRect.y);
    ctx.lineTo(ddRect.x - 10, ry);
    ctx.moveTo(ddRect.x - 13, ddRect.y);
    ctx.lineTo(ddRect.x - 7, ddRect.y);
    ctx.moveTo(ddRect.x - 13, ry);
    ctx.lineTo(ddRect.x - 7, ry);
    ctx.stroke();
  }

  ctx.fillStyle = '#756d60';
  ctx.font = '600 8px Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let s = 0; s < d.shafts; s++) {
    const rowFromTop = d.shafts - 1 - s;
    ctx.fillText(String(s + 1), th.x - 9, th.y + rowFromTop * CELL + CELL * 0.5);
  }
  for (let c = 0; c < layout.rightCols; c++) {
    ctx.fillText(String(c + 1), tu.x + c * CELL + CELL * 0.5, tu.y - 7);
  }

  ctx.fillStyle = '#c94938';
  for (const py of analysis.leftEdge.badPicks) {
    ctx.fillRect(ddRect.x - 5, ddRect.y + py * CELL + 2, 3, CELL - 4);
  }
  for (const py of analysis.rightEdge.badPicks) {
    ctx.fillRect(ddRect.x + ddRect.w + 1, ddRect.y + py * CELL + 2, 3, CELL - 4);
  }

  if (state.hoverHit) {
    const h = state.hoverHit;
    ctx.fillStyle = 'rgba(200, 150, 52, 0.14)';
    if (h.x !== undefined) {
      ctx.fillRect(ddRect.x + h.x * CELL, th.y, CELL, (ddRect.y + ddRect.h) - th.y);
    }
    if (h.y !== undefined) {
      ctx.fillRect(ddRect.x, ddRect.y + h.y * CELL, (tr.x + tr.w) - ddRect.x, CELL);
    }
  }

  ctx.restore();
}