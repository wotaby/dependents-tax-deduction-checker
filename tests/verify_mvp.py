import json, random, subprocess, sys, os
from decimal import Decimal, ROUND_HALF_UP
HERE = os.path.dirname(os.path.abspath(__file__))

def sal(g):
    if g < 741000: return 0
    if g < 2191000: return g - 740000
    if g < 2193000: return 1451000
    if g < 2196000: return 1453000
    if g < 2200000: return 1456000
    if g <= 3600000: return max(0, g - (g*30//100 + 80000))
    if g <= 6600000: return max(0, g - (g*20//100 + 440000))
    if g <= 8500000: return max(0, g - (g*10//100 + 1100000))
    return max(0, g - 1950000)
def bi(y):
    for lim, v in [(4890000,1040000),(6550000,670000),(23500000,620000),(24000000,480000),(24500000,320000),(25000000,160000)]:
        if y <= lim: return v
    return 0
def br(y):
    for lim, v in [(24000000,430000),(24500000,290000),(25000000,150000)]:
        if y <= lim: return v
    return 0
def dd(cat, inc, ex):
    full = {'general':(380000,330000),'tokutei':(630000,450000),'elder_other':(480000,380000),'elder_cohabit':(580000,450000)}
    if ex or cat not in full: return (0,0)
    if inc <= 620000: return full[cat]
    if cat != 'tokutei': return (0,0)
    a = [(850000,630000),(900000,610000),(950000,510000),(1000000,410000),(1050000,310000),(1100000,210000),(1150000,110000),(1200000,60000),(1230000,30000)]
    b = [(950000,450000),(1000000,410000),(1050000,310000),(1100000,210000),(1150000,110000),(1200000,60000),(1230000,30000)]
    f = lambda t: next((v for l,v in t if inc <= l), 0)
    return (f(a), f(b))
def itax(t):
    for lim, r, q in [(1950000,5,0),(3300000,10,97500),(6950000,20,427500),(9000000,23,636000),(18000000,33,1536000),(40000000,40,2796000)]:
        if t <= lim: base = t*r//100 - q; break
    else: base = t*45//100 - 4796000
    return max(0, base) * 1021 // 1000
def rtax(t, diff, total, rate):
    raw = t*rate//100; adj = 0
    if not (total > 25000000 or diff <= 0):
        adj = min(diff, t)*5//100 if t <= 2000000 else max(2500, diff-(t-2000000))*5//100
    return max(0, raw-adj)//100*100
def taxes(total, soc, oi, orr, di, dr, rate):
    b1, b2 = bi(total), br(total)
    ti = max(0, total-soc-b1-oi-di)//1000*1000
    tr = max(0, total-soc-b2-orr-dr)//1000*1000
    bd = max(0, min(50000, b1-b2)) if total <= 25000000 else 0
    return itax(ti), rtax(tr, bd + max(0, di-dr), total, rate)
def ref(c):
    gross = c['gross']; total = sal(gross) + c['otherIncome']
    if c['socMode'] == 'amount': soc = c['socAmount']
    else:
        pm = int(Decimal(str(c['socRate'])*10 if False else c['socRate']).scaleb(1).quantize(Decimal(1), rounding=ROUND_HALF_UP))
        soc = (gross*pm + 500)//1000
    di = dr = 0
    for d in c['deps']:
        inc = d['value'] if d['mode'] == 'income' else sal(d['value'])
        a, b = dd(d['category'], inc, d['excluded']); di += a; dr += b
    wi, wr = taxes(total, soc, c['otherDedInc'], c['otherDedRes'], di, dr, c['resRate'])
    oi_, or_ = taxes(total, soc, c['otherDedInc'], c['otherDedRes'], 0, 0, c['resRate'])
    return [oi_-wi, or_-wr, oi_-wi+or_-wr, di, dr, wi, wr, oi_, or_]

def base(**k):
    b = dict(gross=6000000, otherIncome=0, socMode='rate', socRate=14.4, socAmount=0, resRate=10, otherDedInc=0, otherDedRes=0, deps=[])
    b.update(k); return b
def dep(cat, mode, v, ex=False): return dict(category=cat, mode=mode, value=v, excluded=ex)

cases, expect = [], {}
def T(name, c, exp): cases.append(c); expect[len(cases)-1] = (name, exp)
T('T01', base(deps=[dep('tokutei','gross',1300000)]), (102993,))
T('T02a', base(gross=7000000, deps=[dep('tokutei','gross',1590000)]), (131989,))
T('T02b', base(gross=7000000, deps=[dep('tokutei','gross',1690000)]), (119737,))
T('T03in', base(gross=5000000, deps=[dep('tokutei','gross',1970000)]), (4532,))
T('T03out', base(gross=5000000, deps=[dep('tokutei','gross',1971000)]), (0,))
T('T04in', base(gross=5000000, deps=[dep('general','gross',1360000)]), (53199,))
T('T04out', base(gross=5000000, deps=[dep('general','gross',1361000)]), (0,))
T('T05', base(gross=2000000, socMode='amount', socAmount=288000, deps=[dep('elder_cohabit','income',400000), dep('under16','income',0)]), (47100,))
T('T06a', base(gross=9000000, deps=[dep('tokutei','income',0)]), (173646,))
T('T06b', base(gross=4000000, deps=[dep('tokutei','income',0)]), (86162,))
fixed_n = len(cases)
# boundary: every threshold +-1 for dependent income
for th in [620000,850000,900000,950000,1000000,1050000,1100000,1150000,1200000,1230000]:
    for d in (-1,0,1):
        for cat in ['tokutei','general','elder_other','elder_cohabit']:
            cases.append(base(deps=[dep(cat,'income',th+d)]))
for g in [740999,741000,2190999,2191000,2192999,2193000,2195999,2196000,2199999,2200000,3600000,3600001,6600000,6600001,8500000,8500001]:
    cases.append(base(gross=g, deps=[dep('tokutei','gross',1500000)]))
rnd = random.Random(117)
cats = ['tokutei','general','elder_other','elder_cohabit','under16']
for _ in range(1500):
    cases.append(base(gross=rnd.randrange(0,30000000), otherIncome=rnd.choice([0,0,rnd.randrange(0,5000000)]),
        socMode=rnd.choice(['rate','amount']), socRate=rnd.choice([0,10,14.4,15,15.5]), socAmount=rnd.randrange(0,3000000),
        resRate=rnd.choice([10,10,9,6]), otherDedInc=rnd.randrange(0,1000000), otherDedRes=rnd.randrange(0,1000000),
        deps=[dep(rnd.choice(cats), rnd.choice(['gross','income']), rnd.randrange(0,2400000), rnd.random()<0.1) for _ in range(rnd.randrange(0,4))]))
js = subprocess.run(['node', os.path.join(HERE,'calc_cli.js')], input=json.dumps(cases), capture_output=True, text=True)
if js.returncode: print(js.stderr); sys.exit(2)
out = json.loads(js.stdout); fail = 0
for i, c in enumerate(cases):
    r = ref(c)
    if r != out[i]: fail += 1; print('MISMATCH', i, r, out[i])
    if i in expect and r[2] != expect[i][1][0]: fail += 1; print('SPEC FAIL', expect[i][0], r[2], expect[i][1])
# invalid inputs must not yield NaN
bad = [base(gross=x, deps=[dep('tokutei','gross',x)]) for x in ('', None, -5, 'abc')]
bo = json.loads(subprocess.run(['node', os.path.join(HERE,'calc_cli.js')], input=json.dumps(bad).replace('NaN','null'), capture_output=True, text=True).stdout)
for r in bo:
    if any(v is None for v in r): fail += 1; print('NaN found', r)
print('TOTAL=%d FAIL=%d' % (len(cases)+len(bad), fail)); sys.exit(1 if fail else 0)
