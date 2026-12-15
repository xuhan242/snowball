// pricing.js - 定价分析：收益统计 / 模型对比 / 路径带与密度 / 敲出演化 / PV 分布 / Greeks / 曲面 / 敏感度
import { state, MARKET } from '../shell/store.js';
import { getPool } from '../workers/pool.js';
import { generateNormals } from '../core/sobol.js';
import { findCouponForPrice } from '../core/pricing.js';
import { computeVegaBuckets } from '../core/greeks.js';
import { expectedLife, koHistogram, payoffStats, modelLabel } from '../core/analytics.js';
import { fmtVal, fmtPct, fmtMoney, greeksToMoney, signCls } from '../core/format.js';
import { koEvolution, pvDistribution, pathDensity, pathBand, koMonthly, couponAccrual } from '../charts/data.js';
import { chart } from '../charts/chart.js';
import { heatmap } from '../charts/heatmap.js';
import { surface3d } from '../charts/surface3d.js';
import { exportPNG, exportCSV, palette } from '../charts/canvas.js';
import { toast } from '../ui/toast.js';

const $ = id => document.getElementById(id);

let last = null;      // { P, mc, greeks, dt, stats, life, hist }
let modelCmp = null;
let surface = null;   // { data, priceGrid, tenorGrid }
let surfaceMode = '3d';
let surfaceGreek = 'delta';
let surfaceRunning = false;
let charts = {};

const GREEKS = [
    { key: 'delta', label: 'Delta', note: '标的变动 1% 的金额敞口' },
    { key: 'gamma', label: 'Gamma', note: 'Delta 对标的变动的敏感度' },
    { key: 'vega', label: 'Vega', note: '波动率 1% 变化的敞口' },
    { key: 'theta', label: 'Theta', note: '时间衰减（每交易日）' },
    { key: 'rho', label: 'Rho', note: '利率变化的敞口' },
    { key: 'rhoQ', label: 'Rho(Q)', note: '股息率变化的敞口' },
];

const TPL = `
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
`;

// ====== 视图装配 ======
export function createView(ctx) {
    void ctx;
    return {
        mount(el) {
            el.innerHTML = TPL;
            charts = {};
            wire();
        },
        async run(P, opts) {
            const stale = () => opts?.isStale?.();
            setBusy(true);
            try {
                const mp = $('modelPanel');
                if (state.mode === 'reverse') {
                    if (mp) mp.hidden = true;
                    await runReverse(P, stale);
                } else {
                    if (mp) mp.hidden = false;
                    await runPricing(P, stale);
                }
            } finally {
                if (!stale()) setBusy(false);
            }
        },
        themeChanged() {
            if (!last) return;
            drawAll();
            if (surface) void renderSurface();
        },
        exportImage() {
            const cv = document.querySelector('#view-pricing canvas:not([hidden])');
            if (cv) exportPNG(cv, 'snowball-pricing');
            else toast('当前没有可导出的图表', 'error');
        },
        paramsChanged() { },
    };
}

function setBusy(busy) {
    const btn = $('runBtn');
    if (btn) {
        btn.disabled = busy;
        btn.textContent = busy ? '计算中…' : '运行';
    }
}

// ====== 定价主流程 ======
async function runPricing(P, stale) {
    const pool = getPool();
    const normals = generateNormals(P.nPaths, P.nSteps);
    const t0 = performance.now();
    const mc = await pool.runPricing(P, normals, true);
    if (stale()) return;
    const g6 = await pool.runGreeks(P, normals);
    if (stale()) return;
    const buckets = computeVegaBuckets(P, normals);
    const greeks = { ...g6, vegaKI: buckets.vegaKI, vegaKO: buckets.vegaKO };
    const dt = performance.now() - t0;

    const stats = payoffStats(mc, P);
    const life = expectedLife(mc, P);
    const hist = koHistogram(mc, P);

    last = { P, mc, greeks, dt, stats, life, hist };
    modelCmp = null;
    surface = null;
    if ($('surfaceSub')) $('surfaceSub').textContent = '价格 × 剩余期限；按需构建，约 30–60 秒';
    if ($('surfaceBuildBtn')) $('surfaceBuildBtn').textContent = '构建曲面';
    renderHero(P, mc, greeks, dt, stats, life, hist, null);
    renderGreekCards(P, greeks);
    drawAll();
    const foot = $('footExec');
    if (foot) foot.textContent = `执行模式 ${pool.lastMode === 'workers' ? `${pool.size} worker 并行` : '主线程'}`;
    runModelCompare(P, stale).then(() => {
        if (!stale()) return computeSensitivity(P, stale);
    });
}



async function runReverse(P, stale) {
    const t0 = performance.now();
    const res = await findCouponForPrice(state.targetPrice ?? 1, P);
    if (stale()) return;
    const dt = performance.now() - t0;
    renderReverse(P, res, dt);
    toast(`反推票息 ${(res.coupon * 100).toFixed(2)}%，验证误差 ${(Math.abs(res.verifyPrice - state.targetPrice) / state.targetPrice * 100).toFixed(3)}%`, 'ok', 4200);
}

