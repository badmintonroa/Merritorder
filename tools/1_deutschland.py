import json,numpy as np
D='rohdaten/'
L=lambda f:json.load(open(D+f))
def hourly(ts,v,t0,n):
    s=np.zeros(n);c=np.zeros(n)
    for t,x in zip(ts,v):
        i=(t-t0)//3600
        if x is not None and 0<=i<n: s[i]+=x;c[i]+=1
    with np.errstate(all='ignore'): return s/c
out={}
for y in (2025,2026):
    g=L(f'g{y}.json');t0=g['unix_seconds'][0];n=8760 if y==2025 else (g['unix_seconds'][-1]-t0)//3600+1
    o={k['name']:hourly(g['unix_seconds'],k['data'],t0,n) for k in g['production_types']}
    p=L(f'p{y}.json');o['price']=hourly(p['unix_seconds'],p['price'],t0,n)
    x=L(f'x{y}.json')
    for c in x['countries']: o['X_'+c['name']]=hourly(x['unix_seconds'],c['data'],t0,n)
    if y==2026:
        import glob
        for f in glob.glob(D+'p26*.json'):
            q=json.load(open(f)); o['P_'+f.split('p26')[1][:-5]]=hourly(q['unix_seconds'],q['price'],t0,n)
    np.savez(D+f'h{y}.npz',**o)
    print(y,t0,n)
    for k,v in o.items(): print(f'{k:42s} mean {np.nanmean(v):9.2f} min {np.nanmin(v):9.2f} max {np.nanmax(v):9.2f} nan {np.isnan(v).sum()} last {v[-3:].round(1)}')
i=L('inst.json');print(i['time'][-1])
for k in i['production_types']: print(k['name'],k['data'][-24:][::11])
