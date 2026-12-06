// Izdrukā pilnu plānojuma pārbaudes atskaiti: `npm run check`.
import { H04 } from '../src/layout/h04Layout.js';
import { runAllChecks, formatReport } from '../src/world/validate.js';

const t0 = Date.now();
const rep = runAllChecks(H04);
console.log(formatReport(rep));
console.log(`\n(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exitCode = rep.ok ? 0 : 1;