// ====== 首屏 hero ======
function renderHero(P, mc, greeks, dt, stats, life, hist, cmp) {
    const hero = $('pricingHero');
    if (!hero) return;
    const name = MARKET[state.code]?.name || state.code;
    const ref = P.strikeRef || P.s0;
    const kiPrice = ref * P.kiPct;
    const koPrice = ref * (P.koMode === 'descending' ? P.koStartPct : P.koPct);
    const ci = 1.96 * mc.priceSE;
    const N = P.notional * 10000;
    const deltaMoney = greeks.delta * 0.01 * P.s0 * N;
    const couponAnnual = P.couponTiered
        ? `${(P.couponEarly * 100).toFixed(1)}→${(P.couponLate * 100).toFixed(1)}`
        : (P.couponRate * 100).toFixed(2);
    const premium = (mc.price - 1) * 100;
    const model = modelLabel(P);
    const koLabel = P.koMode === 'descending' ? `起始 ${(P.koStartPct * 100).toFixed(0)}%` : `${(P.koPct * 100).toFixed(0)}%`;

    let peak = { month: 0, prob: 0 };
    for (const h of hist) if (h.prob > peak.prob) peak = h;

    const briefHtml = (modelInfo) => `
        <div class="brief-item">
            <span class="brief-item__k">期限结构</span>
            <span class="brief-item__v">期望存续 <b>${life.months.toFixed(1)}</b> 个月${peak.prob > 0 ? `，最可能第 <b>${peak.month}</b> 月敲出（<b>${(peak.prob * 100).toFixed(1)}%</b>）` : ''}</span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">亏损尾部</span>
            <span class="brief-item__v">亏损概率 <b>${(stats.lossProb * 100).toFixed(1)}%</b>；亏损情景平均亏 <b>${(stats.avgLoss * 100).toFixed(1)}%</b>，最大 <b>${(stats.maxLoss * 100).toFixed(1)}%</b></span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">退出毛收益</span>
            <span class="brief-item__v">期望 <b>${fmtVal(stats.expectedGross)}</b>（面值 1）· 模型 <b>${model}</b></span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">模型价差</span>
            <span class="brief-item__v">${modelInfo || '计算中…'}</span>
        </div>`;

    const modelInfo = cmp ? (() => {
        const pvs = cmp.map(x => x.pv);
        const lo = Math.min(...pvs), hi = Math.max(...pvs);
        return `GBM / CEV / Merton 极差 <b>${((hi - lo) * 10000).toFixed(0)}</b> bp`;
    })() : null;

    hero.className = 'span-12 hero-card';
    hero.innerHTML = `
    <div class="hero-card__top">
        <div class="hero-card__main">
            <div class="eyebrow">定价分析 · ${name} · ${P.tenorMonths} 月期 · 敲入 ${(P.kiPct * 100).toFixed(0)}% / 敲出 ${koLabel}</div>
            <div class="hero-value-row">
                <span class="hero-value-label">理论价值</span>
                <span class="hero-value num">${fmtVal(mc.price)}</span>
                <span class="hero-chip">相对面值 ${premium >= 0 ? '+' : ''}${premium.toFixed(2)}%</span>
            </div>
            <div class="hero-meta">
                ${P.nPaths.toLocaleString()} 路径 · ${model}${P.useBB && !P.useJump && !P.useLocalVol ? ' + BB' : ''} ·
                标准误 ${mc.priceSE.toFixed(4)} · 95% 区间 [${(mc.price - ci).toFixed(4)}, ${(mc.price + ci).toFixed(4)}] ·
                单次计算 ${(dt / 1000).toFixed(2)}s
            </div>
        </div>
        <div class="hero-card__terms">
            <div class="terms-grid">
                <div><span>敲出价</span><b class="num">${koPrice.toFixed(2)}</b><em>${(koPrice / ref * 100).toFixed(0)}% × 期初</em></div>
                <div><span>敲入价</span><b class="num">${kiPrice.toFixed(2)}</b><em>${(P.kiPct * 100).toFixed(0)}% × 期初</em></div>
                <div><span>年化票息</span><b class="num">${couponAnnual}%</b><em>${P.couponTiered ? '分段票息' : '固定票息'}${P.couponDiv > 0 && P.couponDiv !== P.couponRate ? ` · 红利 ${(P.couponDiv * 100).toFixed(2)}%` : ''}</em></div>
                <div><span>锁定期 / 名义</span><b class="num">${P.lockoutMonths} 月 / ${P.notional.toLocaleString()} 万</b><em>${P.koMode === 'descending' ? `逐期递减 ${(P.koStepPct * 100).toFixed(2)}%` : '固定敲出'}</em></div>
            </div>
        </div>
    </div>
    <div class="kpi-grid kpi-grid--divided hero-kpis">
        <div class="kpi">
            <div class="kpi__label">敲出概率</div>
            <div class="kpi__value" style="color:var(--hero-pos)">${fmtPct(mc.koProb)}</div>
            <div class="kpi__foot">提前终止，按票息结算</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">敲入概率</div>
            <div class="kpi__value" style="color:var(--hero-neg)">${fmtPct(mc.kiProb)}</div>
            <div class="kpi__foot">敲入且未敲出</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">亏损概率</div>
            <div class="kpi__value">${fmtPct(mc.kiLossProb)}</div>
            <div class="kpi__foot">敲入且到期价低于期初</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">存续至到期</div>
            <div class="kpi__value">${fmtPct(mc.surviveProb)}</div>
            <div class="kpi__foot">到期未敲入、未敲出</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">期望存续期</div>
            <div class="kpi__value">${life.months.toFixed(1)}<span class="kpi__unit">月</span></div>
            <div class="kpi__foot">按敲出时点与到期加权</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">Delta 敞口</div>
            <div class="kpi__value ${signCls(deltaMoney)}">${fmtMoney(deltaMoney)}<span class="kpi__unit">元</span></div>
            <div class="kpi__foot">标的每变动 1% 的金额</div>
        </div>
    </div>
    <div class="insight-strip" id="pricingBrief">${briefHtml(modelInfo)}</div>`;
}

