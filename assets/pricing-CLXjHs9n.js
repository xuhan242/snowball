import{t as H,s as E,g as tt,M as pt}from"./index-B0I0KzDb.js";import{g as et}from"./payoff-CvAsrBHc.js";import{f as ut,p as W}from"./pricing-DOqsMXeT.js";import{computeVegaBuckets as vt}from"./greeks-ClCBBYaV.js";import{o as ht,a as ft,h as U,f as mt,p as gt,e as _t,b as R,s as bt,c as st,g as nt,d as kt,i as yt,j as I,k as z,l as j,m as K}from"./chart-C9oPzwfs.js";import{c as J,h as ot}from"./heatmap-DSguK7dm.js";function Mt(t,e){const{koTimes:n,kiTimes:s}=t,o=n?.length||0,i=e.nSteps,l=i/e.tenorMonths,h=new Float64Array(i+1),p=new Float64Array(i+1);for(let c=0;c<o;c++){const u=n[c],v=s[c];v!==1/0&&v<=i?p[v]++:u!==1/0&&u<=i&&h[u]++}for(let c=1;c<=i;c++)h[c]+=h[c-1],p[c]+=p[c-1];const r=[];for(let c=0;c<=i;c+=1){const u=c/l;r.push({m:u,ko:h[c]/o,ki:p[c]/o})}const a=[];for(let c=e.lockoutMonths+1;c<=e.tenorMonths;c++)a.push(c);return{points:r,koObsMonths:a,spm:l,n:o}}function xt(t){const e=t.pvs,n=e.length,s=Float64Array.from(e).sort(),o=Math.floor(n*.05),i=s[o];let l=0;for(let g=0;g<=o;g++)l+=s[g];const h=l/(o+1);let p=0;for(let g=0;g<n;g++)p+=e[g];p/=n;let r=0;for(let g=0;g<n;g++)r+=(e[g]-p)**2;const a=Math.sqrt(r/n),c=s[n-1]-s[0],u=Math.max(1.06*a*Math.pow(n,-.2),c/80)||.01,v=260;let _=s[0]-(s[n-1]-s[0])*.06,f=s[n-1]+(s[n-1]-s[0])*.06;f>_||(_-=.01,f+=.01);const b=1/(n*u*Math.sqrt(2*Math.PI)),y=new Float64Array(v);let m=0;for(let g=0;g<v;g++){const $=_+(f-_)*g/(v-1);let w=0;for(let F=0;F<n;F++){const B=($-e[F])/u;w+=Math.exp(-.5*B*B)}w*=b,y[g]=w,w>m&&(m=w)}return{pMin:_,pMax:f,density:y,nSamples:v,peak:m,var95:i,es95:h,mean:p,std:a,bandwidth:u}}function wt(t,e,n=44){const s=t.paths,o=e.nSteps,i=o+1,l=t.pathCount||s.length/i,h=Math.max(1,Math.round(e.tenorMonths)),p=o/e.tenorMonths,r=[];for(let m=0;m<=h;m++)r.push(Math.min(o,Math.round(m*p)));const a=[],c=Math.max(1,Math.floor(l/4e3));for(let m=0;m<l;m+=c){const g=m*i;for(const $ of r)a.push(s[g+$])}a.sort((m,g)=>m-g);const u=m=>a[Math.min(a.length-1,Math.max(0,Math.floor(m*a.length)))];let v=Math.max(u(.01),e.s0*.5),_=Math.min(u(.99),e.s0*1.5);_>v||(v=e.s0*.7,_=e.s0*1.3);const f=h+1,b=new Float32Array(f*n);for(let m=0;m<l;m++){const g=m*i;for(let $=0;$<=h;$++){const w=s[g+r[$]];if(!(w>=v&&w<=_))continue;let F=Math.floor((w-v)/(_-v)*n);F>=n&&(F=n-1),b[$*n+F]+=1}}let y=0;for(let m=0;m<b.length;m++)b[m]>y&&(y=b[m]);return{grid:b,months:h,cols:f,priceBins:n,lo:v,hi:_,max:y,nPaths:l,monthSteps:r,spm:p}}function $t(t,e,n=24){const s=t.paths,o=e.nSteps,i=o+1,l=t.pathCount||s.length/i,h=Math.max(1,Math.round(e.tenorMonths)),p=o/e.tenorMonths,r=[.05,.25,.5,.75,.95],a={months:[],p:r.map(()=>[])};for(let b=0;b<=h;b++){const y=Math.min(o,Math.round(b*p)),m=new Float64Array(l);for(let g=0;g<l;g++)m[g]=s[g*i+y];m.sort(),a.months.push(b),r.forEach((g,$)=>a.p[$].push(m[Math.min(l-1,Math.floor(g*l))]))}const c=Math.max(1,Math.floor(l/n)),u=[];for(let b=0;b<l;b+=c){const y=[];for(let m=0;m<=h;m++){const g=Math.min(o,Math.round(m*p));y.push([m,s[b*i+g]])}u.push(y)}const v=Math.max(a.p[0][a.p[0].length-1]*.55,e.s0*.45),_=Math.min(a.p[4][a.p[4].length-1]*1.6,e.s0*1.6),f=u.map(b=>b.map(([y,m])=>[y,Math.max(v,Math.min(_,m))]));return{...a,samples:f,domain:[Math.max(v,Math.min(...a.p[0])),Math.min(_,Math.max(...a.p[4]))]}}function St(t,e){const{koTimes:n}=t,s=n?.length||0,i=e.nSteps/e.tenorMonths,l=Math.max(1,Math.round(e.tenorMonths)),h=new Float64Array(l+1);for(let r=0;r<s;r++){const a=n[r];if(!Number.isFinite(a))continue;const c=Math.round(a/i);c>=1&&c<=l&&h[c]++}const p=[];for(let r=e.lockoutMonths+1;r<=l;r++)p.push([r,h[r]/s]);return p}function Tt(t,e){const{koTimes:n}=t,s=n?.length||0,i=e.nSteps/e.tenorMonths,l=Math.max(1,Math.round(e.tenorMonths)),h=new Float64Array(l+1);for(let a=0;a<s;a++){const c=n[a];if(!Number.isFinite(c))continue;const u=Math.min(l,Math.max(1,Math.round(c/i)));h[u]++}const p=[];let r=0;for(let a=1;a<=l;a++){const c=e.couponTiered?a<=e.couponSwitchMonth?e.couponEarly:e.couponLate:e.couponRate,u=h[a]/s*c*(a/12);r+=u,p.push([a,r])}return p}const P=new WeakMap,N={yaw:-.66,pitch:.56};function Ft(t,e){P.get(t)?.dispose?.();let n=e.yaw??N.yaw,s=e.pitch??N.pitch,o=null,i=null;const l=(f=1)=>{const{ctx:b,w:y,h:m}=mt(t);if(!y||!m)return;const g=gt();b.clearRect(0,0,y,m),Lt(b,y,m,g,e,{yaw:n,pitch:s,hover:o,grow:f})},h=f=>{i={x:f.clientX,y:f.clientY,yaw:n,pitch:s},t.setPointerCapture?.(f.pointerId),t.style.cursor="grabbing"},p=f=>{const b=t.getBoundingClientRect();if(i){n=i.yaw+(f.clientX-i.x)*.007,s=Math.max(.14,Math.min(1.15,i.pitch+(f.clientY-i.y)*.004)),o=null,U(),l(1);return}const y=f.clientX-b.left,m=f.clientY-b.top,g=Ct(b.width,b.height,e,{yaw:n,pitch:s},y,m);if(!(g&&o&&g.i===o.i&&g.j===o.j))if(o=g,l(1),g){const w=e.grid[g.j*e.nx+g.i];bt(`<div class="chart__tip-title">${e.tipTitle?e.tipTitle(g.i,g.j):""}</div>
                <div class="chart__tip-row"><span class="chart__tip-key">${e.valueLabel||"数值"}</span>
                <span class="chart__tip-val">${e.format?e.format(w):w.toFixed(4)}</span></div>`,y,m,t.parentElement)}else U()},r=()=>{i=null,t.style.cursor="grab"},a=()=>{i||(o=null,U(),l(1))},c=()=>{n=e.yaw??N.yaw,s=e.pitch??N.pitch,l(1)};t.style.cursor="grab",t.addEventListener("pointerdown",h),t.addEventListener("pointermove",p),t.addEventListener("pointerup",r),t.addEventListener("pointerleave",a),t.addEventListener("dblclick",c);const u=ht(t,()=>l(1)),v=ft(f=>l(_t(f)),560),_=()=>{v(),u(),t.removeEventListener("pointerdown",h),t.removeEventListener("pointermove",p),t.removeEventListener("pointerup",r),t.removeEventListener("pointerleave",a),t.removeEventListener("dblclick",c)};return P.set(t,{dispose:_,redraw:()=>l(1)}),{redraw:()=>l(1),dispose:_}}function at(t,e){const n=t-96;return{cx:n*.5+10,cy:e*.5,sx:Math.min(n*.94,720),sy:Math.min(e*.98,360)}}function C(t,e,n,s,o,i){const l=s.nx,h=s.ny,p=t/(l-1)-.5,r=e/(h-1)-.5,a=n-.34,c=Math.cos(o.yaw),u=Math.sin(o.yaw),v=p*c-r*u,_=p*u+r*c,f=Math.cos(o.pitch),b=Math.sin(o.pitch);return{x:i.cx+v*i.sx,y:i.cy+(_*f-a*b)*i.sy*.78,depth:_*b+a*f}}function Lt(t,e,n,s,o,i){const[l,h]=o.domain||[0,1],p=at(e,n),r=o.nx,a=o.ny,c=i.grow??1,u=d=>.5+((d-l)/(h-l||1)-.5)*c,v=(d,k)=>C(d,k,u(o.grid[k*r+d]),o,i,p),_=u(l)-.03;t.strokeStyle=R(s.textStrong,.09),t.lineWidth=.8;for(let d=0;d<r;d+=2){const k=C(d,0,_,o,i,p),x=C(d,a-1,_,o,i,p);t.beginPath(),t.moveTo(k.x,k.y),t.lineTo(x.x,x.y),t.stroke()}for(let d=0;d<a;d+=2){const k=C(0,d,_,o,i,p),x=C(r-1,d,_,o,i,p);t.beginPath(),t.moveTo(k.x,k.y),t.lineTo(x.x,x.y),t.stroke()}const f=[];for(let d=0;d<a-1;d++)for(let k=0;k<r-1;k++){const x=v(k,d),L=v(k+1,d),V=v(k+1,d+1),q=v(k,d+1),dt=(o.grid[d*r+k]+o.grid[d*r+k+1]+o.grid[(d+1)*r+k]+o.grid[(d+1)*r+k+1])/4;f.push({p00:x,p10:L,p11:V,p01:q,t:(dt-l)/(h-l||1),depth:(x.depth+L.depth+V.depth+q.depth)/4})}f.sort((d,k)=>d.depth-k.depth);for(const d of f){const k=d.p10.x-d.p00.x,x=d.p10.y-d.p00.y,L=d.p01.x-d.p00.x,V=d.p01.y-d.p00.y,q=Math.max(-1,Math.min(1,(k*V-x*L)/9e3));t.beginPath(),t.moveTo(d.p00.x,d.p00.y),t.lineTo(d.p10.x,d.p10.y),t.lineTo(d.p11.x,d.p11.y),t.lineTo(d.p01.x,d.p01.y),t.closePath(),t.fillStyle=J(d.t,s,o.colorMode||"sequential"),t.fill(),t.fillStyle=q>0?R("#ffffff",Math.min(.3,q*.34)):R("#0b0d10",Math.min(.18,-q*.2)),t.fill(),t.strokeStyle=R(s.bg,.5),t.lineWidth=.7,t.stroke()}const b=[v(0,0),v(r-1,0),v(r-1,a-1),v(0,a-1)];t.strokeStyle=R(s.textStrong,.3),t.lineWidth=1,t.beginPath(),b.forEach((d,k)=>k?t.lineTo(d.x,d.y):t.moveTo(d.x,d.y)),t.closePath(),t.stroke(),t.fillStyle=s.text,t.font="10px var(--mono, monospace)",t.textAlign="center",t.textBaseline="top";for(const d of[0,Math.floor((r-1)/2),r-1]){const k=v(d,a-1);t.fillText(o.xLabels?.[d]??d,k.x,k.y+11)}t.textAlign="left",t.textBaseline="middle";for(const d of[0,Math.floor((a-1)/2),a-1]){const k=v(r-1,d);t.fillText(o.yLabels?.[d]??d,k.x+10,k.y)}const y=Math.max(v(0,a-1).y,v(r-1,a-1).y)+26;t.textAlign="center",t.fillText(o.xTitle||"",p.cx,Math.min(n-10,y)),t.save(),t.translate(13,p.cy),t.rotate(-Math.PI/2),t.fillText(o.yTitle||"",0,0),t.restore();const m=C(0,0,u(l),o,i,p),g=C(0,0,u(h),o,i,p);t.strokeStyle=R(s.textStrong,.28),t.beginPath(),t.moveTo(m.x,m.y),t.lineTo(g.x,g.y),t.stroke(),t.fillStyle=s.text,t.textAlign="right",t.textBaseline="middle";for(let d=0;d<=4;d++){const k=l+(h-l)*(d/4),x=C(0,0,u(k),o,i,p);t.beginPath(),t.moveTo(x.x-3,x.y),t.lineTo(x.x,x.y),t.stroke(),t.fillText(o.format?o.format(k):k.toFixed(2),x.x-6,x.y)}const $=e-26,w=26,F=9,B=Math.min(120,n*.44),Y=t.createLinearGradient(0,w+B,0,w);for(let d=0;d<=10;d++)Y.addColorStop(d/10,J(d/10,s,o.colorMode||"sequential"));if(t.fillStyle=Y,t.fillRect($,w,F,B),t.strokeStyle=s.axis,t.lineWidth=1,t.strokeRect($+.5,w+.5,F,B),o.zTitle&&(t.fillStyle=s.text,t.textAlign="right",t.textBaseline="top",t.fillText(o.zTitle,e-6,w+B+8)),i.hover){const{i:d,j:k}=i.hover,x=[v(d,k),v(d+1,k),v(d+1,k+1),v(d,k+1)];t.beginPath(),x.forEach((L,V)=>V?t.lineTo(L.x,L.y):t.moveTo(L.x,L.y)),t.closePath(),t.strokeStyle=s.textStrong,t.lineWidth=1.6,t.stroke()}}function Ct(t,e,n,s,o,i){const[l,h]=n.domain||[0,1],p=at(t,e),r=n.nx,a=n.ny;let c=null,u=1/0;for(let v=0;v<a-1;v++)for(let _=0;_<r-1;_++){const b=(n.grid[v*r+_]-l)/(h-l||1),y=C(_+.5,v+.5,.5+(b-.5),n,s,p),m=(y.x-o)**2+(y.y-i)**2;m<u&&(u=m,c={i:_,j:v})}return u<1600?c:null}const M=t=>document.getElementById(t);let S=null,G=null,X="3d",A="delta",O=!1,Q=0,T={};const it=[{key:"delta",label:"Delta",note:"标的变动 1% 的金额敞口"},{key:"gamma",label:"Gamma",note:"Delta 对标的变动的敏感度"},{key:"vega",label:"Vega",note:"波动率 1% 变化的敞口"},{key:"theta",label:"Theta",note:"时间衰减（每交易日）"},{key:"rho",label:"Rho",note:"利率变化的敞口"},{key:"rhoQ",label:"Rho(Q)",note:"股息率变化的敞口"}],Et=`
<div class="workspace">
    <section class="span-12" id="pricingHero"></section>

    <section class="panel span-7">
        <div class="panel__head">
            <span class="panel__no">01</span>
            <h2 class="panel__title">路径带</h2>
            <span class="panel__sub">分位带 + 抽样路径；虚线为敲出/敲入/期初价</span>
            <div class="panel__tools">
                <button class="btn btn--sm btn--quiet" data-toggle="samples" aria-pressed="true">样本路径</button>
                <button class="btn btn--sm btn--quiet" data-export="pathband">PNG</button>
            </div>
        </div>
        <div class="chart" style="height: 250px"><canvas id="cvPathBand"></canvas></div>
    </section>

    <section class="panel span-5">
        <div class="panel__head">
            <span class="panel__no">02</span>
            <h2 class="panel__title">路径密度</h2>
            <span class="panel__sub">价格 × 时间；越深越密</span>
            <div class="panel__tools">
                <button class="btn btn--sm btn--quiet" data-export="density">PNG</button>
            </div>
        </div>
        <div class="chart" style="height: 250px"><canvas id="cvDensity"></canvas></div>
    </section>

    <section class="panel span-7">
        <div class="panel__head">
            <span class="panel__no">03</span>
            <h2 class="panel__title">敲出与敲入演化</h2>
            <span class="panel__sub">按月观测点阶跃；锁定期内不观察敲出</span>
            <div class="panel__tools">
                <button class="btn btn--sm btn--quiet" data-export="koevolution">PNG</button>
            </div>
        </div>
        <div class="chart" style="height: 230px"><canvas id="cvKOEvolution"></canvas></div>
    </section>

    <section class="panel span-5">
        <div class="panel__head">
            <span class="panel__no">04</span>
            <h2 class="panel__title">到期价值分布</h2>
            <span class="panel__sub">核密度估计；标注 VaR 与 ES</span>
            <div class="panel__tools">
                <button class="btn btn--sm btn--quiet" data-export="pvd">PNG</button>
            </div>
        </div>
        <div class="chart" style="height: 230px"><canvas id="cvPV"></canvas></div>
    </section>

    <section class="panel span-12">
        <div class="panel__head">
            <span class="panel__no">05</span>
            <h2 class="panel__title">Greeks 风险分解</h2>
            <span class="panel__sub">卖方业务口径 · 名义本金 <span id="greekNotional">—</span> 万元</span>
            <div class="panel__tools">
                <button class="btn btn--sm btn--quiet" data-export="greeks">CSV</button>
            </div>
        </div>
        <div class="kpi-grid kpi-grid--divided" id="greekCards"></div>
    </section>

    <section class="panel span-12">
        <div class="panel__head">
            <span class="panel__no">06</span>
            <h2 class="panel__title">Greeks 曲面</h2>
            <span class="panel__sub" id="surfaceSub">价格 × 剩余期限；拖拽旋转，双击复位</span>
            <div class="panel__tools" id="surfaceTools">
                <div class="seg" id="surfaceGreekSeg"></div>
                <div class="seg" id="surfaceModeSeg">
                    <button class="seg__btn" data-mode="3d" aria-selected="true">3D</button>
                    <button class="seg__btn" data-mode="heat" aria-selected="false">热力图</button>
                </div>
                <button class="btn btn btn--sm" id="surfaceBuildBtn">构建曲面</button>
            </div>
        </div>
        <div id="surfaceProgress" class="progress" style="display:none;margin-bottom:8px">
            <div class="progress__head"><span id="surfaceProgressText">准备中…</span><span id="surfacePct">0%</span></div>
            <div class="progress__track"><div class="progress__fill progress__fill--accent" id="surfaceFill"></div></div>
        </div>
        <div class="chart" style="height: 380px"><canvas id="cvSurface"></canvas></div>
    </section>

    <section class="panel span-4">
        <div class="panel__head">
            <span class="panel__no">07</span>
            <h2 class="panel__title">逐月敲出概率</h2>
        </div>
        <div class="chart" style="height: 180px"><canvas id="cvKOMonth"></canvas></div>
    </section>

    <section class="panel span-4">
        <div class="panel__head">
            <span class="panel__no">08</span>
            <h2 class="panel__title">期望累计票息</h2>
            <span class="panel__sub">仅敲出路径</span>
        </div>
        <div class="chart" style="height: 180px"><canvas id="cvCoupon"></canvas></div>
    </section>

    <section class="panel span-4" id="volPanel">
        <div class="panel__head">
            <span class="panel__no">09</span>
            <h2 class="panel__title">局部波动率</h2>
            <span class="panel__sub">CEV：σ(S) = σ_ATM × S₀/S</span>
        </div>
        <div class="chart" style="height: 180px"><canvas id="cvVol"></canvas></div>
    </section>

    <section class="panel span-12">
        <div class="panel__head">
            <span class="panel__no">10</span>
            <h2 class="panel__title">参数敏感度</h2>
            <span class="panel__sub">标的价格 ±10% × 波动率 ±5pt 的理论价值</span>
            <div class="panel__tools">
                <span class="badge badge--quiet" id="sensState">待计算</span>
            </div>
        </div>
        <div id="sensTable"></div>
    </section>
</div>

<div class="state" id="pricingEmpty" style="display:none"></div>
`;function Qt(t){return{mount(e){e.innerHTML=Et,T={},Ot()},async run(e,n){const s=()=>n?.isStale?.();Z(!0);try{E.mode==="reverse"?await Bt(e,s):await At(e,s)}finally{s()||Z(!1)}},themeChanged(){S&&(lt(),G&&D())},exportImage(){const e=document.querySelector("#view-pricing canvas:not([hidden])");e?st(e,"snowball-pricing"):H("当前没有可导出的图表","error")},paramsChanged(){}}}function Z(t){const e=M("runBtn");e&&(e.disabled=t,e.textContent=t?"计算中…":"运行")}async function At(t,e){const n=tt(),s=et(t.nPaths,t.nSteps),o=performance.now(),i=await n.runPricing(t,s,!0);if(e())return;const l=await n.runGreeks(t,s);if(e())return;const h=vt(t,s),p={...l,vegaKI:h.vegaKI,vegaKO:h.vegaKO},r=performance.now()-o;S={P:t,mc:i,greeks:p,dt:r},G=null,Vt(t,i,p,r),qt(t,p),lt();const a=M("footExec");a&&(a.textContent=`执行模式 ${n.lastMode==="workers"?`${n.size} worker 并行`:"主线程"}`),Nt(t,e),clearTimeout(Q),Q=setTimeout(()=>{!G&&!O&&!e()&&ct({auto:!0})},1400)}async function Bt(t,e){const n=performance.now(),s=await ut(E.targetPrice??1,t);if(e())return;const o=performance.now()-n;Rt(t,s,o),H(`反推票息 ${(s.coupon*100).toFixed(2)}%，验证误差 ${(Math.abs(s.verifyPrice-E.targetPrice)/E.targetPrice*100).toFixed(3)}%`,"ok",4200)}function Vt(t,e,n,s){const o=M("pricingHero");if(!o)return;const i=pt[E.code]?.name||E.code,l=1.96*e.priceSE,h=t.notional*1e4,p=n.delta*.01*t.s0*h,r=t.couponTiered?`${(t.couponEarly*100).toFixed(2)}→${(t.couponLate*100).toFixed(2)}`:(t.couponRate*100).toFixed(2),a=t.useJump?"Merton 跳跃":t.useLocalVol?"CEV 局部波动率":"GBM 常数波动率";o.innerHTML=`
    <div class="row row--between" style="align-items:flex-end;gap:24px">
        <div>
            <div class="eyebrow">${i} · ${t.tenorMonths} 月期 · 敲入 ${(t.kiPct*100).toFixed(0)}% / 敲出 ${(t.koPct*100).toFixed(0)}%</div>
            <h1 class="serif" style="font-size:var(--fs-h1);margin-top:4px">理论价值 <span class="num" style="font-size:var(--fs-display);letter-spacing:-.04em">${yt(e.price)}</span></h1>
        </div>
        <div class="muted" style="font-size:var(--fs-xs);text-align:right;line-height:1.7">
            ${t.nPaths.toLocaleString()} 路径 · ${a}${t.useBB&&!t.useJump&&!t.useLocalVol?" + BB":""}<br />
            标准误 ${e.priceSE.toFixed(4)} · 95% 区间 [${(e.price-l).toFixed(4)}, ${(e.price+l).toFixed(4)}]<br />
            单次计算 ${(s/1e3).toFixed(2)}s
        </div>
    </div>
    <hr class="rule" style="margin:var(--sp-4) 0" />
    <div class="kpi-grid kpi-grid--divided">
        <div class="kpi">
            <div class="kpi__label">敲出概率</div>
            <div class="kpi__value kpi__value--md" style="color:var(--gold)">${I(e.koProb)}</div>
            <div class="kpi__foot">提前终止，按票息结算</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">敲入概率</div>
            <div class="kpi__value kpi__value--md" style="color:var(--neg)">${I(e.kiProb)}</div>
            <div class="kpi__foot">任一观察日触及敲入线</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">亏损概率</div>
            <div class="kpi__value kpi__value--md">${I(e.kiLossProb)}</div>
            <div class="kpi__foot">敲入且到期价低于期初</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">存续概率</div>
            <div class="kpi__value kpi__value--md">${I(e.surviveProb)}</div>
            <div class="kpi__foot">到期未敲入、未敲出</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">票息率（年化）</div>
            <div class="kpi__value kpi__value--md">${r}<span class="kpi__unit">%</span></div>
            <div class="kpi__foot">${t.couponTiered?"分段票息":"固定票息"}</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">Delta 敞口</div>
            <div class="kpi__value kpi__value--md ${z(p)}">${j(p)}</div>
            <div class="kpi__foot">标的每变动 1% 的金额</div>
        </div>
    </div>`}function qt(t,e){const n=M("greekCards");if(!n)return;t.notional*1e4;const s=nt(e,t.s0,t.notional);M("greekNotional")&&(M("greekNotional").textContent=t.notional.toLocaleString()),n.innerHTML=it.map(o=>{const i=s[o.key];return`<div class="kpi">
            <div class="kpi__label">${o.label}<span class="kpi__foot" style="margin-left:auto">${e[o.key].toExponential(2)}</span></div>
            <div class="kpi__value kpi__value--md ${z(i)}">${j(i)}<span class="kpi__unit">元</span></div>
            <div class="kpi__foot">${o.note}</div>
        </div>`}).join("")+`
    <div class="kpi">
        <div class="kpi__label">敲入 Vega</div>
        <div class="kpi__value kpi__value--md ${z(s.vegaKI)}">${j(s.vegaKI)}<span class="kpi__unit">元</span></div>
        <div class="kpi__foot">敲入价附近波动率敏感度</div>
    </div>
    <div class="kpi">
        <div class="kpi__label">敲出 Vega</div>
        <div class="kpi__value kpi__value--md ${z(s.vegaKO)}">${j(s.vegaKO)}<span class="kpi__unit">元</span></div>
        <div class="kpi__foot">敲出价附近波动率敏感度</div>
    </div>`}function Rt(t,e,n){const s=M("pricingHero"),o=Math.abs((e.verifyPrice-E.targetPrice)/E.targetPrice*100);s.innerHTML=`
    <div class="eyebrow">反推票息 · 目标理论价值 ${E.targetPrice.toFixed(3)}</div>
    <h1 class="serif" style="font-size:var(--fs-h1);margin-top:4px">
        最大可承诺票息 <span class="num" style="font-size:var(--fs-display);letter-spacing:-.04em">${(e.coupon*100).toFixed(2)}%</span>
    </h1>
    <hr class="rule" style="margin:var(--sp-4) 0" />
    <div class="kpi-grid kpi-grid--divided">
        <div class="kpi"><div class="kpi__label">验证理论价值</div>
            <div class="kpi__value kpi__value--md">${e.verifyPrice.toFixed(4)}</div>
            <div class="kpi__foot">与目标误差 ${o.toFixed(3)}%</div></div>
        <div class="kpi"><div class="kpi__label">二分区间</div>
            <div class="kpi__value kpi__value--md">${(e.lo*100).toFixed(2)}–${(e.hi*100).toFixed(2)}<span class="kpi__unit">%</span></div>
            <div class="kpi__foot">收敛精度 1e-5</div></div>
        <div class="kpi"><div class="kpi__label">迭代次数</div>
            <div class="kpi__value kpi__value--md">${e.iterations}</div>
            <div class="kpi__foot">CRN 共享随机数，单调</div></div>
        <div class="kpi"><div class="kpi__label">耗时</div>
            <div class="kpi__value kpi__value--md">${(n/1e3).toFixed(2)}<span class="kpi__unit">s</span></div>
            <div class="kpi__foot">${t.nPaths.toLocaleString()} 路径</div></div>
    </div>`,M("greekCards").innerHTML='<div class="state">反推模式下不展示 Greeks</div>'}function lt(){if(!S)return;const{P:t,mc:e,greeks:n}=S;rt(t,e),Gt(t,e),Kt(t,e),zt(e),jt(t,e),Ht(t,e),t.useLocalVol?Dt(t):M("volPanel").style.display="none",D()}function rt(t,e){const n=M("cvPathBand");if(!n)return;const s=$t(e,t,18),o=t.kiPct*t.s0,i=(t.koMode==="descending"?t.koStartPct:t.koPct)*t.s0,l=n.dataset.samples!=="0",h=s.months,p=[];p.push({type:"band",data:h.map((r,a)=>[r,s.p[4][a]]),lower:h.map((r,a)=>[r,s.p[0][a]]),color:"#1b3a5c",opacity:.07}),p.push({type:"band",data:h.map((r,a)=>[r,s.p[3][a]]),lower:h.map((r,a)=>[r,s.p[1][a]]),color:"#1b3a5c",opacity:.11}),l&&s.samples.forEach((r,a)=>{p.push({type:"line",data:r,color:"#6f93b5",width:.65,opacity:.55,label:a===0?"样本路径":void 0,legend:!1,format:c=>c.toFixed(0)})}),p.push({type:"line",data:h.map((r,a)=>[r,s.p[2][a]]),color:"#1b3a5c",width:1.8,label:"中位数",format:r=>r.toFixed(0)}),T.pathBand=K(n,{pad:{l:52,r:64,t:14,b:26},x:{domain:[0,t.tenorMonths],tickCount:6,format:r=>`${Math.round(r)}月`},y:{domain:s.domain,format:r=>(r/1e3).toFixed(1)+"k",label:"价格",tickCount:4},legend:"end",series:p,annotations:[{type:"hline",value:i,label:`敲出 ${(t.koPct*100).toFixed(0)}%`,color:"#a67c00"},{type:"hline",value:t.s0,label:"期初",color:"#b3b6bb"},{type:"hline",value:o,label:`敲入 ${(t.kiPct*100).toFixed(0)}%`,color:"#b3261e"}],tooltip:{title:r=>`${Math.round(r)} 月末`}})}function Gt(t,e){const n=M("cvDensity");if(!n)return;const s=wt(e,t,40),o=t.kiPct*t.s0,i=(t.koMode==="descending"?t.koStartPct:t.koPct)*t.s0,l=new Float32Array(s.priceBins*s.cols);for(let u=0;u<s.cols;u++)for(let v=0;v<s.priceBins;v++)l[v*s.cols+u]=Math.pow(Math.log1p(s.grid[u*s.priceBins+v])/Math.log1p(s.max||1),1.15);let h=0;for(let u=0;u<l.length;u++)h=Math.max(h,l[u]);const p=[];for(let u=0;u<s.priceBins;u++){const v=s.lo+(s.hi-s.lo)*(u+.5)/s.priceBins;p.push((Math.round(v/100)/10).toFixed(1)+"k")}const r=Array.from({length:s.cols},(u,v)=>`${v}`),a=u=>(u-s.lo)/(s.hi-s.lo),c=u=>a(u)>=-.02&&a(u)<=1.02;T.density=ot(n,{grid:l,rows:s.priceBins,cols:s.cols,max:h,xLabels:r,yLabels:p,xTitle:"时间（月）",yTitle:"价格",colorMode:"sequential",colorbar:!0,xTickCount:7,yTickCount:5,legendHigh:"密",legendLow:"疏",annotations:[c(i)?{axis:"y",pos:a(i),label:"敲出",color:"#a67c00"}:null,c(t.s0)?{axis:"y",pos:a(t.s0),label:"期初",color:"#4a4f58"}:null,c(o)?{axis:"y",pos:a(o),label:"敲入",color:"#b3261e"}:null].filter(Boolean),tipTitle:(u,v)=>`${v} 月末 · 价格 ${p[u]}`,valueLabel:"路径数",format:u=>Math.round(Math.expm1(Math.pow(u,1/1.15)*Math.log1p(s.max||1))).toLocaleString()})}function Kt(t,e){const n=M("cvKOEvolution");if(!n)return;const s=Mt(e,t),o=Math.max(1,Math.round(s.points.length/260)),i=s.points.filter((a,c)=>c%o===0||c===s.points.length-1),l=i.map(a=>a.m),h=i.map(a=>[a.m,a.ko]),p=i.map(a=>[a.m,a.ki]),r=i.map(a=>[a.m,Math.max(0,1-a.ko-a.ki)]);T.koev=K(n,{pad:{l:46,r:86,t:14,b:26},x:{domain:[0,t.tenorMonths],tickCount:6,format:a=>`${Math.round(a)}月`},y:{domain:[0,1],format:a=>(a*100).toFixed(0)+"%",tickCount:4},legend:"end",series:[{type:"band",data:l.map((a,c)=>[a,p[c][1]]),lower:l.map(a=>[a,0]),color:"#b3261e",opacity:.07},{type:"step",data:h,color:"#a67c00",width:1.7,label:"累计敲出",format:a=>(a*100).toFixed(1)+"%"},{type:"step",data:p,color:"#b3261e",width:1.7,label:"累计敲入",format:a=>(a*100).toFixed(1)+"%"},{type:"step",data:r,color:"#1b3a5c",width:1.3,dash:[4,3],label:"存续",format:a=>(a*100).toFixed(1)+"%"}],annotations:t.lockoutMonths>0?[{type:"vline",value:t.lockoutMonths,label:"锁定期末",color:"#b3b6bb"}]:[],tooltip:{title:a=>`${Math.round(a)} 月末`}})}function zt(t){const e=M("cvPV");if(!e)return;const n=xt(t),s=[];for(let o=0;o<n.nSamples;o++)s.push([n.pMin+(n.pMax-n.pMin)*o/(n.nSamples-1),n.density[o]]);T.pv=K(e,{pad:{l:48,r:22,t:12,b:26},x:{tickCount:6,format:o=>o.toFixed(2)},y:{format:o=>o.toFixed(2),tickCount:3},legend:"end",series:[{type:"line",data:s,color:"#1b3a5c",width:1.6,area:!0,areaAlpha:.14,label:"密度"}],annotations:[{type:"vline",value:n.var95,label:`VaR95 ${n.var95.toFixed(3)}`,color:"#b3261e"},{type:"vline",value:n.mean,label:`均值 ${n.mean.toFixed(3)}`,color:"#8a8f98"},{type:"vline",value:1,label:"平价 1.00",color:"#a67c00"}],tooltip:{title:o=>`到期价值 ${o.toFixed(3)}`}}),e.dataset.es=n.es95.toFixed(4)}function jt(t,e){const n=M("cvKOMonth");if(!n)return;const s=St(e,t),o=Math.max(...s.map(l=>l[1]),1e-9),i=s.length?s[0][0]-.7:0;T.komonth=K(n,{pad:{l:40,r:16,t:10,b:24},x:{domain:[i,t.tenorMonths+.5],tickCount:5,format:l=>`${Math.round(l)}月`},y:{domain:[0,o*1.15],format:l=>(l*100).toFixed(0)+"%",tickCount:2},legend:"none",series:[{type:"bar",data:s,color:"#a67c00",barWidth:Math.max(3,Math.min(14,240/Math.max(1,s.length)*.62)),format:l=>(l*100).toFixed(2)+"%"}],tooltip:{title:l=>`${Math.round(l)} 月`}})}function Ht(t,e){const n=M("cvCoupon");if(!n)return;const s=Tt(e,t);T.coupon=K(n,{pad:{l:46,r:18,t:10,b:24},x:{domain:[0,t.tenorMonths],tickCount:5,format:o=>`${Math.round(o)}月`},legend:"none",y:{format:o=>(o*100).toFixed(0)+"%",tickCount:3},series:[{type:"line",data:s,color:"#a67c00",width:1.6,area:!0,areaAlpha:.16,format:o=>(o*100).toFixed(2)+"%"}],tooltip:{title:o=>`${Math.round(o)} 月末`}})}function Dt(t){const e=M("cvVol");if(!e)return;const n=Math.max(.5,t.kiPct*.85),s=Math.min(1.3,(t.koMode==="descending"?t.koStartPct:t.koPct)*1.1),o=[];for(let i=0;i<=60;i++){const l=n+(s-n)*i/60,h=t.vol*t.s0/(l*t.s0);o.push([l*100,Math.min(h,5*t.vol)*100])}T.vol=K(e,{pad:{l:40,r:30,t:10,b:24},x:{tickCount:4,format:i=>`${Math.round(i)}%`},y:{format:i=>`${i.toFixed(0)}%`,tickCount:3},legend:"none",series:[{type:"line",data:o,color:"#2f6f6b",width:1.6,area:!0,areaAlpha:.12,label:"局部波动率"},{type:"line",data:o.map(([i])=>[i,t.vol*100]),color:"#8a8f98",width:1,dash:[3,3],label:"σ_ATM"}],annotations:[{type:"vline",value:t.kiPct*100,label:"敲入",color:"#b3261e"},{type:"vline",value:100,label:"S₀",color:"#4a4f58"}],tooltip:{title:i=>`价格 ${i.toFixed(0)}% S₀`}})}function It(){const t=M("surfaceGreekSeg");t&&(t.innerHTML=["delta","gamma","vega","theta"].map(n=>`<button class="seg__btn" data-greek="${n}" aria-selected="${n===A}">${n[0].toUpperCase()+n.slice(1)}</button>`).join(""),t.addEventListener("click",n=>{const s=n.target.closest("[data-greek]");s&&(A=s.dataset.greek,t.querySelectorAll("[data-greek]").forEach(o=>o.setAttribute("aria-selected",String(o.dataset.greek===A))),D(!0))}));const e=M("surfaceModeSeg");e?.addEventListener("click",n=>{const s=n.target.closest("[data-mode]");s&&(X=s.dataset.mode,e.querySelectorAll("[data-mode]").forEach(o=>o.setAttribute("aria-selected",String(o.dataset.mode===X))),D(!0))}),M("surfaceBuildBtn")?.addEventListener("click",ct)}async function ct({auto:t=!1}={}){if(O||!S)return;O=!0;const e=M("surfaceBuildBtn");e&&(e.disabled=!0,e.textContent="构建中…");const n=M("surfaceProgress");n&&(n.style.display="");const s=Math.min(S.P.nPaths,4096),o={...S.P,nPaths:s},i=performance.now();M("surfaceSub")&&(M("surfaceSub").textContent=`价格 × 剩余期限 · ${s.toLocaleString()} 路径 · 拖拽旋转，双击复位`);try{G=await tt().runSurface(o,{onProgress:(p,r,a)=>{const c=Math.round(p/r*100);M("surfaceFill")&&(M("surfaceFill").style.width=c+"%"),M("surfacePct")&&(M("surfacePct").textContent=c+"%"),M("surfaceProgressText")&&(M("surfaceProgressText").textContent=`第 ${p}/${r} 行 · 剩余期限 ${a?.tenor??"—"} 月`)}}),D(!0);const h=((performance.now()-i)/1e3).toFixed(1);t||H(`曲面构建完成 ${h}s`,"ok")}catch(l){console.error(l),t||H("曲面构建失败："+l.message,"error")}finally{O=!1,e&&(e.disabled=!1,e.textContent="重新构建"),setTimeout(()=>{n&&(n.style.display="none")},700)}}function D(t=!1){const e=M("cvSurface");if(!e)return;if(!G){const f=e.getContext("2d"),b=Math.min(devicePixelRatio||1,2);e.width=e.clientWidth*b,e.height=e.clientHeight*b,f.setTransform(b,0,0,b,0,0),f.clearRect(0,0,e.clientWidth,e.clientHeight),f.fillStyle=getComputedStyle(document.documentElement).getPropertyValue("--ink-3").trim()||"#8a8f98",f.font="12px sans-serif",f.textAlign="center",f.textBaseline="middle",f.fillText("点击右上角「构建曲面」按价格 × 剩余期限生成 Greeks 曲面",e.clientWidth/2,e.clientHeight/2);const y=T.surface;y?.dispose&&y.dispose();return}const{priceGrid:n,tenorGrid:s,rowData:o}=G,i=n.length,l=s.length,h={delta:{mul:1e4,unit:"×10⁻⁴",digits:2},gamma:{mul:1e6,unit:"×10⁻⁶",digits:2},vega:{mul:1e3,unit:"×10⁻³",digits:1},theta:{mul:1e3,unit:"×10⁻³",digits:1}},p=h[A]||h.delta,r=new Float32Array(i*l);let a=1/0,c=-1/0;for(let f=0;f<l;f++)for(let b=0;b<i;b++){const y=o[f].row[b].g[A]*p.mul;r[f*i+b]=y,y<a&&(a=y),y>c&&(c=y)}const u=f=>f.toFixed(p.digits),v=A[0].toUpperCase()+A.slice(1),_={grid:r,nx:i,ny:l,domain:[a,c],xLabels:n.map(f=>`${(f*100).toFixed(0)}%`),yLabels:s.map(f=>`${f}M`),xTitle:"价格 / 期初",yTitle:"剩余期限",zTitle:`${v} ${p.unit}`,format:u,valueLabel:`${v} ${p.unit}`,legendHigh:u(c),legendLow:u(a),colorMode:A==="gamma"?"diverging":"sequential",tipTitle:(f,b)=>`价格 ${(n[f]*100).toFixed(0)}% · 剩余 ${s[b]} 月`,colorbar:!0};T.surface?.dispose?.(),X==="3d"?T.surface=Ft(e,_):T.surface=ot(e,{grid:r,rows:l,cols:i,xLabels:_.xLabels,yLabels:_.yLabels,xTitle:"价格 / 期初",yTitle:"剩余期限",colorMode:_.colorMode,domain:_.domain,legendHigh:_.legendHigh,legendLow:_.legendLow,cellText:i<=26?u:null,tipTitle:_.tipTitle,valueLabel:_.valueLabel,format:u,colorbar:!0})}async function Nt(t,e){const n=M("sensTable");if(!n)return;const s=M("sensState");s&&(s.textContent="计算中",s.className="badge badge--quiet");const o=Math.min(t.nPaths,4096),i={...t,nPaths:o},l=[.9,1,1.1],h=[Math.max(t.vol-.05,.001),t.vol,t.vol+.05],p=t.notional*1e4,r=[];for(const c of l){const u=et(o,t.nSteps),v=[];for(const _ of h){const f={...i,s0:t.s0*c,vol:_,strikeRef:t.s0},b=W(f,u),y=W({...f,s0:f.s0*1.01},u),m=W({...f,s0:f.s0*.99},u),g=(y-m)/(2*.01*f.s0);if(v.push({pv:b,delta:g*.01*f.s0*p}),await new Promise($=>setTimeout($,0)),e())return;n.dataset.pending=""}r.push(v)}const a=r[1][1].pv;n.innerHTML=`<div class="table-wrap"><table class="table">
        <thead><tr><th>标的价格  波动率</th>${h.map(c=>`<th class="num">${(c*100).toFixed(1)}%</th>`).join("")}</tr></thead>
        <tbody>${r.map((c,u)=>`<tr>
            <td class="table__rowlabel">${(l[u]*100).toFixed(0)}%${l[u]===1?"（期初）":""}</td>
            ${c.map(v=>{const _=v.pv-a;return`<td class="num">
                    <div style="font-size:var(--fs-num-sm);font-weight:500">${v.pv.toFixed(4)}</div>
                    <div class="kpi__foot">Δ ${j(v.delta)}元 · <span class="${z(_)}">${_>=0?"+":""}${_.toFixed(4)}</span></div>
                </td>`}).join("")}
        </tr>`).join("")}</tbody>
    </table></div>
    <div class="kpi__foot" style="margin-top:8px">每格 ${o.toLocaleString()} 路径；Δ 为标的价格每变动 1% 的金额敞口；涨跌为相对期初/基准波动率格。</div>`,s&&(s.textContent="已计算",s.className="badge badge--pos"),T.sens=r}function Ot(){It(),document.querySelectorAll('#view-pricing [data-toggle="samples"]').forEach(t=>{t.addEventListener("click",()=>{const e=M("cvPathBand"),n=e.dataset.samples!=="0";e.dataset.samples=n?"0":"1",t.setAttribute("aria-pressed",String(!n)),rt(S.P,S.mc)})}),document.querySelectorAll("#view-pricing [data-export]").forEach(t=>{t.addEventListener("click",()=>{const e=t.dataset.export,n={pathband:["cvPathBand","snowball-path-band"],density:["cvDensity","snowball-path-density"],koevolution:["cvKOEvolution","snowball-ko-evolution"],pvd:["cvPV","snowball-pv-distribution"]};if(e==="greeks"){if(!S)return H("先运行一次定价","error");const i=nt(S.greeks,S.P.s0,S.P.notional);kt([["greek","raw","money"],...it.map(l=>[l.label,S.greeks[l.key],i[l.key]]),["敲入 Vega",S.greeks.vegaKI,i.vegaKI],["敲出 Vega",S.greeks.vegaKO,i.vegaKO]],"snowball-greeks");return}const[s,o]=n[e]||[];s&&M(s)&&st(M(s),o)})})}export{Qt as createView};
