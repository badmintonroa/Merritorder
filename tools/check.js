const M=require('../model.js'),{Y,loss}=require('./fit.js'),fs=require('fs');const th=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2])).th:M.TH;
if(process.argv[2])console.log(Object.entries(th).map(([k,v])=>k+':'+v.toFixed(3)).join(' '));
const f=a=>[...a].map(v=>v.toFixed(0)).join(' ');
for(const y of [2025,2026]){const Q=Y[y],t=Date.now(),r=M.run(Q,th),ms=Date.now()-t,s=M.score(r.price,Q.real,Q.n);const rm=new Array(12).fill(0),c=new Array(12).fill(0);for(let h=0;h<Q.n;h++){rm[M.month[h]]+=Q.real[h];c[M.month[h]]++}
console.log(y,ms+'ms','avg',r.avg.toFixed(1),'max',r.max.toFixed(0),'neg',r.neg,'hi',r.hi,'im/ex',r.im.toFixed(0),r.ex.toFixed(0),'spr',r.spread.toFixed(0));console.log(' mod ',f(r.mon),'\n real',f(rm.map((v,i)=>v/c[i])));
console.log(' Treffer',Object.entries(s).map(([k,v])=>`${k} ${(v.hit*100).toFixed(1)}% r=${v.r.toFixed(3)}`).join(' | '));console.log(' gen',Object.entries(r.gen).map(([k,v])=>k+':'+v.toFixed(0)).join(' '),'real',JSON.stringify(Q.stats))}
for(const y of [2025,2026]){const o=loss(th,Y[y],w=>w%2===1),e=loss(th,Y[y]);console.log(y,"Pruefwochen h",o.h.toFixed(3),"d",o.d.toFixed(3),"| Lernwochen h",e.h.toFixed(3),"d",e.d.toFixed(3))}
