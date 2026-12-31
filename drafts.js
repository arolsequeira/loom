function applyTieupRows(d, rows) {
  d.tieup.fill(0);
  const S = d.shafts;
  const T = d.treadles;
  for (let s = 0; s < S && s < rows.length; s++) {
    const str = rows[s];
    for (let t = 0; t < T && t < str.length; t++) {
      d.tieup[s * T + t] = str[t] === '1' ? 1 : 0;
    }
  }
}

function buildPresetDraft(key) {
  let d;
  if (key === 'houndstooth') {
    d = createDraft({ name: 'Houndstooth (2/2)', warpCount: 48, weftCount: 48, shafts: 4, treadles: 4, epi: 24, tension: 0.78 });
    fillSequence(d.threading, [0, 1, 2, 3]);
    fillSequence(d.treadling, [0, 1, 2, 3]);
    applyTieupRows(d, ['1100', '0110', '0011', '1001']);
    fillSequence(d.warpColors, [1, 1, 1, 1, 0, 0, 0, 0]);
    fillSequence(d.weftColors, [1, 1, 1, 1, 0, 0, 0, 0]);
  } else {
    d = createDraft({ name: 'Plain Tabby', warpCount: 48, weftCount: 48, shafts: 4, treadles: 4, epi: 24, tension: 0.75 });
    fillSequence(d.threading, [0, 1, 2, 3]);
    fillSequence(d.treadling, [0, 1]);
    applyTieupRows(d, ['1000', '0100', '1000', '0100']);
    fillSequence(d.warpColors, [0]);
    fillSequence(d.weftColors, [1]);
  }
  syncLiftplanFromTieup(d);
  computeDrawdown(d);
  return d;
}