// pricing.js - 定价视图：KPI / 路径带 / 路径密度 / 敲出演化 / PV 分布 / Greeks / 曲面
import { state, MARKET } from '../shell/store.js';
import { getPool } from '../workers/pool.js';
import { generateNormals } from '../core/sobol.js';
import { findCouponForPrice, priceWithNormals } from '../core/pricing.js';
import { computeGreeks, computeVegaBuckets, buildGreeksSurface } from '../core/greeks.js';
import { fmtVal, fmtPct, fmtMoney, greeksToMoney, signCls } from '../core/format.js';
import { koEvolution, pvDistribution, pathDensity, pathBand, koMonthly, couponAccrual } from '../charts/data.js';
import { chart, refreshChart } from '../charts/chart.js';
import { heatmap, refreshHeatmap } from '../charts/heatmap.js';
import { surface3d, refreshSurface } from '../charts/surface3d.js';
import { exportPNG, exportCSV } from '../charts/canvas.js';
import { toast } from '../ui/toast.js';

const $ = id => document.getElementById(id);

let last = null;      // { P, mc, greeks, t }
let surface = null;   // { data, priceGrid, tenorGrid }
let surfaceMode = '3d';
let surfaceGreek = 'delta';
let surfaceRunning = false;
let surfaceTimer = 0;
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
                if (state.mode === 'reverse') {
                    await runReverse(P, stale);
                } else {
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

    last = { P, mc, greeks, dt };
    surface = null;
    renderHero(P, mc, greeks, dt);
    renderGreekCards(P, greeks);
    drawAll();
    const foot = $('footExec');
    if (foot) foot.textContent = `执行模式 ${pool.lastMode === 'workers' ? `${pool.size} worker 并行` : '主线程'}`;
    computeSensitivity(P, stale);
    clearTimeout(surfaceTimer);
    surfaceTimer = setTimeout(() => {
        if (!surface && !surfaceRunning && !stale()) buildSurface({ auto: true });
    }, 1400);
}

async function runReverse(P, stale) {
    const t0 = performance.now();
    const res = await findCouponForPrice(state.targetPrice ?? 1, P);
    if (stale()) return;
    const dt = performance.now() - t0;
    renderReverse(P, res, dt);
    toast(`反推票息 ${(res.coupon * 100).toFixed(2)}%，验证误差 ${(Math.abs(res.verifyPrice - state.targetPrice) / state.targetPrice * 100).toFixed(3)}%`, 'ok', 4200);
}

// ====== 首屏 KPI ======
function renderHero(P, mc, greeks, dt) {
    const hero = $('pricingHero');
    if (!hero) return;
    const name = MARKET[state.code]?.name || state.code;
    const ci = 1.96 * mc.priceSE;
    const N = P.notional * 10000;
    const deltaMoney = greeks.delta * 0.01 * P.s0 * N;
    const couponAnnual = P.couponTiered ? `${(P.couponEarly * 100).toFixed(2)}→${(P.couponLate * 100).toFixed(2)}` : (P.couponRate * 100).toFixed(2);
    const model = P.useJump ? 'Merton 跳跃' : P.useLocalVol ? 'CEV 局部波动率' : 'GBM 常数波动率';

    hero.innerHTML = `
    <div class="row row--between" style="align-items:flex-end;gap:24px">
        <div>
            <div class="eyebrow">${name} · ${P.tenorMonths} 月期 · 敲入 ${(P.kiPct * 100).toFixed(0)}% / 敲出 ${(P.koPct * 100).toFixed(0)}%</div>
            <h1 class="serif" style="font-size:var(--fs-h1);margin-top:4px">理论价值 <span class="num" style="font-size:var(--fs-display);letter-spacing:-.04em">${fmtVal(mc.price)}</span></h1>
        </div>
        <div class="muted" style="font-size:var(--fs-xs);text-align:right;line-height:1.7">
            ${P.nPaths.toLocaleString()} 路径 · ${model}${P.useBB && !P.useJump && !P.useLocalVol ? ' + BB' : ''}<br />
            标准误 ${mc.priceSE.toFixed(4)} · 95% 区间 [${(mc.price - ci).toFixed(4)}, ${(mc.price + ci).toFixed(4)}]<br />
            单次计算 ${(dt / 1000).toFixed(2)}s
        </div>
    </div>
    <hr class="rule" style="margin:var(--sp-4) 0" />
    <div class="kpi-grid kpi-grid--divided">
        <div class="kpi">
            <div class="kpi__label">敲出概率</div>
            <div class="kpi__value kpi__value--md" style="color:var(--gold)">${fmtPct(mc.koProb)}</div>
            <div class="kpi__foot">提前终止，按票息结算</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">敲入概率</div>
            <div class="kpi__value kpi__value--md" style="color:var(--neg)">${fmtPct(mc.kiProb)}</div>
            <div class="kpi__foot">任一观察日触及敲入线</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">亏损概率</div>
            <div class="kpi__value kpi__value--md">${fmtPct(mc.kiLossProb)}</div>
            <div class="kpi__foot">敲入且到期价低于期初</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">存续概率</div>
            <div class="kpi__value kpi__value--md">${fmtPct(mc.surviveProb)}</div>
            <div class="kpi__foot">到期未敲入、未敲出</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">票息率（年化）</div>
            <div class="kpi__value kpi__value--md">${couponAnnual}<span class="kpi__unit">%</span></div>
            <div class="kpi__foot">${P.couponTiered ? '分段票息' : '固定票息'}</div>
        </div>
        <div class="kpi">
            <div class="kpi__label">Delta 敞口</div>
            <div class="kpi__value kpi__value--md ${signCls(deltaMoney)}">${fmtMoney(deltaMoney)}</div>
            <div class="kpi__foot">标的每变动 1% 的金额</div>
        </div>
    </div>`;
}

