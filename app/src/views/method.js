// method.js - 方法与验证：数据源、模型口径、v9 新增分析层、验证证据、已知限制
import { MARKET, MARKET_SNAPSHOT_DATE, RF_CURVE } from '../shell/store.js';
import { HIST_WINDOW } from '../data/hist-data.js';
import { fmtDate } from '../data/hist.js';
import verify from '../data/verify.json';

const pct = v => (v * 100).toFixed(4) + '%';

const TPL = `
<div class="workspace">
    <section class="span-12 panel">
        <div class="eyebrow">方法与验证 · V9</div>
        <h1 class="serif" style="font-size:var(--fs-h1);margin-top:6px">口径、数据与可复现性</h1>
        <p class="muted" style="margin-top:8px;max-width:840px">
            本页把计算口径、数据来源与验证证据摊开写。所有数值在浏览器内现场计算，不读取任何服务端结果；
            回归基线随源码固定，任何改动都要先过基线断言。v9 的算法层延续 v8 逐字口径，新增的存续期估值与组合聚合只做派生计算，不改动原定价路径。
        </p>
    </section>

    <section class="panel span-6">
        <div class="panel__head"><span class="panel__no">01</span><h2 class="panel__title">数据</h2></div>
        <div class="stack-3" style="font-size:var(--fs-sm)">
            <div><span class="muted">行情快照</span> · ${fmtDate(MARKET_SNAPSHOT_DATE)}（指数收盘、股息率、国债收益率曲线同一快照日）</div>
            <div><span class="muted">历史窗口</span> · ${fmtDate(HIST_WINDOW.start)} ~ ${fmtDate(HIST_WINDOW.end)}，含 2015 危机补段</div>
            <div class="table-wrap"><table class="table">
                <thead><tr><th>指数</th><th class="num">收盘</th><th class="num">252 日已实现波动</th><th class="num">股息率</th></tr></thead>
                <tbody>${Object.entries(MARKET).map(([code, m]) => `<tr>
                    <td class="table__rowlabel">${m.name}<span class="kpi__foot"> ${code}</span></td>
                    <td class="num">${m.price.toFixed(2)}</td>
                    <td class="num">${pct(m.vol)}</td>
                    <td class="num">${pct(m.div)}</td></tr>`).join('')}</tbody>
            </table></div>
            <div class="kpi__foot">指数收盘与股息率来自行情转载库日频快照；已实现波动率为近 252 个交易日对数收益年化，由快照序列自算，不取自第三方指标。</div>
        </div>
    </section>

    <section class="panel span-6">
        <div class="panel__head"><span class="panel__no">02</span><h2 class="panel__title">无风险利率</h2></div>
        <div class="stack-3" style="font-size:var(--fs-sm)">
            <div><span class="muted">曲线</span> · ${RF_CURVE.source} · ${fmtDate(RF_CURVE.date)}</div>
            <div class="table-wrap"><table class="table">
                <thead><tr><th>期限</th>${RF_CURVE.points.map(p => `<th class="num">${p[0]}Y</th>`).join('')}</tr></thead>
                <tbody><tr><td class="table__rowlabel">到期收益率</td>${RF_CURVE.points.map(p => `<td class="num">${(p[1] * 100).toFixed(4)}%</td>`).join('')}</tr></tbody>
            </table></div>
            <div>期限插值：相邻关键点线性，端点钳位。可选「固定口径 2%」用于与旧口径对齐的横向比较。</div>
            <div class="kpi__foot">存续监控与组合估值沿用当前参数单里的无风险利率 / 股息率，并允许在视图内改当前标的价与当前波动率。</div>
        </div>
    </section>

    <section class="panel span-12">
        <div class="panel__head"><span class="panel__no">03</span><h2 class="panel__title">模型与算法</h2></div>
        <div class="workspace" style="gap:24px">
            <div class="span-3 stack-2" style="font-size:var(--fs-sm)">
                <div class="eyebrow">路径</div>
                <div><b>GBM</b>：ln S<sub>t</sub> = ln S₀ + Σ[(r − q − ½σ²)Δt + σ√Δt·Z]</div>
                <div><b>CEV 偏斜</b>：σ(S) = σ<sub>ATM</sub>·S₀/S，上限 5σ<sub>ATM</sub></div>
                <div><b>Brownian Bridge</b>：先抽终点再条件插值，桥噪声取独立确定性流</div>
                <div><b>Merton 跳跃</b>：泊松强度 λ、对数跳幅 N(μ<sub>J</sub>, σ<sub>J</sub>²)，漂移含 −λκ 补偿</div>
            </div>
            <div class="span-3 stack-2" style="font-size:var(--fs-sm)">
                <div class="eyebrow">定价与风险</div>
                <div><b>Sobol 低差异序列</b>：756 维方向数，Gray 码增量 + Acklam 逆正态</div>
                <div><b>CRN 有限差分</b>：扰动重定价共用同一组随机数</div>
                <div><b>敲出/敲入</b>：锁定期后按月观察敲出（逐期可递减），敲入按日观察</div>
                <div><b>反推票息</b>：目标价二分 + CRN；<b>模型对比</b>：GBM / CEV / Merton 同路径数重算</div>
            </div>
            <div class="span-3 stack-2" style="font-size:var(--fs-sm)">
                <div class="eyebrow">新增分析层（v9 不改原口径）</div>
                <div><b>存续期估值</b>：以发行条款为锚，按已存续月数、当前标的价与当前波动率对剩余期限重模拟；票息按自发行日起的总月数计，贴现回估值日；支持已敲入手动标记</div>
                <div><b>存续 Greeks</b>：同一组收敛路径上做 CRN 有限差分，口径与主定价一致</div>
                <div><b>组合聚合</b>：逐头寸存续估值后按方向（空 / 多）加总希腊与价值；组合压力按标的 ±10% × 波动率 ±5pp 精算重估</div>
            </div>
            <div class="span-3 stack-2" style="font-size:var(--fs-sm)">
                <div class="eyebrow">对冲回测（账本口径）</div>
                <div>查表：价格 24 格 × 期限 24 格，4,096 路径，双线性插值取 Δ/Γ/Θ 与 PV</div>
                <div>负债腿<b>逐日盯市</b>入账，对冲腿按调仓频率成交并计成本</div>
                <div>归因恒等式：<b>账本盈亏 = Γ 归因 + Θ 归因 − 成本 + ε</b>，逐位闭合</div>
                <div>ε 为离散对冲与插值带来的未归因项，不做事后调平</div>
            </div>
        </div>
    </section>

    <section class="panel span-12">
        <div class="panel__head">
            <span class="panel__no">04</span>
            <h2 class="panel__title">验证证据</h2>
            <span class="panel__sub">${verify ? `最近一次全量回归 ${verify.generatedAt}` : '尚未生成'}</span>
        </div>
        <div class="kpi-grid kpi-grid--divided" id="verifyKpi"></div>
        <div class="table-wrap" style="margin-top:16px"><table class="table" id="verifyTable">
            <thead><tr><th>断言组</th><th class="num">条数</th><th>覆盖</th><th>结果</th></tr></thead>
            <tbody></tbody>
        </table></div>
    </section>

    <section class="panel span-12">
        <div class="panel__head"><span class="panel__no">05</span><h2 class="panel__title">已知限制</h2></div>
        <div class="stack-2" style="font-size:var(--fs-sm);max-width:960px">
            <div>· 快照数据不随盘中行情更新，页面显示的快照日即实际取数日；存续监控的「当前标的价 / 当前波动率」为手动输入，需自行与行情核对。</div>
            <div>· 存续期估值假设估值日前未敲出；若期间已敲入需勾选「期间已敲入」。未敲出路径的票息在敲出或到期支付，估值中按自发行日起的累计月份计息。</div>
            <div>· 存续期估值与组合希腊为单 Worker / 主线程 2,048–4,096 路径级别，精度低于主定价页可选路径数；组合压力默认 1,024 路径，结果按 nominal 级别比较 ΔPV 而非逐位复现。</div>
            <div>· 模型对比使用同一参数与 4,096 路径，各模型共用 Sobol 序列但路径生成规则不同；价差用于模型风险量级参考，不代表市场报价。</div>
            <div>· BB 与 CEV 互斥：方差缩减仅在常数波动率下成立；跳跃模型下 BB 自动关闭。</div>
            <div>· 回测 ε / 账本盈亏 在账本基数较小时会显著放大（分母效应），面板按 50% 阈值如实标注，不做粉饰。</div>
            <div>· 危机情景的波动率用区间实际已实现波动率替换，属历史情景重放，不是风险中性重估。</div>
            <div>· 缺口：日内对冲模式依赖随机子时段路径，不具备逐位可复现性，不纳入回归基线。</div>
        </div>
    </section>
</div>
`;

