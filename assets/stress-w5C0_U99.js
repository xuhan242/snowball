const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./hist-DYx96J05.js","./index-DoswolX-.js"])))=>i.map(i=>d[i]);
import{_ as C,b as V,t as y,M as B,s as S}from"./index-DoswolX-.js";import{g as L}from"./paths-BrDlEZ1K.js";import{p as T}from"./pricing-Chhd8MHR.js";import{i as x,l as $,p as E,c as M}from"./canvas-BTZofWUS.js";import{c as H}from"./chart-CnUd7gjN.js";import{h as q}from"./heatmap-DFqhvwHf.js";import"./payoff-BhmyR10M.js";function N(s){return[-.2,-.1,-.05,0,.05,.1,.2].map(t=>({type:"vol",label:t===0?"基准":t>0?`+${(t*100).toFixed(0)}pp`:`${(t*100).toFixed(0)}pp`,shock:t,P_prime:{...s,vol:Math.max(s.vol+t,.01)}}))}function R(s){return[-.2,-.1,-.05,0,.05,.1,.2].map(t=>({type:"spot",label:t===0?"基准":t>0?`+${(t*100).toFixed(0)}%`:`${(t*100).toFixed(0)}%`,shock:t,P_prime:{...s,s0:s.s0*(1+t)}}))}async function A(s,i){const t=(async(o,n,c)=>{const{sliceHist:a}=await C(async()=>{const{sliceHist:r}=await import("./hist-DYx96J05.js").then(v=>v.h);return{sliceHist:r}},__vite__mapDeps([0,1]),import.meta.url);return a(o,n,c)}),e=[{name:"2015 股灾",code:"000905.SH",start:"2015-06-12",end:"2015-09-15"},{name:"2020 新冠",code:"000300.SH",start:"2020-02-20",end:"2020-04-30"},{name:"2024 量化风暴",code:"000852.SH",start:"2024-01-29",end:"2024-03-08"}],d=[];for(const o of e)try{const n=o.start.replace(/-/g,""),c=o.end.replace(/-/g,""),a=await t(o.code,n,c);if(!a||a.length<2)continue;const r=a.map(p=>p[1]);let v=0,b=0;for(let p=1;p<r.length;p++)if(r[p-1]>0){const m=Math.log(r[p]/r[p-1]);v+=m*m,b++}if(b===0)continue;const u=Math.sqrt(v/b*252);d.push({type:"crisis",label:o.name,crisisVol:u,P_prime:{...s,vol:u}})}catch{continue}return d}function G(s){const i=[-.1,-.05,0,.05,.1],t=[-.1,-.05,0,.05,.1],e=[];for(const d of i)for(const o of t)e.push({type:"matrix",volShock:d,spotJump:o,label:`vol${d*100>0?"+":""}${(d*100).toFixed(0)}pp × spot${o*100>0?"+":""}${(o*100).toFixed(0)}%`,P_prime:{...s,vol:Math.max(s.vol+d,.01),s0:s.s0*(1+o)}});return e}const l=s=>document.getElementById(s);let _=null,k=!1;const I=`
<div class="workspace">
    <section class="span-12 panel">
        <div class="panel__head">
            <span class="panel__no">S</span>
            <h2 class="panel__title">情景压力测试</h2>
            <span class="panel__sub">波动率、标的价格、组合矩阵与历史危机共 42 个情景，共用一组 Sobol 随机数</span>
        </div>
        <div class="row row--between" style="align-items:flex-end">
            <div class="row" style="align-items:flex-end;gap:20px">
                <div class="kpi">
                    <div class="kpi__label">基准理论价值</div>
                    <div class="kpi__value kpi__value--md" id="stressBase">—</div>
                </div>
                <div class="kpi__foot" id="stressBaseFoot" style="padding-bottom:5px">同参数同随机数</div>
            </div>
            <div class="row" style="gap:8px">
                <span class="badge badge--quiet" id="stressState">待计算</span>
                <button class="btn btn--primary" id="stressRunBtn">运行压力测试</button>
            </div>
        </div>
        <div class="progress" id="stressProgress" style="display:none;margin-top:12px">
            <div class="progress__head"><span id="stressStage">准备中</span><span id="stressPct">0%</span></div>
            <div class="progress__track"><div class="progress__fill progress__fill--accent" id="stressFill"></div></div>
        </div>
    </section>

    <section class="span-12 panel" id="stressKpi"></section>

    <section class="panel span-7">
        <div class="panel__head">
            <span class="panel__no">01</span>
            <h2 class="panel__title">阶梯冲击</h2>
            <span class="panel__sub">波动率 ±20pp 与标的价格 ±20% 的理论价值变化</span>
            <div class="panel__tools"><button class="btn btn--sm btn--quiet" data-st-export="tornado">PNG</button></div>
        </div>
        <div class="chart" style="height:280px"><canvas id="stCvTornado"></canvas></div>
    </section>

    <section class="panel span-5">
        <div class="panel__head">
            <span class="panel__no">02</span>
            <h2 class="panel__title">5×5 组合矩阵</h2>
            <span class="panel__sub">波动率 × 标的价格；绿=ΔPV 上行，红=下行（bp）</span>
            <div class="panel__tools"><button class="btn btn--sm btn--quiet" data-st-export="matrix">PNG</button></div>
        </div>
        <div class="chart" style="height:280px"><canvas id="stCvMatrix"></canvas></div>
    </section>

    <section class="panel span-12" id="stTablePanel" hidden>
        <div class="panel__head">
            <span class="panel__no">03</span>
            <h2 class="panel__title">情景明细</h2>
            <span class="panel__sub">ΔPV 为相对基准的变化；负值代表负债端现值下降</span>
        </div>
        <div class="workspace" style="gap:24px">
            <div class="span-4" id="stVolTable"></div>
            <div class="span-4" id="stSpotTable"></div>
            <div class="span-4" id="stCrisisTable"></div>
        </div>
    </section>
</div>
<div class="state" id="stressEmpty" style="display:none"></div>
`;function Y(){return{mount(s){s.innerHTML=I,l("stressRunBtn")?.addEventListener("click",()=>F(V())),document.querySelectorAll("#view-stress [data-st-export]").forEach(i=>{i.addEventListener("click",()=>{const t=i.dataset.stExport==="matrix"?"stCvMatrix":"stCvTornado";l(t)&&_&&M(l(t),`snowball-stress-${i.dataset.stExport}`)})})},async enter(){_||f("待计算","quiet")},async run(s,i){await F(s,i)},themeChanged(){_&&P(_)},exportImage(){_&&l("stCvTornado")&&M(l("stCvTornado"),"snowball-stress")},paramsChanged(){_&&f("参数已变更，需重跑","warn")}}}function f(s,i){const t=l("stressState");t&&(t.textContent=s,t.className="badge "+(i==="ok"?"badge--pos":i==="warn"?"badge--warn":"badge--quiet"))}function w(s,i){const t=l("stressProgress");t&&(t.style.display=""),l("stressStage")&&(l("stressStage").textContent=s),l("stressPct")&&(l("stressPct").textContent=Math.round(i)+"%"),l("stressFill")&&(l("stressFill").style.width=Math.max(1,i)+"%")}async function F(s,i={}){if(k)return;if(!s){y("参数不可用，请先在「定价分析」里运行一次","error");return}k=!0;const t=l("stressRunBtn");t&&(t.disabled=!0,t.textContent="计算中…"),f("计算中","quiet");try{const e=L(s.nPaths,s.nSteps),d=N(s),o=R(s),n=G(s),c=await A(s),a=[...d,...o,...n,...c],r=()=>i.isStale?.();w("基准定价",2);const v=T(s,e),b=[];for(let p=0;p<a.length;p++){const m=a[p];if(b.push(T(m.P_prime,e)),p%2===0&&(w(`情景 ${p+1}/${a.length}`,4+92*(p+1)/a.length),await new Promise(h=>setTimeout(h,0))),r())return}const u=(p,m)=>p.map((h,g)=>({label:h.label,pv:b[m+g],dpv:b[m+g]-v,dpvBp:(b[m+g]-v)*1e4,dpvMoney:(b[m+g]-v)*s.notional*1e4,shock:h.shock!==void 0?h.shock:h.volShock??0,crisisVol:h.crisisVol}));_={P:s,basePv:v,vol:u(d,0),spot:u(o,d.length),matrix:u(n,d.length+o.length),crisis:u(c,d.length+o.length+n.length)},w("完成",100),J(_),f("已计算","ok"),i.isStale||y("压力测试完成","ok")}catch(e){console.error(e),y("压力测试失败："+e.message,"error"),f("失败","warn")}finally{k=!1,setTimeout(()=>{const e=l("stressProgress");e&&(e.style.display="none")},800),t&&(t.disabled=!1,t.textContent="运行压力测试")}}function J(s){const i=s.P,t=B[S.code]?.name||S.code;l("stressBase")&&(l("stressBase").textContent=x(s.basePv)),l("stressBaseFoot")&&(l("stressBaseFoot").textContent=`${t} · 期限 ${i.tenorMonths} 月 · 波动率 ${(i.vol*100).toFixed(1)}% · 敲入 ${(i.kiPct*100).toFixed(0)}% · ${i.nPaths.toLocaleString()} 路径 CRN`);const e=[...s.vol,...s.spot,...s.matrix,...s.crisis],d=e.reduce((a,r)=>r.dpv<a.dpv?r:a,e[0]),o=e.reduce((a,r)=>r.dpv>a.dpv?r:a,e[0]);i.notional*1e4;const n=e.filter(a=>a.dpv<0).length;l("stressKpi").innerHTML=`<div class="kpi-grid kpi-grid--divided">
        <div class="kpi"><div class="kpi__label">最劣情景</div>
            <div class="kpi__value kpi__value--md neg">${x(d.pv)}</div>
            <div class="kpi__foot">${d.label} · ΔPV ${d.dpvBp.toFixed(0)}bp · ${$(d.dpvMoney)} 元</div></div>
        <div class="kpi"><div class="kpi__label">最优情景</div>
            <div class="kpi__value kpi__value--md pos">${x(o.pv)}</div>
            <div class="kpi__foot">${o.label} · ΔPV +${o.dpvBp.toFixed(0)}bp · ${$(o.dpvMoney)} 元</div></div>
        <div class="kpi"><div class="kpi__label">情景数</div>
            <div class="kpi__value kpi__value--md">${e.length}</div>
            <div class="kpi__foot">波动 ${s.vol.length} · 跳跃 ${s.spot.length} · 矩阵 ${s.matrix.length} · 危机 ${s.crisis.length}</div></div>
        <div class="kpi"><div class="kpi__label">负向情景</div>
            <div class="kpi__value kpi__value--md">${n}/${e.length}</div>
            <div class="kpi__foot">ΔPV &lt; 0 的占比 ${(n/e.length*100).toFixed(0)}%</div></div>
        <div class="kpi"><div class="kpi__label">最劣折算金额</div>
            <div class="kpi__value kpi__value--md">${$(d.dpvMoney)}</div>
            <div class="kpi__foot">按 ${i.notional.toLocaleString()} 万元名义</div></div>
    </div>`,P(s),W(s);const c=l("stTablePanel");c&&(c.hidden=!1)}function P(s){K(s),O(s)}function K(s){const i=l("stCvTornado");if(!i)return;const t=E(),e=[...s.vol.map(n=>({...n,kind:"vol"})),...s.spot.map(n=>({...n,kind:"spot"}))],d=e.map((n,c)=>[c,n.dpvBp]),o=e.map(n=>n.kind==="vol"?`σ ${n.label}`:`S ${n.label}`);H(i,{pad:{l:56,r:60,t:14,b:46},x:{domain:[-.5,e.length-.5],ticks:e.map((n,c)=>c),format:n=>o[Math.round(n)]||""},y:{format:n=>n.toFixed(0)+"bp",includeZero:!0,pad:!0},legend:"none",series:[{type:"bar",data:d,barWidth:12,colorOf:n=>n<0?t.neg:t.pos,format:n=>n.toFixed(0)+"bp",color:t.accent}],annotations:[{type:"hline",value:0,label:"",color:t.text}],tooltip:{title:n=>{const c=e[Math.round(n)];return c?`${c.kind==="vol"?"波动率":"标的价格"} ${c.label}`:""}}}),i.setAttribute("aria-label","阶梯冲击 ΔPV")}function O(s){const i=l("stCvMatrix");if(!i)return;const t=5,e=5,d=new Float32Array(t*e);let o=0;for(let a=0;a<s.matrix.length;a++){const r=Math.floor(a/5),v=a%5;d[r*5+v]=s.matrix[a].dpvBp,o=Math.max(o,Math.abs(s.matrix[a].dpvBp))}const n=[-10,-5,0,5,10],c=[-10,-5,0,5,10];q(i,{grid:d,rows:t,cols:e,domain:[-o,o],colorMode:"diverging",colorbar:!1,xLabels:c.map(a=>`${a>0?"+":""}${a}%`),yLabels:n.map(a=>`${a>0?"+":""}${a}pp`),xTitle:"标的价格冲击",yTitle:"波动率冲击",cellText:a=>a.toFixed(0),format:a=>a.toFixed(0)+"bp",valueLabel:"ΔPV",tipTitle:(a,r)=>`σ ${n[a]>0?"+":""}${n[a]}pp × S ${c[r]>0?"+":""}${c[r]}%`,padB:40})}function W(s){const i=(e,d)=>`<tr>
        <td class="table__rowlabel">${e.label}${d||""}</td>
        <td class="num">${x(e.pv)}</td>
        <td class="num ${e.dpvBp<0?"neg":"pos"}">${e.dpvBp>0?"+":""}${e.dpvBp.toFixed(0)}bp</td>
        <td class="num">${$(e.dpvMoney)}</td>
    </tr>`,t='<thead><tr><th>情景</th><th class="num">PV</th><th class="num">ΔPV</th><th class="num">金额</th></tr></thead>';l("stVolTable")&&(l("stVolTable").innerHTML=`<div class="eyebrow" style="margin-bottom:6px">波动率冲击</div>
            <div class="table-wrap"><table class="table">${t}<tbody>
            ${s.vol.map(e=>i(e)).join("")}</tbody></table></div>`),l("stSpotTable")&&(l("stSpotTable").innerHTML=`<div class="eyebrow" style="margin-bottom:6px">标的价格跳跃</div>
            <div class="table-wrap"><table class="table">${t}<tbody>
            ${s.spot.map(e=>i(e)).join("")}</tbody></table></div>`),l("stCrisisTable")&&(l("stCrisisTable").innerHTML=`<div class="eyebrow" style="margin-bottom:6px">历史危机（实际波动率）</div>
            <div class="table-wrap"><table class="table">${t}<tbody>
            ${s.crisis.length?s.crisis.map(e=>i(e,e.crisisVol?`<span class="kpi__foot"> · σ ${(e.crisisVol*100).toFixed(1)}%</span>`:"")).join(""):'<tr><td colspan="3" class="muted">数据窗口未覆盖危机区间</td></tr>'}
            </tbody></table></div>`)}export{Y as createView};