// ====== Greeks 卡片 ======
function renderGreekCards(P, greeks) {
    const host = $('greekCards');
    if (!host) return;
    const N = P.notional * 10000;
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
    hero.innerHTML = `
    <div class="eyebrow">反推票息 · 目标理论价值 ${state.targetPrice.toFixed(3)}</div>
    <h1 class="serif" style="font-size:var(--fs-h1);margin-top:4px">
        最大可承诺票息 <span class="num" style="font-size:var(--fs-display);letter-spacing:-.04em">${(res.coupon * 100).toFixed(2)}%</span>
    </h1>
    <hr class="rule" style="margin:var(--sp-4) 0" />
    <div class="kpi-grid kpi-grid--divided">
        <div class="kpi"><div class="kpi__label">验证理论价值</div>
            <div class="kpi__value kpi__value--md">${res.verifyPrice.toFixed(4)}</div>
            <div class="kpi__foot">与目标误差 ${errPct.toFixed(3)}%</div></div>
        <div class="kpi"><div class="kpi__label">二分区间</div>
            <div class="kpi__value kpi__value--md">${(res.lo * 100).toFixed(2)}–${(res.hi * 100).toFixed(2)}<span class="kpi__unit">%</span></div>
            <div class="kpi__foot">收敛精度 1e-5</div></div>
        <div class="kpi"><div class="kpi__label">迭代次数</div>
            <div class="kpi__value kpi__value--md">${res.iterations}</div>
            <div class="kpi__foot">CRN 共享随机数，单调</div></div>
        <div class="kpi"><div class="kpi__label">耗时</div>
            <div class="kpi__value kpi__value--md">${(dt / 1000).toFixed(2)}<span class="kpi__unit">s</span></div>
            <div class="kpi__foot">${P.nPaths.toLocaleString()} 路径</div></div>
    </div>`;
    $('greekCards').innerHTML = '<div class="state">反推模式下不展示 Greeks</div>';
}

// ====== 图表 ======
function drawAll() {
    if (!last) return;
    const { P, mc, greeks } = last;
    drawPathBand(P, mc);
    drawDensity(P, mc);
    drawKOEvolution(P, mc);
    drawPV(mc);
    drawKOMonth(P, mc);
    drawCoupon(P, mc);
    if (P.useLocalVol) drawVol(P);
    else $('volPanel').style.display = 'none';
    renderSurface();
    void greeks;
}

