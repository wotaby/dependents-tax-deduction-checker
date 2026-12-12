const C = require('../calc.js');
let s = ''; process.stdin.on('data', d => s += d).on('end', () => {
  const cases = JSON.parse(s);
  console.log(JSON.stringify(cases.map(c => { const r = C.calc(c); return [r.incSaved, r.resSaved, r.totalSaved, r.depIncSum, r.depResSum, r.withTax.incTax, r.withTax.resTax, r.withoutTax.incTax, r.withoutTax.resTax]; })));
});
