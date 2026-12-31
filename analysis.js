function analyzeDraft(d) {
  const W = d.warpCount;
  const H = d.weftCount;
  const dd = d.drawdown;
  const total = W * H;

  const warpFloats = new Uint16Array(total);
  const weftFloats = new Uint16Array(total);
  const floatLen = new Uint16Array(total);
  const warpHist = new Uint32Array(13);
  const weftHist = new Uint32Array(13);

  let maxWarpFloat = 0;
  let maxWeftFloat = 0;
  let warpFaceCount = 0;
  let longFloatCells = 0;

  for (let x = 0; x < W; x++) {
    let y = 0;
    while (y < H) {
      if (dd[y * W + x] === 1) {
        let end = y + 1;
        while (end < H && dd[end * W + x] === 1) end++;
        const len = end - y;
        if (len > maxWarpFloat) maxWarpFloat = len;
        warpHist[len < 12 ? len : 12]++;
        for (let k = y; k < end; k++) {
          const idx = k * W + x;
          warpFloats[idx] = len;
          floatLen[idx] = len;
          warpFaceCount++;
          if (len >= 5) longFloatCells++;
        }
        y = end;
      } else {
        y++;
      }
    }
  }

  for (let y = 0; y < H; y++) {
    const rowOff = y * W;
    let x = 0;
    while (x < W) {
      if (dd[rowOff + x] === 0) {
        let end = x + 1;
        while (end < W && dd[rowOff + end] === 0) end++;
        const len = end - x;
        if (len > maxWeftFloat) maxWeftFloat = len;
        weftHist[len < 12 ? len : 12]++;
        for (let k = x; k < end; k++) {
          const idx = rowOff + k;
          weftFloats[idx] = len;
          floatLen[idx] = len;
          if (len >= 5) longFloatCells++;
        }
        x = end;
      } else {
        x++;
      }
    }
  }

  let transitions = 0;
  for (let y = 0; y < H; y++) {
    const rowOff = y * W;
    for (let x = 0; x < W; x++) {
      const v = dd[rowOff + x];
      if (x + 1 < W && dd[rowOff + x + 1] !== v) transitions++;
      if (y + 1 < H && dd[rowOff + W + x] !== v) transitions++;
    }
  }
  const maxTransitions = (W - 1) * H + W * (H - 1);
  const firmness = maxTransitions > 0 ? transitions / maxTransitions : 0;

  const checkEdge = (col) => {
    let maxRun = 0;
    let run = 1;
    const badPicks = [];
    for (let y = 1; y < H; y++) {
      if (dd[y * W + col] === dd[(y - 1) * W + col]) {
        run++;
        if (run >= 3) badPicks.push(y);
      } else {
        run = 1;
      }
      if (run > maxRun) maxRun = run;
    }
    return { ok: maxRun <= 2, maxRun, badPicks };
  };

  const leftEdge = checkEdge(0);
  const rightEdge = checkEdge(W - 1);

  let warpRepeat = W;
  for (let p = 1; p <= Math.floor(W / 2); p++) {
    let match = true;
    for (let y = 0; y < H && match; y++) {
      const rowOff = y * W;
      for (let x = p; x < W; x++) {
        if (dd[rowOff + x] !== dd[rowOff + (x % p)]) {
          match = false;
          break;
        }
      }
    }
    if (match) {
      warpRepeat = p;
      break;
    }
  }

  let weftRepeat = H;
  for (let p = 1; p <= Math.floor(H / 2); p++) {
    let match = true;
    for (let y = p; y < H && match; y++) {
      const r1 = y * W;
      const r0 = (y % p) * W;
      for (let x = 0; x < W; x++) {
        if (dd[r1 + x] !== dd[r0 + x]) {
          match = false;
          break;
        }
      }
    }
    if (match) {
      weftRepeat = p;
      break;
    }
  }

  const yarnDia = 1 / 36;
  const kWarp = Math.min(1, d.epi * yarnDia);
  const kWeft = Math.min(1, d.ppi * yarnDia);
  const coverFactor = kWarp + kWeft - kWarp * kWeft;

  return {
    warpFloats,
    weftFloats,
    floatLen,
    warpHist,
    weftHist,
    maxWarpFloat,
    maxWeftFloat,
    warpFacePct: total > 0 ? Math.round((warpFaceCount / total) * 100) : 50,
    longFloatCells,
    firmness,
    coverFactor,
    warpRepeat,
    weftRepeat,
    selvageLeftOk: leftEdge.ok,
    selvageRightOk: rightEdge.ok,
    selvageOk: leftEdge.ok && rightEdge.ok,
    leftEdge,
    rightEdge
  };
}