function updateBrief() {
    const box = $('pricingBrief');
    if (!box || !last) return;
    const { P, mc, greeks, dt, stats, life, hist } = last;
    void P; void mc; void greeks; void dt;
    // 复用 renderHero 的 brief 结构，仅重绘底部条带
    const peak = hist.reduce((a, b) => (b.prob > a.prob ? b : a), { month: 0, prob: 0 });
    let modelInfo = '计算中…';
    if (modelCmp) {
        const pvs = modelCmp.map(x => x.pv);
        const lo = Math.min(...pvs), hi = Math.max(...pvs);
        modelInfo = `GBM / CEV / Merton 极差 <b>${((hi - lo) * 10000).toFixed(0)}</b> bp`;
    }
    box.innerHTML = `
        <div class="brief-item">
            <span class="brief-item__k">期限结构</span>
            <span class="brief-item__v">期望存续 <b>${life.months.toFixed(1)}</b> 个月${peak.prob > 0 ? `，最可能第 <b>${peak.month}</b> 月敲出（<b>${(peak.prob * 100).toFixed(1)}%</b>）` : ''}</span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">亏损尾部</span>
            <span class="brief-item__v">亏损概率 <b>${(stats.lossProb * 100).toFixed(1)}%</b>；亏损情景平均亏 <b>${(stats.avgLoss * 100).toFixed(1)}%</b>，最大 <b>${(stats.maxLoss * 100).toFixed(1)}%</b></span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">退出毛收益</span>
            <span class="brief-item__v">期望 <b>${fmtVal(stats.expectedGross)}</b>（面值 1）· 模型 <b>${modelLabel(last.P)}</b></span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">模型价差</span>
            <span class="brief-item__v">${modelInfo}</span>
        </div>`;
}

// ====== 模型风险对比 ======
async function runModelCompare(P, stale) {
    const host = $('modelGrid');
    if (!host) return;
    host.innerHTML = '<div class="state" style="padding:14px">三模型重算中…</div>';
    const nPaths = P.nPaths;
    const pool = getPool();
    const models = [
        { key: 'constant', label: 'GBM 常数波动率', patch: { useLocalVol: false, useJump: false, useBB: false } },
        { key: 'cev', label: 'CEV 局部波动率', patch: { useLocalVol: true, useJump: false, useBB: true } },
        { key: 'jump', label: 'Merton 跳跃', patch: { useLocalVol: false, useJump: true, useBB: false } },
    ];
    const current = P.useJump ? 'jump' : (P.useLocalVol ? 'cev' : (P.useBB ? null : 'constant'));
    const results = [];
    try {
        for (const m of models) {
            if (stale()) return;
            const Pm = { ...P, nPaths, ...m.patch };
            const normals = generateNormals(nPaths, Pm.nSteps);
            const mc = await pool.runPricing(Pm, normals, false);
            results.push({ ...m, pv: mc.price, ko: mc.koProb, ki: mc.kiProb });
        }
    } catch (e) {
        console.error(e);
        if (!stale()) host.innerHTML = `<div class="state">模型对比失败：${e.message}</div>`;
        return;
    }
    if (stale()) return;
    modelCmp = results;
    const base = (current ? results.find(x => x.key === current)?.pv : results[0]?.pv) ?? results[1].pv;
    host.innerHTML = results.map(r => {
        const d = (r.pv - base) * 10000;
        return `<div class="model-card ${r.key === current ? 'is-current' : ''}">
            <div class="model-card__name"><span class="model-card__dot"></span>${r.label}${r.key === current ? '<span class="model-card__flag">当前模型</span>' : ''}</div>
            <div class="model-card__pv num">${fmtVal(r.pv)}</div>
            <div class="model-card__meta">相对基准 ${d >= 0 ? '+' : ''}${d.toFixed(1)} bp · 敲出 ${fmtPct(r.ko)} · 敲入 ${fmtPct(r.ki)}</div>
        </div>`;
    }).join('');
    const sub = $('modelPanel')?.querySelector('.panel__sub');
    if (sub) sub.textContent = `同一参数与随机数，仅切换路径模型（${nPaths.toLocaleString()} 路径${P.useBB && !P.useLocalVol && !P.useJump ? '；当前含 BB，GBM 卡为关闭 BB 的基准' : ''}）`;
    updateBrief();
}

