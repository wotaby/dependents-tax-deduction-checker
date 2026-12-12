/* dependents-tax-deduction-checker calc.js : 整数演算のみ。令和8年12月施行の改正を想定（参考目安・2026年12月時点） */
(function (root) {
  'use strict';
  function toInt(v) { var n = Number(v); return (isFinite(n) && n > 0) ? Math.floor(n) : 0; }

  function salaryIncome(g) {
    g = toInt(g);
    if (g < 741000) return 0;
    if (g < 2191000) return g - 740000;
    if (g < 2193000) return 1451000;
    if (g < 2196000) return 1453000;
    if (g < 2200000) return 1456000;
    if (g <= 3600000) return Math.max(0, g - (Math.floor(g * 30 / 100) + 80000));
    if (g <= 6600000) return Math.max(0, g - (Math.floor(g * 20 / 100) + 440000));
    if (g <= 8500000) return Math.max(0, g - (Math.floor(g * 10 / 100) + 1100000));
    return Math.max(0, g - 1950000);
  }
  function basicInc(y) {
    if (y <= 4890000) return 1040000;
    if (y <= 6550000) return 670000;
    if (y <= 23500000) return 620000;
    if (y <= 24000000) return 480000;
    if (y <= 24500000) return 320000;
    if (y <= 25000000) return 160000;
    return 0;
  }
  function basicRes(y) {
    if (y <= 24000000) return 430000;
    if (y <= 24500000) return 290000;
    if (y <= 25000000) return 150000;
    return 0;
  }
  var INC_TOKU = [[850000, 630000], [900000, 610000], [950000, 510000], [1000000, 410000], [1050000, 310000], [1100000, 210000], [1150000, 110000], [1200000, 60000], [1230000, 30000]];
  var RES_TOKU = [[950000, 450000], [1000000, 410000], [1050000, 310000], [1100000, 210000], [1150000, 110000], [1200000, 60000], [1230000, 30000]];
  function lookup(t, y) { for (var i = 0; i < t.length; i++) if (y <= t[i][0]) return t[i][1]; return 0; }
  var FULL = { general: [380000, 330000], tokutei: [630000, 450000], elder_other: [480000, 380000], elder_cohabit: [580000, 450000] };

  function depDeduction(cat, inc, excluded) {
    inc = toInt(inc);
    if (excluded === true || cat === 'under16' || !FULL[cat]) return { incDed: 0, resDed: 0 };
    if (inc <= 620000) return { incDed: FULL[cat][0], resDed: FULL[cat][1] };
    if (cat !== 'tokutei') return { incDed: 0, resDed: 0 };
    return { incDed: lookup(INC_TOKU, inc), resDed: lookup(RES_TOKU, inc) };
  }
  function incomeTax(t) {
    var b;
    if (t <= 1950000) b = Math.floor(t * 5 / 100);
    else if (t <= 3300000) b = Math.floor(t * 10 / 100) - 97500;
    else if (t <= 6950000) b = Math.floor(t * 20 / 100) - 427500;
    else if (t <= 9000000) b = Math.floor(t * 23 / 100) - 636000;
    else if (t <= 18000000) b = Math.floor(t * 33 / 100) - 1536000;
    else if (t <= 40000000) b = Math.floor(t * 40 / 100) - 2796000;
    else b = Math.floor(t * 45 / 100) - 4796000;
    return Math.floor(Math.max(0, b) * 1021 / 1000);
  }
  function resTax(taxableRes, diffSum, totalIncome, ratePct) {
    var raw = Math.floor(taxableRes * ratePct / 100), adj = 0;
    if (!(totalIncome > 25000000 || diffSum <= 0)) {
      if (taxableRes <= 2000000) adj = Math.floor(Math.min(diffSum, taxableRes) * 5 / 100);
      else adj = Math.floor(Math.max(2500, diffSum - (taxableRes - 2000000)) * 5 / 100);
    }
    return Math.floor(Math.max(0, raw - adj) / 100) * 100;
  }
  function socOf(input, gross) {
    if (input.socMode === 'amount') return toInt(input.socAmount);
    var pm = Math.round(Number(input.socRate) * 10); if (!isFinite(pm) || pm < 0) pm = 0;
    return Math.floor((gross * pm + 500) / 1000);
  }
  function taxes(totalIncome, soc, otherInc, otherRes, depInc, depRes, resRate) {
    var bi = basicInc(totalIncome), br = basicRes(totalIncome);
    var tInc = Math.floor(Math.max(0, totalIncome - soc - bi - otherInc - depInc) / 1000) * 1000;
    var tRes = Math.floor(Math.max(0, totalIncome - soc - br - otherRes - depRes) / 1000) * 1000;
    var baseDiff = totalIncome <= 25000000 ? Math.max(0, Math.min(50000, bi - br)) : 0;
    var depDiff = Math.max(0, depInc - depRes);
    return { taxableInc: tInc, incTax: incomeTax(tInc), taxableRes: tRes, resTax: resTax(tRes, baseDiff + depDiff, totalIncome, resRate) };
  }
  function calc(input) {
    var gross = toInt(input.gross), other = toInt(input.otherIncome);
    var total = salaryIncome(gross) + other;
    var soc = socOf(input, gross);
    var resRate = Number(input.resRate); if (!isFinite(resRate) || resRate < 0) resRate = 0;
    var oi = toInt(input.otherDedInc), or_ = toInt(input.otherDedRes);
    var deps = [], di = 0, dr = 0, alerts = [];
    (input.deps || []).forEach(function (d, i) {
      var inc = d.mode === 'income' ? toInt(d.value) : salaryIncome(d.value);
      var r = depDeduction(d.category, inc, d.excluded);
      di += r.incDed; dr += r.resDed;
      deps.push({ index: i, category: d.category, depIncome: inc, incDed: r.incDed, resDed: r.resDed });
      if (d.mode !== 'income' && toInt(d.value) >= 1300000) alerts.push(i);
    });
    var w = taxes(total, soc, oi, or_, di, dr, resRate);
    var o = taxes(total, soc, oi, or_, 0, 0, resRate);
    var incSaved = o.incTax - w.incTax, resSaved = o.resTax - w.resTax;
    return { salaryIncome: salaryIncome(gross), totalIncome: total, soc: soc, deps: deps, depIncSum: di, depResSum: dr,
      withTax: w, withoutTax: o, incSaved: incSaved, resSaved: resSaved, totalSaved: incSaved + resSaved, healthAlerts: alerts };
  }
  function compare(input, grossB) {
    var a = calc(input), b = calc(Object.assign({}, input, { gross: grossB, otherIncome: 0, socMode: 'rate' }));
    return { a: a, b: b, better: a.totalSaved >= b.totalSaved ? 'A' : 'B', diff: Math.abs(a.totalSaved - b.totalSaved) };
  }
  function curve(input, depIndex, grosses) {
    return grosses.map(function (g) {
      var deps = (input.deps || []).map(function (d, i) { return i === depIndex ? Object.assign({}, d, { mode: 'gross', value: g }) : d; });
      return { gross: g, totalSaved: calc(Object.assign({}, input, { deps: deps })).totalSaved };
    });
  }
  var api = { toInt: toInt, salaryIncome: salaryIncome, basicInc: basicInc, basicRes: basicRes, depDeduction: depDeduction,
    incomeTax: incomeTax, calc: calc, compare: compare, curve: curve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DepCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
