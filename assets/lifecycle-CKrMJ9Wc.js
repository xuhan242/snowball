import{s as b,b as X,t as G,g as Z,a as D,M as A}from"./index-DoswolX-.js";import{e as ee,m as se}from"./analytics-BUZEkuWh.js";import{b as ae}from"./portfolio-CA1DO0c4.js";import{c as O,i as te,j as F,k as q,g as E,l as K,p as L}from"./canvas-BTZofWUS.js";import{p as ne,b as ie,k as le}from"./data-DDI7jrhS.js";import{c as R}from"./chart-CnUd7gjN.js";import"./lifecycle-C-gILHIB.js";import"./paths-BrDlEZ1K.js";const o=t=>document.getElementById(t);let y=null,S=!1;const oe=[{key:"delta",label:"Delta",note:"标的变动 1% 的金额敞口"},{key:"gamma",label:"Gamma",note:"Delta 对标的变动的敏感度"},{key:"vega",label:"Vega",note:"波动率 1% 变化的敞口"},{key:"theta",label:"Theta",note:"时间推进一日的衰减"},{key:"rho",label:"Rho",note:"利率变化的敞口"},{key:"rhoQ",label:"Rho(Q)",note:"股息率变化的敞口"}],ce=`
<div class="workspace">
    <section class="span-12 panel">
        <div class="panel__head">
            <span class="panel__no">L</span>
            <h2 class="panel__title">存续状态输入</h2>
            <span class="panel__sub">以发行条款为锚，按当前市场状态对剩余期限重估；假设估值日前未敲出</span>
            <div class="panel__tools"><span class="badge badge--quiet" id="lcBadge">待计算</span></div>
        </div>
        <div class="control-strip">
            <div class="field">
                <label class="field__label" for="lcSpot"><span>当前标的价</span><span class="field__hint">点</span></label>
                <input class="input" id="lcSpot" type="number" inputmode="decimal" step="0.0001" min="0" />
            </div>
            <div class="field">
                <label class="field__label" for="lcVol"><span>当前波动率</span><span class="field__hint">%</span></label>
                <input class="input" id="lcVol" type="number" inputmode="decimal" step="0.01" min="0.01" />
            </div>
            <div class="field">
                <label class="field__label" for="lcElapsed"><span>已存续</span><span class="field__hint">月</span></label>
                <input class="input" id="lcElapsed" type="number" inputmode="decimal" step="0.5" min="0" />
            </div>
            <div class="field">
                <label class="field__label" for="lcRemain"><span>剩余期限</span><span class="field__hint">月</span></label>
                <input class="input" id="lcRemain" type="number" value="0" disabled />
            </div>
            <div class="field">
                <label class="field__label"><span>存续状态</span><span class="field__hint">手动标记</span></label>
                <div class="control-strip__check">
                    <label class="check"><input type="checkbox" id="lcKI" /><span>期间已敲入</span></label>
                </div>
            </div>
        </div>
        <div class="kpi__foot" style="margin-top:8px" id="lcHint">—</div>
    </section>

    <section class="span-12" id="lcHero"></section>

    <section class="panel span-7">
        <div class="panel__head">
            <span class="panel__no">01</span>
            <h2 class="panel__title">剩余期路径带</h2>
            <span class="panel__sub">从当前标的价出发的剩余期限分位带；虚线为障碍与期初价</span>
            <div class="panel__tools"><button class="btn btn--sm btn--quiet" id="lcExportBand">PNG</button></div>
        </div>
        <div class="chart" style="height: 252px"><canvas id="lcCvBand"></canvas></div>
    </section>

    <section class="panel span-5">
        <div class="panel__head">
            <span class="panel__no">02</span>
            <h2 class="panel__title">剩余期价值分布</h2>
            <span class="panel__sub">贴现至估值日的每路径现值；标注 VaR 与均值</span>
        </div>
        <div class="chart" style="height: 252px"><canvas id="lcCvPV"></canvas></div>
    </section>

    <section class="panel span-12">
        <div class="panel__head">
            <span class="panel__no">03</span>
            <h2 class="panel__title">存续 Greeks</h2>
            <span class="panel__sub">卖方业务口径 · 名义本金 <span id="lcNotional">—</span> 万元 · 基于剩余期重估的 CRN 差分</span>
        </div>
        <div class="kpi-grid kpi-grid--divided" id="lcGreeks"></div>
    </section>

    <section class="panel span-6">
        <div class="panel__head">
            <span class="panel__no">04</span>
            <h2 class="panel__title">剩余期敲出与敲入演化</h2>
            <span class="panel__sub">从估值日起按月累积</span>
        </div>
        <div class="chart" style="height: 230px"><canvas id="lcCvEvo"></canvas></div>
    </section>

    <section class="panel span-6">
        <div class="panel__head">
            <span class="panel__no">05</span>
            <h2 class="panel__title">未来观察日程</h2>
            <span class="panel__sub">敲出观察月、敲出价与若当期敲出的累计票息</span>
        </div>
        <div id="lcSchedule" class="table-container" style="max-height:262px"></div>
    </section>
</div>
`;function Fe(){return{mount(s){s.innerHTML=ce,de(),M(!0)},async enter(){M(!0),y||await j({})},async run(s,a={}){await j(a)},themeChanged(){y&&Q(y)},exportImage(){o("lcCvBand")&&O(o("lcCvBand"),"snowball-lifecycle-path")},paramsChanged(s){M(s!=="field"),T()}}}function P(t,s=0){const a=parseFloat(t);return Number.isFinite(a)?a:s}function M(t){const s=o("lcSpot"),a=o("lcVol"),e=o("lcElapsed"),l=o("lcKI");if(!s)return;const n=(d,c)=>{!d||!t&&d===document.activeElement||(d.type==="checkbox"?d.checked=!!c:String(d.value)!==String(c)&&(d.value=c))};n(s,b.curS),n(a,b.curVol),n(e,b.elapsed),n(l,!!b.knockedIn),T()}function T(){const t=o("lcRemain");if(!t)return;const s=parseInt(b.tenor,10)||0,a=P(b.elapsed,0);t.value=Math.max(0,Math.round((s-a)*10)/10);const e=o("lcHint");e&&(e.textContent=`已存续 ${Math.min(a,s).toFixed(1)} / ${s} 月 · 观测点按发行后整月对齐，估值日可为任意时点 · 存续估值默认 4,096 路径`)}function de(){const t=(s,a)=>{const e=o(s);e&&e.addEventListener("input",()=>{const l=e.value===""?"":parseFloat(e.value);l===""||!Number.isFinite(l)||(D({[a]:l},"field"),T())})};t("lcSpot","curS"),t("lcVol","curVol"),t("lcElapsed","elapsed"),o("lcKI")?.addEventListener("change",s=>{D({knockedIn:s.target.checked},"field")}),o("lcExportBand")?.addEventListener("click",()=>{o("lcCvBand")&&O(o("lcCvBand"),"snowball-lifecycle-path")})}function w(t,s="quiet"){const a=o("lcBadge");a&&(a.textContent=t,a.className="badge "+(s==="ok"?"badge--pos":s==="warn"?"badge--warn":"badge--quiet"))}async function j(t={}){if(S)return;const s=()=>t.isStale?.(),a=X(),e=Math.max(0,Math.min(P(b.elapsed,0),a.tenorMonths)),l=P(b.curS,a.s0),n=P(b.curVol,a.vol*100),d=n/100;if(!(a.tenorMonths-e>1e-6)){pe(a,e),w("已到期","warn");return}if(!(l>0)||!(d>0)){G("当前标的价与波动率必须大于 0","error");return}S=!0,w("计算中","quiet");const c=o("runBtn");c&&(c.disabled=!0,c.textContent="计算中…");try{const p=Math.min(a.nPaths,4096),_=await Z().runLifecycle(a,{elapsedMonths:e,spot:l,vol:d,rf:a.rf,div:a.div,knockedIn:!!b.knockedIn,nPaths:p,detail:!0});if(s())return;const u={...a,s0:l,tenorMonths:_.remainingMonths,tenorYears:_.remainingMonths/12,nSteps:_.nSteps,nPaths:_.nPaths,strikeRef:a.strikeRef||a.s0,lockoutMonths:Math.max(0,a.lockoutMonths-e)};y={P:a,Pview:u,res:_,elapsed:e,spot:l,vol:d,volPct:n,knockedIn:!!b.knockedIn},re(y),w("已计算","ok")}catch(p){console.error(p),G("存续估值失败："+p.message,"error",5e3),w("失败","warn")}finally{S=!1,c&&(c.disabled=!1,c.textContent="运行")}}function pe(t,s){const a=o("lcHero");a&&(a.className="span-12 hero-card",a.innerHTML=`
        <div class="eyebrow">存续监控 · ${A[b.code]?.name||b.code}</div>
        <div class="hero-value-row"><span class="hero-value-label">已到期</span><span class="hero-value" style="font-size:34px">${s.toFixed(1)} / ${t.tenorMonths} 月</span></div>
        <div class="hero-meta">剩余期限不足，无法继续估值。请把「已存续」调到期限以内，或更换期限。</div>`,["lcCvBand","lcCvPV","lcCvEvo"].forEach(e=>{const l=o(e);if(!l)return;l.getContext("2d").clearRect(0,0,l.width,l.height)}),o("lcGreeks")&&(o("lcGreeks").innerHTML='<div class="state">已到期</div>'),o("lcSchedule")&&(o("lcSchedule").innerHTML='<div class="state">已到期</div>'))}function re(t){const{P:s,Pview:a,res:e,elapsed:l,spot:n,vol:d,volPct:c,knockedIn:p}=t,_=A[b.code]?.name||b.code,u=s.strikeRef||s.s0;s.notional*1e4;const v=u*s.kiPct,i=ae(s,n,e.schedule),h=i.koPrice,k=e.price-1,f=ee(e,a),r=se(s),m=s.couponTiered?`${(s.couponEarly*100).toFixed(1)}→${(s.couponLate*100).toFixed(1)}%`:`${(s.couponRate*100).toFixed(2)}%`,x=e.schedule[0],z=p?"已敲入":"存续中",V=Math.min(v*.86,n*.86,h*.9),Y=Math.max(h*1.06,n*1.06,v*1.15),C=$=>Math.max(0,Math.min(100,($-V)/(Y-V)*100)),B=C(v),I=C(h),J=C(n),g=i.koDistance,U=`
    <div class="barrier-map">
        <div class="barrier-map__head">
            <span>障碍位置 · 相对期初 ${u.toFixed(2)}</span>
            <span class="barrier-map__dists">
                <span>敲入距离 <b class="${p?"neg":"pos"}">${p?"已触发":`−${(i.kiDistance*100).toFixed(1)}%`}</b></span>
                <span>敲出距离 <b class="${g>=0?"pos":"neg"}">${g===null?"—":`${g>=0?"+":""}${(g*100).toFixed(1)}%`}</b></span>
            </span>
        </div>
        <div class="barrier-map__track" style="--ki-p:${B.toFixed(1)}%;--ko-p:${I.toFixed(1)}%">
            <div class="barrier-map__rail"></div>
            <div class="barrier-map__tick barrier-map__tick--ki" style="left:${B.toFixed(1)}%"><span>敲入 ${v.toFixed(2)}</span></div>
            <div class="barrier-map__tick barrier-map__tick--ko" style="left:${I.toFixed(1)}%"><span>${x?"下一敲出":"敲出"} ${h.toFixed(2)}</span></div>
            <div class="barrier-map__spot" style="left:${J.toFixed(1)}%"><span>现价 ${n.toFixed(2)}</span></div>
        </div>
    </div>`,H=o("lcHero");H.className="span-12 hero-card",H.innerHTML=`
    <div class="hero-card__top">
        <div class="hero-card__main">
            <div class="eyebrow">存续监控 · ${_} · 已存续 ${l.toFixed(1)} / ${s.tenorMonths} 月 · ${z}</div>
            <div class="hero-value-row">
                <span class="hero-value-label">当前理论价值</span>
                <span class="hero-value num">${te(e.price)}</span>
                <span class="hero-chip">相对面值 ${k>=0?"+":""}${(k*100).toFixed(2)}%</span>
            </div>
            <div class="hero-meta">
                剩余 ${e.remainingMonths.toFixed(1)} 月 · ${e.nPaths.toLocaleString()} 路径 · ${r} ·
                当前标的 ${n.toFixed(2)}（期初 ${(n/u*100).toFixed(1)}%）· 波动率 ${c.toFixed(2)}%<br />
                标准误 ${e.priceSE.toFixed(4)} · 假设估值日前未敲出${p?"，已敲入状态由用户标记":""}
            </div>
        </div>
        <div class="hero-card__terms">
            <div class="terms-grid">
                <div><span>下一敲出价</span><b class="num">${x?h.toFixed(2):"—"}</b><em>${x?`第 ${x.month} 月观察 · 距今 ${x.remainingMonths.toFixed(1)} 月`:"无剩余观察日"}</em></div>
                <div><span>敲入价</span><b class="num">${v.toFixed(2)}</b><em>${(s.kiPct*100).toFixed(0)}% × 期初</em></div>
                <div><span>应计票息</span><b class="num">${(e.accruedCoupon*100).toFixed(2)}%</b><em>若敲出/未敲入到期支付 · ${m}</em></div>
                <div><span>名义本金</span><b class="num">${s.notional.toLocaleString()} 万</b><em>${s.couponTiered?"分段票息":"固定票息"}</em></div>
            </div>
        </div>
    </div>
    ${U}
    <div class="kpi-grid kpi-grid--divided hero-kpis">
        <div class="kpi"><div class="kpi__label">剩余敲出概率</div>
            <div class="kpi__value" style="color:var(--hero-pos)">${F(e.koProb)}</div>
            <div class="kpi__foot">估值日后敲出</div></div>
        <div class="kpi"><div class="kpi__label">剩余敲入概率</div>
            <div class="kpi__value" style="color:var(--hero-neg)">${F(e.kiProb)}</div>
            <div class="kpi__foot">${p?"已敲入且未敲出":"敲入且未敲出"}</div></div>
        <div class="kpi"><div class="kpi__label">亏损概率</div>
            <div class="kpi__value">${F(e.kiLossProb)}</div>
            <div class="kpi__foot">敲入且到期价低于期初</div></div>
        <div class="kpi"><div class="kpi__label">剩余存续概率</div>
            <div class="kpi__value">${F(e.surviveProb)}</div>
            <div class="kpi__foot">到期未敲入、未敲出</div></div>
        <div class="kpi"><div class="kpi__label">期望剩余存续</div>
            <div class="kpi__value">${f.months.toFixed(1)}<span class="kpi__unit">月</span></div>
            <div class="kpi__foot">剩余期间加权</div></div>
        <div class="kpi"><div class="kpi__label">Delta 敞口</div>
            <div class="kpi__value ${q(E(e.greeks,n,s.notional).delta)}">${K(E(e.greeks,n,s.notional).delta)}<span class="kpi__unit">元</span></div>
            <div class="kpi__foot">标的每变动 1% 的金额</div></div>
    </div>`;const W=E(e.greeks,n,s.notional);o("lcNotional")&&(o("lcNotional").textContent=s.notional.toLocaleString()),o("lcGreeks")&&(o("lcGreeks").innerHTML=oe.map($=>{const N=W[$.key];return`<div class="kpi">
                <div class="kpi__label">${$.label}<span class="kpi__foot" style="margin-left:auto">${e.greeks[$.key].toExponential(2)}</span></div>
                <div class="kpi__value kpi__value--md ${q(N)}">${K(N)}<span class="kpi__unit">元</span></div>
                <div class="kpi__foot">${$.note}</div>
            </div>`}).join("")),ve(s,e,n),Q(t)}function ve(t,s,a){const e=o("lcSchedule");if(!e)return;if(!s.schedule.length){e.innerHTML='<div class="state">无剩余观察日</div>';return}const l=t.couponTiered,n=l?t.couponEarly??t.couponRate:t.couponRate,d=l?t.couponLate??t.couponRate:t.couponRate,c=l&&t.couponSwitchMonth||1;e.innerHTML=`<table class="table table--compact">
        <thead><tr><th>观察月</th><th class="num">距今(月)</th><th class="num">敲出价</th><th class="num">较现价</th><th class="num">敲出累计票息</th></tr></thead>
        <tbody>${s.schedule.map((p,_)=>{const v=(l?p.obsIdx>=c?d:n:t.couponRate)*(p.month/12),i=p.bar/a-1;return`<tr style="${_===0?"background:var(--accent-soft)":""}">
                <td class="table__rowlabel">第 ${p.month} 月${_===0?" · 下一期":""}</td>
                <td class="num">${p.remainingMonths.toFixed(1)}</td>
                <td class="num">${p.bar.toFixed(2)}</td>
                <td class="num ${i>=0?"pos":"neg"}">${i>=0?"+":""}${(i*100).toFixed(1)}%</td>
                <td class="num">${(v*100).toFixed(2)}%</td>
            </tr>`}).join("")}</tbody></table>`}function Q(t){t&&(ue(t),he(t),me(t))}function ue(t){const s=o("lcCvBand");if(!s)return;const{P:a,Pview:e,res:l,spot:n}=t,d=L(),c=a.strikeRef||a.s0,p=a.kiPct*c,_=l.schedule[0],u=_?_.bar:c*(a.koMode==="descending"?a.koStartPct:a.koPct),v=ne(l,e,16),i=v.months,h=[];h.push({type:"band",data:i.map((r,m)=>[r,v.p[4][m]]),lower:i.map((r,m)=>[r,v.p[0][m]]),color:d.series[0],opacity:.07}),h.push({type:"band",data:i.map((r,m)=>[r,v.p[3][m]]),lower:i.map((r,m)=>[r,v.p[1][m]]),color:d.series[0],opacity:.11}),v.samples.forEach((r,m)=>{h.push({type:"line",data:r,color:d.series[3],width:.65,opacity:.42,label:m===0?"样本路径":void 0,legend:!1,format:x=>x.toFixed(0)})}),h.push({type:"line",data:i.map((r,m)=>[r,v.p[2][m]]),color:d.series[0],width:1.8,label:"中位数",format:r=>r.toFixed(0)});const k=[],f=(r,m)=>Math.abs(r-m)/Math.max(1,m)<.004;f(u,n)?k.push({type:"hline",value:u,label:`现价 = 下一敲出 ${u.toFixed(0)}`,color:d.gold}):k.push({type:"hline",value:u,label:`下一敲出 ${u.toFixed(0)}`,color:d.gold}),!f(n,u)&&!f(n,c)&&k.push({type:"hline",value:n,label:"现价",color:d.text}),!f(c,n)&&!f(c,u)&&k.push({type:"hline",value:c,label:"期初",color:d.text}),k.push({type:"hline",value:p,label:`敲入 ${p.toFixed(0)}`,color:d.neg}),R(s,{pad:{l:52,r:64,t:14,b:26},x:{domain:[0,e.tenorMonths],tickCount:6,format:r=>`${r.toFixed(0)}月`},y:{domain:v.domain,format:r=>(r/1e3).toFixed(1)+"k",label:"价格",tickCount:4},legend:"end",series:h,annotations:k,tooltip:{title:r=>`剩余 ${r.toFixed(1)} 月`}})}function he(t){const s=o("lcCvPV");if(!s)return;const a=L(),e=ie(t.res),l=[];for(let n=0;n<e.nSamples;n++)l.push([e.pMin+(e.pMax-e.pMin)*n/(e.nSamples-1),e.density[n]]);R(s,{pad:{l:48,r:22,t:12,b:26},x:{tickCount:6,format:n=>n.toFixed(2)},y:{format:n=>n.toFixed(2),tickCount:3},legend:"end",series:[{type:"line",data:l,color:a.series[0],width:1.6,area:!0,areaAlpha:.14,label:"密度"}],annotations:[{type:"vline",value:e.var95,label:`VaR95 ${e.var95.toFixed(3)}`,color:a.neg},{type:"vline",value:e.mean,label:`均值 ${e.mean.toFixed(3)}`,color:a.text}],tooltip:{title:n=>`当前价值 ${n.toFixed(3)}`}})}function me(t){const s=o("lcCvEvo");if(!s)return;const a=L(),{Pview:e,res:l}=t,n=le(l,e),d=Math.max(1,Math.round(n.points.length/260)),c=n.points.filter((i,h)=>h%d===0||h===n.points.length-1),p=c.map(i=>i.m),_=c.map(i=>[i.m,i.ko]),u=c.map(i=>[i.m,i.ki]),v=c.map(i=>[i.m,Math.max(0,1-i.ko-i.ki)]);R(s,{pad:{l:46,r:86,t:14,b:26},x:{domain:[0,e.tenorMonths],tickCount:6,format:i=>`${i.toFixed(0)}月`},y:{domain:[0,1],format:i=>(i*100).toFixed(0)+"%",tickCount:4},legend:"end",series:[{type:"band",data:p.map((i,h)=>[i,u[h][1]]),lower:p.map(i=>[i,0]),color:a.neg,opacity:.07},{type:"step",data:_,color:a.gold,width:1.7,label:"累计敲出",format:i=>(i*100).toFixed(1)+"%"},{type:"step",data:u,color:a.neg,width:1.7,label:"累计敲入",format:i=>(i*100).toFixed(1)+"%"},{type:"step",data:v,color:a.series[0],width:1.3,dash:[4,3],label:"存续",format:i=>(i*100).toFixed(1)+"%"}],tooltip:{title:i=>`剩余 ${i.toFixed(1)} 月`}})}export{Fe as createView};
