import{R as d,M as b,a as _}from"./index-B0I0KzDb.js";import{f as l,H as p}from"./hist-DQG5bIW6.js";const m="2026-12-14 14:57:23",u=893.7,f=739,h=[{name:"backtest.test.mjs",file:"unit\\backtest.test.mjs",count:4,failed:0,covers:"回测引擎与滚动波动率"},{name:"coupon.test.mjs",file:"unit\\coupon.test.mjs",count:2,failed:0,covers:"票息阶梯与到期结算"},{name:"form-contract.test.mjs",file:"unit\\form-contract.test.mjs",count:5,failed:0,covers:"参数校验分支与利率曲线插值"},{name:"payoff.test.mjs",file:"unit\\payoff.test.mjs",count:5,failed:0,covers:"障碍判定、敲出/敲入时点、贴现"},{name:"pool.test.mjs",file:"unit\\pool.test.mjs",count:4,failed:0,covers:"分片合并与主线程降级一致性"},{name:"sobol.test.mjs",file:"unit\\sobol.test.mjs",count:5,failed:0,covers:"方向数表、Gray 码、逆正态"},{name:"stress.test.mjs",file:"unit\\stress.test.mjs",count:4,failed:0,covers:"情景构建与 CRN 一致性"},{name:"independent.test.mjs",file:"independent\\independent.test.mjs",count:4,failed:0,covers:"Black-Scholes 闭式解、CRR 二叉树、Sobol 均匀性、插值误差"},{name:"baseline.test.mjs",file:"baseline.test.mjs",count:15,failed:0,covers:"定价 / Greeks / 曲面 / 查表 / 回测 / 压测逐位回归"}],c={generatedAt:m,durationSec:u,baselineCases:f,groups:h},r=s=>(s*100).toFixed(4)+"%",k=`
<div class="workspace">
    <section class="span-12" style="border-top:1px solid var(--rule-strong);padding-top:var(--sp-5);margin-top:var(--sp-2)">
        <div class="eyebrow">方法与验证</div>
        <h1 class="serif" style="font-size:var(--fs-h1);margin-top:6px">口径、数据与可复现性</h1>
        <p class="muted" style="margin-top:8px;max-width:760px">
            本页把计算口径、数据来源与验证证据摊开写。所有数值在浏览器内现场计算，不读取任何服务端结果；
            回归基线随源码固定，任何改动都要先过基线断言。
        </p>
    </section>

    <section class="panel span-6">
        <div class="panel__head"><span class="panel__no">01</span><h2 class="panel__title">数据</h2></div>
        <div class="stack-3" style="font-size:var(--fs-sm)">
            <div><span class="muted">行情快照</span> · ${l(_)}（指数收盘、股息率、国债收益率曲线同一快照日）</div>
            <div><span class="muted">历史窗口</span> · ${l(p.start)} ~ ${l(p.end)}，含 2015 危机补段</div>
            <div><span class="muted">标的池</span></div>
            <div class="table-wrap"><table class="table">
                <thead><tr><th>指数</th><th class="num">收盘</th><th class="num">252 日已实现波动</th><th class="num">股息率</th></tr></thead>
                <tbody>${Object.entries(b).map(([s,e])=>`<tr>
                    <td class="table__rowlabel">${e.name}<span class="kpi__foot"> ${s}</span></td>
                    <td class="num">${e.price.toFixed(2)}</td>
                    <td class="num">${r(e.vol)}</td>
                    <td class="num">${r(e.div)}</td></tr>`).join("")}</tbody>
            </table></div>
            <div class="note note--quiet">指数收盘与股息率来自行情转载库日频快照；已实现波动率为近 252 个交易日对数收益年化，由快照序列自算，不取自第三方指标。</div>
        </div>
    </section>

    <section class="panel span-6">
        <div class="panel__head"><span class="panel__no">02</span><h2 class="panel__title">无风险利率</h2></div>
        <div class="stack-3" style="font-size:var(--fs-sm)">
            <div><span class="muted">曲线</span> · ${d.source} · ${l(d.date)}</div>
            <div class="table-wrap"><table class="table">
                <thead><tr><th>期限</th>${d.points.map(s=>`<th class="num">${s[0]}Y</th>`).join("")}</tr></thead>
                <tbody><tr><td class="table__rowlabel">到期收益率</td>${d.points.map(s=>`<td class="num">${(s[1]*100).toFixed(4)}%</td>`).join("")}</tr></tbody>
            </table></div>
            <div>期限插值：相邻关键点线性，端点钳位。可选「固定口径 2%」用于与旧口径对齐的横向比较。</div>
        </div>
    </section>

    <section class="panel span-12">
        <div class="panel__head"><span class="panel__no">03</span><h2 class="panel__title">模型与算法</h2></div>
        <div class="workspace" style="gap:24px">
            <div class="span-4 stack-2" style="font-size:var(--fs-sm)">
                <div class="eyebrow">路径</div>
                <div><b>GBM</b>：ln S<sub>t</sub> = ln S₀ + Σ[(r − q − ½σ²)Δt + σ√Δt·Z]</div>
                <div><b>CEV 偏斜</b>：σ(S) = σ<sub>ATM</sub>·S₀/S，上限 5σ<sub>ATM</sub>，价格下行时波动放大</div>
                <div><b>Brownian Bridge</b>：先抽终点再条件插值，方差核 t(1−t)；桥噪声取独立确定性流</div>
                <div><b>Merton 跳跃</b>：泊松强度 λ、对数跳幅 N(μ<sub>J</sub>, σ<sub>J</sub>²)，漂移含 −λκ 补偿</div>
            </div>
            <div class="span-4 stack-2" style="font-size:var(--fs-sm)">
                <div class="eyebrow">定价与风险</div>
                <div><b>Sobol 低差异序列</b>：756 维方向数，Gray 码增量 + Acklam 逆正态</div>
                <div><b>CRN 有限差分</b>：扰动重定价共用同一组随机数，消除 MC 噪声对 Greeks 的干扰</div>
                <div><b>敲出/敲入</b>：锁定期后按月观测敲出（逐期可递减），敲入按日观测</div>
                <div><b>反推票息</b>：目标价二分 + CRN，保证单调与可复现</div>
            </div>
            <div class="span-4 stack-2" style="font-size:var(--fs-sm)">
                <div class="eyebrow">对冲回测（账本口径）</div>
                <div>查表：价格 24 格 × 期限 24 格，4096 路径，双线性插值取 Δ/Γ/Θ 与 PV</div>
                <div>负债腿<b>逐日盯市</b>入账，对冲腿按调仓频率成交并计成本</div>
                <div>归因恒等式：<b>账本盈亏 = Γ 归因 + Θ 归因 − 成本 + ε</b>，逐位闭合</div>
                <div>ε 为离散对冲与插值带来的未归因项，不做事后调平</div>
            </div>
        </div>
    </section>

    <section class="panel span-12">
        <div class="panel__head"><span class="panel__no">04</span><h2 class="panel__title">验证证据</h2>
            <span class="panel__sub">${c?`最近一次全量回归 ${c.generatedAt}`:"尚未生成"}</span>
        </div>
        <div class="kpi-grid kpi-grid--divided" id="verifyKpi"></div>
        <div class="table-wrap" style="margin-top:16px"><table class="table" id="verifyTable">
            <thead><tr><th>断言组</th><th class="num">条数</th><th>覆盖</th><th>结果</th></tr></thead>
            <tbody></tbody>
        </table></div>
    </section>

    <section class="panel span-12">
        <div class="panel__head"><span class="panel__no">05</span><h2 class="panel__title">已知限制</h2></div>
        <div class="stack-2" style="font-size:var(--fs-sm);max-width:900px">
            <div>· 快照数据不随盘中行情更新，页面显示的快照日即实际取数日。</div>
            <div>· BB 与 CEV 互斥：方差缩减仅在常数波动率下成立；跳跃模型下 BB 自动关闭。</div>
            <div>· 回测 ε/账本盈亏 在账本基数较小时会显著放大（分母效应），面板按 50% 阈值标注，不做粉饰。</div>
            <div>· 危机情景的波动率用区间实际已实现波动率替换，属历史情景重放，不是风险中性重估。</div>
            <div>· 缺口：日内对冲模式依赖随机子时段路径，不具备逐位可复现性，不纳入回归基线。</div>
        </div>
    </section>
</div>
`;function w(){return{mount(s){s.innerHTML=k,y()},async run(){},themeChanged(){},exportImage(){}}}function y(){const s=document.getElementById("verifyKpi"),e=document.querySelector("#verifyTable tbody");if(!s||!e)return;const a=c||{},i=a.groups||[],o=i.reduce((t,n)=>t+n.count,0),v=i.reduce((t,n)=>t+(n.failed||0),0);s.innerHTML=`
        <div class="kpi"><div class="kpi__label">断言总数</div>
            <div class="kpi__value kpi__value--md">${o}</div>
            <div class="kpi__foot">${i.length} 个断言组</div></div>
        <div class="kpi"><div class="kpi__label">通过</div>
            <div class="kpi__value kpi__value--md pos">${o-v}</div>
            <div class="kpi__foot">失败 ${v}</div></div>
        <div class="kpi"><div class="kpi__label">耗时</div>
            <div class="kpi__value kpi__value--md">${a.durationSec?a.durationSec.toFixed(1):"—"}<span class="kpi__unit">s</span></div>
            <div class="kpi__foot">Node 环境全量回归</div></div>
        <div class="kpi"><div class="kpi__label">基线条数</div>
            <div class="kpi__value kpi__value--md">${a.baselineCases??"—"}</div>
            <div class="kpi__foot">逐位断言（toFixed 口径）</div></div>`,e.innerHTML=i.map(t=>`<tr>
        <td class="table__rowlabel">${t.name}</td>
        <td class="num">${t.count}</td>
        <td>${t.covers}</td>
        <td class="${t.failed?"neg":"pos"}">${t.failed?`失败 ${t.failed}`:"通过"}</td>
    </tr>`).join("")||'<tr><td colspan="4" class="muted">运行 <code>npm run verify</code> 生成</td></tr>'}export{w as createView};
