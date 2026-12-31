const CELL = 12;
const GAP = 10;
const COLOR_BAR = 12;

function computeLayout(d) {
  const pad = 28;
  const W = d.warpCount;
  const H = d.weftCount;
  const S = d.shafts;
  const rightCols = d.treadles;
  const threadingY = pad + COLOR_BAR + 4;
  const drawdownY = threadingY + S * CELL + GAP;
  const tieupX = pad + W * CELL + GAP;
  return {
    W, H, S, rightCols,
    warpColor: { x: pad, y: pad, w: W * CELL, h: COLOR_BAR },
    threading: { x: pad, y: threadingY, w: W * CELL, h: S * CELL },
    tieup: { x: tieupX, y: threadingY, w: rightCols * CELL, h: S * CELL },
    drawdown: { x: pad, y: drawdownY, w: W * CELL, h: H * CELL },
    treadling: { x: tieupX, y: drawdownY, w: rightCols * CELL, h: H * CELL },
    weftColor: { x: tieupX + rightCols * CELL + 4, y: drawdownY, w: COLOR_BAR, h: H * CELL },
    totalW: tieupX + rightCols * CELL + 4 + COLOR_BAR + pad,
    totalH: drawdownY + H * CELL + pad
  };
}

function renderDesk(ctx, view, state) {
  const d = state.draft;
  const r = state.layout.drawdown;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = '#ebe6db';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(view.panX, view.panY);
  ctx.scale(view.zoom, view.zoom);
  ctx.fillStyle = '#faf7f0';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = '#24201b';
  for (let y = 0; y < d.weftCount; y++) {
    for (let x = 0; x < d.warpCount; x++) {
      if (d.drawdown[y * d.warpCount + x]) {
        ctx.fillRect(r.x + x * CELL + 1, r.y + y * CELL + 1, CELL - 2, CELL - 2);
      }
    }
  }
  ctx.restore();
}