// ====== Greeks 卡片 ======
function renderGreekCards(P, greeks) {
    const host = $('greekCards');
    if (!host) return;
    const money = greeksToMoney(greeks, P.s0, P.notional);
    if ($('greekNotional')) $('greekNotional').textContent = P.notional.toLocaleString();
    host.innerHTML = GREEKS.map(g => {
        const m = money[g.key];
        return `<div class="kpi">
            <div class="kpi__label">${g.label}<span class="kpi__foot" style="margin-left:auto">${greeks[g.key].toExponential(2)}</span></div>
            <div class="kpi__value kpi__value--md ${signCls(m)}">${fmtMoney(m)}<span class="kpi__unit">元</span></div>
            <div class="kpi__foot">${g.note}</div>
        </div>`;
    }).join('') + `
    <div class="kpi">
        <div class="kpi__label">敲入 Vega</div>
        <div class="kpi__value kpi__value--md ${signCls(money.vegaKI)}">${fmtMoney(money.vegaKI)}<span class="kpi__unit">元</span></div>
        <div class="kpi__foot">敲入价附近波动率敏感度</div>
    </div>
    <div class="kpi">
        <div class="kpi__label">敲出 Vega</div>
        <div class="kpi__value kpi__value--md ${signCls(money.vegaKO)}">${fmtMoney(money.vegaKO)}<span class="kpi__unit">元</span></div>
        <div class="kpi__foot">敲出价附近波动率敏感度</div>
    </div>`;
}

// ====== 反推票息 ======
function renderReverse(P, res, dt) {
    const hero = $('pricingHero');
    const errPct = Math.abs((res.verifyPrice - state.targetPrice) / state.targetPrice * 100);
    hero.className = 'span-12 hero-card';
    hero.innerHTML = `
    <div class="hero-card__top">
        <div class="hero-card__main">
            <div class="eyebrow">反推票息 · 目标理论价值 ${state.targetPrice.toFixed(3)}</div>
            <div class="hero-value-row">
                <span class="hero-value-label">最大可承诺票息</span>
                <span class="hero-value num">${(res.coupon * 100).toFixed(2)}%</span>
                <span class="hero-chip">CRN 二分收敛</span>
            </div>
            <div class="hero-meta">${P.nPaths.toLocaleString()} 路径 · 收敛精度 1e-5 · 单次耗时 ${(dt / 1000).toFixed(2)}s</div>
        </div>
        <div class="hero-card__terms">
            <div class="terms-grid">
                <div><span>验证理论价值</span><b class="num">${res.verifyPrice.toFixed(4)}</b><em>误差 ${errPct.toFixed(3)}%</em></div>
                <div><span>二分区间</span><b class="num">${(res.lo * 100).toFixed(2)}–${(res.hi * 100).toFixed(2)}%</b><em>迭代 ${res.iterations} 次</em></div>
            </div>
        </div>
    </div>`;
    $('greekCards').innerHTML = '<div class="state">反推模式下不展示 Greeks</div>';
    const sub = $('surfaceSub');
    if (sub) sub.textContent = '反推模式下不构建曲面';
}

// ====== 图表 ======
function drawAll() {
    if (!last) return;
    const { P, mc } = last;
    drawPathBand(P, mc);
    drawDensity(P, mc);
    drawKOEvolution(P, mc);
    drawPV(mc);
    drawKOMonth(P, mc);
    drawCoupon(P, mc);
    const vp = $('volPanel');
    if (P.useLocalVol) { if (vp) vp.style.display = ''; drawVol(P); }
    else if (vp) vp.style.display = 'none';
    renderSurface();
}

