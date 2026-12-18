// BC Ferries Diesel vs. Battery-Electric Vessel vs. Fixed Link Cost & Reliability Model

export const DEFAULTS = {
  diesel_cad_l: 1.55,
  bc_hydro_cad_kwh: 0.085,
  battery_cad_kwh: 420,
  discount_rate_pct: 5.0,
  fixed_link_capex_mult: 1.0,
  induced_traffic_pct: 35,
  carbon_price_cad_t: 80,
  delay_cost_cad_aeq: 45,
};

export const PARAMS = {
  diesel_cad_l: [1.55, 1.0, 2.6, 0.05, '$/L', 'Marine diesel price', 'cost', 'Delivered ultra-low-sulfur marine diesel'],
  bc_hydro_cad_kwh: [0.085, 0.05, 0.16, 0.005, '$/kWh', 'Shore power tariff', 'cost', 'BC Hydro industrial marine charging rate + demand allocation'],
  battery_cad_kwh: [420, 200, 700, 20, '$/kWh', 'Marine battery pack cost', 'cost', 'Class-certified marine LFP pack + thermal management installed'],
  discount_rate_pct: [5.0, 2.0, 8.0, 0.5, '%', 'Real discount rate', 'input', 'Public infrastructure borrowing rate (35-yr ferry, 50-yr bridge)'],
  fixed_link_capex_mult: [1.0, 0.5, 2.0, 0.1, '×', 'Fixed-link CapEx mult', 'input', 'Sensitivity around base strait bridge/tunnel engineering estimates'],
  induced_traffic_pct: [35, 0, 80, 5, '%', 'Induced fixed-link traffic', 'input', 'Added crossings when 24/7 toll-free/tolled bridge replaces queues'],
  carbon_price_cad_t: [80, 0, 170, 10, '$/tCO₂', 'Carbon levy price', 'input', 'BC industrial/fuel output-based carbon price ($/tonne CO₂e)'],
  delay_cost_cad_aeq: [45, 0, 120, 5, '$/AEQ', 'Cancellation delay value', 'cost', 'Economic cost per cancelled/bumped crossing vehicle-equivalent'],
};

const MARINE_THERMAL_KWH_PER_L = 3.9; // shaft energy delivered per litre marine diesel (38-40% BTE)
const DIESEL_KG_CO2_PER_L = 2.68;
const BC_GRID_GCO2_PER_KWH = 15;

export function crf(rPct, yrs) {
  const r = rPct / 100;
  if (r <= 0) return 1 / yrs;
  return (r * Math.pow(1 + r, yrs)) / (Math.pow(1 + r, yrs) - 1);
}

export function defaults() {
  return { ...DEFAULTS };
}

