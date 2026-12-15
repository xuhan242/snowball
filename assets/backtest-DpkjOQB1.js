import{t as D,M as Pt,s as bt,b as K,g as Jt}from"./index-DoswolX-.js";import{lookupGreeksTable as ut}from"./table-BbBgG-5w.js";import{b as Yt}from"./analytics-BUZEkuWh.js";import{g as Lt,f as x,p as kt,l as Kt}from"./hist-DYx96J05.js";import{o as Qt,a as Xt,s as Ut,m as U,h as wt,f as Zt,p as W,e as te,b as Q,c as Mt,k as E,l as m,j as Z,d as Ct}from"./canvas-BTZofWUS.js";import{n as ee,c as tt}from"./chart-CnUd7gjN.js";import"./paths-BrDlEZ1K.js";import"./greeks-CkQ9ri5a.js";import"./pricing-Chhd8MHR.js";import"./payoff-BhmyR10M.js";function ae(t){const e=t.length;if(e<2)return 0;let a=0,o=0;for(let l=1;l<e;l++)if(t[l-1]>0){const n=Math.log(t[l]/t[l-1]);a+=n*n,o++}return o===0?0:Math.sqrt(a/o*252)}function $t(t,e,a){const o=t.length;if(o<a+1)return[];const l=[];for(let n=a;n<o;n++){let s=0;for(let r=n-a+1;r<=n;r++)if(t[r-1]>0){const p=Math.log(t[r]/t[r-1]);s+=p*p}const i=Math.sqrt(s/a*252);l.push({idx:n,date:e[n],rv:i})}return l}function se(){let t=0,e=0;for(;t===0;)t=Math.random();for(;e===0;)e=Math.random();return Math.sqrt(-2*Math.log(t))*Math.cos(2*Math.PI*e)}async function et(t,e,a,o,l,n){const s=e.length;if(s<20)throw new Error("历史数据不足 20 条，请扩大区间");const i=e.map(y=>y[1]),r=e.map(y=>y[0]),p=i[0],d=t.notional*1e4,u=l/1e4,b={intraday2:2,intraday4:4,daily:1,weekly:1,monthly:1}[o]||1,v={weekly:5,monthly:21}[o]||1,g=b>1;let k=0,w=0,M=0,C=0,q=0,h=0,f=0,$=0,_=0,S=0,L=0;t.kiPct*p,(t.koMode==="descending"?t.koStartPct:t.koPct)*p;const I=[],N=s-1;for(let y=0;y<N;y++){const V=i[y],lt=i[y+1],H=lt-V,vt=V/p,Nt=N-y,mt=Math.max(1,Nt/252*12),J=ut(a,vt,mt),ft=J.delta,it=J.gamma,ct=J.theta,Vt=ut(a,lt/p,Math.max(1,(N-y-1)/252*12)),jt=y%v===0;let z=0,dt=0,rt=0;if(g){const j=lt/V-1,pt=t.vol/Math.sqrt(252*b);let F=V,Y=k;for(let yt=0;yt<b;yt++){const At=se(),Ht=j/b+pt*At,zt=F;F=F*(1+Ht),z+=Y*(F-zt);const Ot=F/p,gt=ut(a,Ot,mt).delta,Wt=(gt-Y)*d;dt+=Math.abs(Wt)*F*u,Y=gt}k=Y,M+=dt,rt=dt}else z=k*H;if(y>0&&(C+=.5*h*H*H*d,q+=f*d/12),!g&&jt){const j=ft,pt=(j-k)*d,F=Math.abs(pt)*V*u;M+=F,rt=F,k=j}w+=z*d;const _t=(J.p-Vt.p)*d;$+=_t,_+=-.5*it*H*H*d,S+=-ct*d/12,L+=z*d+_t-rt,I.push({t:y,date:r[y],S:V,ratio:vt,delta:ft,gamma:it,theta:ct,cumPnL:w,bookCumPnL:L,liabCumPnL:$,position:k}),h=it,f=ct,y%200===0&&(n&&n(y+1,N),await new Promise(j=>setTimeout(j,0)))}const Et=ae(i),Dt=w-C-q+M,Gt=L-_-S+M,qt=$t(i,r,20),It=$t(i,r,60);return n&&n(N,N),{s0:p,sEnd:i[s-2],s0Date:r[0],sEndDate:r[s-2],totalReturn:i[s-2]/p-1,realizedVol:Et,cumPnL:w,gammaPnL:C,thetaPnL:q,totalCost:M,residual:Dt,bookPnL:L,hedgePnL:w,liabPnL:$,bookGammaPnL:_,bookThetaPnL:S,bookResidual:Gt,rv20:qt,rv60:It,path:I,n:I.length}}const xt=new WeakMap;function ne(t,e){xt.get(t)?.dispose?.();let a=-1;const o=(p=1)=>{const{ctx:d,w:u,h:b}=Zt(t);if(!u||!b)return;const v=W();d.clearRect(0,0,u,b),oe(d,u,b,v,e,p,a)},l=p=>{const d=t.getBoundingClientRect(),u=St(d.width,d.height,e),b=p.clientX-d.left,v=Math.floor((b-u.x0)/(u.pw/e.items.length));if(v>=0&&v<e.items.length&&v!==a){a=v,o(1);const g=e.items[v];Ut(`<div class="chart__tip-title">${g.label}</div>
                <div class="chart__tip-row"><span class="chart__tip-key">金额</span><span class="chart__tip-val">${U(g.value)}</span></div>
                <div class="chart__tip-row"><span class="chart__tip-key">占名义</span><span class="chart__tip-val">${(g.value/e.notional*100).toFixed(2)}%</span></div>`,b,p.clientY-d.top,t.parentElement)}else v!==a&&(a=-1,wt(),o(1))},n=()=>{a=-1,wt(),o(1)};t.addEventListener("pointermove",l),t.addEventListener("pointerleave",n);const s=Qt(t,()=>o(1)),i=Xt(p=>o(te(p)),420),r=()=>{i(),s(),t.removeEventListener("pointermove",l),t.removeEventListener("pointerleave",n)};return xt.set(t,{dispose:r,redraw:()=>o(1)}),{redraw:()=>o(1),dispose:r}}function St(t,e,a){const o={l:58,r:16,t:22,b:34,...a.pad||{}},l=o.l,n=e-o.b,s=t-o.r,i=o.t;return{x0:l,y0:n,x1:s,y1:i,pw:s-l,ph:n-i}}function oe(t,e,a,o,l,n,s){const i=St(e,a,l),r=l.items,p=r.length,d=i.pw/p,u=Math.min(56,d*.56);let b=0;const v=[];r.forEach((h,f)=>{if(h.type==="total")v.push({...h,from:0,to:h.value,i:f}),b=h.value;else{const $=b,_=b+h.value;v.push({...h,from:$,to:_,i:f}),b=_}});const g=v.flatMap(h=>[h.from,h.to,0]);let k=Math.min(...g),w=Math.max(...g);const M=(w-k)*.14||1;k-=M,w+=M;const C=h=>i.y0-(h-k)/(w-k)*i.ph;t.strokeStyle=o.axis,t.lineWidth=1;const q=Math.round(C(0))+.5;t.beginPath(),t.moveTo(i.x0,q),t.lineTo(i.x1,q),t.stroke(),t.font="10px var(--mono, monospace)",t.textAlign="right",t.textBaseline="middle";for(const h of ee(k+M,w-M,4)){const f=Math.round(C(h))+.5;t.strokeStyle=Q(o.grid,.9),t.beginPath(),t.moveTo(i.x0,f),t.lineTo(i.x1,f),t.stroke(),t.fillStyle=o.text,t.fillText(U(h),i.x0-6,f)}if(v.forEach((h,f)=>{const $=i.x0+d*f+(d-u)/2,_=C(Math.max(h.from,h.to)),S=C(Math.min(h.from,h.to)),L=Math.max(1.5,(S-_)*n),I=h.type==="total"?h.value>=0?o.pos:o.neg:h.value>=0?o.accent:o.neg;t.fillStyle=h.i===s?Q(I,.95):Q(I,.82),h.type==="total"?t.fillRect($,_,u,L):t.fillRect($,_+(1-n)*(S-_)/2,u,L)}),n>=1){t.strokeStyle=Q(o.text,.5),t.setLineDash([2,3]);for(let h=0;h<v.length-1;h++){const f=v[h];if(v[h+1].type==="total")continue;const _=C(f.to),S=i.x0+d*h+(d+u)/2,L=i.x0+d*(h+1)+(d-u)/2;t.beginPath(),t.moveTo(S,_),t.lineTo(L,_),t.stroke()}t.setLineDash([]),t.textAlign="center";for(let h=0;h<v.length;h++){const f=v[h],$=i.x0+d*h+d/2,_=f.type==="total",S=C(Math.max(f.from,f.to));t.fillStyle=_?f.value>=0?o.pos:o.neg:o.textStrong,t.textBaseline="bottom",t.font=`${_?600:400} 10px var(--mono, monospace)`;const L=_?U(f.value):(f.value>=0?"+":"")+U(f.value);t.fillText(L,$,Math.min(S-4,i.y1+4)),t.fillStyle=o.text,t.font="10px var(--sans, sans-serif)",t.textBaseline="top",t.fillText(f.label,$,i.y0+8)}}}const c=t=>document.getElementById(t),G=[["daily","每日"],["weekly","每周"],["monthly","每月"],["intraday2","日内 2 次"],["intraday4","日内 4 次"]],X=[0,2,5,10,20,30,50];let ht=null,O=null,A={key:"",table:null},B=!1,R=!1;const le=`
<div class="workspace">
    <section class="span-12 panel">
        <div class="panel__head">
            <span class="panel__no">B</span>
            <h2 class="panel__title">回测参数</h2>
            <span class="panel__sub">账本口径：负债腿逐日盯市 · 首次建表 552 格约 1–2 分钟，同参数同窗口复用缓存</span>
        </div>
        <div class="row row--wrap" style="gap:var(--sp-4);align-items:flex-end">
            <div class="field" style="width:150px">
                <label class="field__label" for="btCode">回测标的</label>
                <select class="select" id="btCode"></select>
            </div>
            <div class="field" style="width:132px">
                <label class="field__label" for="btStart">开始日期</label>
                <input class="input" type="date" id="btStart" />
            </div>
            <div class="field" style="width:132px">
                <label class="field__label" for="btEnd">结束日期</label>
                <input class="input" type="date" id="btEnd" />
            </div>
            <div class="field" style="width:118px">
                <label class="field__label" for="btFreq">对冲频率</label>
                <select class="select" id="btFreq">
                    ${G.map(([t,e])=>`<option value="${t}">${e}</option>`).join("")}
                </select>
            </div>
            <div class="field" style="width:112px">
                <label class="field__label" for="btCost">单边成本<span class="field__hint">bps</span></label>
                <input class="input" type="number" id="btCost" value="5" step="1" min="0" />
            </div>
            <div class="field" style="width:120px">
                <label class="field__label" for="btNotional">名义本金<span class="field__hint">万元</span></label>
                <input class="input" type="number" id="btNotional" value="1000" step="100" min="1" />
            </div>
            <div class="grow"></div>
            <div class="row" style="gap:6px">
                <button class="btn btn--primary" id="btRunBtn">运行回测</button>
                <button class="btn" id="btMultiBtn">多频率</button>
                <button class="btn" id="btCostBtn">成本扫描</button>
                <button class="btn" id="btRollBtn">逐年滚动</button>
            </div>
        </div>
        <div class="kpi__foot" style="margin-top:8px" id="btInfo">—</div>
        <div class="progress" id="btProgress" style="display:none;margin-top:10px">
            <div class="progress__head">
                <span id="btStage">准备中</span>
                <span><span id="btPct">0%</span> · <span id="btElapsed">0.0s</span></span>
            </div>
            <div class="progress__track"><div class="progress__fill progress__fill--accent" id="btFill"></div></div>
            <div class="row" style="justify-content:space-between">
                <span class="kpi__foot" id="btStageDetail">—</span>
                <button class="btn btn--sm btn--quiet" id="btCancelBtn" style="display:none">取消</button>
            </div>
        </div>
    </section>

    <section class="span-12" id="btHero"></section>

    <section class="panel span-8">
        <div class="panel__head">
            <span class="panel__no">01</span>
            <h2 class="panel__title">账本累计盈亏</h2>
            <span class="panel__sub">账本 = 对冲腿 + 负债腿盯市 − 成本</span>
            <div class="panel__tools">
                <button class="btn btn--sm btn--quiet" data-bt-export="pnl">PNG</button>
            </div>
        </div>
        <div class="chart" style="height:260px"><canvas id="btCvPnl"></canvas></div>
    </section>

    <section class="panel span-4">
        <div class="panel__head">
            <span class="panel__no">02</span>
            <h2 class="panel__title">盈亏归因</h2>
            <span class="panel__sub">Γ + Θ − 成本 + ε = 账本</span>
        </div>
        <div class="chart" style="height:260px"><canvas id="btCvWater"></canvas></div>
    </section>

    <section class="panel span-7">
        <div class="panel__head">
            <span class="panel__no">03</span>
            <h2 class="panel__title">标的路径与 Delta 持仓</h2>
            <span class="panel__sub">右轴 Delta×S₀ 为份额等价敞口</span>
        </div>
        <div class="chart" style="height:230px"><canvas id="btCvPath"></canvas></div>
    </section>

    <section class="panel span-5">
        <div class="panel__head">
            <span class="panel__no">04</span>
            <h2 class="panel__title">隐含 vs 已实现波动率</h2>
            <span class="panel__sub">IV 为定价参数；RV 为 20/60 日滚动</span>
        </div>
        <div class="chart" style="height:230px"><canvas id="btCvIV"></canvas></div>
    </section>

    <section class="panel span-12" id="btMultiPanel" hidden>
        <div class="panel__head">
            <span class="panel__no">05</span>
            <h2 class="panel__title">多频率对比</h2>
            <span class="panel__sub">同一窗口、同一成本下的账本口径结果</span>
        </div>
        <div id="btMultiBody"></div>
    </section>

    <section class="panel span-6" id="btCostPanel" hidden>
        <div class="panel__head">
            <span class="panel__no">06</span>
            <h2 class="panel__title">成本敏感度</h2>
            <span class="panel__sub">单边 0–50bp 扫描与盈亏平衡点</span>
        </div>
        <div class="chart" style="height:210px"><canvas id="btCvCost"></canvas></div>
    </section>

    <section class="panel span-6" id="btRollPanel" hidden>
        <div class="panel__head">
            <span class="panel__no">07</span>
            <h2 class="panel__title">逐年滚动</h2>
            <span class="panel__sub">每一年单独发行、单独到期结算</span>
        </div>
        <div id="btRollBody"></div>
    </section>
</div>
<div class="state" id="btEmpty" style="display:none"></div>
`;function De(){return{mount(t){t.innerHTML=le,ce()},async enter(){await ie()},async run(t,e){e?.reason!=="boot"&&await Bt(t,e)},themeChanged(){O&&Rt(O,ht)},exportImage(){const t=c("btCvPnl");t&&Mt(t,"snowball-backtest")},paramsChanged(){O&&c("btInfo")&&(c("btInfo").innerHTML+=' · <span class="badge badge--warn">参数已变更，点击运行回测刷新</span>')}}}async function ie(){const t=c("btCode");t&&!t.options.length&&(t.innerHTML=Object.entries(Pt).map(([a,o])=>`<option value="${a}">${o.name}</option>`).join(""),t.value=bt.code);const e=t?.value||bt.code;try{const a=await Lt(e),o=c("btStart"),l=c("btEnd");if(o&&!o.value){const n=x(a.end),s=new Date(n+"T00:00:00");s.setMonth(s.getMonth()-12);const i=s.toISOString().slice(0,10);o.min=x(a.start),o.max=n,o.value=i,l.min=x(a.start),l.max=n,l.value=n}c("btInfo")&&(c("btInfo").textContent=`数据区间 ${x(a.start)} ~ ${x(a.end)} · 账本口径（负债腿逐日盯市）· 首次建表 552 格约 1–2 分钟，同参数同窗口再次运行命中缓存`)}catch(a){D("历史数据加载失败："+a.message,"error")}}function ce(){const t=c("btCode");t?.addEventListener("change",async()=>{try{const e=await Lt(t.value),a=x(e.end),o=new Date(a+"T00:00:00");o.setMonth(o.getMonth()-12);const l=o.toISOString().slice(0,10),n=c("btStart"),s=c("btEnd");n.min=x(e.start),n.max=a,n.value=l,s.min=x(e.start),s.max=a,s.value=a,A={key:"",table:null},c("btInfo")&&(c("btInfo").textContent=`数据区间 ${x(e.start)} ~ ${x(e.end)}`)}catch(e){D("切换标的失败："+e.message,"error")}}),c("btRunBtn")?.addEventListener("click",()=>Bt(K(),{})),c("btMultiBtn")?.addEventListener("click",()=>fe(K())),c("btCostBtn")?.addEventListener("click",()=>ye(K())),c("btRollBtn")?.addEventListener("click",()=>ke(K())),c("btCancelBtn")?.addEventListener("click",()=>{R=!0,D("已请求取消，正在收尾当前分片…")}),document.querySelectorAll("#view-backtest [data-bt-export]").forEach(e=>{e.addEventListener("click",()=>{e.dataset.btExport==="pnl"&&O&&Mt(c("btCvPnl"),"snowball-backtest-pnl")})})}async function at(t){const e=c("btCode")?.value||bt.code,a=kt(c("btStart")?.value),o=kt(c("btEnd")?.value);if(!a||!o)throw new Error("请先选择回测区间");if(a>=o)throw new Error("结束日期必须晚于开始日期");const l=parseFloat(c("btCost")?.value)||0,n=parseFloat(c("btNotional")?.value)||1,s=c("btFreq")?.value||"daily",r=(await Kt(e)).filter(([b])=>b>=a&&b<=o);if(r.length<20)throw new Error(`区间仅 ${r.length} 个交易日，至少需要 20 个`);const p={...t,notional:n},d=r.map(b=>b[1]),u={...p,s0:d[0]};return{code:e,startDate:a,endDate:o,slice:r,histPrices:d,btP:u,P:p,costBps:l,freq:s}}function de(t){return[t.s0,t.kiPct,t.koPct,t.koMode,t.koStartPct,t.couponRate,t.couponTiered,t.couponEarly,t.couponLate,t.couponSwitchMonth,t.tenorMonths,t.lockoutMonths,t.vol,t.rf,t.div,t.useLocalVol,t.useJump,t.jumpLambda,t.jumpMean,t.jumpStd,t.useBB,t.histPricesLen||0].join("|")}let Tt=0;function st(t){const e=c("btProgress");e&&(e.style.display=""),c("btCancelBtn")&&(c("btCancelBtn").style.display=""),Tt=performance.now(),T(t,0),R=!1}function T(t,e,a){c("btStage")&&(c("btStage").textContent=t),c("btPct")&&(c("btPct").textContent=Math.round(e)+"%"),c("btFill")&&(c("btFill").style.width=Math.max(1,Math.min(100,e))+"%"),c("btElapsed")&&(c("btElapsed").textContent=((performance.now()-Tt)/1e3).toFixed(1)+"s"),a!==void 0&&c("btStageDetail")&&(c("btStageDetail").textContent=a)}function nt(){c("btCancelBtn")&&(c("btCancelBtn").style.display="none"),T("完成",100),setTimeout(()=>{const t=c("btProgress");t&&(t.style.display="none")},900)}function P(t,e){B=t,["btRunBtn","btMultiBtn","btCostBtn","btRollBtn"].forEach(o=>{const l=c(o);l&&(l.disabled=t)});const a=c("btRunBtn");a&&(a.textContent=t?e||"计算中…":"运行回测")}const Ft="sb8-table-";function re(t){try{const e=localStorage.getItem(Ft+t);if(!e)return null;const a=JSON.parse(e);return!a?.priceGrid||!a?.data?null:a}catch{return null}}function pe(t,e){try{localStorage.setItem(Ft+t,JSON.stringify(e))}catch{}}async function ot(t,e,a){const o=de(t)+"|"+e.length;if(A.key===o&&A.table)return T(a,40,"命中内存缓存（同参数同窗口）"),A.table;const l=re(o);if(l)return A={key:o,table:l},T(a,40,"命中本地缓存（同参数同窗口）"),l;const n=Jt(),s=performance.now(),i=await n.runTable(t,e,(r,p)=>{if(R)return;const d=40*r/p;T(a,d,`Greeks 查表 ${r}/${p} 格 · ${((performance.now()-s)/1e3).toFixed(1)}s`)});return A={key:o,table:i},pe(o,i),i}async function Bt(t,e={}){if(!B){P(!0,"准备中…");try{const a=await at(t);P(!0,"回测中…"),st("构建 Greeks 查表");const o=()=>R||e.isStale?.(),{btP:l,P:n,slice:s,histPrices:i,costBps:r,freq:p}=a,d=await ot(l,i,"构建 Greeks 查表");if(o())throw new Error("已取消");T("逐日对冲",45,`${s.length} 个交易日 · ${G.find(b=>b[0]===p)?.[1]}调仓`);const u=await et(n,s,d,p,r,(b,v)=>{if(R)return;const g=45+50*b/Math.max(1,v);T("逐日对冲与盯市",g,`${b}/${v} 个交易日`)});if(o())throw new Error("已取消");ht={...n,code:a.code,costBps:r,freq:p},O=u,ue(u,n,a),Rt(u,ht),nt(),await $e()}catch(a){D(a.message==="已取消"?"已取消本次回测":"回测失败："+a.message,"error",5e3)}finally{P(!1),setTimeout(()=>{const a=c("btProgress");a&&!B&&(a.style.display="none")},900)}}}function ue(t,e,a){const o=c("btHero");if(!o)return;const l=e.notional*1e4,n=t.n,s=v=>v/l*100,i=t.bookResidual,r=Math.abs(i)/Math.max(Math.abs(t.bookPnL),1)*100,p=(Math.pow(1+t.bookPnL/l,252/Math.max(1,n))-1)*100,d=Pt[a.code]?.name||a.code,u=G.find(v=>v[0]===a.freq)?.[1]||a.freq,b=Yt(t);o.className="span-12 hero-card",o.innerHTML=`
    <div class="hero-card__top">
        <div class="hero-card__main">
            <div class="eyebrow">对冲回测 · ${d} · ${x(a.startDate)} – ${x(a.endDate)} · ${u}调仓 · 成本 ${a.costBps}bp · 名义 ${e.notional.toLocaleString()} 万元</div>
            <div class="hero-value-row">
                <span class="hero-value-label">账本盈亏</span>
                <span class="hero-value num ${E(t.bookPnL)}">${m(t.bookPnL)}</span>
                <span class="hero-chip">占名义 ${s(t.bookPnL).toFixed(2)}% · 年化 ${p>=0?"+":""}${p.toFixed(2)}%</span>
            </div>
            <div class="hero-meta">
                ${n} 个交易日 · 区间标的涨跌 ${Z(t.totalReturn)} · 已实现波动 ${Z(t.realizedVol)} ·
                最大回撤 ${m(b.maxDrawdown)} 元 · 最差单日 ${m(b.worstDay)} 元
            </div>
        </div>
        <div class="hero-card__terms">
            <div class="terms-grid">
                <div><span>未归因 ε</span><b class="num ${E(i)}">${m(i)}</b><em>${r.toFixed(1)}% / 账本盈亏${r>=50?" · 分母效应":""}</em></div>
                <div><span>交易成本</span><b class="num">${m(t.totalCost)}</b><em>${s(t.totalCost).toFixed(2)}% 名义</em></div>
                <div><span>覆盖率</span><b class="num">${(100-Math.min(100,r)).toFixed(1)}%</b><em>Γ + Θ − 成本 对账本</em></div>
                <div><span>调仓频率</span><b class="num">${u}</b><em>${a.costBps}bp 单边</em></div>
            </div>
        </div>
    </div>
    <div class="kpi-grid kpi-grid--divided hero-kpis">
        <div class="kpi"><div class="kpi__label">对冲腿（费前）</div>
            <div class="kpi__value kpi__value--md ${E(t.hedgePnL)}">${m(t.hedgePnL)}</div>
            <div class="kpi__foot">${s(t.hedgePnL).toFixed(2)}%N</div></div>
        <div class="kpi"><div class="kpi__label">负债腿盯市</div>
            <div class="kpi__value kpi__value--md ${E(t.liabPnL)}">${m(t.liabPnL)}</div>
            <div class="kpi__foot">${s(t.liabPnL).toFixed(2)}%N</div></div>
        <div class="kpi"><div class="kpi__label">交易成本</div>
            <div class="kpi__value kpi__value--md">${m(t.totalCost)}</div>
            <div class="kpi__foot">${s(t.totalCost).toFixed(2)}%N</div></div>
        <div class="kpi"><div class="kpi__label">未归因 ε</div>
            <div class="kpi__value kpi__value--md ${E(i)}">${m(i)}</div>
            <div class="kpi__foot">${r.toFixed(1)}% / 账本盈亏${r>=50?" · 分母效应":""}</div></div>
        <div class="kpi"><div class="kpi__label">Gamma 归因</div>
            <div class="kpi__value kpi__value--md">${m(t.bookGammaPnL)}</div>
            <div class="kpi__foot">${s(t.bookGammaPnL).toFixed(2)}%N</div></div>
        <div class="kpi"><div class="kpi__label">Theta 归因</div>
            <div class="kpi__value kpi__value--md">${m(t.bookThetaPnL)}</div>
            <div class="kpi__foot">${s(t.bookThetaPnL).toFixed(2)}%N</div></div>
    </div>`}function Rt(t,e){be(t),he(t,e),ve(t,e),me(t,e)}function be(t,e){const a=c("btCvPnl");if(!a)return;const o=W(),l=t.path;l.map((s,i)=>[i,s.date]);const n=(s,i,r,p,d)=>({type:"line",data:l.map((u,b)=>[b,u[s]]),color:r,width:p,dash:d,label:i,format:u=>m(u)+"元"});tt(a,{pad:{l:58,r:80,t:14,b:28},x:{domain:[0,l.length-1],tickCount:6,format:s=>{const i=l[Math.round(s)]?.date||"";return i?`${i.slice(4,6)}/${i.slice(6,8)}`:""}},y:{format:s=>m(s)},legend:"end",series:[n("bookCumPnL","账本",o.series[0],1.8),n("cumPnL","对冲腿",o.series[2],1.3),n("liabCumPnL","负债腿",o.gold,1.3)],annotations:[{type:"hline",value:0,label:"",color:o.text}],tooltip:{title:s=>{const i=l[Math.round(s)]?.date||"";return i?`${i.slice(0,4)}-${i.slice(4,6)}-${i.slice(6,8)}`:""}}})}function he(t,e){const a=c("btCvWater");a&&ne(a,{notional:e.notional*1e4,items:[{label:"Γ 归因",value:t.bookGammaPnL,type:"delta"},{label:"Θ 归因",value:t.bookThetaPnL,type:"delta"},{label:"成本",value:-t.totalCost,type:"delta"},{label:"ε",value:t.bookResidual,type:"delta"},{label:"账本",value:t.bookPnL,type:"total"}]})}function ve(t,e){const a=c("btCvPath");if(!a)return;const o=W(),l=t.path;tt(a,{pad:{l:56,r:58,t:14,b:28},x:{domain:[0,l.length-1],tickCount:6,format:n=>{const s=l[Math.round(n)]?.date||"";return s?`${s.slice(4,6)}/${s.slice(6,8)}`:""}},y:{format:n=>(n/1e3).toFixed(1)+"k",label:"标的价格"},y2:{format:n=>n.toFixed(2),label:"Delta×S₀"},legend:"end",series:[{type:"line",data:l.map((n,s)=>[s,n.S]),color:o.series[0],width:1.6,label:"价格",format:n=>n.toFixed(0)},{type:"line",data:l.map((n,s)=>[s,n.delta*t.s0]),color:o.gold,width:1.2,yAxis:2,label:"Delta×S₀",format:n=>n.toFixed(2)}],annotations:[{type:"hline",value:t.s0*e.kiPct,label:"敲入",color:o.neg},{type:"hline",value:t.s0*e.koPct,label:"敲出",color:o.gold}],tooltip:{title:n=>{const s=l[Math.round(n)]?.date||"";return s?`${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`:""}}})}function me(t,e){const a=c("btCvIV");if(!a)return;const o=W(),l=t.rv20.map(s=>[s.idx,s.rv]),n=t.rv60.map(s=>[s.idx,s.rv]);tt(a,{pad:{l:46,r:58,t:14,b:28},x:{domain:[0,t.path.length-1],tickCount:5,format:s=>{const i=t.path[Math.round(s)]?.date||"";return i?`${i.slice(4,6)}/${i.slice(6,8)}`:""}},y:{format:s=>(s*100).toFixed(0)+"%"},legend:"end",series:[{type:"line",data:l,color:o.series[2],width:1.5,label:"RV20",format:s=>(s*100).toFixed(1)+"%"},{type:"line",data:n,color:o.series[4],width:1.2,label:"RV60",format:s=>(s*100).toFixed(1)+"%"},{type:"line",data:[[0,e.vol],[t.path.length-1,e.vol]],color:o.gold,width:1.2,dash:[4,3],label:"IV",format:s=>(s*100).toFixed(1)+"%"}],annotations:[]})}async function fe(t){if(!B){P(!0,"准备中…");try{const e=await at(t);P(!0,"对比中…"),st("构建 Greeks 查表");const{btP:a,P:o,slice:l,histPrices:n,costBps:s}=e,i=await ot(a,n,"构建 Greeks 查表"),r=o.notional*1e4,p=[],d=["daily","weekly","monthly"];for(let u=0;u<d.length;u++){if(R)throw new Error("已取消");T(`回测 ${G.find(v=>v[0]===d[u])[1]}`,45+50*u/d.length,`频率 ${u+1}/${d.length}`);const b=await et(o,l,i,d[u],s);p.push({freq:d[u],r:b,N:r})}_e(p),nt()}catch(e){D(e.message==="已取消"?"已取消":"多频率对比失败："+e.message,"error")}finally{P(!1),setTimeout(()=>{const e=c("btProgress");e&&!B&&(e.style.display="none")},900)}}}function _e(t){const e=c("btMultiPanel"),a=c("btMultiBody");if(!e||!a)return;e.hidden=!1;const o=Math.max(...t.map(l=>l.r.bookPnL));a.innerHTML=`<div class="table-wrap"><table class="table">
        <thead><tr>
            <th>频率</th><th class="num">账本盈亏</th><th class="num">占名义</th><th class="num">对冲腿</th>
            <th class="num">负债腿</th><th class="num">成本</th><th class="num">Γ 归因</th><th class="num">Θ 归因</th><th class="num">ε</th>
        </tr></thead>
        <tbody>${t.map(({freq:l,r:n,N:s})=>{const i=n.bookPnL===o;return`<tr>
                <td class="table__rowlabel">${G.find(r=>r[0]===l)[1]}${i?' <span class="badge badge--pos">最优</span>':""}</td>
                <td class="num ${E(n.bookPnL)}">${m(n.bookPnL)}</td>
                <td class="num">${(n.bookPnL/s*100).toFixed(2)}%</td>
                <td class="num">${m(n.hedgePnL)}</td>
                <td class="num">${m(n.liabPnL)}</td>
                <td class="num">${m(n.totalCost)}</td>
                <td class="num">${m(n.bookGammaPnL)}</td>
                <td class="num">${m(n.bookThetaPnL)}</td>
                <td class="num">${m(n.bookResidual)}</td>
            </tr>`}).join("")}</tbody>
    </table></div>
    <div class="kpi__foot" style="margin-top:8px">
        表内金额单位元；名义本金 = 各频率同一窗口。ε 为未归因项（离散对冲误差），占比在账本基数较小时会放大，属分母效应。
    </div>`,Ct([["频率","账本盈亏","占名义%","对冲腿","负债腿","成本","Gamma","Theta","epsilon"],...t.map(({freq:l,r:n,N:s})=>[G.find(i=>i[0]===l)[1],n.bookPnL.toFixed(2),(n.bookPnL/s*100).toFixed(3),n.hedgePnL.toFixed(2),n.liabPnL.toFixed(2),n.totalCost.toFixed(2),n.bookGammaPnL.toFixed(2),n.bookThetaPnL.toFixed(2),n.bookResidual.toFixed(2)])],"snowball-multi-freq")}async function ye(t){if(!B){P(!0,"准备中…");try{const e=await at(t);P(!0,"扫描中…"),st("构建 Greeks 查表");const{btP:a,P:o,slice:l,histPrices:n,freq:s}=e,i=await ot(a,n,"构建 Greeks 查表"),r=o.notional*1e4,p=[];for(let d=0;d<X.length;d++){if(R)throw new Error("已取消");const u=X[d];T(`成本 ${u}bp`,45+50*d/X.length,`${d+1}/${X.length}`);const b=await et(o,l,i,s,u);p.push({costBps:u,pnl:b.bookPnL,cost:b.totalCost,N:r})}ge(p,s),nt()}catch(e){D(e.message==="已取消"?"已取消":"成本扫描失败："+e.message,"error")}finally{P(!1),setTimeout(()=>{const e=c("btProgress");e&&!B&&(e.style.display="none")},900)}}}function ge(t,e){const a=c("btCostPanel");a&&(a.hidden=!1);const o=c("btCvCost");if(!o)return;const l=W(),n=t.find(s=>s.pnl<=0);tt(o,{pad:{l:52,r:24,t:14,b:30},x:{tickCount:6,format:s=>`${s}bp`},y:{format:s=>m(s)},legend:"end",series:[{type:"line",data:t.map(s=>[s.costBps,s.pnl]),color:l.series[0],width:1.8,dots:!0,dotR:2.6,label:"账本盈亏",format:s=>m(s)+"元"}],annotations:[{type:"hline",value:0,label:"",color:l.text},...n?[{type:"vline",value:n.costBps,label:`盈亏平衡 ${n.costBps}bp`,color:l.neg}]:[]],tooltip:{title:s=>`单边成本 ${s}bp · ${G.find(i=>i[0]===e)[1]}调仓`}}),Ct([["成本bps","账本盈亏","成本合计"],...t.map(s=>[s.costBps,s.pnl.toFixed(2),s.cost.toFixed(2)])],"snowball-cost-scan")}async function ke(t){if(!B){P(!0,"准备中…");try{const e=await at(t);P(!0,"滚动中…"),st("构建 Greeks 查表");const{btP:a,P:o,slice:l,histPrices:n,costBps:s,freq:i}=e,r=await ot(a,n,"构建 Greeks 查表"),p=parseInt(e.startDate.slice(0,4),10),d=parseInt(e.endDate.slice(0,4),10),u=[];for(let b=p;b<=d;b++){if(R)throw new Error("已取消");const v=l.filter(([w])=>w.startsWith(String(b)));if(v.length<20)continue;T(`${b} 年`,45+50*(b-p+1)/Math.max(1,d-p+1),`${v.length} 个交易日`);const g={...o,s0:v[0][1]},k=await et(g,v,r,i,s);u.push({year:b,r:k,N:g.notional*1e4})}we(u),nt()}catch(e){D(e.message==="已取消"?"已取消":"逐年滚动失败："+e.message,"error")}finally{P(!1),setTimeout(()=>{const e=c("btProgress");e&&!B&&(e.style.display="none")},900)}}}function we(t){const e=c("btRollPanel"),a=c("btRollBody");if(!(!e||!a)){if(e.hidden=!1,!t.length){a.innerHTML='<div class="state">窗口内没有满 20 个交易日的年度</div>';return}a.innerHTML=`<div class="table-wrap"><table class="table">
        <thead><tr><th>年度</th><th class="num">账本盈亏</th><th class="num">占名义</th><th class="num">标的涨跌</th><th class="num">已实现波动</th><th class="num">成本</th></tr></thead>
        <tbody>${t.map(({year:o,r:l,N:n})=>`<tr>
            <td class="table__rowlabel">${o}</td>
            <td class="num ${E(l.bookPnL)}">${m(l.bookPnL)}</td>
            <td class="num">${(l.bookPnL/n*100).toFixed(2)}%</td>
            <td class="num">${Z(l.totalReturn)}</td>
            <td class="num">${Z(l.realizedVol)}</td>
            <td class="num">${m(l.totalCost)}</td>
        </tr>`).join("")}</tbody>
    </table></div>`}}function $e(){return new Promise(t=>{let e=!1;const a=()=>{e||(e=!0,t())};requestAnimationFrame(()=>requestAnimationFrame(a)),setTimeout(a,220)})}export{De as createView};
