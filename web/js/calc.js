import { chrome, loadData, fmt, COL, clear, hBars, breakevenCurveSvg, badge, defaults, evaluateRoute } from './common.js';
import { PARAMS } from './model.js';
chrome('calc');
const data = await loadData();
const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const state = { rId: data.byId[q.get('r')] ? q.get('r') : 'r03_hsb_lng', p: defaults() };
for (const k of Object.keys(PARAMS)) if (q.has(k) && isFinite(+q.get(k))) state.p[k] = +q.get(k);

$('route').innerHTML = data.routes.map((x) => `<option value="${x.id}">${x.name}</option>`).join('');
const host = $('params');
for (const [k, [, lo, hi, step, unit, label, kind, note]] of Object.entries(PARAMS)) {
  const d = document.createElement('div'); d.className = 'ctl';
  d.innerHTML = `<label for="p-${k}">${label} <span class="v" id="pv-${k}"></span></label><input type="range" id="p-${k}" min="${lo}" max="${hi}" step="${step}"><div class="src"><span class="kind ${kind}">${kind}</span> ${note}</div>`;
  host.appendChild(d);
  $('p-' + k).oninput = () => { state.p[k] = +$('p-' + k).value; render(); };
}
$('route').onchange = () => { state.rId = $('route').value; render(); };
$('reset').onclick = () => { state.p = defaults(); render(); };

function render() {
  $('route').value = state.rId;
  for (const [k, [, , , , unit]] of Object.entries(PARAMS)) {
    $('p-' + k).value = state.p[k];
    $('pv-' + k).textContent = `${fmt.n(state.p[k], state.p[k] % 1 ? 2 : 0)} ${unit}`;
  }
  const base = defaults(), u = new URLSearchParams({ r: state.rId });
  for (const [k, v] of Object.entries(state.p)) if (v !== base[k]) u.set(k, v);
  history.replaceState(null, '', '?' + u.toString());

  const rt = data.byId[state.rId], r = evaluateRoute(rt, state.p), [cls, word] = badge(r.winnerMode);
  $('title').textContent = rt.name;
  $('lede').textContent = rt.note;
  const kpis = [
    [`$${fmt.n(r.evCostPerAeq, 1)}/AEQ`, r.evFeasible ? 'battery-electric ferry cost' : 'battery-electric (weight/charge constraint*)', r.evFeasible ? 'good' : 'warn'],
    [`$${fmt.n(r.dieselCostPerAeq, 1)}/AEQ`, 'diesel ferry full cost', ''],
    [`$${fmt.n(r.fixedLinkCostPerAeq, 0)}/AEQ`, `$${fmt.n(r.fixedCapexBcad, 1)}B fixed link`, 'bad'],
    [`${fmt.n(r.breakevenMultipleOfCurrentTraffic, 1)}×`, 'traffic needed to match ferry', ''],
    [`${fmt.n(r.packMwhPerVessel, 1)} MWh`, `pack size (${fmt.n(r.batteryWeightT, 0)} t / ${fmt.n(r.reqChargeMw, 1)} MW charger)`, ''],
    [`${fmt.n(r.co2SavedTonnesYr, 0)} t/yr`, 'CO₂ cut on BC Hydro shore power', 'good'],
  ];
  $('kpis').innerHTML = kpis.map(([b, s, c]) => `<div class="kpi ${c}"><b>${b}</b><span>${s}</span></div>`).join('') +
    `<div class="kpi"><b><span class="chip ${cls}">${word}</span></b><span>FY26: ${rt.cxl_total} cancelled (${rt.otp_pct}% OTP)</span></div>`;

  hBars(clear($('mode-chart')), [
    ['Electric Ferry', r.evCostPerAeq, r.evFeasible ? COL.sage : COL.ochre, `Fuel, battery amort + ${rt.cxl_mechanical} mech cxl reduction`],
    ['Diesel Ferry', r.dieselCostPerAeq, COL.indigo, `Marine diesel + carbon levy + ${rt.cxl_total} FY26 cancellations`],
    ['Fixed Link', r.fixedLinkCostPerAeq, COL.terra, `$${fmt.n(r.fixedCapexBcad, 1)}B amortized 50 yr + 1.1% O&M`],
  ], { W: 540, left: 135, unit: (v) => `$${fmt.n(v, 0)}/AEQ` });
  breakevenCurveSvg(clear($('be-chart')), rt, state.p);
}
render();