export function evaluateRoute(route, params = {}) {
  const p = { ...DEFAULTS, ...params };
  const c35 = crf(p.discount_rate_pct, 35);
  const c15 = crf(p.discount_rate_pct, 15);
  const c50 = crf(p.discount_rate_pct, 50);

  // Number of fleet vessels dedicated proportionally to corridor scale
  const vessels = route.code === '01' ? 4 : route.code === '02' ? 3 : route.code === '03' ? 2 : 1.5;
  const vesselHullCapexCad = (route.dist_nm >= 20 ? 235e6 : route.dist_nm >= 10 ? 155e6 : 75e6) * vessels;
  const annualCrewTerminalsCad = route.annual_aeq * (route.dist_nm >= 10 ? 22 : 28) + vessels * 7.5e6;

  // Cancellation economic cost from FY26 real reliability
  const totalCancelRate = route.cxl_total / Math.max(1, route.annual_sailings);
  const dieselCancelPenaltyCad = route.annual_aeq * totalCancelRate * p.delay_cost_cad_aeq;

  // 1. DIESEL FERRY
  const crossingFuelL = route.crossing_kwh / MARINE_THERMAL_KWH_PER_L;
  const annualFuelL = crossingFuelL * route.annual_sailings;
  const dieselCo2TonnesYr = (annualFuelL * DIESEL_KG_CO2_PER_L) / 1000;
  const dieselFuelCost = annualFuelL * p.diesel_cad_l;
  const dieselCarbonCost = dieselCo2TonnesYr * p.carbon_price_cad_t;
  const dieselMaintCost = vessels * (route.dist_nm >= 20 ? 4.2e6 : 2.1e6);
  const dieselAnnualTotal = vesselHullCapexCad * c35 + annualCrewTerminalsCad + dieselFuelCost + dieselCarbonCost + dieselMaintCost + dieselCancelPenaltyCad;
  const dieselCostPerAeq = dieselAnnualTotal / route.annual_aeq;

  // 2. BATTERY-ELECTRIC FERRY
  // Require pack sized for 2.2 crossings + 20% SoC buffer (divided by 0.80 usable DoD) so rapid turnaround schedules hold
  const packMwhPerVessel = ((route.crossing_kwh / 1000) * 2.2) / 0.80;
  const batteryWeightT = (packMwhPerVessel * 1000) / 0.125 / 1000; // 125 Wh/kg marine rack -> tonnes (1 MWh = 8t)
  const reqChargeMw = (route.crossing_kwh / 1000) / (Math.max(10, route.dwell_min) / 60);
  const evFeasible = batteryWeightT <= route.vessel_dwt_margin_t && reqChargeMw <= 25;

  const packCapexTotal = vessels * packMwhPerVessel * 1000 * p.battery_cad_kwh;
  const shoreInfraCapex = (route.dist_nm >= 20 ? 65e6 : 24e6);
  const evFuelKwh = route.crossing_kwh * 1.12 * route.annual_sailings; // grid-to-propeller incl charger + battery losses
  const evPowerCost = evFuelKwh * p.bc_hydro_cad_kwh;
  const evCo2TonnesYr = (evFuelKwh * BC_GRID_GCO2_PER_KWH) / 1e6;
  const evMaintCost = dieselMaintCost * 0.65;
  // Electrification cuts mechanical cancellations by ~35% while leaving weather/crew cancellations
  const evCancelRate = (route.cxl_total - 0.35 * route.cxl_mechanical) / Math.max(1, route.annual_sailings);
  const evCancelPenaltyCad = route.annual_aeq * evCancelRate * p.delay_cost_cad_aeq;

  const evAnnualTotal = vesselHullCapexCad * 0.94 * c35 + (packCapexTotal + shoreInfraCapex) * c15 + annualCrewTerminalsCad + evPowerCost + evMaintCost + evCancelPenaltyCad + evCo2TonnesYr * p.carbon_price_cad_t;
  const evCostPerAeq = evAnnualTotal / route.annual_aeq;

  // 3. FIXED LINK (Bridge / Tunnel)
  const fixedCapexCad = route.fixed_link_capex_bcad * 1e9 * p.fixed_link_capex_mult;
  const fixedAnnualTotal = fixedCapexCad * (c50 + 0.011); // 50-yr CRF + 1.1% structural O&M
  const linkAeq = route.annual_aeq * (1 + p.induced_traffic_pct / 100);
  const fixedLinkCostPerAeq = fixedAnnualTotal / linkAeq;
  const refFerryCost = Math.min(dieselCostPerAeq, evFeasible ? evCostPerAeq : dieselCostPerAeq);
  const fixedLinkBreakevenAeq = fixedAnnualTotal / Math.max(1, refFerryCost);
  const breakevenMultipleOfCurrentTraffic = fixedLinkBreakevenAeq / route.annual_aeq;

  let winnerMode = 'diesel-ferry';
  if (fixedLinkCostPerAeq <= refFerryCost) winnerMode = 'fixed-link';
  else if (evFeasible && evCostPerAeq <= dieselCostPerAeq) winnerMode = 'electric-ferry';

  return {
    id: route.id,
    code: route.code,
    short: route.short,
    dieselCostPerAeq,
    evCostPerAeq,
    fixedLinkCostPerAeq,
    dieselCo2TonnesYr,
    evCo2TonnesYr,
    co2SavedTonnesYr: dieselCo2TonnesYr - evCo2TonnesYr,
    packMwhPerVessel,
    batteryWeightT,
    reqChargeMw,
    evFeasible,
    fixedCapexBcad: fixedCapexCad / 1e9,
    fixedLinkBreakevenAeq,
    breakevenMultipleOfCurrentTraffic,
    winnerMode,
  };
}
