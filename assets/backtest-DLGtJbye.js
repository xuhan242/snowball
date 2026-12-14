import{t as G,M as xt,s as ut,b as Y,g as Wt}from"./index-B2IZ1vW6.js";import{lookupGreeksTable as pt}from"./table-DKgfPLmX.js";import{g as Pt,f as x,p as gt,l as Jt}from"./hist-C9ec-FGa.js";import{o as Yt,a as Kt,s as Qt,n as X,h as kt,f as Xt,p as Ut,e as Zt,q as te,b as K,c as Lt,k as E,l as m,j as U,m as Z,d as Mt}from"./chart-C9oPzwfs.js";import"./payoff-CvAsrBHc.js";import"./greeks-ClCBBYaV.js";import"./pricing-DOqsMXeT.js";function ee(t){const a=t.length;if(a<2)return 0;let s=0,n=0;for(let o=1;o<a;o++)if(t[o-1]>0){const e=Math.log(t[o]/t[o-1]);s+=e*e,n++}return n===0?0:Math.sqrt(s/n*252)}function wt(t,a,s){const n=t.length;if(n<s+1)return[];const o=[];for(let e=s;e<n;e++){let l=0;for(let u=e-s+1;u<=e;u++)if(t[u-1]>0){const r=Math.log(t[u]/t[u-1]);l+=r*r}const d=Math.sqrt(l/s*252);o.push({idx:e,date:a[e],rv:d})}return o}function ae(){let t=0,a=0;for(;t===0;)t=Math.random();for(;a===0;)a=Math.random();return Math.sqrt(-2*Math.log(t))*Math.cos(2*Math.PI*a)}async function tt(t,a,s,n,o,e){const l=a.length;if(l<20)throw new Error("历史数据不足 20 条，请扩大区间");const d=a.map(_=>_[1]),u=a.map(_=>_[0]),r=d[0],c=t.notional*1e4,b=o/1e4,p={intraday2:2,intraday4:4,daily:1,weekly:1,monthly:1}[n]||1,v={weekly:5,monthly:21}[n]||1,g=p>1;let k=0,w=0,L=0,M=0,q=0,h=0,f=0,$=0,y=0,C=0,P=0;t.kiPct*r,(t.koMode==="descending"?t.koStartPct:t.koPct)*r;const I=[],N=l-1;for(let _=0;_<N;_++){const V=d[_],ot=d[_+1],H=ot-V,ht=V/r,It=N-_,vt=Math.max(1,It/252*12),W=pt(s,ht,vt),ft=W.delta,lt=W.gamma,it=W.theta,Nt=pt(s,ot/r,Math.max(1,(N-_-1)/252*12)),Vt=_%v===0;let z=0,ct=0,dt=0;if(g){const j=ot/V-1,rt=t.vol/Math.sqrt(252*p);let T=V,J=k;for(let yt=0;yt<p;yt++){const jt=ae(),At=j/p+rt*jt,Ht=T;T=T*(1+At),z+=J*(T-Ht);const zt=T/r,_t=pt(s,zt,vt).delta,Ot=(_t-J)*c;ct+=Math.abs(Ot)*T*b,J=_t}k=J,L+=ct,dt=ct}else z=k*H;if(_>0&&(M+=.5*h*H*H*c,q+=f*c/12),!g&&Vt){const j=ft,rt=(j-k)*c,T=Math.abs(rt)*V*b;L+=T,dt=T,k=j}w+=z*c;const mt=(W.p-Nt.p)*c;$+=mt,y+=-.5*lt*H*H*c,C+=-it*c/12,P+=z*c+mt-dt,I.push({t:_,date:u[_],S:V,ratio:ht,delta:ft,gamma:lt,theta:it,cumPnL:w,bookCumPnL:P,liabCumPnL:$,position:k}),h=lt,f=it,_%200===0&&(e&&e(_+1,N),await new Promise(j=>setTimeout(j,0)))}const Bt=ee(d),Et=w-M-q+L,Gt=P-y-C+L,Dt=wt(d,u,20),qt=wt(d,u,60);return e&&e(N,N),{s0:r,sEnd:d[l-2],s0Date:u[0],sEndDate:u[l-2],totalReturn:d[l-2]/r-1,realizedVol:Bt,cumPnL:w,gammaPnL:M,thetaPnL:q,totalCost:L,residual:Et,bookPnL:P,hedgePnL:w,liabPnL:$,bookGammaPnL:y,bookThetaPnL:C,bookResidual:Gt,rv20:Dt,rv60:qt,path:I,n:I.length}}const $t=new WeakMap;function se(t,a){$t.get(t)?.dispose?.();let s=-1;const n=(r=1)=>{const{ctx:c,w:b,h:p}=Xt(t);if(!b||!p)return;const v=Ut();c.clearRect(0,0,b,p),ne(c,b,p,v,a,r,s)},o=r=>{const c=t.getBoundingClientRect(),b=Ct(c.width,c.height,a),p=r.clientX-c.left,v=Math.floor((p-b.x0)/(b.pw/a.items.length));if(v>=0&&v<a.items.length&&v!==s){s=v,n(1);const g=a.items[v];Qt(`<div class="chart__tip-title">${g.label}</div>
                <div class="chart__tip-row"><span class="chart__tip-key">金额</span><span class="chart__tip-val">${X(g.value)}</span></div>
                <div class="chart__tip-row"><span class="chart__tip-key">占名义</span><span class="chart__tip-val">${(g.value/a.notional*100).toFixed(2)}%</span></div>`,p,r.clientY-c.top,t.parentElement)}else v!==s&&(s=-1,kt(),n(1))},e=()=>{s=-1,kt(),n(1)};t.addEventListener("pointermove",o),t.addEventListener("pointerleave",e);const l=Yt(t,()=>n(1)),d=Kt(r=>n(Zt(r)),420),u=()=>{d(),l(),t.removeEventListener("pointermove",o),t.removeEventListener("pointerleave",e)};return $t.set(t,{dispose:u,redraw:()=>n(1)}),{redraw:()=>n(1),dispose:u}}function Ct(t,a,s){const n={l:58,r:16,t:22,b:34,...s.pad||{}},o=n.l,e=a-n.b,l=t-n.r,d=n.t;return{x0:o,y0:e,x1:l,y1:d,pw:l-o,ph:e-d}}function ne(t,a,s,n,o,e,l){const d=Ct(a,s,o),u=o.items,r=u.length,c=d.pw/r,b=Math.min(56,c*.56);let p=0;const v=[];u.forEach((h,f)=>{if(h.type==="total")v.push({...h,from:0,to:h.value,i:f}),p=h.value;else{const $=p,y=p+h.value;v.push({...h,from:$,to:y,i:f}),p=y}});const g=v.flatMap(h=>[h.from,h.to,0]);let k=Math.min(...g),w=Math.max(...g);const L=(w-k)*.14||1;k-=L,w+=L;const M=h=>d.y0-(h-k)/(w-k)*d.ph;t.strokeStyle=n.axis,t.lineWidth=1;const q=Math.round(M(0))+.5;t.beginPath(),t.moveTo(d.x0,q),t.lineTo(d.x1,q),t.stroke(),t.font="10px var(--mono, monospace)",t.textAlign="right",t.textBaseline="middle";for(const h of te(k+L,w-L,4)){const f=Math.round(M(h))+.5;t.strokeStyle=K(n.grid,.9),t.beginPath(),t.moveTo(d.x0,f),t.lineTo(d.x1,f),t.stroke(),t.fillStyle=n.text,t.fillText(X(h),d.x0-6,f)}if(v.forEach((h,f)=>{const $=d.x0+c*f+(c-b)/2,y=M(Math.max(h.from,h.to)),C=M(Math.min(h.from,h.to)),P=Math.max(1.5,(C-y)*e),I=h.type==="total"?h.value>=0?n.pos:n.neg:h.value>=0?n.accent:n.neg;t.fillStyle=h.i===l?K(I,.95):K(I,.82),h.type==="total"?t.fillRect($,y,b,P):t.fillRect($,y+(1-e)*(C-y)/2,b,P)}),e>=1){t.strokeStyle=K(n.text,.5),t.setLineDash([2,3]);for(let h=0;h<v.length-1;h++){const f=v[h];if(v[h+1].type==="total")continue;const y=M(f.to),C=d.x0+c*h+(c+b)/2,P=d.x0+c*(h+1)+(c-b)/2;t.beginPath(),t.moveTo(C,y),t.lineTo(P,y),t.stroke()}t.setLineDash([]),t.textAlign="center";for(let h=0;h<v.length;h++){const f=v[h],$=d.x0+c*h+c/2,y=f.type==="total",C=M(Math.max(f.from,f.to));t.fillStyle=y?f.value>=0?n.pos:n.neg:n.textStrong,t.textBaseline="bottom",t.font=`${y?600:400} 10px var(--mono, monospace)`;const P=y?X(f.value):(f.value>=0?"+":"")+X(f.value);t.fillText(P,$,Math.min(C-4,d.y1+4)),t.fillStyle=n.text,t.font="10px var(--sans, sans-serif)",t.textBaseline="top",t.fillText(f.label,$,d.y0+8)}}}const i=t=>document.getElementById(t),D=[["daily","每日"],["weekly","每周"],["monthly","每月"],["intraday2","日内 2 次"],["intraday4","日内 4 次"]],Q=[0,2,5,10,20,30,50];let bt=null,O=null,A={key:"",table:null},F=!1,R=!1;const oe=`
<div class="workspace">
    <section class="span-12" style="border-top:1px solid var(--rule-strong);padding-top:var(--sp-4);margin-top:var(--sp-2)">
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
                    ${D.map(([t,a])=>`<option value="${t}">${a}</option>`).join("")}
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
`;function Fe(){return{mount(t){t.innerHTML=oe,ie()},async enter(){await le()},async run(t,a){await Ft(t,a)},themeChanged(){O&&Rt(O,bt)},exportImage(){const t=i("btCvPnl");t&&Lt(t,"snowball-backtest")},paramsChanged(){O&&i("btInfo")&&(i("btInfo").innerHTML+=' · <span class="badge badge--warn">参数已变更，点击运行回测刷新</span>')}}}async function le(){const t=i("btCode");t&&!t.options.length&&(t.innerHTML=Object.entries(xt).map(([s,n])=>`<option value="${s}">${n.name}</option>`).join(""),t.value=ut.code);const a=t?.value||ut.code;try{const s=await Pt(a),n=i("btStart"),o=i("btEnd");if(n&&!n.value){const e=x(s.end),l=new Date(e+"T00:00:00");l.setMonth(l.getMonth()-12);const d=l.toISOString().slice(0,10);n.min=x(s.start),n.max=e,n.value=d,o.min=x(s.start),o.max=e,o.value=e}i("btInfo")&&(i("btInfo").textContent=`数据区间 ${x(s.start)} ~ ${x(s.end)} · 账本口径（负债腿逐日盯市）· 首次建表 552 格约 40–60 秒，同参数同窗口再次运行命中缓存`)}catch(s){G("历史数据加载失败："+s.message,"error")}}function ie(){const t=i("btCode");t?.addEventListener("change",async()=>{try{const a=await Pt(t.value),s=x(a.end),n=new Date(s+"T00:00:00");n.setMonth(n.getMonth()-12);const o=n.toISOString().slice(0,10),e=i("btStart"),l=i("btEnd");e.min=x(a.start),e.max=s,e.value=o,l.min=x(a.start),l.max=s,l.value=s,A={key:"",table:null},i("btInfo")&&(i("btInfo").textContent=`数据区间 ${x(a.start)} ~ ${x(a.end)}`)}catch(a){G("切换标的失败："+a.message,"error")}}),i("btRunBtn")?.addEventListener("click",()=>Ft(Y(),{})),i("btMultiBtn")?.addEventListener("click",()=>fe(Y())),i("btCostBtn")?.addEventListener("click",()=>ye(Y())),i("btRollBtn")?.addEventListener("click",()=>ge(Y())),i("btCancelBtn")?.addEventListener("click",()=>{R=!0,G("已请求取消，正在收尾当前分片…")}),document.querySelectorAll("#view-backtest [data-bt-export]").forEach(a=>{a.addEventListener("click",()=>{a.dataset.btExport==="pnl"&&O&&Lt(i("btCvPnl"),"snowball-backtest-pnl")})})}async function et(t){const a=i("btCode")?.value||ut.code,s=gt(i("btStart")?.value),n=gt(i("btEnd")?.value);if(!s||!n)throw new Error("请先选择回测区间");if(s>=n)throw new Error("结束日期必须晚于开始日期");const o=parseFloat(i("btCost")?.value)||0,e=parseFloat(i("btNotional")?.value)||1,l=i("btFreq")?.value||"daily",u=(await Jt(a)).filter(([p])=>p>=s&&p<=n);if(u.length<20)throw new Error(`区间仅 ${u.length} 个交易日，至少需要 20 个`);const r={...t,notional:e},c=u.map(p=>p[1]),b={...r,s0:c[0]};return{code:a,startDate:s,endDate:n,slice:u,histPrices:c,btP:b,P:r,costBps:o,freq:l}}function ce(t){return[t.s0,t.kiPct,t.koPct,t.koMode,t.koStartPct,t.couponRate,t.couponTiered,t.couponEarly,t.couponLate,t.couponSwitchMonth,t.tenorMonths,t.lockoutMonths,t.vol,t.rf,t.div,t.useLocalVol,t.useJump,t.jumpLambda,t.jumpMean,t.jumpStd,t.useBB,t.histPricesLen||0].join("|")}let St=0;function at(t){const a=i("btProgress");a&&(a.style.display=""),i("btCancelBtn")&&(i("btCancelBtn").style.display=""),St=performance.now(),S(t,0),R=!1}function S(t,a,s){i("btStage")&&(i("btStage").textContent=t),i("btPct")&&(i("btPct").textContent=Math.round(a)+"%"),i("btFill")&&(i("btFill").style.width=Math.max(1,Math.min(100,a))+"%"),i("btElapsed")&&(i("btElapsed").textContent=((performance.now()-St)/1e3).toFixed(1)+"s"),s!==void 0&&i("btStageDetail")&&(i("btStageDetail").textContent=s)}function st(){i("btCancelBtn")&&(i("btCancelBtn").style.display="none"),S("完成",100),setTimeout(()=>{const t=i("btProgress");t&&(t.style.display="none")},900)}function B(t,a){F=t,["btRunBtn","btMultiBtn","btCostBtn","btRollBtn"].forEach(n=>{const o=i(n);o&&(o.disabled=t)});const s=i("btRunBtn");s&&(s.textContent=t?a||"计算中…":"运行回测")}const Tt="sb8-table-";function de(t){try{const a=localStorage.getItem(Tt+t);if(!a)return null;const s=JSON.parse(a);return!s?.priceGrid||!s?.data?null:s}catch{return null}}function re(t,a){try{localStorage.setItem(Tt+t,JSON.stringify(a))}catch{}}async function nt(t,a,s){const n=ce(t)+"|"+a.length;if(A.key===n&&A.table)return S(s,40,"命中内存缓存（同参数同窗口）"),A.table;const o=de(n);if(o)return A={key:n,table:o},S(s,40,"命中本地缓存（同参数同窗口）"),o;const e=Wt(),l=performance.now(),d=await e.runTable(t,a,(u,r)=>{if(R)return;const c=40*u/r;S(s,c,`Greeks 查表 ${u}/${r} 格 · ${((performance.now()-l)/1e3).toFixed(1)}s`)});return A={key:n,table:d},re(n,d),d}async function Ft(t,a={}){if(!F)try{const s=await et(t);B(!0,"回测中…"),at("构建 Greeks 查表");const n=()=>R||a.isStale?.(),{btP:o,P:e,slice:l,histPrices:d,costBps:u,freq:r}=s,c=await nt(o,d,"构建 Greeks 查表");if(n())throw new Error("已取消");S("逐日对冲",45,`${l.length} 个交易日 · ${D.find(p=>p[0]===r)?.[1]}调仓`);const b=await tt(e,l,c,r,u,(p,v)=>{if(R)return;const g=45+50*p/Math.max(1,v);S("逐日对冲与盯市",g,`${p}/${v} 个交易日`)});if(n())throw new Error("已取消");bt={...e,code:s.code,costBps:u,freq:r},O=b,pe(b,e,s),Rt(b,bt),st(),await we()}catch(s){G(s.message==="已取消"?"已取消本次回测":"回测失败："+s.message,"error",5e3)}finally{B(!1),setTimeout(()=>{const s=i("btProgress");s&&!F&&(s.style.display="none")},900)}}function pe(t,a,s){const n=i("btHero");if(!n)return;const o=a.notional*1e4,e=t.n,l=p=>p/o*100,d=t.bookResidual,u=Math.abs(d)/Math.max(Math.abs(t.bookPnL),1)*100,r=(Math.pow(1+t.bookPnL/o,252/Math.max(1,e))-1)*100,c=xt[s.code]?.name||s.code,b=D.find(p=>p[0]===s.freq)?.[1]||s.freq;n.innerHTML=`
    <div class="eyebrow">${c} · ${x(s.startDate)} – ${x(s.endDate)} · ${b}调仓 · 成本 ${s.costBps}bp · 名义 ${a.notional.toLocaleString()} 万元</div>
    <div class="row" style="align-items:flex-end;gap:28px;margin-top:6px">
        <h1 class="serif" style="font-size:var(--fs-h1)">账本盈亏
            <span class="num ${E(t.bookPnL)}" style="font-size:var(--fs-display);letter-spacing:-.04em">${m(t.bookPnL)}</span>
            <span class="kpi__unit">元</span>
        </h1>
        <div class="kpi__foot" style="padding-bottom:10px">
            占名义 <span class="${E(t.bookPnL)}">${l(t.bookPnL).toFixed(2)}%N</span> · 年化 ${r>=0?"+":""}${r.toFixed(2)}%<br />
            区间标的涨跌 ${U(t.totalReturn)} · 已实现波动 ${U(t.realizedVol)}
        </div>
    </div>
    <hr class="rule" style="margin:var(--sp-4) 0" />
    <div class="kpi-grid kpi-grid--divided">
        <div class="kpi"><div class="kpi__label">对冲腿（费前）</div>
            <div class="kpi__value kpi__value--md ${E(t.hedgePnL)}">${m(t.hedgePnL)}</div>
            <div class="kpi__foot">${l(t.hedgePnL).toFixed(2)}%N</div></div>
        <div class="kpi"><div class="kpi__label">负债腿盯市</div>
            <div class="kpi__value kpi__value--md ${E(t.liabPnL)}">${m(t.liabPnL)}</div>
            <div class="kpi__foot">${l(t.liabPnL).toFixed(2)}%N</div></div>
        <div class="kpi"><div class="kpi__label">交易成本</div>
            <div class="kpi__value kpi__value--md">${m(t.totalCost)}</div>
            <div class="kpi__foot">${l(t.totalCost).toFixed(2)}%N</div></div>
        <div class="kpi"><div class="kpi__label">未归因 ε</div>
            <div class="kpi__value kpi__value--md ${E(d)}">${m(d)}</div>
            <div class="kpi__foot">${u.toFixed(1)}% / 账本盈亏${u>=50?" · 分母效应":""}</div></div>
        <div class="kpi"><div class="kpi__label">Gamma 归因</div>
            <div class="kpi__value kpi__value--md">${m(t.bookGammaPnL)}</div>
            <div class="kpi__foot">${l(t.bookGammaPnL).toFixed(2)}%N</div></div>
        <div class="kpi"><div class="kpi__label">Theta 归因</div>
            <div class="kpi__value kpi__value--md">${m(t.bookThetaPnL)}</div>
            <div class="kpi__foot">${l(t.bookThetaPnL).toFixed(2)}%N</div></div>
    </div>`}function Rt(t,a){ue(t),be(t,a),he(t,a),ve(t,a)}function ue(t,a){const s=i("btCvPnl");if(!s)return;const n=t.path;n.map((e,l)=>[l,e.date]);const o=(e,l,d,u,r)=>({type:"line",data:n.map((c,b)=>[b,c[e]]),color:d,width:u,dash:r,label:l,format:c=>m(c)+"元"});Z(s,{pad:{l:58,r:80,t:14,b:28},x:{domain:[0,n.length-1],tickCount:6,format:e=>{const l=n[Math.round(e)]?.date||"";return l?`${l.slice(4,6)}/${l.slice(6,8)}`:""}},y:{format:e=>m(e)},legend:"end",series:[o("bookCumPnL","账本","#1b3a5c",1.8),o("cumPnL","对冲腿","#2f6f6b",1.3),o("liabCumPnL","负债腿","#a67c00",1.3)],annotations:[{type:"hline",value:0,label:"",color:"#b3b6bb"}],tooltip:{title:e=>{const l=n[Math.round(e)]?.date||"";return l?`${l.slice(0,4)}-${l.slice(4,6)}-${l.slice(6,8)}`:""}}})}function be(t,a){const s=i("btCvWater");s&&se(s,{notional:a.notional*1e4,items:[{label:"Γ 归因",value:t.bookGammaPnL,type:"delta"},{label:"Θ 归因",value:t.bookThetaPnL,type:"delta"},{label:"成本",value:-t.totalCost,type:"delta"},{label:"ε",value:t.bookResidual,type:"delta"},{label:"账本",value:t.bookPnL,type:"total"}]})}function he(t,a){const s=i("btCvPath");if(!s)return;const n=t.path;Z(s,{pad:{l:56,r:58,t:14,b:28},x:{domain:[0,n.length-1],tickCount:6,format:o=>{const e=n[Math.round(o)]?.date||"";return e?`${e.slice(4,6)}/${e.slice(6,8)}`:""}},y:{format:o=>(o/1e3).toFixed(1)+"k",label:"标的价格"},y2:{format:o=>o.toFixed(2),label:"Delta×S₀"},legend:"end",series:[{type:"line",data:n.map((o,e)=>[e,o.S]),color:"#1b3a5c",width:1.6,label:"价格",format:o=>o.toFixed(0)},{type:"line",data:n.map((o,e)=>[e,o.delta*t.s0]),color:"#a67c00",width:1.2,yAxis:2,label:"Delta×S₀",format:o=>o.toFixed(2)}],annotations:[{type:"hline",value:t.s0*a.kiPct,label:"敲入",color:"#b3261e"},{type:"hline",value:t.s0*a.koPct,label:"敲出",color:"#a67c00"}],tooltip:{title:o=>{const e=n[Math.round(o)]?.date||"";return e?`${e.slice(0,4)}-${e.slice(4,6)}-${e.slice(6,8)}`:""}}})}function ve(t,a){const s=i("btCvIV");if(!s)return;const n=t.rv20.map(e=>[e.idx,e.rv]),o=t.rv60.map(e=>[e.idx,e.rv]);Z(s,{pad:{l:46,r:58,t:14,b:28},x:{domain:[0,t.path.length-1],tickCount:5,format:e=>{const l=t.path[Math.round(e)]?.date||"";return l?`${l.slice(4,6)}/${l.slice(6,8)}`:""}},y:{format:e=>(e*100).toFixed(0)+"%"},legend:"end",series:[{type:"line",data:n,color:"#2f6f6b",width:1.5,label:"RV20",format:e=>(e*100).toFixed(1)+"%"},{type:"line",data:o,color:"#8a5a8f",width:1.2,label:"RV60",format:e=>(e*100).toFixed(1)+"%"},{type:"line",data:[[0,a.vol],[t.path.length-1,a.vol]],color:"#a67c00",width:1.2,dash:[4,3],label:"IV",format:e=>(e*100).toFixed(1)+"%"}],annotations:[]})}async function fe(t){if(!F)try{const a=await et(t);B(!0,"对比中…"),at("构建 Greeks 查表");const{btP:s,P:n,slice:o,histPrices:e,costBps:l}=a,d=await nt(s,e,"构建 Greeks 查表"),u=n.notional*1e4,r=[],c=["daily","weekly","monthly"];for(let b=0;b<c.length;b++){if(R)throw new Error("已取消");S(`回测 ${D.find(v=>v[0]===c[b])[1]}`,45+50*b/c.length,`频率 ${b+1}/${c.length}`);const p=await tt(n,o,d,c[b],l);r.push({freq:c[b],r:p,N:u})}me(r),st()}catch(a){G(a.message==="已取消"?"已取消":"多频率对比失败："+a.message,"error")}finally{B(!1),setTimeout(()=>{const a=i("btProgress");a&&!F&&(a.style.display="none")},900)}}function me(t){const a=i("btMultiPanel"),s=i("btMultiBody");if(!a||!s)return;a.hidden=!1;const n=Math.max(...t.map(o=>o.r.bookPnL));s.innerHTML=`<div class="table-wrap"><table class="table">
        <thead><tr>
            <th>频率</th><th class="num">账本盈亏</th><th class="num">占名义</th><th class="num">对冲腿</th>
            <th class="num">负债腿</th><th class="num">成本</th><th class="num">Γ 归因</th><th class="num">Θ 归因</th><th class="num">ε</th>
        </tr></thead>
        <tbody>${t.map(({freq:o,r:e,N:l})=>{const d=e.bookPnL===n;return`<tr>
                <td class="table__rowlabel">${D.find(u=>u[0]===o)[1]}${d?' <span class="badge badge--pos">最优</span>':""}</td>
                <td class="num ${E(e.bookPnL)}">${m(e.bookPnL)}</td>
                <td class="num">${(e.bookPnL/l*100).toFixed(2)}%</td>
                <td class="num">${m(e.hedgePnL)}</td>
                <td class="num">${m(e.liabPnL)}</td>
                <td class="num">${m(e.totalCost)}</td>
                <td class="num">${m(e.bookGammaPnL)}</td>
                <td class="num">${m(e.bookThetaPnL)}</td>
                <td class="num">${m(e.bookResidual)}</td>
            </tr>`}).join("")}</tbody>
    </table></div>
    <div class="kpi__foot" style="margin-top:8px">
        表内金额单位元；名义本金 = 各频率同一窗口。ε 为未归因项（离散对冲误差），占比在账本基数较小时会放大，属分母效应。
    </div>`,Mt([["频率","账本盈亏","占名义%","对冲腿","负债腿","成本","Gamma","Theta","epsilon"],...t.map(({freq:o,r:e,N:l})=>[D.find(d=>d[0]===o)[1],e.bookPnL.toFixed(2),(e.bookPnL/l*100).toFixed(3),e.hedgePnL.toFixed(2),e.liabPnL.toFixed(2),e.totalCost.toFixed(2),e.bookGammaPnL.toFixed(2),e.bookThetaPnL.toFixed(2),e.bookResidual.toFixed(2)])],"snowball-multi-freq")}async function ye(t){if(!F)try{const a=await et(t);B(!0,"扫描中…"),at("构建 Greeks 查表");const{btP:s,P:n,slice:o,histPrices:e,freq:l}=a,d=await nt(s,e,"构建 Greeks 查表"),u=n.notional*1e4,r=[];for(let c=0;c<Q.length;c++){if(R)throw new Error("已取消");const b=Q[c];S(`成本 ${b}bp`,45+50*c/Q.length,`${c+1}/${Q.length}`);const p=await tt(n,o,d,l,b);r.push({costBps:b,pnl:p.bookPnL,cost:p.totalCost,N:u})}_e(r,l),st()}catch(a){G(a.message==="已取消"?"已取消":"成本扫描失败："+a.message,"error")}finally{B(!1),setTimeout(()=>{const a=i("btProgress");a&&!F&&(a.style.display="none")},900)}}function _e(t,a){const s=i("btCostPanel");s&&(s.hidden=!1);const n=i("btCvCost");if(!n)return;const o=t.find(e=>e.pnl<=0);Z(n,{pad:{l:52,r:24,t:14,b:30},x:{tickCount:6,format:e=>`${e}bp`},y:{format:e=>m(e)},legend:"end",series:[{type:"line",data:t.map(e=>[e.costBps,e.pnl]),color:"#1b3a5c",width:1.8,dots:!0,dotR:2.6,label:"账本盈亏",format:e=>m(e)+"元"}],annotations:[{type:"hline",value:0,label:"",color:"#b3b6bb"},...o?[{type:"vline",value:o.costBps,label:`盈亏平衡 ${o.costBps}bp`,color:"#b3261e"}]:[]],tooltip:{title:e=>`单边成本 ${e}bp · ${D.find(l=>l[0]===a)[1]}调仓`}}),Mt([["成本bps","账本盈亏","成本合计"],...t.map(e=>[e.costBps,e.pnl.toFixed(2),e.cost.toFixed(2)])],"snowball-cost-scan")}async function ge(t){if(!F)try{const a=await et(t);B(!0,"滚动中…"),at("构建 Greeks 查表");const{btP:s,P:n,slice:o,histPrices:e,costBps:l,freq:d}=a,u=await nt(s,e,"构建 Greeks 查表"),r=parseInt(a.startDate.slice(0,4),10),c=parseInt(a.endDate.slice(0,4),10),b=[];for(let p=r;p<=c;p++){if(R)throw new Error("已取消");const v=o.filter(([w])=>w.startsWith(String(p)));if(v.length<20)continue;S(`${p} 年`,45+50*(p-r+1)/Math.max(1,c-r+1),`${v.length} 个交易日`);const g={...n,s0:v[0][1]},k=await tt(g,v,u,d,l);b.push({year:p,r:k,N:g.notional*1e4})}ke(b),st()}catch(a){G(a.message==="已取消"?"已取消":"逐年滚动失败："+a.message,"error")}finally{B(!1),setTimeout(()=>{const a=i("btProgress");a&&!F&&(a.style.display="none")},900)}}function ke(t){const a=i("btRollPanel"),s=i("btRollBody");if(!(!a||!s)){if(a.hidden=!1,!t.length){s.innerHTML='<div class="state">窗口内没有满 20 个交易日的年度</div>';return}s.innerHTML=`<div class="table-wrap"><table class="table">
        <thead><tr><th>年度</th><th class="num">账本盈亏</th><th class="num">占名义</th><th class="num">标的涨跌</th><th class="num">已实现波动</th><th class="num">成本</th></tr></thead>
        <tbody>${t.map(({year:n,r:o,N:e})=>`<tr>
            <td class="table__rowlabel">${n}</td>
            <td class="num ${E(o.bookPnL)}">${m(o.bookPnL)}</td>
            <td class="num">${(o.bookPnL/e*100).toFixed(2)}%</td>
            <td class="num">${U(o.totalReturn)}</td>
            <td class="num">${U(o.realizedVol)}</td>
            <td class="num">${m(o.totalCost)}</td>
        </tr>`).join("")}</tbody>
    </table></div>`}}function we(){return new Promise(t=>{let a=!1;const s=()=>{a||(a=!0,t())};requestAnimationFrame(()=>requestAnimationFrame(s)),setTimeout(s,220)})}export{Fe as createView};
