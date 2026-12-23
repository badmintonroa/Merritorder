import numpy as np,json,base64
D='rohdaten/'
MD=[31,28,31,30,31,30,31,31,30,31,30,31];ms=np.cumsum([0]+MD)*24
inst=json.load(open(D+'inst.json'));ip={k['name']:dict(zip(inst['time'],k['data'])) for k in inst['production_types']}
def fill(a):
    a=a.copy();i=np.arange(len(a));ok=~np.isnan(a);a[~ok]=np.interp(i[~ok],i[ok],a[ok]);return a
def foreign(y,n,cs='fr nl at ch pl be cz'):
    c=np.load(f'{D}c{y}.npz');tot=np.zeros(n)
    for co in cs.split():   # DK: zu viele Luecken
        tot+=fill(c[co+'_Load'])
        for k in ('Solar','Wind onshore','Wind offshore','Nuclear','Hydro Run-of-River'):
            q=f'{co}_{k}'
            if q in c and not (co=='pl' and k=='Wind offshore'):
                a=c[q]
                if co=='be' and k=='Nuclear' and y==2026: a=np.where(np.isnan(a),0,a) if np.isnan(a[-100:]).all() else a
                tot-=fill(a)
    return tot/1000
out={}
Y={}
for y in (2025,2026):
    h=np.load(f'{D}h{y}.npz');n=len(h['price']);g=lambda k:fill(h[k])/1000
    Y[y]=dict(load=g('Load'),on=g('Wind onshore'),off=g('Wind offshore'),pv=g('Solar'),fo=foreign(y,n),fe=foreign(y,n,'at ch pl cz'),price=fill(h['price'])/10,x=h['X_sum'],
      lig=g('Fossil brown coal / lignite'),coal=g('Fossil hard coal'),gas=g('Fossil gas'),hyd=g('Hydro Run-of-River')+g('Hydro water reservoir'),bio=g('Biomass'),
      oth=g('Waste')+g('Others')+g('Geothermal')+g('Fossil coal-derived gas'))
real_n=len(Y[2026]['load'])
for k in Y[2026]:   # 23.-31.12.2026: noch nicht passiert, Wetter und Last vom Vorjahr
    Y[2026][k]=np.concatenate([Y[2026][k],Y[2025][k][real_n:]])
def wasser(y):
    c=np.load(f'{D}c{y}.npz');t=sum(fill(c[f'{co}_{k}']) for co in ('fr','at','ch') for k in ('Hydro water reservoir','Hydro Run-of-River'))/1000
    if len(t)<8760: t=np.concatenate([t,np.full(8760-len(t),t[-240:].mean())])
    return [round(float(t[ms[i]:ms[i+1]].mean()),2) for i in range(12)]
import datetime as dt
def gastage():  # Liefertag nutzt den Schlusskurs des letzten Handelstags davor
    q={}
    for l in open('rohdaten/gas2026.csv'):
        p=l.strip().split(',');d=dt.date.fromisoformat(p[0])
        for v in p[1:]:
            while d.weekday()>4: d+=dt.timedelta(1)
            q[d]=float(v);d+=dt.timedelta(1)
    o=[];last=28.0
    for i in range(365):
        d=dt.date(2026,1,1)+dt.timedelta(i)-dt.timedelta(1);last=q.get(d,last);o.append(round(last,1))
    return o
b=lambda a,s:base64.b64encode(np.round(a*s).astype('<i2').tobytes()).decode()
for y,d in Y.items():
    o={k:b(d[k],100) for k in ('load','on','off','pv','fo','fe','price')}
    mm=lambda a:[round(float(a[ms[i]:ms[i+1]].mean()),2) for i in range(12)]
    pq=lambda a:[round(float(np.percentile(a[ms[i]:ms[i+1]],97)),2) for i in range(12)]
    o.update(wa=wasser(y),hyd=mm(d['hyd']),bio=mm(d['bio']),oth=mm(d['oth']),ligA=pq(d['lig']),coalA=pq(d['coal']),gasA=pq(d['gas']),n=8760 if y==2025 else real_n,
      cap={k:[ip[s][f'{m:02d}.{y}'] for m in range(1,13)] for k,s in (('on','Wind onshore'),('off','Wind offshore'),('pv','Solar AC'))},
      real={k:round(float(d[k][: (8760 if y==2025 else real_n)].sum()/1000),1) for k in ('lig','coal','gas','on','off','pv','load')})
    out[y]=o; print(y,o['wa'])
out[2025]['x']=b(Y[2025]['x'],100);out[2026]['x']=b(Y[2026]['x'],100)
out[2026]['gasD']=gastage();ga=out[2026]['gasD'];print([round(np.mean(ga[ms[i]//24:ms[i+1]//24]),1) for i in range(12)])
json.dump(out,open('calib.json','w'))
for o in out.values(): o.pop('x')
json.dump(out,open('data.json','w'),separators=(',',':'))
