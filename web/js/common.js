import { renderChrome, fmt, COL, svg, text, scale, hBars, clear, hover } from './kit.js';
import { defaults, evaluateRoute } from './model.js';

export const REPO = 'https://github.com/sanh2o/bc-ferry-electrification-vs-bridge';
export async function loadData() {
  const d = await (await fetch('data/study.json')).json();
  d.byId = Object.fromEntries(d.routes.map((r) => [r.id, r]));
  return d;
}
export function chrome(active) {
  renderChrome({
    brandMain: 'BC Ferries', brandSub: '· Electric vs. Fixed Link', repo: REPO,
    tabs: [['index', 'index.html', 'Routes'], ['calc', 'calculator.html', 'Calculator'], ['methods', 'methods.html', 'Methods &amp; sources']],
    active,
    footerHtml: `Independent coastal transport study under <a href="https://sanh2o.github.io/">sanh2o / TeraCanada</a>. BC Ferries FY26 stats + ERA5 winds. Model in <a href="${REPO}/blob/main/web/js/model.js">model.js</a>.`,
  });
}
export function badge(w) {
  return w === 'electric-ferry' ? ['good', 'electric ferry wins'] : w === 'fixed-link' ? ['info', 'fixed link wins'] : ['warn', 'diesel / hybrid'];
}
export function breakevenCurveSvg(host, route, params, { W = 540, H = 220 } = {}) {
  const mults = [0.5, 1.0, 1.5, 2.0, 3.0, 4.0, 6.0];
  const rBase = evaluateRoute(route, params);
  const L = 54, R = 18, T = 20, B = 32;
  const fixedCurve = mults.map((m) => ({
    m,
    cost: (rBase.fixedCapexBcad * 1e9 * (0.011 + 0.055)) / (route.annual_aeq * m),
  }));
  const maxC = Math.min(800, Math.max(150, ...fixedCurve.map((x) => x.cost), rBase.dieselCostPerAeq * 1.4));
  const xS = scale(0.5, 6.0, L, W - R), yS = scale(0, maxC, H - B, T);
  const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart' });
  const fCost = rBase.evFeasible ? rBase.evCostPerAeq : rBase.dieselCostPerAeq;
  svg('line', { x1: L, y1: yS(fCost), x2: W - R, y2: yS(fCost), stroke: COL.teal, 'stroke-width': 2.2, 'stroke-dasharray': '5 3' }, el);
  text(el, W - R, yS(fCost) - 5, `Best ferry $${fmt.n(fCost, 0)}/AEQ`, { 'text-anchor': 'end', class: 'lbl', fill: COL.teal });
  svg('polyline', {
    points: fixedCurve.map((x) => `${xS(x.m)},${yS(Math.min(maxC, x.cost))}`).join(' '),
    fill: 'none', stroke: COL.terra, 'stroke-width': 2.5,
  }, el);
  fixedCurve.forEach((x) => {
    const c = svg('circle', { cx: xS(x.m), cy: yS(Math.min(maxC, x.cost)), r: 3.5, fill: COL.terra }, el);
    hover(c, `<b>${x.m}× current traffic</b> (${fmt.n(route.annual_aeq * x.m, 0)} AEQ/yr)<br>Fixed link amortized: $${fmt.n(x.cost, 0)}/AEQ`);
    text(el, xS(x.m), H - 10, `${x.m}×`, { 'text-anchor': 'middle', class: 'lbl' });
  });
  text(el, L, T, 'Fixed-link $/AEQ vs. traffic volume multiplier', { class: 'lbl' });
  host.appendChild(el);
}
export { fmt, COL, svg, text, scale, hBars, clear, hover, defaults, evaluateRoute };
