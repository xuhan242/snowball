import{t as D,s as C,g as J,M as ve}from"./index-DoswolX-.js";import{g as se}from"./paths-BrDlEZ1K.js";import{f as ue}from"./pricing-Chhd8MHR.js";import{computeVegaBuckets as fe}from"./greeks-CkQ9ri5a.js";import{p as he,e as me,k as be,m as ae}from"./analytics-BUZEkuWh.js";import{o as _e,a as ge,h as U,f as ke,p as E,e as ye,b as H,s as xe,c as ne,g as oe,d as $e,i as O,j as R,k as q,l as j}from"./canvas-BTZofWUS.js";import{p as Me,a as we,k as Se,b as Fe,c as Le,d as Te}from"./data-DDI7jrhS.js";import{c as K}from"./chart-CnUd7gjN.js";import{c as Z,h as ie}from"./heatmap-DFqhvwHf.js";import"./payoff-BhmyR10M.js";const ee=new WeakMap,P={yaw:-.66,pitch:.56};function Ce(e,s){ee.get(e)?.dispose?.();let o=s.yaw??P.yaw,a=s.pitch??P.pitch,t=null,n=null;const r=(h=1)=>{const{ctx:g,w:k,h:M}=ke(e);if(!k||!M)return;const $=E();g.clearRect(0,0,k,M),Be(g,k,M,$,s,{yaw:o,pitch:a,hover:t,grow:h})},f=h=>{n={x:h.clientX,y:h.clientY,yaw:o,pitch:a},e.setPointerCapture?.(h.pointerId),e.style.cursor="grabbing"},v=h=>{const g=e.getBoundingClientRect();if(n){o=n.yaw+(h.clientX-n.x)*.007,a=Math.max(.14,Math.min(1.15,n.pitch+(h.clientY-n.y)*.004)),t=null,U(),r(1);return}const k=h.clientX-g.left,M=h.clientY-g.top,$=Ee(g.width,g.height,s,{yaw:o,pitch:a},k,M);if(!($&&t&&$.i===t.i&&$.j===t.j))if(t=$,r(1),$){const S=s.grid[$.j*s.nx+$.i];xe(`<div class="chart__tip-title">${s.tipTitle?s.tipTitle($.i,$.j):""}</div>
                <div class="chart__tip-row"><span class="chart__tip-key">${s.valueLabel||"数值"}</span>
                <span class="chart__tip-val">${s.format?s.format(S):S.toFixed(4)}</span></div>`,k,M,e.parentElement)}else U()},u=()=>{n=null,e.style.cursor="grab"},d=()=>{n||(t=null,U(),r(1))},l=()=>{o=s.yaw??P.yaw,a=s.pitch??P.pitch,r(1)};e.style.cursor="grab",e.addEventListener("pointerdown",f),e.addEventListener("pointermove",v),e.addEventListener("pointerup",u),e.addEventListener("pointerleave",d),e.addEventListener("dblclick",l);const p=_e(e,()=>r(1)),i=ge(h=>r(ye(h)),560),b=()=>{i(),p(),e.removeEventListener("pointerdown",f),e.removeEventListener("pointermove",v),e.removeEventListener("pointerup",u),e.removeEventListener("pointerleave",d),e.removeEventListener("dblclick",l)};return ee.set(e,{dispose:b,redraw:()=>r(1)}),{redraw:()=>r(1),dispose:b}}function le(e,s){const o=e-96;return{cx:o*.5+10,cy:s*.5,sx:Math.min(o*.94,720),sy:Math.min(s*.98,360)}}function T(e,s,o,a,t,n){const r=a.nx,f=a.ny,v=e/(r-1)-.5,u=s/(f-1)-.5,d=o-.34,l=Math.cos(t.yaw),p=Math.sin(t.yaw),i=v*l-u*p,b=v*p+u*l,h=Math.cos(t.pitch),g=Math.sin(t.pitch);return{x:n.cx+i*n.sx,y:n.cy+(b*h-d*g)*n.sy*.78,depth:b*g+d*h}}function Be(e,s,o,a,t,n){const[r,f]=t.domain||[0,1],v=le(s,o),u=t.nx,d=t.ny,l=n.grow??1,p=c=>.5+((c-r)/(f-r||1)-.5)*l,i=(c,_)=>T(c,_,p(t.grid[_*u+c]),t,n,v),b=p(r)-.03;e.strokeStyle=H(a.textStrong,.09),e.lineWidth=.8;for(let c=0;c<u;c+=2){const _=T(c,0,b,t,n,v),y=T(c,d-1,b,t,n,v);e.beginPath(),e.moveTo(_.x,_.y),e.lineTo(y.x,y.y),e.stroke()}for(let c=0;c<d;c+=2){const _=T(0,c,b,t,n,v),y=T(u-1,c,b,t,n,v);e.beginPath(),e.moveTo(_.x,_.y),e.lineTo(y.x,y.y),e.stroke()}const h=[];for(let c=0;c<d-1;c++)for(let _=0;_<u-1;_++){const y=i(_,c),L=i(_+1,c),V=i(_+1,c+1),G=i(_,c+1),pe=(t.grid[c*u+_]+t.grid[c*u+_+1]+t.grid[(c+1)*u+_]+t.grid[(c+1)*u+_+1])/4;h.push({p00:y,p10:L,p11:V,p01:G,t:(pe-r)/(f-r||1),depth:(y.depth+L.depth+V.depth+G.depth)/4})}h.sort((c,_)=>c.depth-_.depth);for(const c of h){const _=c.p10.x-c.p00.x,y=c.p10.y-c.p00.y,L=c.p01.x-c.p00.x,V=c.p01.y-c.p00.y,G=Math.max(-1,Math.min(1,(_*V-y*L)/9e3));e.beginPath(),e.moveTo(c.p00.x,c.p00.y),e.lineTo(c.p10.x,c.p10.y),e.lineTo(c.p11.x,c.p11.y),e.lineTo(c.p01.x,c.p01.y),e.closePath(),e.fillStyle=Z(c.t,a,t.colorMode||"sequential"),e.fill(),e.fillStyle=G>0?H("#ffffff",Math.min(.3,G*.34)):H("#0b0d10",Math.min(.18,-G*.2)),e.fill(),e.strokeStyle=H(a.bg,.5),e.lineWidth=.7,e.stroke()}const g=[i(0,0),i(u-1,0),i(u-1,d-1),i(0,d-1)];e.strokeStyle=H(a.textStrong,.3),e.lineWidth=1,e.beginPath(),g.forEach((c,_)=>_?e.lineTo(c.x,c.y):e.moveTo(c.x,c.y)),e.closePath(),e.stroke(),e.fillStyle=a.text,e.font="10px var(--mono, monospace)",e.textAlign="center",e.textBaseline="top";for(const c of[0,Math.floor((u-1)/2),u-1]){const _=i(c,d-1);e.fillText(t.xLabels?.[c]??c,_.x,_.y+11)}e.textAlign="left",e.textBaseline="middle";for(const c of[0,Math.floor((d-1)/2),d-1]){const _=i(u-1,c);e.fillText(t.yLabels?.[c]??c,_.x+10,_.y)}const k=Math.max(i(0,d-1).y,i(u-1,d-1).y)+26;e.textAlign="center",e.fillText(t.xTitle||"",v.cx,Math.min(o-10,k)),e.save(),e.translate(13,v.cy),e.rotate(-Math.PI/2),e.fillText(t.yTitle||"",0,0),e.restore();const M=T(0,0,p(r),t,n,v),$=T(0,0,p(f),t,n,v);e.strokeStyle=H(a.textStrong,.28),e.beginPath(),e.moveTo(M.x,M.y),e.lineTo($.x,$.y),e.stroke(),e.fillStyle=a.text,e.textAlign="right",e.textBaseline="middle";for(let c=0;c<=4;c++){const _=r+(f-r)*(c/4),y=T(0,0,p(_),t,n,v);e.beginPath(),e.moveTo(y.x-3,y.y),e.lineTo(y.x,y.y),e.stroke(),e.fillText(t.format?t.format(_):_.toFixed(2),y.x-6,y.y)}const F=s-26,S=26,A=9,I=Math.min(120,o*.44),Q=e.createLinearGradient(0,S+I,0,S);for(let c=0;c<=10;c++)Q.addColorStop(c/10,Z(c/10,a,t.colorMode||"sequential"));if(e.fillStyle=Q,e.fillRect(F,S,A,I),e.strokeStyle=a.axis,e.lineWidth=1,e.strokeRect(F+.5,S+.5,A,I),t.zTitle&&(e.fillStyle=a.text,e.textAlign="right",e.textBaseline="top",e.fillText(t.zTitle,s-6,S+I+8)),n.hover){const{i:c,j:_}=n.hover,y=[i(c,_),i(c+1,_),i(c+1,_+1),i(c,_+1)];e.beginPath(),y.forEach((L,V)=>V?e.lineTo(L.x,L.y):e.moveTo(L.x,L.y)),e.closePath(),e.strokeStyle=a.textStrong,e.lineWidth=1.6,e.stroke()}}function Ee(e,s,o,a,t,n){const[r,f]=o.domain||[0,1],v=le(e,s),u=o.nx,d=o.ny;let l=null,p=1/0;for(let i=0;i<d-1;i++)for(let b=0;b<u-1;b++){const g=(o.grid[i*u+b]-r)/(f-r||1),k=T(b+.5,i+.5,.5+(g-.5),o,a,v),M=(k.x-t)**2+(k.y-n)**2;M<p&&(p=M,l={i:b,j:i})}return p<1600?l:null}const m=e=>document.getElementById(e);let x=null,W=null,N=null,Y="3d",B="delta",X=!1,w={};const re=[{key:"delta",label:"Delta",note:"标的变动 1% 的金额敞口"},{key:"gamma",label:"Gamma",note:"Delta 对标的变动的敏感度"},{key:"vega",label:"Vega",note:"波动率 1% 变化的敞口"},{key:"theta",label:"Theta",note:"时间衰减（每交易日）"},{key:"rho",label:"Rho",note:"利率变化的敞口"},{key:"rhoQ",label:"Rho(Q)",note:"股息率变化的敞口"}],Ae=`
<div class="workspace">
    <section class="span-12" id="pricingHero"></section>

    <section class="span-12 panel model-panel" id="modelPanel">
        <div class="panel__head">
            <span class="panel__no">M</span>
            <h2 class="panel__title">模型风险对比</h2>
            <span class="panel__sub">同一参数与随机数，仅切换路径模型（与主定价同路径数）</span>
        </div>
        <div class="model-grid" id="modelGrid"><div class="state">定价完成后自动计算</div></div>
        <div class="kpi__foot" style="margin-top:9px">用于衡量模型设定不确定性：三模型价差越大，条款估值对路径假设越敏感。</div>
    </section>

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
        <div class="chart" style="height: 252px"><canvas id="cvPathBand"></canvas></div>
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
        <div class="chart" style="height: 252px"><canvas id="cvDensity"></canvas></div>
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
            <span class="panel__sub" id="surfaceSub">价格 × 剩余期限；按需构建，约 30–60 秒</span>
            <div class="panel__tools" id="surfaceTools">
                <div class="seg" id="surfaceGreekSeg"></div>
                <div class="seg" id="surfaceModeSeg">
                    <button class="seg__btn" data-mode="3d" aria-selected="true">3D</button>
                    <button class="seg__btn" data-mode="heat" aria-selected="false">热力图</button>
                </div>
                <button class="btn btn--sm" id="surfaceBuildBtn">构建曲面</button>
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
            <h2 class="panel__title">九格敏感度</h2>
            <span class="panel__sub">标的价格 ±10% × 波动率 ±5pt 的理论价值</span>
            <div class="panel__tools">
                <span class="badge badge--quiet" id="sensState">待计算</span>
            </div>
        </div>
        <div id="sensTable"></div>
    </section>
</div>
`;function lt(e){return{mount(s){s.innerHTML=Ae,w={},Xe()},async run(s,o){const a=()=>o?.isStale?.();te(!0);try{const t=m("modelPanel");C.mode==="reverse"?(t&&(t.hidden=!0),await Ge(s,a)):(t&&(t.hidden=!1),await Ve(s,a))}finally{a()||te(!1)}},themeChanged(){x&&(ce(),N&&z())},exportImage(){const s=document.querySelector("#view-pricing canvas:not([hidden])");s?ne(s,"snowball-pricing"):D("当前没有可导出的图表","error")},paramsChanged(){}}}function te(e){const s=m("runBtn");s&&(s.disabled=e,s.textContent=e?"计算中…":"运行")}async function Ve(e,s){const o=J(),a=se(e.nPaths,e.nSteps),t=performance.now(),n=await o.runPricing(e,a,!0);if(s())return;const r=await o.runGreeks(e,a);if(s())return;const f=fe(e,a),v={...r,vegaKI:f.vegaKI,vegaKO:f.vegaKO},u=performance.now()-t,d=he(n,e),l=me(n,e),p=be(n,e);x={P:e,mc:n,greeks:v,dt:u,stats:d,life:l,hist:p},W=null,N=null,m("surfaceSub")&&(m("surfaceSub").textContent="价格 × 剩余期限；按需构建，约 30–60 秒"),m("surfaceBuildBtn")&&(m("surfaceBuildBtn").textContent="构建曲面"),He(e,n,v,u,d,l,p),qe(e,v),ce();const i=m("footExec");i&&(i.textContent=`执行模式 ${o.lastMode==="workers"?`${o.size} worker 并行`:"主线程"}`),Ke(e,s).then(()=>{if(!s())return Ue(e,s)})}async function Ge(e,s){const o=performance.now(),a=await ue(C.targetPrice??1,e);if(s())return;const t=performance.now()-o;je(e,a,t),D(`反推票息 ${(a.coupon*100).toFixed(2)}%，验证误差 ${(Math.abs(a.verifyPrice-C.targetPrice)/C.targetPrice*100).toFixed(3)}%`,"ok",4200)}function He(e,s,o,a,t,n,r,f){const v=m("pricingHero");if(!v)return;const u=ve[C.code]?.name||C.code,d=e.strikeRef||e.s0,l=d*e.kiPct,p=d*(e.koMode==="descending"?e.koStartPct:e.koPct),i=1.96*s.priceSE,b=e.notional*1e4,h=o.delta*.01*e.s0*b,g=e.couponTiered?`${(e.couponEarly*100).toFixed(1)}→${(e.couponLate*100).toFixed(1)}`:(e.couponRate*100).toFixed(2),k=(s.price-1)*100,M=ae(e),$=e.koMode==="descending"?`起始 ${(e.koStartPct*100).toFixed(0)}%`:`${(e.koPct*100).toFixed(0)}%`;let F={month:0,prob:0};for(const A of r)A.prob>F.prob&&(F=A);const S=A=>`
        <div class="brief-item">
            <span class="brief-item__k">期限结构</span>
            <span class="brief-item__v">期望存续 <b>${n.months.toFixed(1)}</b> 个月${F.prob>0?`，最可能第 <b>${F.month}</b> 月敲出（<b>${(F.prob*100).toFixed(1)}%</b>）`:""}</span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">亏损尾部</span>
            <span class="brief-item__v">亏损概率 <b>${(t.lossProb*100).toFixed(1)}%</b>；亏损情景平均亏 <b>${(t.avgLoss*100).toFixed(1)}%</b>，最大 <b>${(t.maxLoss*100).toFixed(1)}%</b></span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">退出毛收益</span>
            <span class="brief-item__v">期望 <b>${O(t.expectedGross)}</b>（面值 1）· 模型 <b>${M}</b></span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">模型价差</span>
            <span class="brief-item__v">计算中…</span>
        </div>`;v.className="span-12 hero-card",v.innerHTML=`
    <div class="hero-card__top">
        <div class="hero-card__main">
            <div class="eyebrow">定价分析 · ${u} · ${e.tenorMonths} 月期 · 敲入 ${(e.kiPct*100).toFixed(0)}% / 敲出 ${$}</div>
            <div class="hero-value-row">
                <span class="hero-value-label">理论价值</span>
                <span class="hero-value num">${O(s.price)}</span>
                <span class="hero-chip">相对面值 ${k>=0?"+":""}${k.toFixed(2)}%</span>
            </div>
            <div class="hero-meta">
                ${e.nPaths.toLocaleString()} 路径 · ${M}${e.useBB&&!e.useJump&&!e.useLocalVol?" + BB":""} ·
                标准误 ${s.priceSE.toFixed(4)} · 95% 区间 [${(s.price-i).toFixed(4)}, ${(s.price+i).toFixed(4)}] ·
                单次计算 ${(a/1e3).toFixed(2)}s
            </div>
        </div>
        <div class="hero-card__terms">
            <div class="terms-grid">
                <div><span>敲出价</span><b class="num">${p.toFixed(2)}</b><em>${(p/d*100).toFixed(0)}% × 期初</em></div>
                <div><span>敲入价</span><b class="num">${l.toFixed(2)}</b><em>${(e.kiPct*100).toFixed(0)}% × 期初</em></div>
                <div><span>年化票息</span><b class="num">${g}%</b><em>${e.couponTiered?"分段票息":"固定票息"}${e.couponDiv>0&&e.couponDiv!==e.couponRate?` · 红利 ${(e.couponDiv*100).toFixed(2)}%`:""}</em></div>
                <div><span>锁定期 / 名义</span><b class="num">${e.lockoutMonths} 月 / ${e.notional.toLocaleString()} 万</b><em>${e.koMode==="descending"?`逐期递减 ${(e.koStepPct*100).toFixed(2)}%`:"固定敲出"}</em></div>
            </div>
        </div>
    </div>
    <div class="kpi-grid kpi-grid--divided hero-kpis">
        <div class="kpi">
            <div class="kpi__label">敲出概率</div>
            <div class="kpi__value" style="color:var(--hero-pos)">${R(s.koProb)}</div>
            <div class="kpi__foot">提前终止，按票息结算</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">敲入概率</div>
            <div class="kpi__value" style="color:var(--hero-neg)">${R(s.kiProb)}</div>
            <div class="kpi__foot">敲入且未敲出</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">亏损概率</div>
            <div class="kpi__value">${R(s.kiLossProb)}</div>
            <div class="kpi__foot">敲入且到期价低于期初</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">存续至到期</div>
            <div class="kpi__value">${R(s.surviveProb)}</div>
            <div class="kpi__foot">到期未敲入、未敲出</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">期望存续期</div>
            <div class="kpi__value">${n.months.toFixed(1)}<span class="kpi__unit">月</span></div>
            <div class="kpi__foot">按敲出时点与到期加权</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">Delta 敞口</div>
            <div class="kpi__value ${q(h)}">${j(h)}<span class="kpi__unit">元</span></div>
            <div class="kpi__foot">标的每变动 1% 的金额</div>
        </div>
    </div>
    <div class="insight-strip" id="pricingBrief">${S()}</div>`}function Re(){const e=m("pricingBrief");if(!e||!x)return;const{P:s,mc:o,greeks:a,dt:t,stats:n,life:r,hist:f}=x,v=f.reduce((d,l)=>l.prob>d.prob?l:d,{month:0,prob:0});let u="计算中…";if(W){const d=W.map(i=>i.pv),l=Math.min(...d);u=`GBM / CEV / Merton 极差 <b>${((Math.max(...d)-l)*1e4).toFixed(0)}</b> bp`}e.innerHTML=`
        <div class="brief-item">
            <span class="brief-item__k">期限结构</span>
            <span class="brief-item__v">期望存续 <b>${r.months.toFixed(1)}</b> 个月${v.prob>0?`，最可能第 <b>${v.month}</b> 月敲出（<b>${(v.prob*100).toFixed(1)}%</b>）`:""}</span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">亏损尾部</span>
            <span class="brief-item__v">亏损概率 <b>${(n.lossProb*100).toFixed(1)}%</b>；亏损情景平均亏 <b>${(n.avgLoss*100).toFixed(1)}%</b>，最大 <b>${(n.maxLoss*100).toFixed(1)}%</b></span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">退出毛收益</span>
            <span class="brief-item__v">期望 <b>${O(n.expectedGross)}</b>（面值 1）· 模型 <b>${ae(x.P)}</b></span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">模型价差</span>
            <span class="brief-item__v">${u}</span>
        </div>`}async function Ke(e,s){const o=m("modelGrid");if(!o)return;o.innerHTML='<div class="state" style="padding:14px">三模型重算中…</div>';const a=e.nPaths,t=J(),n=[{key:"constant",label:"GBM 常数波动率",patch:{useLocalVol:!1,useJump:!1,useBB:!1}},{key:"cev",label:"CEV 局部波动率",patch:{useLocalVol:!0,useJump:!1,useBB:!0}},{key:"jump",label:"Merton 跳跃",patch:{useLocalVol:!1,useJump:!0,useBB:!1}}],r=e.useJump?"jump":e.useLocalVol?"cev":e.useBB?null:"constant",f=[];try{for(const d of n){if(s())return;const l={...e,nPaths:a,...d.patch},p=se(a,l.nSteps),i=await t.runPricing(l,p,!1);f.push({...d,pv:i.price,ko:i.koProb,ki:i.kiProb})}}catch(d){console.error(d),s()||(o.innerHTML=`<div class="state">模型对比失败：${d.message}</div>`);return}if(s())return;W=f;const v=(r?f.find(d=>d.key===r)?.pv:f[0]?.pv)??f[1].pv;o.innerHTML=f.map(d=>{const l=(d.pv-v)*1e4;return`<div class="model-card ${d.key===r?"is-current":""}">
            <div class="model-card__name"><span class="model-card__dot"></span>${d.label}${d.key===r?'<span class="model-card__flag">当前模型</span>':""}</div>
            <div class="model-card__pv num">${O(d.pv)}</div>
            <div class="model-card__meta">相对基准 ${l>=0?"+":""}${l.toFixed(1)} bp · 敲出 ${R(d.ko)} · 敲入 ${R(d.ki)}</div>
        </div>`}).join("");const u=m("modelPanel")?.querySelector(".panel__sub");u&&(u.textContent=`同一参数与随机数，仅切换路径模型（${a.toLocaleString()} 路径${e.useBB&&!e.useLocalVol&&!e.useJump?"；当前含 BB，GBM 卡为关闭 BB 的基准":""}）`),Re()}function qe(e,s){const o=m("greekCards");if(!o)return;const a=oe(s,e.s0,e.notional);m("greekNotional")&&(m("greekNotional").textContent=e.notional.toLocaleString()),o.innerHTML=re.map(t=>{const n=a[t.key];return`<div class="kpi">
            <div class="kpi__label">${t.label}<span class="kpi__foot" style="margin-left:auto">${s[t.key].toExponential(2)}</span></div>
            <div class="kpi__value kpi__value--md ${q(n)}">${j(n)}<span class="kpi__unit">元</span></div>
            <div class="kpi__foot">${t.note}</div>
        </div>`}).join("")+`
    <div class="kpi">
        <div class="kpi__label">敲入 Vega</div>
        <div class="kpi__value kpi__value--md ${q(a.vegaKI)}">${j(a.vegaKI)}<span class="kpi__unit">元</span></div>
        <div class="kpi__foot">敲入价附近波动率敏感度</div>
    </div>
    <div class="kpi">
        <div class="kpi__label">敲出 Vega</div>
        <div class="kpi__value kpi__value--md ${q(a.vegaKO)}">${j(a.vegaKO)}<span class="kpi__unit">元</span></div>
        <div class="kpi__foot">敲出价附近波动率敏感度</div>
    </div>`}function je(e,s,o){const a=m("pricingHero"),t=Math.abs((s.verifyPrice-C.targetPrice)/C.targetPrice*100);a.className="span-12 hero-card",a.innerHTML=`
    <div class="hero-card__top">
        <div class="hero-card__main">
            <div class="eyebrow">反推票息 · 目标理论价值 ${C.targetPrice.toFixed(3)}</div>
            <div class="hero-value-row">
                <span class="hero-value-label">最大可承诺票息</span>
                <span class="hero-value num">${(s.coupon*100).toFixed(2)}%</span>
                <span class="hero-chip">CRN 二分收敛</span>
            </div>
            <div class="hero-meta">${e.nPaths.toLocaleString()} 路径 · 收敛精度 1e-5 · 单次耗时 ${(o/1e3).toFixed(2)}s</div>
        </div>
        <div class="hero-card__terms">
            <div class="terms-grid">
                <div><span>验证理论价值</span><b class="num">${s.verifyPrice.toFixed(4)}</b><em>误差 ${t.toFixed(3)}%</em></div>
                <div><span>二分区间</span><b class="num">${(s.lo*100).toFixed(2)}–${(s.hi*100).toFixed(2)}%</b><em>迭代 ${s.iterations} 次</em></div>
            </div>
        </div>
    </div>`,m("greekCards").innerHTML='<div class="state">反推模式下不展示 Greeks</div>';const n=m("surfaceSub");n&&(n.textContent="反推模式下不构建曲面")}function ce(){if(!x)return;const{P:e,mc:s}=x;de(e,s),De(e,s),Ne(e,s),ze(s),Ie(e,s),Pe(e,s);const o=m("volPanel");e.useLocalVol?(o&&(o.style.display=""),Oe(e)):o&&(o.style.display="none"),z()}function de(e,s){const o=m("cvPathBand");if(!o)return;const a=E(),t=Me(s,e,18),n=e.kiPct*e.s0,r=(e.koMode==="descending"?e.koStartPct:e.koPct)*e.s0,f=o.dataset.samples!=="0",v=t.months,u=[];u.push({type:"band",data:v.map((p,i)=>[p,t.p[4][i]]),lower:v.map((p,i)=>[p,t.p[0][i]]),color:a.series[0],opacity:.07}),u.push({type:"band",data:v.map((p,i)=>[p,t.p[3][i]]),lower:v.map((p,i)=>[p,t.p[1][i]]),color:a.series[0],opacity:.11}),f&&t.samples.forEach((p,i)=>{u.push({type:"line",data:p,color:a.series[3],width:.65,opacity:.45,label:i===0?"样本路径":void 0,legend:!1,format:b=>b.toFixed(0)})}),u.push({type:"line",data:v.map((p,i)=>[p,t.p[2][i]]),color:a.series[0],width:1.8,label:"中位数",format:p=>p.toFixed(0)});const l=Math.abs(r-e.s0)/e.s0<.004?[{type:"hline",value:r,label:`敲出 = 期初 ${(e.koPct*100).toFixed(0)}%`,color:a.gold},{type:"hline",value:n,label:`敲入 ${(e.kiPct*100).toFixed(0)}%`,color:a.neg}]:[{type:"hline",value:r,label:`敲出 ${(e.koPct*100).toFixed(0)}%`,color:a.gold},{type:"hline",value:e.s0,label:"期初",color:a.text},{type:"hline",value:n,label:`敲入 ${(e.kiPct*100).toFixed(0)}%`,color:a.neg}];w.pathBand=K(o,{pad:{l:52,r:64,t:14,b:26},x:{domain:[0,e.tenorMonths],tickCount:6,format:p=>`${Math.round(p)}月`},y:{domain:t.domain,format:p=>(p/1e3).toFixed(1)+"k",label:"价格",tickCount:4},legend:"end",series:u,annotations:l,tooltip:{title:p=>`${Math.round(p)} 月末`}})}function De(e,s){const o=m("cvDensity");if(!o)return;const a=E(),t=we(s,e,40),n=e.kiPct*e.s0,r=(e.koMode==="descending"?e.koStartPct:e.koPct)*e.s0,f=new Float32Array(t.priceBins*t.cols);for(let i=0;i<t.cols;i++)for(let b=0;b<t.priceBins;b++)f[b*t.cols+i]=Math.pow(Math.log1p(t.grid[i*t.priceBins+b])/Math.log1p(t.max||1),1.15);let v=0;for(let i=0;i<f.length;i++)v=Math.max(v,f[i]);const u=[];for(let i=0;i<t.priceBins;i++){const b=t.lo+(t.hi-t.lo)*(i+.5)/t.priceBins;u.push((Math.round(b/100)/10).toFixed(1)+"k")}const d=Array.from({length:t.cols},(i,b)=>`${b}`),l=i=>(i-t.lo)/(t.hi-t.lo),p=i=>l(i)>=-.02&&l(i)<=1.02;w.density=ie(o,{grid:f,rows:t.priceBins,cols:t.cols,max:v,xLabels:d,yLabels:u,xTitle:"时间（月）",yTitle:"价格",colorMode:"sequential",colorbar:!0,xTickCount:7,yTickCount:5,legendHigh:"密",legendLow:"疏",annotations:[p(r)?{axis:"y",pos:l(r),label:"敲出",color:a.gold}:null,p(e.s0)?{axis:"y",pos:l(e.s0),label:"期初",color:a.text}:null,p(n)?{axis:"y",pos:l(n),label:"敲入",color:a.neg}:null].filter(Boolean),tipTitle:(i,b)=>`${b} 月末 · 价格 ${u[i]}`,valueLabel:"路径数",format:i=>Math.round(Math.expm1(Math.pow(i,1/1.15)*Math.log1p(t.max||1))).toLocaleString()})}function Ne(e,s){const o=m("cvKOEvolution");if(!o)return;const a=E(),t=Se(s,e),n=Math.max(1,Math.round(t.points.length/260)),r=t.points.filter((l,p)=>p%n===0||p===t.points.length-1),f=r.map(l=>l.m),v=r.map(l=>[l.m,l.ko]),u=r.map(l=>[l.m,l.ki]),d=r.map(l=>[l.m,Math.max(0,1-l.ko-l.ki)]);w.koev=K(o,{pad:{l:46,r:86,t:14,b:26},x:{domain:[0,e.tenorMonths],tickCount:6,format:l=>`${Math.round(l)}月`},y:{domain:[0,1],format:l=>(l*100).toFixed(0)+"%",tickCount:4},legend:"end",series:[{type:"band",data:f.map((l,p)=>[l,u[p][1]]),lower:f.map(l=>[l,0]),color:a.neg,opacity:.07},{type:"step",data:v,color:a.gold,width:1.7,label:"累计敲出",format:l=>(l*100).toFixed(1)+"%"},{type:"step",data:u,color:a.neg,width:1.7,label:"累计敲入",format:l=>(l*100).toFixed(1)+"%"},{type:"step",data:d,color:a.series[0],width:1.3,dash:[4,3],label:"存续",format:l=>(l*100).toFixed(1)+"%"}],annotations:e.lockoutMonths>0?[{type:"vline",value:e.lockoutMonths,label:"锁定期末",color:a.text}]:[],tooltip:{title:l=>`${Math.round(l)} 月末`}})}function ze(e){const s=m("cvPV");if(!s)return;const o=E(),a=Fe(e),t=[];for(let n=0;n<a.nSamples;n++)t.push([a.pMin+(a.pMax-a.pMin)*n/(a.nSamples-1),a.density[n]]);w.pv=K(s,{pad:{l:48,r:22,t:12,b:26},x:{tickCount:6,format:n=>n.toFixed(2)},y:{format:n=>n.toFixed(2),tickCount:3},legend:"end",series:[{type:"line",data:t,color:o.series[0],width:1.6,area:!0,areaAlpha:.14,label:"密度"}],annotations:[{type:"vline",value:a.var95,label:`VaR95 ${a.var95.toFixed(3)}`,color:o.neg},{type:"vline",value:a.mean,label:`均值 ${a.mean.toFixed(3)}`,color:o.text}],tooltip:{title:n=>`到期价值 ${n.toFixed(3)}`}}),s.dataset.es=a.es95.toFixed(4)}function Ie(e,s){const o=m("cvKOMonth");if(!o)return;const a=E(),t=Le(s,e),n=Math.max(...t.map(f=>f[1]),1e-9),r=t.length?t[0][0]-.7:0;w.komonth=K(o,{pad:{l:40,r:16,t:10,b:24},x:{domain:[r,e.tenorMonths+.5],tickCount:5,format:f=>`${Math.round(f)}月`},y:{domain:[0,n*1.15],format:f=>(f*100).toFixed(0)+"%",tickCount:2},legend:"none",series:[{type:"bar",data:t,color:a.gold,barWidth:Math.max(3,Math.min(14,240/Math.max(1,t.length)*.62)),format:f=>(f*100).toFixed(2)+"%"}],tooltip:{title:f=>`${Math.round(f)} 月`}})}function Pe(e,s){const o=m("cvCoupon");if(!o)return;const a=E(),t=Te(s,e);w.coupon=K(o,{pad:{l:46,r:18,t:10,b:24},x:{domain:[0,e.tenorMonths],tickCount:5,format:n=>`${Math.round(n)}月`},legend:"none",y:{format:n=>(n*100).toFixed(0)+"%",tickCount:3},series:[{type:"line",data:t,color:a.gold,width:1.6,area:!0,areaAlpha:.16,format:n=>(n*100).toFixed(2)+"%"}],tooltip:{title:n=>`${Math.round(n)} 月末`}})}function Oe(e){const s=m("cvVol");if(!s)return;const o=E(),a=Math.max(.5,e.kiPct*.85),t=Math.min(1.3,(e.koMode==="descending"?e.koStartPct:e.koPct)*1.1),n=[];for(let r=0;r<=60;r++){const f=a+(t-a)*r/60,v=e.vol*e.s0/(f*e.s0);n.push([f*100,Math.min(v,5*e.vol)*100])}w.vol=K(s,{pad:{l:40,r:30,t:10,b:24},x:{tickCount:4,format:r=>`${Math.round(r)}%`},y:{format:r=>`${r.toFixed(0)}%`,tickCount:3},legend:"none",series:[{type:"line",data:n,color:o.series[2],width:1.6,area:!0,areaAlpha:.12,label:"局部波动率"},{type:"line",data:n.map(([r])=>[r,e.vol*100]),color:o.text,width:1,dash:[3,3],label:"σ_ATM"}],annotations:[{type:"vline",value:e.kiPct*100,label:"敲入",color:o.neg},{type:"vline",value:100,label:"S₀",color:o.text}],tooltip:{title:r=>`价格 ${r.toFixed(0)}% S₀`}})}function We(){const e=m("surfaceGreekSeg");e&&(e.innerHTML=["delta","gamma","vega","theta"].map(o=>`<button class="seg__btn" data-greek="${o}" aria-selected="${o===B}">${o[0].toUpperCase()+o.slice(1)}</button>`).join(""),e.addEventListener("click",o=>{const a=o.target.closest("[data-greek]");a&&(B=a.dataset.greek,e.querySelectorAll("[data-greek]").forEach(t=>t.setAttribute("aria-selected",String(t.dataset.greek===B))),z(!0))}));const s=m("surfaceModeSeg");s?.addEventListener("click",o=>{const a=o.target.closest("[data-mode]");a&&(Y=a.dataset.mode,s.querySelectorAll("[data-mode]").forEach(t=>t.setAttribute("aria-selected",String(t.dataset.mode===Y))),z(!0))}),m("surfaceBuildBtn")?.addEventListener("click",Je)}async function Je({auto:e=!1}={}){if(X||!x)return;X=!0;const s=m("surfaceBuildBtn");s&&(s.disabled=!0,s.textContent="构建中…");const o=m("surfaceProgress");o&&(o.style.display="");const a=Math.min(x.P.nPaths,4096),t={...x.P,nPaths:a},n=performance.now();m("surfaceSub")&&(m("surfaceSub").textContent=`价格 × 剩余期限 · ${a.toLocaleString()} 路径 · 拖拽旋转，双击复位`);try{N=await J().runSurface(t,{onProgress:(v,u,d)=>{const l=Math.round(v/u*100);m("surfaceFill")&&(m("surfaceFill").style.width=l+"%"),m("surfacePct")&&(m("surfacePct").textContent=l+"%"),m("surfaceProgressText")&&(m("surfaceProgressText").textContent=`第 ${v}/${u} 行 · 剩余期限 ${d?.tenor??"—"} 月`)}}),z(!0);const f=((performance.now()-n)/1e3).toFixed(1);e||D(`曲面构建完成 ${f}s`,"ok")}catch(r){console.error(r),e||D("曲面构建失败："+r.message,"error")}finally{X=!1,s&&(s.disabled=!1,s.textContent="重新构建"),setTimeout(()=>{o&&(o.style.display="none")},700)}}function z(e=!1){const s=m("cvSurface");if(!s)return;if(!N){const h=s.getContext("2d"),g=Math.min(devicePixelRatio||1,2);s.width=s.clientWidth*g,s.height=s.clientHeight*g,h.setTransform(g,0,0,g,0,0),h.clearRect(0,0,s.clientWidth,s.clientHeight),h.fillStyle=getComputedStyle(document.documentElement).getPropertyValue("--ink-3").trim()||"#7b818b",h.font="12px sans-serif",h.textAlign="center",h.textBaseline="middle",h.fillText("点击右上角「构建曲面」按价格 × 剩余期限生成 Greeks 曲面",s.clientWidth/2,s.clientHeight/2);const k=w.surface;k?.dispose&&k.dispose();return}const{priceGrid:o,tenorGrid:a,rowData:t}=N,n=o.length,r=a.length,f={delta:{mul:1e4,unit:"×10⁻⁴",digits:2},gamma:{mul:1e6,unit:"×10⁻⁶",digits:2},vega:{mul:1e3,unit:"×10⁻³",digits:1},theta:{mul:1e3,unit:"×10⁻³",digits:1}},v=f[B]||f.delta,u=new Float32Array(n*r);let d=1/0,l=-1/0;for(let h=0;h<r;h++)for(let g=0;g<n;g++){const k=t[h].row[g].g[B]*v.mul;u[h*n+g]=k,k<d&&(d=k),k>l&&(l=k)}const p=h=>h.toFixed(v.digits),i=B[0].toUpperCase()+B.slice(1),b={grid:u,nx:n,ny:r,domain:[d,l],xLabels:o.map(h=>`${(h*100).toFixed(0)}%`),yLabels:a.map(h=>`${h}M`),xTitle:"价格 / 期初",yTitle:"剩余期限",zTitle:`${i} ${v.unit}`,format:p,valueLabel:`${i} ${v.unit}`,legendHigh:p(l),legendLow:p(d),colorMode:B==="gamma"?"diverging":"sequential",tipTitle:(h,g)=>`价格 ${(o[h]*100).toFixed(0)}% · 剩余 ${a[g]} 月`,colorbar:!0};w.surface?.dispose?.(),Y==="3d"?w.surface=Ce(s,b):w.surface=ie(s,{grid:u,rows:r,cols:n,xLabels:b.xLabels,yLabels:b.yLabels,xTitle:"价格 / 期初",yTitle:"剩余期限",colorMode:b.colorMode,domain:b.domain,legendHigh:b.legendHigh,legendLow:b.legendLow,cellText:n<=26?p:null,tipTitle:b.tipTitle,valueLabel:b.valueLabel,format:p,colorbar:!0})}async function Ue(e,s){const o=m("sensTable");if(!o)return;const a=m("sensState");a&&(a.textContent="计算中",a.className="badge badge--quiet");const t=Math.min(e.nPaths,8192),n=[.9,1,1.1],r=[Math.max(e.vol-.05,.001),e.vol,e.vol+.05],f=e.notional*1e4;let v;try{v=await J().runSensitivity(e,t,n,r,(d,l)=>{s()||a&&(a.textContent=`计算中 ${d}/${l}`)})}catch(d){console.error(d),a&&(a.textContent="失败",a.className="badge badge--warn");return}if(s())return;const u=v[1][1].pv;o.innerHTML=`<div class="table-wrap"><table class="table">
        <thead><tr><th>标的价格 \\ 波动率</th>${r.map(d=>`<th class="num">${(d*100).toFixed(1)}%</th>`).join("")}</tr></thead>
        <tbody>${v.map((d,l)=>`<tr>
            <td class="table__rowlabel">${(n[l]*100).toFixed(0)}%${n[l]===1?"（期初）":""}</td>
            ${d.map(p=>{const i=p.pv-u,b=p.delta*.01*(e.s0*n[l])*f;return`<td class="num">
                    <div style="font-size:var(--fs-num-sm);font-weight:500">${p.pv.toFixed(4)}</div>
                    <div class="kpi__foot">Δ ${j(b)}元 · <span class="${q(i)}">${i>=0?"+":""}${i.toFixed(4)}</span></div>
                </td>`}).join("")}
        </tr>`).join("")}</tbody>
    </table></div>
    <div class="kpi__foot" style="margin-top:8px">每格 ${t.toLocaleString()} 路径；Δ 为标的价格每变动 1% 的金额敞口；涨跌为相对期初/基准波动率格。</div>`,a&&(a.textContent="已计算",a.className="badge badge--pos"),w.sens=v}function Xe(){We(),document.querySelectorAll('#view-pricing [data-toggle="samples"]').forEach(e=>{e.addEventListener("click",()=>{const s=m("cvPathBand"),o=s.dataset.samples!=="0";s.dataset.samples=o?"0":"1",e.setAttribute("aria-pressed",String(!o)),de(x.P,x.mc)})}),document.querySelectorAll("#view-pricing [data-export]").forEach(e=>{e.addEventListener("click",()=>{const s=e.dataset.export,o={pathband:["cvPathBand","snowball-path-band"],density:["cvDensity","snowball-path-density"],koevolution:["cvKOEvolution","snowball-ko-evolution"],pvd:["cvPV","snowball-pv-distribution"]};if(s==="greeks"){if(!x)return D("先运行一次定价","error");const n=oe(x.greeks,x.P.s0,x.P.notional);$e([["greek","raw","money"],...re.map(r=>[r.label,x.greeks[r.key],n[r.key]]),["敲入 Vega",x.greeks.vegaKI,n.vegaKI],["敲出 Vega",x.greeks.vegaKO,n.vegaKO]],"snowball-greeks");return}const[a,t]=o[s]||[];a&&m(a)&&ne(m(a),t)})})}export{lt as createView};
