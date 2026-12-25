// 網頁引擎 vs C 模擬器：逐手比對；再跑整局檢查守恆與統計
const fs=require('fs'),M=require('./web/engine.js'),{buildData}=require('./web/xlsx-lite.js');
const mode=process.argv[2];
function fromU(f){const v=fs.readFileSync(f,'utf8').trim().split(/\s+/).map(Number);let i=0;const A=(...d)=>d.length?Array.from({length:d[0]},()=>A(...d.slice(1))):v[i++];
 const D={ten:A(25,6),dan:A(3,5,4,4),win:A(7,10,7),uc:A(7,7),sig:A(3,3),ext:A(3),corW:A(3,6),corV:A(3,6)};D.read={cb:Array(5).fill([0,0,0]),early:[0,0,0,0],late:[0,0,0,0],sig:[0,0,0,0,0,0]};return D}
if(mode==='dump'){M.setData(fromU('sim/u9.txt'));const KN=['吃','碰','明槓','暗槓'];let n=0,bt=0,bs=0,mx=0;const L=fs.readFileSync('sim/dump.jsonl','utf8').trim().split('\n').slice(0,8000);const plan={};
 for(const l of L){let q;try{q=JSON.parse(l)}catch(e){continue}const g=Object.create(M.Game.prototype);Object.assign(g,{dealer:q.dealer,streak:q.streak,round:q.round,pub:q.pub,fr:0,bk:q.live+16});
  g.pl=q.pl.map(o=>{const own={};o.d.forEach((t,i)=>own[t]??=i+1);return{h:o.h,melds:o.m.map(([k,t])=>({kind:KN[k],tiles:k?Array(k>1?4:3).fill(t):[t,t+1,t+2]})),disc:o.d,flowers:o.f,passed:new Set(o.pass),decl:o.dec,own}});
  const r=M.analyse(g,q.p,q.L),b=r[0];n++;plan[b.k]=(plan[b.k]||0)+1;const me=r.find(x=>x.t===q.t);const e=Math.abs(b.sc-q.sc);mx=Math.max(mx,e);if(b.t!==q.t&&Math.abs(b.sc-me.sc)>1e-6){bt++;if(bt<4)console.log('不同',M.name(b.t),b.sc,M.name(q.t),q.sc,q.k,b.k)}if(e>1e-5||Math.abs(me.d-q.d)>1e-6||Math.abs(me.w-q.w)>1e-6||Math.abs(me.v-q.v)>1e-5)bs++}
 console.log(`比對 ${n} 手決定：選牌不同 ${bt}，評分／機率不同 ${bs}，最大誤差 ${mx.toExponential(1)}；做牌方向分布`,plan);process.exit()}
global.window={};require('./web/data.js');M.setData(buildData(window.MJ_BOOK));
let x=+process.argv[4]||11;const R=()=>{x=(x*1103515245+12345)%2147483648;return x/2147483648};
(async()=>{const N=+mode||1000,k={w:0,l:0,d:0,z:0,tai:0,dc:0,t:0};let car={dealer:0,streak:0,round:0},bad=0,pt=0;const t0=Date.now(),st={n:0,num:0};
for(let i=0;i<N;i++){let G;const io={human:new Set(process.argv[3]==='human'?[0]:[]),async on(){},async ask(p,k2,o){if(k2==='ron')return R()<.5;if(k2==='tsumo')return true;if(k2==='kong')return null;if(k2==='claim'){return R()<.3&&o.chows.length?{kind:'吃',use:o.chows[0]}:o.pong&&R()<.3?{kind:'碰'}:null}
   const l=M.analyse(G,0,M.COACH_L);if(G.pl[0].disc.length<3&&l.some(z=>z.lone)){st.n++;if(l[0].t<27)st.num++}return{t:l[Math.floor(R()*Math.min(2,l.length))].t,decl:R()<.5}}};
 G=new M.Game(io,{...car,rnd:R});const r=await G.play();car={dealer:G.dealer,streak:G.streak,round:G.round};
 const all=Array(34).fill(0);G.pl.forEach(p=>{p.h.forEach((n,t)=>all[t]+=n);p.melds.forEach(m=>m.tiles.forEach(t=>all[t]++));p.river.forEach(q=>all[q.t]++);if(p.decl)k.dc++});for(let w=G.fr;w<G.bk;w++)if(G.wall[w]<34)all[G.wall[w]]++;
 const ex=r.win>=0&&!r.self?1:0;if(all.some((n,t)=>n!==4+(ex&&t===r.t?1:0))||r.delta.reduce((a,b)=>a+b)!==0)bad++;
 if(r.win<0)k.d++;else{k.w++;r.self?k.z++:k.l++;k.tai+=r.tai.n}}
console.log(`${N} 局：不守恆 ${bad}，流局 ${(k.d/N).toFixed(3)}，每家胡 ${(k.w/N/4).toFixed(4)}，自摸占 ${(k.z/k.w).toFixed(3)}，每家放槍 ${(k.l/N/4).toFixed(4)}，平均台 ${(k.tai/k.w).toFixed(2)}，報聽 ${(k.dc/N/4).toFixed(3)}，${Date.now()-t0}ms`,st.n?`前3巡有孤張字牌卻先打數字牌 ${st.num}/${st.n}`:'')})();