export function createView() {
    return {
        mount(el) {
            el.innerHTML = TPL;
            renderVerify();
        },
        async run() { },
        themeChanged() { },
        exportImage() { },
    };
}

function renderVerify() {
    const kpi = document.getElementById('verifyKpi');
    const tbody = document.querySelector('#verifyTable tbody');
    if (!kpi || !tbody) return;
    const v = verify || {};
    const groups = v.groups || [];
    const total = groups.reduce((a, g) => a + g.count, 0);
    const failed = groups.reduce((a, g) => a + (g.failed || 0), 0);
    kpi.innerHTML = `
        <div class="kpi"><div class="kpi__label">断言总数</div>
            <div class="kpi__value kpi__value--md">${total}</div>
            <div class="kpi__foot">${groups.length} 个断言组</div></div>
        <div class="kpi"><div class="kpi__label">通过</div>
            <div class="kpi__value kpi__value--md pos">${total - failed}</div>
            <div class="kpi__foot">失败 ${failed}</div></div>
        <div class="kpi"><div class="kpi__label">耗时</div>
            <div class="kpi__value kpi__value--md">${v.durationSec ? v.durationSec.toFixed(1) : '—'}<span class="kpi__unit">s</span></div>
            <div class="kpi__foot">Node 环境全量回归</div></div>
        <div class="kpi"><div class="kpi__label">基线条数</div>
            <div class="kpi__value kpi__value--md">${v.baselineCases ?? '—'}</div>
            <div class="kpi__foot">逐位断言（toFixed 口径）</div></div>`;
    tbody.innerHTML = groups.map(g => `<tr>
        <td class="table__rowlabel">${g.name}</td>
        <td class="num">${g.count}</td>
        <td>${g.covers}</td>
        <td class="${g.failed ? 'neg' : 'pos'}">${g.failed ? `失败 ${g.failed}` : '通过'}</td>
    </tr>`).join('') || '<tr><td colspan="4" class="muted">运行 <code>npm run verify</code> 生成</td></tr>';
}
