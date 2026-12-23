import json,numpy as np
D='rohdaten/'
def hourly(ts,v,t0,n):
    s=np.zeros(n);c=np.zeros(n)
    for t,x in zip(ts,v):
        i=(t-t0)//3600
        if x is not None and 0<=i<n: s[i]+=x;c[i]+=1
    with np.errstate(all='ignore'): return s/c
for y,t0,n in ((2025,1735686000,8760),(2026,1767222000,8544)):
    o={}
    for c in 'fr nl at ch pl be cz dk'.split():
        g=json.load(open(f'{D}c_{c}_{y}.json'))
        d={k['name']:k['data'] for k in g['production_types']}
        msg=[]
        for k in ('Load','Solar','Wind onshore','Wind offshore','Nuclear','Hydro water reservoir','Hydro Run-of-River'):
            if k in d:
                a=hourly(g['unix_seconds'],d[k],t0,n);o[c+'_'+k]=a;msg.append(f'{k}:{np.nanmean(a)/1000:.1f}({np.isnan(a).sum()})')
        print(y,c,' '.join(msg))
    np.savez(f'{D}c{y}.npz',**o)