function drawPathBand(P, mc) {
    const cv = $('cvPathBand');
    if (!cv) return;
    const th = palette();
    const band = pathBand(mc, P, 18);
    const ki = P.kiPct * P.s0;
    const ko = (P.koMode === 'descending' ? P.koStartPct : P.koPct) * P.s0;
    const showSamples = cv.dataset.samples !== '0';
    const xs = band.months;
    const series = [];
    series.push({
        type: 'band',
        data: xs.map((m, i) => [m, band.p[4][i]]),
        lower: xs.map((m, i) => [m, band.p[0][i]]),
        color: th.series[0], opacity: 0.07,
    });
    series.push({
        type: 'band',
        data: xs.map((m, i) => [m, band.p[3][i]]),
        lower: xs.map((m, i) => [m, band.p[1][i]]),
        color: th.series[0], opacity: 0.11,
    });
    if (showSamples) {
        band.samples.forEach((line, i) => {
            series.push({
                type: 'line', data: line, color: th.series[3], width: 0.65,
                opacity: 0.45, label: i === 0 ? '样本路径' : undefined, legend: false,
                format: v => v.toFixed(0),
            });
        });
    }
    series.push({
        type: 'line', data: xs.map((m, i) => [m, band.p[2][i]]),
        color: th.series[0], width: 1.8, label: '中位数',
        format: v => v.toFixed(0),
    });
    const koSame = Math.abs(ko - P.s0) / P.s0 < 0.004;
    const pathAnnotations = koSame
        ? [
            { type: 'hline', value: ko, label: `敲出 = 期初 ${(P.koPct * 100).toFixed(0)}%`, color: th.gold },
            { type: 'hline', value: ki, label: `敲入 ${(P.kiPct * 100).toFixed(0)}%`, color: th.neg },
        ]
        : [
            { type: 'hline', value: ko, label: `敲出 ${(P.koPct * 100).toFixed(0)}%`, color: th.gold },
            { type: 'hline', value: P.s0, label: '期初', color: th.text },
            { type: 'hline', value: ki, label: `敲入 ${(P.kiPct * 100).toFixed(0)}%`, color: th.neg },
        ];
    charts.pathBand = chart(cv, {
        pad: { l: 52, r: 64, t: 14, b: 26 },
        x: { domain: [0, P.tenorMonths], tickCount: 6, format: v => `${Math.round(v)}月` },
        y: { domain: band.domain, format: v => (v / 1000).toFixed(1) + 'k', label: '价格', tickCount: 4 },
        legend: 'end',
        series,
        annotations: pathAnnotations,
        tooltip: { title: v => `${Math.round(v)} 月末` },
    });
}

function drawDensity(P, mc) {
    const cv = $('cvDensity');
    if (!cv) return;
    const th = palette();
    const d = pathDensity(mc, P, 40);
    const ki = P.kiPct * P.s0;
    const ko = (P.koMode === 'descending' ? P.koStartPct : P.koPct) * P.s0;
    const grid = new Float32Array(d.priceBins * d.cols);
    for (let m = 0; m < d.cols; m++) {
        for (let b = 0; b < d.priceBins; b++) {
            grid[b * d.cols + m] = Math.pow(Math.log1p(d.grid[m * d.priceBins + b]) / Math.log1p(d.max || 1), 1.15);
        }
    }
    let max = 0;
    for (let i = 0; i < grid.length; i++) max = Math.max(max, grid[i]);
    const yLabels = [];
    for (let b = 0; b < d.priceBins; b++) {
        const v = d.lo + (d.hi - d.lo) * (b + 0.5) / d.priceBins;
        yLabels.push((Math.round(v / 100) / 10).toFixed(1) + 'k');
    }
    const xLabels = Array.from({ length: d.cols }, (_, i) => `${i}`);
    const pos = v => (v - d.lo) / (d.hi - d.lo);
    const inRange = v => pos(v) >= -0.02 && pos(v) <= 1.02;
    charts.density = heatmap(cv, {
        grid, rows: d.priceBins, cols: d.cols, max,
        xLabels, yLabels,
        xTitle: '时间（月）', yTitle: '价格',
        colorMode: 'sequential',
        colorbar: true,
        xTickCount: 7, yTickCount: 5,
        legendHigh: '密', legendLow: '疏',
        annotations: [
            inRange(ko) ? { axis: 'y', pos: pos(ko), label: '敲出', color: th.gold } : null,
            inRange(P.s0) ? { axis: 'y', pos: pos(P.s0), label: '期初', color: th.text } : null,
            inRange(ki) ? { axis: 'y', pos: pos(ki), label: '敲入', color: th.neg } : null,
        ].filter(Boolean),
        tipTitle: (row, col) => `${col} 月末 · 价格 ${yLabels[row]}`,
        valueLabel: '路径数',
        format: v => Math.round(Math.expm1(Math.pow(v, 1 / 1.15) * Math.log1p(d.max || 1))).toLocaleString(),
    });
}

function drawKOEvolution(P, mc) {
    const cv = $('cvKOEvolution');
    if (!cv) return;
    const th = palette();
    const ev = koEvolution(mc, P);
    const stride = Math.max(1, Math.round(ev.points.length / 260));
    const pts = ev.points.filter((_, i) => i % stride === 0 || i === ev.points.length - 1);
    const xs = pts.map(p => p.m);
    const koLine = pts.map(p => [p.m, p.ko]);
    const kiLine = pts.map(p => [p.m, p.ki]);
    const aliveLine = pts.map(p => [p.m, Math.max(0, 1 - p.ko - p.ki)]);
    charts.koev = chart(cv, {
        pad: { l: 46, r: 86, t: 14, b: 26 },
        x: { domain: [0, P.tenorMonths], tickCount: 6, format: v => `${Math.round(v)}月` },
        y: { domain: [0, 1], format: v => (v * 100).toFixed(0) + '%', tickCount: 4 },
        legend: 'end',
        series: [
            { type: 'band', data: xs.map((x, i) => [x, kiLine[i][1]]), lower: xs.map(x => [x, 0]), color: th.neg, opacity: 0.07 },
            { type: 'step', data: koLine, color: th.gold, width: 1.7, label: '累计敲出', format: v => (v * 100).toFixed(1) + '%' },
            { type: 'step', data: kiLine, color: th.neg, width: 1.7, label: '累计敲入', format: v => (v * 100).toFixed(1) + '%' },
            { type: 'step', data: aliveLine, color: th.series[0], width: 1.3, dash: [4, 3], label: '存续', format: v => (v * 100).toFixed(1) + '%' },
        ],
        annotations: P.lockoutMonths > 0 ? [
            { type: 'vline', value: P.lockoutMonths, label: '锁定期末', color: th.text },
        ] : [],
        tooltip: { title: v => `${Math.round(v)} 月末` },
    });
}