function drawPathBand(P, mc) {
    const cv = $('cvPathBand');
    if (!cv) return;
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
        color: '#1b3a5c', opacity: 0.07,
    });
    series.push({
        type: 'band',
        data: xs.map((m, i) => [m, band.p[3][i]]),
        lower: xs.map((m, i) => [m, band.p[1][i]]),
        color: '#1b3a5c', opacity: 0.11,
    });
    if (showSamples) {
        band.samples.forEach((line, i) => {
            series.push({
                type: 'line', data: line, color: '#6f93b5', width: 0.65,
                opacity: 0.55, label: i === 0 ? '样本路径' : undefined, legend: false,
                format: v => v.toFixed(0),
            });
        });
    }
    series.push({
        type: 'line', data: xs.map((m, i) => [m, band.p[2][i]]),
        color: '#1b3a5c', width: 1.8, label: '中位数',
        format: v => v.toFixed(0),
    });

    charts.pathBand = chart(cv, {
        pad: { l: 52, r: 64, t: 14, b: 26 },
        x: { domain: [0, P.tenorMonths], tickCount: 6, format: v => `${Math.round(v)}月` },
        y: { domain: band.domain, format: v => (v / 1000).toFixed(1) + 'k', label: '价格', tickCount: 4 },
        legend: 'end',
        series,
        annotations: [
            { type: 'hline', value: ko, label: `敲出 ${(P.koPct * 100).toFixed(0)}%`, color: '#a67c00' },
            { type: 'hline', value: P.s0, label: '期初', color: '#b3b6bb' },
            { type: 'hline', value: ki, label: `敲入 ${(P.kiPct * 100).toFixed(0)}%`, color: '#b3261e' },
        ],
        tooltip: { title: v => `${Math.round(v)} 月末` },
    });
}

function drawDensity(P, mc) {
    const cv = $('cvDensity');
    if (!cv) return;
    const d = pathDensity(mc, P, 40);
    const ki = P.kiPct * P.s0;
    const ko = (P.koMode === 'descending' ? P.koStartPct : P.koPct) * P.s0;
    const grid = new Float32Array(d.priceBins * d.cols);
    // 行=价格（低→高），列=月份；对数强度压尾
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
            inRange(ko) ? { axis: 'y', pos: pos(ko), label: '敲出', color: '#a67c00' } : null,
            inRange(P.s0) ? { axis: 'y', pos: pos(P.s0), label: '期初', color: '#4a4f58' } : null,
            inRange(ki) ? { axis: 'y', pos: pos(ki), label: '敲入', color: '#b3261e' } : null,
        ].filter(Boolean),
        tipTitle: (row, col) => `${col} 月末 · 价格 ${yLabels[row]}`,
        valueLabel: '路径数',
        format: v => Math.round(Math.expm1(Math.pow(v, 1 / 1.15) * Math.log1p(d.max || 1))).toLocaleString(),
    });
}

function drawKOEvolution(P, mc) {
    const cv = $('cvKOEvolution');
    if (!cv) return;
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
            { type: 'band', data: xs.map((x, i) => [x, kiLine[i][1]]), lower: xs.map(x => [x, 0]), color: '#b3261e', opacity: 0.07 },
            { type: 'step', data: koLine, color: '#a67c00', width: 1.7, label: '累计敲出', format: v => (v * 100).toFixed(1) + '%' },
            { type: 'step', data: kiLine, color: '#b3261e', width: 1.7, label: '累计敲入', format: v => (v * 100).toFixed(1) + '%' },
            { type: 'step', data: aliveLine, color: '#1b3a5c', width: 1.3, dash: [4, 3], label: '存续', format: v => (v * 100).toFixed(1) + '%' },
        ],
        annotations: P.lockoutMonths > 0 ? [
            { type: 'vline', value: P.lockoutMonths, label: '锁定期末', color: '#b3b6bb' },
        ] : [],
        tooltip: { title: v => `${Math.round(v)} 月末` },
    });
}

function drawPV(mc) {
    const cv = $('cvPV');
    if (!cv) return;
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
            { type: 'line', data, color: '#1b3a5c', width: 1.6, area: true, areaAlpha: 0.14, label: '密度' },
        ],
        annotations: [
            { type: 'vline', value: d.var95, label: `VaR95 ${d.var95.toFixed(3)}`, color: '#b3261e' },
            { type: 'vline', value: d.mean, label: `均值 ${d.mean.toFixed(3)}`, color: '#8a8f98' },
            { type: 'vline', value: 1, label: '平价 1.00', color: '#a67c00' },
        ],
        tooltip: { title: v => `到期价值 ${v.toFixed(3)}` },
    });
    cv.dataset.es = d.es95.toFixed(4);
}

