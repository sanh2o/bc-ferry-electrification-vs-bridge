import { chrome, loadData, fmt, COL, hBars, badge, defaults, evaluateRoute } from './common.js';
chrome('index');
const data = await loadData();
const rows = data.routes.map((rt) => ({ rt, r: evaluateRoute(rt, defaults()) }));

hBars(document.getElementById('cost-chart'), rows.map(({ rt, r }) => [
  `${rt.code} ${rt.short}`, r.evFeasible ? r.evCostPerAeq : r.dieselCostPerAeq,
  r.evFeasible ? COL.sage : COL.ochre,
  `<b>${rt.name}</b><br>Electric: $${fmt.n(r.evCostPerAeq, 1)}/AEQ · Diesel: $${fmt.n(r.dieselCostPerAeq, 1)}/AEQ<br>Fixed Link: $${fmt.n(r.fixedLinkCostPerAeq, 0)}/AEQ (${fmt.n(r.breakevenMultipleOfCurrentTraffic, 1)}× traffic needed)`,
]), { W: 540, left: 175, unit: (v) => `$${fmt.n(v, 0)}/AEQ` });

hBars(document.getElementById('link-chart'), rows.map(({ rt, r }) => [
  `${rt.code} ${rt.short}`, r.fixedLinkCostPerAeq, COL.terra,
  `<b>${rt.name}</b> (${rt.fixed_link_capex_bcad}B link)<br>Amortized bridge/tunnel: $${fmt.n(r.fixedLinkCostPerAeq, 0)}/AEQ vs $${fmt.n(r.dieselCostPerAeq, 0)}/AEQ ferry`,
]), { W: 540, left: 175, unit: (v) => `$${fmt.n(v, 0)}/AEQ` });

document.getElementById('route-rows').innerHTML = rows.map(({ rt, r }) => {
  const [cls, word] = badge(r.winnerMode);
  return `<tr>
    <td><a href="calculator.html?r=${rt.id}"><strong>${rt.code} · ${rt.short}</strong></a><div class="small">${rt.dist_nm} nm · ${rt.region}</div></td>
    <td><span class="chip ${cls}">${word}</span></td>
    <td class="n">${fmt.n(rt.annual_vehicles)}</td>
    <td class="n">${rt.cxl_total} (${rt.cxl_pct}%)</td>
    <td class="n">$${fmt.n(r.dieselCostPerAeq, 0)}</td>
    <td class="n">${r.evFeasible ? `$${fmt.n(r.evCostPerAeq, 0)}` : `$${fmt.n(r.evCostPerAeq, 0)}*`}</td>
    <td class="n">$${fmt.n(r.fixedLinkCostPerAeq, 0)}</td>
    <td class="n">${fmt.n(r.breakevenMultipleOfCurrentTraffic, 1)}×</td>
  </tr>`;
}).join('');

document.getElementById('findings').innerHTML = [
  ['1. Electric ferries own every <12 nm BC coastal shuttle', 'Routes 03 (Langdale), 04 (Salt Spring), 19 (Gabriola), and 26 (Haida Gwaii) comfortably carry 2–17 MWh LFP packs and eliminate >95% of propulsion CO₂ on BC Hydro power.'],
  ['2. Fixed links lose to ferries by 3× to 10× per crossing', 'Even assuming +35% induced traffic, a CAD 4.8B Sunshine Coast link costs ~$195/AEQ and a CAD 22B Strait of Georgia crossing exceeds $450/AEQ—multiple times ferry cost.'],
  ['3. Weather beats hull propulsion on remote lifelines', 'In FY26, BC Ferries logged 1,432 cancellations fleetwide; on Haida Gwaii Route 26, 65% of cancellations were Hecate Strait weather delays (>15 m/s gusts), where faster hulls cannot beat storms.'],
].map(([t, b]) => `<div class="card"><h3>${t}</h3><p class="small" style="color:var(--ink2)">${b}</p></div>`).join('');