function drawPV(mc) {
    const cv = $('cvPV');
    if (!cv) return;
    const th = palette();
    const d = pvDistribution(mc);
    const data = [];
    for (let i = 0; i < d.nSamples; i++) {
        data.push([d.pMin + (d.pMax - d.pMin) * i / (d.nSamples - 1), d.density[i]]);
    }
    charts.pv = chart(cv, {
        pad: { l: 48, r: 22, t: 12, b: 26 },
        x: { tickCount: 6, format: v => v.toFixed(2) },
        y: { format: v => v.toFixed(2), tickCount: 3 },
        legend: 'end',
        series: [
            { type: 'line', data, color: th.series[0], width: 1.6, area: true, areaAlpha: 0.14, label: '密度' },
        ],
        annotations: [
            { type: 'vline', value: d.var95, label: `VaR95 ${d.var95.toFixed(3)}`, color: th.neg },
            { type: 'vline', value: d.mean, label: `均值 ${d.mean.toFixed(3)}`, color: th.text },
        ],
        tooltip: { title: v => `到期价值 ${v.toFixed(3)}` },
    });
    cv.dataset.es = d.es95.toFixed(4);
}

function drawKOMonth(P, mc) {
    const cv = $('cvKOMonth');
    if (!cv) return;
    const th = palette();
    const bars = koMonthly(mc, P);
    const max = Math.max(...bars.map(b => b[1]), 1e-9);
    const firstM = bars.length ? bars[0][0] - 0.7 : 0;
    charts.komonth = chart(cv, {
        pad: { l: 40, r: 16, t: 10, b: 24 },
        x: { domain: [firstM, P.tenorMonths + 0.5], tickCount: 5, format: v => `${Math.round(v)}月` },
        y: { domain: [0, max * 1.15], format: v => (v * 100).toFixed(0) + '%', tickCount: 2 },
        legend: 'none',
        series: [{
            type: 'bar', data: bars, color: th.gold,
            barWidth: Math.max(3, Math.min(14, 240 / Math.max(1, bars.length) * 0.62)),
            format: v => (v * 100).toFixed(2) + '%',
        }],
        tooltip: { title: v => `${Math.round(v)} 月` },
    });
}

function drawCoupon(P, mc) {
    const cv = $('cvCoupon');
    if (!cv) return;
    const th = palette();
    const data = couponAccrual(mc, P);
    charts.coupon = chart(cv, {
        pad: { l: 46, r: 18, t: 10, b: 24 },
        x: { domain: [0, P.tenorMonths], tickCount: 5, format: v => `${Math.round(v)}月` },
        legend: 'none',
        y: { format: v => (v * 100).toFixed(0) + '%', tickCount: 3 },
        series: [{ type: 'line', data, color: th.gold, width: 1.6, area: true, areaAlpha: 0.16, format: v => (v * 100).toFixed(2) + '%' }],
        tooltip: { title: v => `${Math.round(v)} 月末` },
    });
}

function drawVol(P) {
    const cv = $('cvVol');
    if (!cv) return;
    const th = palette();
    const ratioMin = Math.max(0.5, P.kiPct * 0.85);
    const ratioMax = Math.min(1.3, (P.koMode === 'descending' ? P.koStartPct : P.koPct) * 1.1);
    const data = [];
    for (let i = 0; i <= 60; i++) {
        const r = ratioMin + (ratioMax - ratioMin) * i / 60;
        const lv = P.vol * P.s0 / (r * P.s0);
        data.push([r * 100, Math.min(lv, 5 * P.vol) * 100]);
    }
    charts.vol = chart(cv, {
        pad: { l: 40, r: 30, t: 10, b: 24 },
        x: { tickCount: 4, format: v => `${Math.round(v)}%` },
        y: { format: v => `${v.toFixed(0)}%`, tickCount: 3 },
        legend: 'none',
        series: [
            { type: 'line', data, color: th.series[2], width: 1.6, area: true, areaAlpha: 0.12, label: '局部波动率' },
            { type: 'line', data: data.map(([x]) => [x, P.vol * 100]), color: th.text, width: 1, dash: [3, 3], label: 'σ_ATM' },
        ],
        annotations: [
            { type: 'vline', value: P.kiPct * 100, label: '敲入', color: th.neg },
            { type: 'vline', value: 100, label: 'S₀', color: th.text },
        ],
        tooltip: { title: v => `价格 ${v.toFixed(0)}% S₀` },
    });
}

