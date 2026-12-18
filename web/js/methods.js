import { chrome, loadData } from './common.js';
import { PARAMS } from './model.js';
chrome('methods');
const data = await loadData();
document.getElementById('param-rows').innerHTML = Object.entries(PARAMS).map(([k, [d, lo, hi, , u, l, kind, n]]) => `<tr><td><code>${k}</code></td><td>${l}</td><td class="n">${d} ${u}</td><td class="n">${lo}–${hi}</td><td><span class="kind ${kind}">${kind}</span></td><td class="small">${n}</td></tr>`).join('');
document.getElementById('source-rows').innerHTML = data.sources.map((s) => `<tr><td><strong>${s.label}</strong></td><td class="small">${s.detail}</td></tr>`).join('');
