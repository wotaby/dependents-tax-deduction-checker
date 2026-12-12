(function () {
  'use strict';
  var KEY = 'dependents_tax_deduction_checker_v1';
  var C = window.DepCalc;
  var CATS = [['tokutei', '特定扶養／特定親族（19〜22歳）'], ['general', '一般扶養（16〜18歳・23〜69歳）'], ['elder_other', '老人扶養（70歳以上・別居）'], ['elder_cohabit', '同居老親（70歳以上）'], ['under16', '16歳未満（控除なし）']];
  var CN = {}; CATS.forEach(function (c) { CN[c[0]] = c[1]; });
  var FIELDS = ['gross', 'otherIncome', 'socMode', 'socRate', 'socAmount', 'resRate', 'otherDedInc', 'otherDedRes', 'grossB'];
  function defaults() {
    return { gross: 6000000, otherIncome: 0, socMode: 'rate', socRate: 14.4, socAmount: 0, resRate: 10, otherDedInc: 0, otherDedRes: 0,
      cmpOn: false, grossB: 4000000, deps: [{ category: 'tokutei', mode: 'gross', value: 1300000, excluded: false }] };
  }
  var S = defaults();
  function $(id) { return document.getElementById(id); }
  function yen(n) { return Number(n).toLocaleString('ja-JP') + '円'; }
  function load() { try { var r = localStorage.getItem(KEY); if (r) { var o = JSON.parse(r); if (o && Array.isArray(o.deps)) S = Object.assign(defaults(), o); } } catch (e) {} }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function renderDeps() {
    var h = '';
    S.deps.forEach(function (d, i) {
      h += '<div class="dep" data-i="' + i + '"><label>区分<select data-f="category">' +
        CATS.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === d.category ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></label>' +
        '<label>入力種別<select data-f="mode"><option value="gross"' + (d.mode === 'gross' ? ' selected' : '') + '>給与収入（円）</option><option value="income"' + (d.mode === 'income' ? ' selected' : '') + '>合計所得（円）</option></select></label>' +
        '<label>金額（円）<input type="number" inputmode="numeric" min="0" data-f="value" value="' + esc(d.value) + '"></label>' +
        '<label class="row"><input type="checkbox" data-f="excluded"' + (d.excluded ? ' checked' : '') + '> 非居住者など控除対象外</label>' +
        '<button type="button" class="rm" data-rm="' + i + '">削除</button></div>';
    });
    $('deps').innerHTML = h;
  }
  function inputOf() {
    return { gross: S.gross, otherIncome: S.otherIncome, socMode: S.socMode, socRate: S.socRate, socAmount: S.socAmount, resRate: S.resRate,
      otherDedInc: S.otherDedInc, otherDedRes: S.otherDedRes, deps: S.deps };
  }
  function block(title, r) {
    return '<h3>' + title + '</h3><p class="big">節税額 ' + yen(r.totalSaved) + '</p><table><tr><th>項目</th><th>金額</th></tr>' +
      '<tr><td>所得税（復興税込）の節税</td><td>' + yen(r.incSaved) + '</td></tr><tr><td>住民税の節税</td><td>' + yen(r.resSaved) + '</td></tr>' +
      '<tr><td>扶養控除等の合計（所得税）</td><td>' + yen(r.depIncSum) + '</td></tr><tr><td>扶養控除等の合計（住民税）</td><td>' + yen(r.depResSum) + '</td></tr>' +
      '<tr><td>親の合計所得／社保料</td><td>' + yen(r.totalIncome) + '／' + yen(r.soc) + '</td></tr></table>';
  }
  function render() {
    var inp = inputOf(), r = C.calc(inp), h = block('親A', r);
    r.deps.forEach(function (d) {
      var dep = S.deps[d.index];
      if (dep.category !== 'tokutei' && d.depIncome > 620000 && !dep.excluded && dep.category !== 'under16')
        h += '<p class="warn">親族' + (d.index + 1) + '：合計所得62万円（給与136万円）超で控除が0円になります（1円超でも全額消滅）。</p>';
      if (dep.category === 'tokutei' && d.depIncome > 620000 && d.depIncome <= 1230000)
        h += '<p>親族' + (d.index + 1) + '：特定親族特別控除の段階（所得税 ' + yen(d.incDed) + '／住民税 ' + yen(d.resDed) + '）。</p>';
      if (d.category === 'under16') h += '<p>親族' + (d.index + 1) + '：16歳未満は扶養控除の対象外です。</p>';
    });
    if (r.healthAlerts.length) h += '<p class="warn">健康保険の被扶養者認定は原則年収130万円未満です。税制上の扶養が続いても、130万円以上では本人に社保負担が生じる可能性があります（親族' + r.healthAlerts.map(function (i) { return i + 1; }).join('・') + '）。</p>';
    if (S.cmpOn) {
      var c = C.compare(inp, S.grossB);
      h += block('親B（年収 ' + yen(C.toInt(S.grossB)) + '）', c.b) + '<p class="big">' + (c.diff === 0 ? 'A・Bで差はありません' : '親' + c.better + 'が申告すると ' + yen(c.diff) + ' 有利') + '</p><p class="note">同じ社保料率・住民税率・控除設定で比較。親Bの給与以外の所得は0円として計算。</p>';
    }
    $('out').innerHTML = h;
    var g = [], i; for (i = 0; i <= 22; i++) g.push(i * 100000);
    if (S.deps.length) {
      var cv = C.curve(inp, 0, g), t = '<table><tr><th>子の給与収入</th><th>親の節税額</th></tr>';
      cv.forEach(function (x) { t += '<tr><td>' + yen(x.gross) + '</td><td>' + yen(x.totalSaved) + '</td></tr>'; });
      $('curve').innerHTML = t + '</table><p class="note">子本人の所得税・住民税・社会保険料は含みません。収入が増えた分と親の節税減少を見比べる目安です。</p>';
      $('curveSec').hidden = false;
    } else $('curveSec').hidden = true;
    $('socRateW').hidden = S.socMode !== 'rate'; $('socAmountW').hidden = S.socMode !== 'amount';
    $('grossBW').hidden = !S.cmpOn;
  }
  function syncInputs() {
    FIELDS.forEach(function (f) { $(f).value = S[f]; });
    $('cmpOn').checked = !!S.cmpOn;
  }
  function init() {
    load(); syncInputs(); renderDeps(); render();
    FIELDS.forEach(function (f) { $(f).addEventListener('input', function () { S[f] = f === 'socMode' ? this.value : this.value; save(); render(); }); });
    $('cmpOn').addEventListener('change', function () { S.cmpOn = this.checked; save(); render(); });
    $('addDep').addEventListener('click', function () { S.deps.push({ category: 'general', mode: 'gross', value: 0, excluded: false }); save(); renderDeps(); render(); });
    $('deps').addEventListener('input', function (e) {
      var row = e.target.closest('.dep'), f = e.target.getAttribute('data-f'); if (!row || !f) return;
      var d = S.deps[+row.getAttribute('data-i')]; d[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; save(); render();
    });
    $('deps').addEventListener('click', function (e) {
      var rm = e.target.getAttribute('data-rm'); if (rm === null) return;
      S.deps.splice(+rm, 1); save(); renderDeps(); render();
    });
    $('reset').addEventListener('click', function () { S = defaults(); try { localStorage.removeItem(KEY); } catch (e) {} syncInputs(); renderDeps(); render(); });
  }
  init();
})();