// ====== 曲面 ======
function initSurfaceControls() {
    const segG = $('surfaceGreekSeg');
    if (segG) {
        segG.innerHTML = ['delta', 'gamma', 'vega', 'theta'].map(k =>
            `<button class="seg__btn" data-greek="${k}" aria-selected="${k === surfaceGreek}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('');
        segG.addEventListener('click', e => {
            const b = e.target.closest('[data-greek]');
            if (!b) return;
            surfaceGreek = b.dataset.greek;
            segG.querySelectorAll('[data-greek]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.greek === surfaceGreek)));
            renderSurface(true);
        });
    }
    const segM = $('surfaceModeSeg');
    segM?.addEventListener('click', e => {
        const b = e.target.closest('[data-mode]');
        if (!b) return;
        surfaceMode = b.dataset.mode;
        segM.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.mode === surfaceMode)));
        renderSurface(true);
    });
    $('surfaceBuildBtn')?.addEventListener('click', buildSurface);
}

async function buildSurface({ auto = false } = {}) {
    if (surfaceRunning || !last) return;
    surfaceRunning = true;
    const btn = $('surfaceBuildBtn');
    if (btn) {
        btn.disabled = true;
        btn.textContent = '构建中…';
    }
    const prog = $('surfaceProgress');
    if (prog) prog.style.display = '';
    const nPaths = Math.min(last.P.nPaths, 4096);
    const P = { ...last.P, nPaths };
    const t0 = performance.now();
    if ($('surfaceSub')) $('surfaceSub').textContent = `价格 × 剩余期限 · ${nPaths.toLocaleString()} 路径 · 拖拽旋转，双击复位`;
    try {
        const res = await getPool().runSurface(P, {
            onProgress: (done, total, row) => {
                const pct = Math.round(done / total * 100);
                if ($('surfaceFill')) $('surfaceFill').style.width = pct + '%';
                if ($('surfacePct')) $('surfacePct').textContent = pct + '%';
                if ($('surfaceProgressText')) {
                    $('surfaceProgressText').textContent = `第 ${done}/${total} 行 · 剩余期限 ${row?.tenor ?? '—'} 月`;
                }
            },
        });
        surface = res;
        renderSurface(true);
        const secs = ((performance.now() - t0) / 1000).toFixed(1);
        if (!auto) toast(`曲面构建完成 ${secs}s`, 'ok');
    } catch (e) {
        console.error(e);
        if (!auto) toast('曲面构建失败：' + e.message, 'error');
    } finally {
        surfaceRunning = false;
        if (btn) {
            btn.disabled = false;
            btn.textContent = '重新构建';
        }
        setTimeout(() => { if (prog) prog.style.display = 'none'; }, 700);
    }
}

function renderSurface(force = false) {
    const cv = $('cvSurface');
    if (!cv) return;
    if (!surface) {
        const ctx = cv.getContext('2d');
        const dpr = Math.min(devicePixelRatio || 1, 2);
        cv.width = cv.clientWidth * dpr;
        cv.height = cv.clientHeight * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cv.clientWidth, cv.clientHeight);
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink-3').trim() || '#7b818b';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('点击右上角「构建曲面」按价格 × 剩余期限生成 Greeks 曲面', cv.clientWidth / 2, cv.clientHeight / 2);
        const old = charts.surface;
        if (old?.dispose) old.dispose();
        return;
    }
    const { priceGrid, tenorGrid, rowData } = surface;
    const nx = priceGrid.length;
    const ny = tenorGrid.length;
    const SCALES = {
        delta: { mul: 1e4, unit: '×10⁻⁴', digits: 2 },
        gamma: { mul: 1e6, unit: '×10⁻⁶', digits: 2 },
        vega: { mul: 1e3, unit: '×10⁻³', digits: 1 },
        theta: { mul: 1e3, unit: '×10⁻³', digits: 1 },
    };
    const sc = SCALES[surfaceGreek] || SCALES.delta;
    const grid = new Float32Array(nx * ny);
    let lo = Infinity, hi = -Infinity;
    for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
            const v = rowData[j].row[i].g[surfaceGreek] * sc.mul;
            grid[j * nx + i] = v;
            if (v < lo) lo = v;
            if (v > hi) hi = v;
        }
    }
    const fmt = v => v.toFixed(sc.digits);
    const label = surfaceGreek[0].toUpperCase() + surfaceGreek.slice(1);
    const spec = {
        grid, nx, ny,
        domain: [lo, hi],
        xLabels: priceGrid.map(p => `${(p * 100).toFixed(0)}%`),
        yLabels: tenorGrid.map(t => `${t}M`),
        xTitle: '价格 / 期初',
        yTitle: '剩余期限',
        zTitle: `${label} ${sc.unit}`,
        format: fmt,
        valueLabel: `${label} ${sc.unit}`,
        legendHigh: fmt(hi),
        legendLow: fmt(lo),
        colorMode: surfaceGreek === 'gamma' ? 'diverging' : 'sequential',
        tipTitle: (i, j) => `价格 ${(priceGrid[i] * 100).toFixed(0)}% · 剩余 ${tenorGrid[j]} 月`,
        colorbar: true,
    };
    charts.surface?.dispose?.();
    if (surfaceMode === '3d') {
        charts.surface = surface3d(cv, spec);
    } else {
        charts.surface = heatmap(cv, {
            grid, rows: ny, cols: nx,
            xLabels: spec.xLabels, yLabels: spec.yLabels,
            xTitle: '价格 / 期初', yTitle: '剩余期限',
            colorMode: spec.colorMode, domain: spec.domain,
            legendHigh: spec.legendHigh, legendLow: spec.legendLow,
            cellText: nx <= 26 ? fmt : null,
            tipTitle: spec.tipTitle, valueLabel: spec.valueLabel, format: fmt,
            colorbar: true,
        });
    }
    void force;
}

// ====== 九格敏感度 ======
async function computeSensitivity(P, stale) {
    const host = $('sensTable');
    if (!host) return;
    const badge = $('sensState');
    if (badge) { badge.textContent = '计算中'; badge.className = 'badge badge--quiet'; }
    const nPaths = Math.min(P.nPaths, 8192);
    const spots = [0.9, 1.0, 1.1];
    const vols = [Math.max(P.vol - 0.05, 0.001), P.vol, P.vol + 0.05];
    const N = P.notional * 10000;
    let rows;
    try {
        rows = await getPool().runSensitivity(P, nPaths, spots, vols, (done, total) => {
            if (stale()) return;
            if (badge) badge.textContent = `计算中 ${done}/${total}`;
        });
    } catch (e) {
        console.error(e);
        if (badge) { badge.textContent = '失败'; badge.className = 'badge badge--warn'; }
        return;
    }
    if (stale()) return;
    const ref = rows[1][1].pv;
    host.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr><th>标的价格 \\ 波动率</th>${vols.map(v => `<th class="num">${(v * 100).toFixed(1)}%</th>`).join('')}</tr></thead>
        <tbody>${rows.map((row, ri) => `<tr>
            <td class="table__rowlabel">${(spots[ri] * 100).toFixed(0)}%${spots[ri] === 1 ? '（期初）' : ''}</td>
            ${row.map(c => {
                const dd = c.pv - ref;
                const deltaMoney = c.delta * 0.01 * (P.s0 * spots[ri]) * N;
                return `<td class="num">
                    <div style="font-size:var(--fs-num-sm);font-weight:500">${c.pv.toFixed(4)}</div>
                    <div class="kpi__foot">Δ ${fmtMoney(deltaMoney)}元 · <span class="${signCls(dd)}">${dd >= 0 ? '+' : ''}${dd.toFixed(4)}</span></div>
                </td>`;
            }).join('')}
        </tr>`).join('')}</tbody>
    </table></div>
    <div class="kpi__foot" style="margin-top:8px">每格 ${nPaths.toLocaleString()} 路径；Δ 为标的价格每变动 1% 的金额敞口；涨跌为相对期初/基准波动率格。</div>`;
    if (badge) { badge.textContent = '已计算'; badge.className = 'badge badge--pos'; }
    charts.sens = rows;
}

// ====== 交互装配 ======
function wire() {
    initSurfaceControls();
    document.querySelectorAll('#view-pricing [data-toggle="samples"]').forEach(btn => {
        btn.addEventListener('click', () => {
            const cv = $('cvPathBand');
            const on = cv.dataset.samples !== '0';
            cv.dataset.samples = on ? '0' : '1';
            btn.setAttribute('aria-pressed', String(!on));
            drawPathBand(last.P, last.mc);
        });
    });
    document.querySelectorAll('#view-pricing [data-export]').forEach(btn => {
        btn.addEventListener('click', () => {
            const kind = btn.dataset.export;
            const map = {
                pathband: ['cvPathBand', 'snowball-path-band'],
                density: ['cvDensity', 'snowball-path-density'],
                koevolution: ['cvKOEvolution', 'snowball-ko-evolution'],
                pvd: ['cvPV', 'snowball-pv-distribution'],
            };
            if (kind === 'greeks') {
                if (!last) return toast('先运行一次定价', 'error');
                const money = greeksToMoney(last.greeks, last.P.s0, last.P.notional);
                exportCSV([
                    ['greek', 'raw', 'money'],
                    ...GREEKS.map(g => [g.label, last.greeks[g.key], money[g.key]]),
                    ['敲入 Vega', last.greeks.vegaKI, money.vegaKI],
                    ['敲出 Vega', last.greeks.vegaKO, money.vegaKO],
                ], 'snowball-greeks');
                return;
            }
            const [id, name] = map[kind] || [];
            if (id && $(id)) exportPNG($(id), name);
        });
    });
}