function drawKOMonth(P, mc) {
    const cv = $('cvKOMonth');
    if (!cv) return;
    const bars = koMonthly(mc, P);
    const max = Math.max(...bars.map(b => b[1]), 1e-9);
    const firstM = bars.length ? bars[0][0] - 0.7 : 0;
    charts.komonth = chart(cv, {
        pad: { l: 40, r: 16, t: 10, b: 24 },
        x: { domain: [firstM, P.tenorMonths + 0.5], tickCount: 5, format: v => `${Math.round(v)}月` },
        y: { domain: [0, max * 1.15], format: v => (v * 100).toFixed(0) + '%', tickCount: 2 },
        legend: 'none',
        series: [{
            type: 'bar', data: bars, color: '#a67c00',
            barWidth: Math.max(3, Math.min(14, 240 / Math.max(1, bars.length) * 0.62)),
            format: v => (v * 100).toFixed(2) + '%',
        }],
        tooltip: { title: v => `${Math.round(v)} 月` },
    });
}

function drawCoupon(P, mc) {
    const cv = $('cvCoupon');
    if (!cv) return;
    const data = couponAccrual(mc, P);
    charts.coupon = chart(cv, {
        pad: { l: 46, r: 18, t: 10, b: 24 },
        x: { domain: [0, P.tenorMonths], tickCount: 5, format: v => `${Math.round(v)}月` },
        legend: 'none',
        y: { format: v => (v * 100).toFixed(0) + '%', tickCount: 3 },
        series: [{ type: 'line', data, color: '#a67c00', width: 1.6, area: true, areaAlpha: 0.16, format: v => (v * 100).toFixed(2) + '%' }],
        tooltip: { title: v => `${Math.round(v)} 月末` },
    });
}

function drawVol(P) {
    const cv = $('cvVol');
    if (!cv) return;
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
            { type: 'line', data, color: '#2f6f6b', width: 1.6, area: true, areaAlpha: 0.12, label: '局部波动率' },
            { type: 'line', data: data.map(([x]) => [x, P.vol * 100]), color: '#8a8f98', width: 1, dash: [3, 3], label: 'σ_ATM' },
        ],
        annotations: [
            { type: 'vline', value: P.kiPct * 100, label: '敲入', color: '#b3261e' },
            { type: 'vline', value: 100, label: 'S₀', color: '#4a4f58' },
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
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink-3').trim() || '#8a8f98';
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
    // 各 Greek 的原始量级差 3~4 个数量级，统一缩放到便于阅读的刻度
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

// ====== 参数敏感度（3×3） ======
async function computeSensitivity(P, stale) {
    const host = $('sensTable');
    if (!host) return;
    const badge = $('sensState');
    if (badge) { badge.textContent = '计算中'; badge.className = 'badge badge--quiet'; }
    const nPaths = Math.min(P.nPaths, 4096);
    const base = { ...P, nPaths };
    const spots = [0.9, 1.0, 1.1];
    const vols = [Math.max(P.vol - 0.05, 0.001), P.vol, P.vol + 0.05];
    const N = P.notional * 10000;
    const rows = [];
    for (const sMul of spots) {
        const normals = generateNormals(nPaths, P.nSteps);
        const row = [];
        for (const v of vols) {
            const pp = { ...base, s0: P.s0 * sMul, vol: v, strikeRef: P.s0 };
            const pv = priceWithNormals(pp, normals);
            const up = priceWithNormals({ ...pp, s0: pp.s0 * 1.01 }, normals);
            const dn = priceWithNormals({ ...pp, s0: pp.s0 * 0.99 }, normals);
            const delta = (up - dn) / (2 * 0.01 * pp.s0);
            row.push({ pv, delta: delta * 0.01 * pp.s0 * N });
            await new Promise(r => setTimeout(r, 0));
            if (stale()) return;
            host.dataset.pending = '';
        }
        rows.push(row);
    }
    const ref = rows[1][1].pv;
    host.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr><th>标的价格 \ 波动率</th>${vols.map(v => `<th class="num">${(v * 100).toFixed(1)}%</th>`).join('')}</tr></thead>
        <tbody>${rows.map((row, ri) => `<tr>
            <td class="table__rowlabel">${(spots[ri] * 100).toFixed(0)}%${spots[ri] === 1 ? '（期初）' : ''}</td>
            ${row.map(c => {
                const dd = c.pv - ref;
                return `<td class="num">
                    <div style="font-size:var(--fs-num-sm);font-weight:500">${c.pv.toFixed(4)}</div>
                    <div class="kpi__foot">Δ ${fmtMoney(c.delta)}元 · <span class="${signCls(dd)}">${dd >= 0 ? '+' : ''}${dd.toFixed(4)}</span></div>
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
