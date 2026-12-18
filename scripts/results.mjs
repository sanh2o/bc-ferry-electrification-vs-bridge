import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { defaults, evaluateRoute } from '../web/js/model.js';

const root = new URL('..', import.meta.url);
const data = JSON.parse(readFileSync(new URL('web/data/study.json', root)));
const base = defaults();

const rows = data.routes.map((rt) => {
  const r = evaluateRoute(rt, base);
  return {
    code: rt.code,
    route: rt.short,
    dist_nm: rt.dist_nm,
    annual_vehicles: rt.annual_vehicles,
    fy26_cxl: rt.cxl_total,
    diesel_cad_aeq: r.dieselCostPerAeq.toFixed(1),
    ev_cad_aeq: r.evCostPerAeq.toFixed(1),
    fixed_link_cad_aeq: r.fixedLinkCostPerAeq.toFixed(1),
    ev_feasible: r.evFeasible,
    breakeven_mult: r.breakevenMultipleOfCurrentTraffic.toFixed(1) + 'x',
    co2_saved_t: Math.round(r.co2SavedTonnesYr),
    winner: r.winnerMode,
  };
});

mkdirSync(new URL('results/', root), { recursive: true });
const keys = Object.keys(rows[0]);
writeFileSync(new URL('results/results.csv', root), [keys.join(','), ...rows.map((r) => keys.map((k) => r[k]).join(','))].join('\n') + '\n');
let md = `# Reference Results — BC Ferries · Electric Vessels vs. Fixed Links\n\n| Route | NM | FY26 Veh | FY26 Cxl | Diesel $/AEQ | Electric $/AEQ | Fixed Link $/AEQ | Link BE Mult | CO₂ Saved | Winner |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---|\n`;
for (const r of rows) {
  md += `| ${r.code} ${r.route} | ${r.dist_nm} | ${r.annual_vehicles} | ${r.fy26_cxl} | $${r.diesel_cad_aeq} | $${r.ev_cad_aeq} | $${r.fixed_link_cad_aeq} | ${r.breakeven_mult} | ${r.co2_saved_t} t | ${r.winner} |\n`;
}
writeFileSync(new URL('results/RESULTS.md', root), md);
console.log(`wrote ${rows.length} rows`);
