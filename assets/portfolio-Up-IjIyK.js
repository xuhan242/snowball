import{t as m,c as P,g as G,d as q,b as j,e as z,r as K,f as Q,u as w,M as y,h as Y,p as J}from"./index-DoswolX-.js";import{p as O,a as U,c as X,d as D}from"./portfolio-CA1DO0c4.js";import{l as b,k as S,i as V,c as Z}from"./canvas-BTZofWUS.js";import{h as tt}from"./heatmap-DFqhvwHf.js";import"./lifecycle-C-gILHIB.js";import"./paths-BrDlEZ1K.js";const c=t=>document.getElementById(t);let $=null,p=null,L=null,E=!1,M=!0,N=0,x=0;const st=[["delta","Delta 敞口"],["gamma","Gamma 敞口"],["vega","Vega 敞口"],["theta","Theta 敞口"],["rho","Rho 敞口"],["rhoQ","Rho(Q) 敞口"]],et=`
<div class="workspace">
    <section class="span-12" id="pfHero"></section>

    <section class="panel span-12">
        <div class="panel__head">
            <span class="panel__no">G</span>
            <h2 class="panel__title">组合 Greeks</h2>
            <span class="panel__sub">各头寸按方向计符号后的金额敞口合计；发行空头为负</span>
        </div>
        <div class="kpi-grid kpi-grid--divided" id="pfGreeks"></div>
    </section>

    <section class="panel span-12">
        <div class="panel__head">
            <span class="panel__no">01</span>
            <h2 class="panel__title">头寸列表</h2>
            <span class="panel__sub" id="pfTableSub">按存活头寸的当前市场状态逐日重估</span>
            <div class="panel__tools folio-actions">
                <span class="badge badge--quiet" id="pfBadge">—</span>
                <button class="btn btn--sm btn--accent" id="pfAddBtn">＋ 当前票</button>
                <button class="btn btn--sm" id="pfResetBtn">示例组合</button>
                <button class="btn btn--sm btn--quiet" id="pfClearBtn">清空</button>
            </div>
        </div>
        <div class="table-wrap"><table class="table folio-table" id="pfTable"></table></div>
        <div class="kpi__foot" style="margin-top:8px">估值口径：存续期重估（当前标的价 / 当前波动率 / 已存续月数），默认 2,048 路径 CRN Greeks；盈亏相对面值 1.00。方向「空」为发行方负债，金额敞口取负。</div>
    </section>

    <section class="panel span-5">
        <div class="panel__head">
            <span class="panel__no">02</span>
            <h2 class="panel__title">标的集中度</h2>
            <span class="panel__sub">按名义本金合计</span>
        </div>
        <div class="expo-list" id="pfExpo"></div>
    </section>

    <section class="panel span-7">
        <div class="panel__head">
            <span class="panel__no">03</span>
            <h2 class="panel__title">组合压力矩阵</h2>
            <span class="panel__sub">标的 −10%~+10% × 波动率 −5~+5pp，同一组随机数精算重估</span>
            <div class="panel__tools folio-actions">
                <button class="btn btn--sm" id="pfStressBtn">运行组合压测</button>
            </div>
        </div>
        <div id="pfStressWrap"></div>
    </section>
</div>
`;function ut(){let t=null;return{mount(a){a.innerHTML=et,at(),t=()=>{M=!0,p=null;const i=document.getElementById("view-portfolio");i&&!i.hidden&&(clearTimeout(N),N=setTimeout(()=>{T()},60))},window.addEventListener("sb9:portfolio-changed",t),A()},async enter(){(!$||M)&&await T()},async run(){p=null,await T()},themeChanged(){p&&B()},exportImage(){const a=c("pfCvStress");a&&p?Z(a,"snowball-portfolio-stress"):m("先运行组合压测","error")},paramsChanged(){},unmount(){t&&window.removeEventListener("sb9:portfolio-changed",t)}}}function at(){c("pfAddBtn")?.addEventListener("click",()=>{const t=j();if(!t.s0||!t.kiPct){m("当前参数不完整，无法加入组合","error");return}const a=z();m(`已加入组合：${a.name}（发行空头，${a.notionalWan} 万元）`,"ok",3200)}),c("pfResetBtn")?.addEventListener("click",()=>{K(),p=null,m("已恢复示例组合")}),c("pfClearBtn")?.addEventListener("click",()=>{Q(),p=null,m("已清空组合")}),c("pfStressBtn")?.addEventListener("click",()=>{lt()}),c("pfTable")?.addEventListener("click",t=>{const a=t.target.closest("[data-pf-side]");if(a){const n=a.dataset.id,l=Number(a.dataset.pfSide);w(n,{direction:l});return}const i=t.target.closest("[data-pf-refresh]");if(i){const n=i.dataset.pfRefresh,l=P().find(d=>d.id===n),e=l&&y[l.code];if(!l||!e)return m("该标的无快照行情","error");w(n,{spot:e.price,vol:e.vol}),m(`已按快照刷新 ${l.name}：现价 ${e.price.toFixed(2)} · 波动率 ${(e.vol*100).toFixed(2)}%`);return}const s=t.target.closest("[data-pf-remove]");if(s){const n=s.dataset.pfRemove,l=P().find(e=>e.id===n);Y(n),p=null,l&&m(`已移除：${l.name}`)}}),c("pfTable")?.addEventListener("change",t=>{const a=t.target.closest("[data-pf-notional]");if(a){const s=a.dataset.pfNotional,n=parseFloat(a.value);if(!(n>0)){m("名义本金必须大于 0","error");return}p=null,w(s,{notionalWan:n});return}const i=t.target.closest("[data-pf-elapsed]");if(i){const s=i.dataset.pfElapsed,n=P().find(d=>d.id===s);if(!n)return;const l=parseInt(n.terms.tenor,10)||0;let e=parseFloat(i.value);(!Number.isFinite(e)||e<0)&&(e=0),e>l-.1&&(e=Math.max(0,l-.1),m(`存续月数已钳制到 ${e.toFixed(1)} 月`)),p=null,w(s,{elapsedMonths:e})}})}function H(t){E=t,c("pfAddBtn")?.toggleAttribute("disabled",t),c("pfStressBtn")?.toggleAttribute("disabled",t);const a=c("pfBadge");a&&(a.textContent=t?"重估中…":"已重估",a.className="badge "+(t?"badge--quiet":"badge--pos"))}async function T(){const t=P();if(!t.length){$={positions:[],rows:[]},M=!1,W();return}const a=++x;E&&x++,H(!0);const i=G(),s=[];for(const l of t){if(a!==x)return;try{const e=q(l),d=e.P0;if(!(d.tenorMonths-e.elapsedMonths>1e-6))throw new Error("已到期");const u=await i.runLifecycle(d,{elapsedMonths:e.elapsedMonths,spot:e.spot,vol:e.vol,rf:e.rf,div:e.div,knockedIn:e.knockedIn,nPaths:2048,detail:!1});if(a!==x)return;s.push({pos:l,core:e,row:O(e,u),error:null})}catch(e){s.push({pos:l,core:null,row:null,error:e.message||String(e)})}}if(a!==x)return;$={positions:t,rows:s},M=!1,W(),H(!1);const n=c("footExec");n&&(n.textContent=`执行模式 ${i.lastMode==="workers"?`${i.size} worker 并行`:"主线程"}`)}function W(){I(),nt(),it(),ot(),p?B():A()}function F(){return($?.rows||[]).filter(t=>t.row)}function I(){const t=c("pfHero");if(!t)return;const a=$?.rows||[],i=a.filter(r=>r.row);if(!a.length){t.className="span-12 hero-card",t.innerHTML=`
            <div class="eyebrow">组合风险 · 空组合</div>
            <div class="hero-value-row"><span class="hero-value-label">暂无头寸</span><span class="hero-value" style="font-size:30px">0</span></div>
            <div class="hero-meta">点击「＋ 当前票」把参数单当前条款录入组合，或点「示例组合」载入三只指数示例。</div>`;return}const s=D(i.map(r=>r.row)),n=s.grossNotional*1e4,l=n>0?s.pnl/n*100:0;let e=0,d=0;for(const r of i)e+=r.row.remainingMonths*r.row.notionalWan,d+=r.row.notionalWan;e=d>0?e/d:0;const v=new Map;for(const r of i){const _=r.pos.code||"—";v.set(_,(v.get(_)||0)+r.row.notionalWan)}const u=[...v.entries()].sort((r,_)=>_[1]-r[1])[0]||["—",0],h=s.grossNotional>0?u[1]/s.grossNotional*100:0,o=i.slice().sort((r,_)=>r.row.kiDistance-_.row.kiDistance)[0];let f=0,g=0;for(const r of i)(r.row.direction??-1)<0?f+=r.row.notionalWan:g+=r.row.notionalWan;let k="点击「运行组合压测」计算全组合情景 ΔPV";if(p){const r=p.rows.reduce((_,C)=>C.deltaPv<_.deltaPv?C:_,p.rows[0]);k=`最劣 ${r.label}：ΔPV <b>${b(r.deltaPv)}</b> 元（${r.deltaPvBp.toFixed(0)}bp 名义）`}t.className="span-12 hero-card",t.innerHTML=`
    <div class="hero-card__top">
        <div class="hero-card__main">
            <div class="eyebrow">组合风险 · ${i.length} 个头寸 · ${v.size} 个标的</div>
            <div class="hero-value-row">
                <span class="hero-value-label">组合浮动盈亏</span>
                <span class="hero-value num ${S(s.pnl)}">${b(s.pnl)}</span>
                <span class="hero-chip">${l>=0?"+":""}${l.toFixed(2)}% 名义</span>
            </div>
            <div class="hero-meta">
                名义本金 ${s.grossNotional.toLocaleString()} 万元 · 净价值 ${b(s.value)} 元 · 加权价格 ${V(s.weightedPrice)} ·
                加权剩余 ${e.toFixed(1)} 月<br />
                存续期重估 · 2,048 路径 CRN · 方向「空」为发行方负债
            </div>
        </div>
        <div class="hero-card__terms">
            <div class="terms-grid">
                <div><span>空头名义</span><b class="num">${f.toLocaleString()} 万</b><em>发行（空）</em></div>
                <div><span>多头名义</span><b class="num">${g.toLocaleString()} 万</b><em>持有（多）</em></div>
                <div><span>最大标的</span><b class="num">${y[u[0]]?.name||u[0]}</b><em>占名义 ${h.toFixed(1)}%</em></div>
                <div><span>最贴近敲入</span><b class="num">${o?`${(o.row.kiDistance*100).toFixed(1)}%`:"—"}</b><em>${o?o.pos.name:"—"}</em></div>
            </div>
        </div>
    </div>
    <div class="insight-strip">
        <div class="brief-item">
            <span class="brief-item__k">标的集中度</span>
            <span class="brief-item__v">${y[u[0]]?.name||u[0]} 占名义 <b>${h.toFixed(1)}%</b></span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">敲入缓冲</span>
            <span class="brief-item__v">${o?`${o.pos.name} 距敲入 <b>−${(o.row.kiDistance*100).toFixed(1)}%</b>${o.row.kiDistance<0?"（已低于敲入价）":""}`:"—"}</span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">方向结构</span>
            <span class="brief-item__v">空头 <b>${f.toLocaleString()}</b> 万 / 多头 <b>${g.toLocaleString()}</b> 万</span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">组合压力</span>
            <span class="brief-item__v">${k}</span>
        </div>
    </div>`}function nt(){const t=c("pfGreeks");if(!t)return;const a=F(),i=D(a.map(s=>s.row));t.innerHTML=st.map(([s,n])=>{const l=i[s];return`<div class="kpi">
            <div class="kpi__label">${n}</div>
            <div class="kpi__value kpi__value--md ${S(l)}">${b(l)}<span class="kpi__unit">元</span></div>
            <div class="kpi__foot">${s==="delta"?"标的每变动 1% 的金额敞口":s==="vega"?"波动率 1% 变化的金额敞口":s==="theta"?"时间推进的金额变化":"方向计符号合计"}</div>
        </div>`}).join("")}function it(){const t=c("pfTable");if(!t)return;const a=$?.rows||[];if(!a.length){t.innerHTML='<tbody><tr><td colspan="10"><div class="state">组合为空：点击「＋ 当前票」或「示例组合」开始</div></td></tr></tbody>';return}t.innerHTML=`
        <thead><tr>
            <th>头寸</th>
            <th>方向</th>
            <th class="num">名义 / 万元</th>
            <th class="num">存续 / 月</th>
            <th class="num">现价 / 期初</th>
            <th class="num">障碍距离</th>
            <th class="num">当前价 / 价值</th>
            <th class="num">浮动盈亏</th>
            <th class="num">Delta 敞口</th>
            <th></th>
        </tr></thead>
        <tbody>${a.map(({pos:s,row:n,error:l})=>{const e=parseInt(s.terms.tenor,10)||0;if(l)return`<tr>
                <td><div class="folio-name"><b>${s.name}</b><span>${s.code}</span></div></td>
                <td>${R(s)}</td>
                <td class="num"><input class="input table__input" data-pf-notional="${s.id}" type="number" step="100" min="1" value="${s.notionalWan}" /></td>
                <td class="num"><input class="input table__input" data-pf-elapsed="${s.id}" type="number" step="0.5" min="0" max="${e}" value="${s.elapsedMonths}" /></td>
                <td class="num" colspan="5"><span class="neg">${l}</span></td>
                <td><button class="btn btn--sm btn--quiet" data-pf-remove="${s.id}" title="移除">×</button></td>
            </tr>`;const d=n.kiDistance,v=n.koDistance,u=(n.price-1)*100,h=s.knockedIn?'<span class="badge badge--neg">已敲入</span>':"";return`<tr>
            <td><div class="folio-name"><b>${s.name} ${h}</b><span>${s.code} · 存续估值</span></div></td>
            <td>${R(s)}</td>
            <td class="num"><input class="input table__input" data-pf-notional="${s.id}" type="number" step="100" min="1" value="${s.notionalWan}" /></td>
            <td class="num"><input class="input table__input" data-pf-elapsed="${s.id}" type="number" step="0.5" min="0" max="${e}" value="${s.elapsedMonths}" /></td>
            <td class="num"><div>${s.spot.toFixed(2)}</div><div class="kpi__foot">${J(s).s0.toFixed(2)}</div></td>
            <td class="num"><div class="${d>=0?"pos":"neg"}">敲入 ${d>=0?"−":"+"}${Math.abs(d*100).toFixed(1)}%</div><div class="${v!==null&&v>=0?"pos":"neg"}">敲出 ${v===null?"—":`${v>=0?"+":""}${(v*100).toFixed(1)}%`}</div></td>
            <td class="num"><div>${V(n.price)}</div><div class="kpi__foot">${b(n.value)} 元</div></td>
            <td class="num ${S(n.pnl)}"><div>${b(n.pnl)}</div><div class="kpi__foot">${u>=0?"+":""}${u.toFixed(2)}%</div></td>
            <td class="num ${S(n.money.delta)}">${b(n.money.delta)}</td>
            <td>
                <div class="row" style="gap:2px;justify-content:flex-end">
                    <button class="btn btn--sm btn--quiet" data-pf-refresh="${s.id}" title="按最新快照刷新现价与波动率">刷新</button>
                    <button class="btn btn--sm btn--quiet" data-pf-remove="${s.id}" title="移除">×</button>
                </div>
            </td>
        </tr>`}).join("")}</tbody>`;const i=c("pfTableSub");i&&(i.textContent=a.length?`${a.length} 个头寸 · 按存续状态逐日重估`:"—")}function R(t){const a=t.direction??-1;return`<div class="side-toggle">
        <button data-pf-side="-1" data-id="${t.id}" aria-pressed="${a<0}" title="发行（空）">空</button>
        <button data-pf-side="1" data-id="${t.id}" aria-pressed="${a>0}" title="持有（多）">多</button>
    </div>`}function ot(){const t=c("pfExpo");if(!t)return;const a=F();if(!a.length){t.innerHTML='<div class="state">暂无头寸</div>';return}const i=new Map;let s=0;for(const e of a){const d=e.pos.code||"—";i.set(d,(i.get(d)||0)+e.row.notionalWan),s+=e.row.notionalWan}const n=[...i.entries()].sort((e,d)=>d[1]-e[1]),l=n[0][1]||1;t.innerHTML=n.map(([e,d])=>{const v=s>0?d/s*100:0;return`<div class="expo-row">
            <span>${y[e]?.name||e}<span class="muted"> ${e}</span></span>
            <span class="expo-bar"><span style="width:${(d/l*100).toFixed(1)}%"></span></span>
            <span class="expo-row__val">${d.toLocaleString()} 万 · ${v.toFixed(1)}%</span>
        </div>`}).join("")}function A(){const t=c("pfStressWrap");t&&(L?.dispose?.(),L=null,t.innerHTML=`<div class="state" style="padding:36px 12px">
        <div class="state__title">组合情景重估</div>
        <div class="kpi__foot">标的 ±10% × 波动率 ±5pp 共 15 个情景；以各头寸同一组随机数重算当前价值</div>
        <div class="kpi__foot">点击右上角「运行组合压测」后展示 ΔPV 矩阵</div>
    </div>`)}async function lt(){if(!$||!F().length){m("组合为空，先加入头寸","error");return}if(E)return;const t=c("pfStressBtn");t&&(t.disabled=!0,t.textContent="压测中…");const a=c("pfStressWrap");a&&(a.innerHTML='<div class="state">正在重估 15 个情景…</div>');try{const i=F().map(e=>e.core),s=U(),n=1024;p={...await X(i,s,{nPaths:n}),scenarios:s,nPaths:n},B(),I(),m("组合压力测试完成","ok")}catch(i){console.error(i),a&&(a.innerHTML=`<div class="state neg">组合压测失败：${i.message}</div>`)}finally{t&&(t.disabled=!1,t.textContent="运行组合压测")}}function B(){const t=c("pfStressWrap");if(!t||!p)return;const a=p.rows,i=a.reduce((o,f)=>f.deltaPv<o.deltaPv?f:o,a[0]),s=a.reduce((o,f)=>f.deltaPv>o.deltaPv?f:o,a[0]),n=a.filter(o=>o.deltaPv<0).length;t.innerHTML=`
        <div class="kpi-grid kpi-grid--divided" style="margin-bottom:10px">
            <div class="kpi"><div class="kpi__label">基准组合价值</div>
                <div class="kpi__value kpi__value--md">${b(p.baseValue)}<span class="kpi__unit">元</span></div>
                <div class="kpi__foot">${p.nPaths.toLocaleString()} 路径重估</div></div>
            <div class="kpi"><div class="kpi__label">最劣情景</div>
                <div class="kpi__value kpi__value--md neg">${b(i.deltaPv)}<span class="kpi__unit">元</span></div>
                <div class="kpi__foot">${i.label} · ${i.deltaPvBp.toFixed(0)}bp 名义</div></div>
            <div class="kpi"><div class="kpi__label">最优情景</div>
                <div class="kpi__value kpi__value--md pos">${b(s.deltaPv)}<span class="kpi__unit">元</span></div>
                <div class="kpi__foot">${s.label} · ${s.deltaPvBp.toFixed(0)}bp 名义</div></div>
            <div class="kpi"><div class="kpi__label">负向情景</div>
                <div class="kpi__value kpi__value--md">${n}/${a.length}</div>
                <div class="kpi__foot">ΔPV &lt; 0 占比 ${(n/a.length*100).toFixed(0)}%</div></div>
        </div>
        <div class="chart" style="height: 236px"><canvas id="pfCvStress"></canvas></div>
        <div class="kpi__foot" style="margin-top:8px">每格为组合 ΔPV（万元）；红=组合价值下降，绿=上升。同头寸跨情景共用同一组 Sobol 随机数。</div>`;const l=c("pfCvStress");if(!l)return;const e=[-.1,-.05,0,.05,.1],d=[-.05,0,.05],v=new Float32Array(d.length*e.length);let u=0;for(const o of a){const f=d.findIndex(r=>Math.abs(r-o.volShock)<1e-9),g=e.findIndex(r=>Math.abs(r-o.spotShock)<1e-9);if(f<0||g<0)continue;const k=o.deltaPv/1e4;v[f*e.length+g]=k,u=Math.max(u,Math.abs(k))}const h=u||1;L?.dispose?.(),L=tt(l,{grid:v,rows:d.length,cols:e.length,domain:[-h,h],colorMode:"diverging",colorbar:!1,xLabels:e.map(o=>`${o>0?"+":""}${(o*100).toFixed(0)}%`),yLabels:d.map(o=>`${o>0?"+":""}${(o*100).toFixed(0)}pp`),xTitle:"标的冲击",yTitle:"波动率冲击",cellText:o=>o.toFixed(1),format:o=>o.toFixed(1)+" 万元",valueLabel:"ΔPV",tipTitle:(o,f)=>`σ ${d[o]>0?"+":""}${(d[o]*100).toFixed(0)}pp × S ${e[f]>0?"+":""}${(e[f]*100).toFixed(0)}%`,padB:40})}export{ut as createView};
