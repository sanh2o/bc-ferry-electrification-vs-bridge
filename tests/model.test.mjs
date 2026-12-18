import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaults, crf, evaluateRoute } from '../web/js/model.js';

const data = JSON.parse(readFileSync(new URL('../web/data/study.json', import.meta.url)));

test('1. Parsed real FY26 fleetwide cancellation total = 1,432 across 199,241 sailings', () => {
  assert.equal(data.fleet_fy26.fy26_cancelled, 1432);
  assert.equal(data.fleet_fy26.fy26_scheduled, 199241);
  assert.equal(data.fleet_fy26.fy25_cancelled, 2809);
});

test('2. Parsed Route 01 (143) & Route 03 (48) FY26 cancellations accurately', () => {
  const r01 = data.routes.find((r) => r.code === '01');
  const r03 = data.routes.find((r) => r.code === '03');
  assert.equal(r01.cxl_total, 143);
  assert.equal(r01.cxl_mechanical, 103);
  assert.equal(r03.cxl_total, 48);
  assert.ok(r01.annual_vehicles > 2200000);
});

test('3. Short crossings (Gabriola R19 & Salt Spring R04) are clean battery-electric feasible', () => {
  for (const code of ['04', '19', '26']) {
    const r = evaluateRoute(data.routes.find((x) => x.code === code), defaults());
    assert.equal(r.evFeasible, true, `Route ${code} should be evFeasible`);
    assert.equal(r.winnerMode, 'electric-ferry', `Route ${code} should win electric-ferry`);
  }
});

test('4. Electric conversion cuts CO2 emissions >95% on BC Hydro 15 g/kWh grid', () => {
  const r19 = evaluateRoute(data.routes.find((x) => x.code === '19'), defaults());
  assert.ok(r19.evCo2TonnesYr < r19.dieselCo2TonnesYr * 0.05);
  assert.ok(r19.co2SavedTonnesYr > 1000);
});

test('5. Deep Strait of Georgia fixed links cost >$300/AEQ vs <$110/AEQ ferries', () => {
  const r01 = evaluateRoute(data.routes.find((x) => x.code === '01'), defaults());
  assert.ok(r01.fixedLinkCostPerAeq > 300, `expected >300, got ${r01.fixedLinkCostPerAeq}`);
  assert.ok(r01.dieselCostPerAeq < 110, `expected <110, got ${r01.dieselCostPerAeq}`);
});

test('6. Fixed-link CAD/AEQ scales linearly with fixed_link_capex_mult', () => {
  const r03 = data.routes.find((x) => x.code === '03');
  const a = evaluateRoute(r03, { fixed_link_capex_mult: 1.0 });
  const b = evaluateRoute(r03, { fixed_link_capex_mult: 2.0 });
  assert.ok(Math.abs(b.fixedLinkCostPerAeq / a.fixedLinkCostPerAeq - 2.0) < 1e-6);
});

test('7. Higher induced traffic reduces fixed-link CAD/AEQ monotonically', () => {
  const r03 = data.routes.find((x) => x.code === '03');
  const i0 = evaluateRoute(r03, { induced_traffic_pct: 0 });
  const i60 = evaluateRoute(r03, { induced_traffic_pct: 60 });
  assert.ok(i60.fixedLinkCostPerAeq < i0.fixedLinkCostPerAeq);
  assert.ok(Math.abs(i0.fixedLinkCostPerAeq / i60.fixedLinkCostPerAeq - 1.6) < 1e-6);
});

test('8. Higher diesel price improves electric-vs-diesel ferry advantage', () => {
  const r04 = data.routes.find((x) => x.code === '04');
  const lo = evaluateRoute(r04, { diesel_cad_l: 1.1 });
  const hi = evaluateRoute(r04, { diesel_cad_l: 2.5 });
  assert.ok((hi.dieselCostPerAeq - hi.evCostPerAeq) > (lo.dieselCostPerAeq - lo.evCostPerAeq));
});

test('9. Haida Gwaii Route 26 weather dominates cancellations (>50%) and Hecate Strait winds exceed Georgia Strait', () => {
  const r26 = data.routes.find((x) => x.code === '26');
  const r01 = data.routes.find((x) => x.code === '01');
  assert.ok(r26.cxl_weather / r26.cxl_total > 0.5);
  assert.ok(r26.wind_hrs_ge_15ms_yr > r01.wind_hrs_ge_15ms_yr);
});

test('10. Lower battery $/kWh monotonically lowers electric ferry CAD/AEQ', () => {
  const r19 = data.routes.find((x) => x.code === '19');
  const cheap = evaluateRoute(r19, { battery_cad_kwh: 220 });
  const pricey = evaluateRoute(r19, { battery_cad_kwh: 650 });
  assert.ok(cheap.evCostPerAeq < pricey.evCostPerAeq);
});

test('11. Capital recovery factor increases with discount rate', () => {
  assert.ok(crf(7, 35) > crf(4, 35) && crf(4, 35) > crf(0, 35));
});

test('12. Long Strait routes require heavy battery packs (>15 MWh)', () => {
  const r02 = evaluateRoute(data.routes.find((x) => x.code === '02'), defaults());
  assert.ok(r02.packMwhPerVessel > 30);
});
