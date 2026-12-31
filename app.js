const canvas = document.getElementById('loom-canvas');
const ctx = canvas.getContext('2d');
const draft = buildPresetDraft('houndstooth');
const view = { w: window.innerWidth, h: window.innerHeight, dpr: 1, zoom: 1, panX: 0, panY: 0 };
const state = { draft, layout: computeLayout(draft) };

function fitDesk() {
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
  view.zoom = Math.min((view.w - 40) / state.layout.totalW, (view.h - 40) / state.layout.totalH);
  view.panX = (view.w - state.layout.totalW * view.zoom) * 0.5;
  view.panY = (view.h - state.layout.totalH * view.zoom) * 0.5;
  renderDesk(ctx, view, state);
}

fitDesk();
window.addEventListener('resize', fitDesk);