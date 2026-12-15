// backtest.js - 对冲回测视图：账本口径逐日盯市、归因水瀑、成本扫描、逐年滚动
// 与 v7 的关键差别：按钮在挂载即绑定；建表进度按列实时回报；三阶段进度可视化。
import { state, MARKET, buildParams } from '../shell/store.js';
import { getPool } from '../workers/pool.js';
import { backtestHedge } from '../core/backtest.js';
import { backtestStats } from '../core/analytics.js';
import { loadHistData, getDateRange, fmtDate, parseDate } from '../data/hist.js';
import { fmtPct, fmtMoney, signCls } from '../core/format.js';
import { chart } from '../charts/chart.js';
import { waterfall } from '../charts/waterfall.js';
import { exportPNG, exportCSV, palette } from '../charts/canvas.js';
import { toast } from '../ui/toast.js';

const $ = id => document.getElementById(id);

const FREQS = [
    ['daily', '每日'], ['weekly', '每周'], ['monthly', '每月'],
    ['intraday2', '日内 2 次'], ['intraday4', '日内 4 次'],
];
const COST_SCAN = [0, 2, 5, 10, 20, 30, 50];

let lastP = null;
let lastResult = null;
let tableCache = { key: '', table: null };
let running = false;
let cancelFlag = false;

const TPL = `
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
                    ${FREQS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}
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
`;

export function createView() {
    let wired = false;

    return {
        mount(el) {
            el.innerHTML = TPL;
            wired = false;
            wire();
            wired = true;
        },
        async enter() {
            await prefetchMeta();
        },
        async run(P, opts) {
            if (opts?.reason === 'boot') return;
            await runBacktest(P, opts);
        },
        themeChanged() {
            if (lastResult) drawAll(lastResult, lastP);
        },
        exportImage() {
            const cv = $('btCvPnl');
            if (cv) exportPNG(cv, 'snowball-backtest');
        },
        paramsChanged() {
            if (lastResult && $('btInfo')) {
                $('btInfo').innerHTML += ' · <span class="badge badge--warn">参数已变更，点击运行回测刷新</span>';
            }
        },
    };
}

// ====== 元信息与事件绑定（挂载即绑，绝不 await 后再绑） ======
async function prefetchMeta() {
    const sel = $('btCode');
    if (sel && !sel.options.length) {
        sel.innerHTML = Object.entries(MARKET)
            .map(([code, m]) => `<option value="${code}">${m.name}</option>`).join('');
        sel.value = state.code;
    }
    const code = sel?.value || state.code;
    try {
        const range = await getDateRange(code);
        const start = $('btStart'), end = $('btEnd');
        if (start && !start.value) {
            const e = fmtDate(range.end);
            const sFull = new Date(e + 'T00:00:00');
            sFull.setMonth(sFull.getMonth() - 12);
            const s = sFull.toISOString().slice(0, 10);
            start.min = fmtDate(range.start); start.max = e; start.value = s;
            end.min = fmtDate(range.start); end.max = e; end.value = e;
        }
        if ($('btInfo')) {
            $('btInfo').textContent = `数据区间 ${fmtDate(range.start)} ~ ${fmtDate(range.end)} · 账本口径（负债腿逐日盯市）· 首次建表 552 格约 1–2 分钟，同参数同窗口再次运行命中缓存`;
        }
    } catch (e) {
        toast('历史数据加载失败：' + e.message, 'error');
    }
}

function wire() {
    const sel = $('btCode');
    sel?.addEventListener('change', async () => {
        try {
            const range = await getDateRange(sel.value);
            const e = fmtDate(range.end);
            const sFull = new Date(e + 'T00:00:00');
            sFull.setMonth(sFull.getMonth() - 12);
            const s = sFull.toISOString().slice(0, 10);
            const start = $('btStart'), end = $('btEnd');
            start.min = fmtDate(range.start); start.max = e; start.value = s;
            end.min = fmtDate(range.start); end.max = e; end.value = e;
            tableCache = { key: '', table: null };
            if ($('btInfo')) $('btInfo').textContent = `数据区间 ${fmtDate(range.start)} ~ ${fmtDate(range.end)}`;
        } catch (err) {
            toast('切换标的失败：' + err.message, 'error');
        }
    });

    $('btRunBtn')?.addEventListener('click', () => runBacktest(buildParams(), {}));
    $('btMultiBtn')?.addEventListener('click', () => runMulti(buildParams()));
    $('btCostBtn')?.addEventListener('click', () => runCostScan(buildParams()));
    $('btRollBtn')?.addEventListener('click', () => runRolling(buildParams()));
    $('btCancelBtn')?.addEventListener('click', () => {
        cancelFlag = true;
        toast('已请求取消，正在收尾当前分片…');
    });
    document.querySelectorAll('#view-backtest [data-bt-export]').forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.dataset.btExport === 'pnl' && lastResult) exportPNG($('btCvPnl'), 'snowball-backtest-pnl');
        });
    });
}

// ====== 输入与数据 ======
async function readInputs(P0) {
    const code = $('btCode')?.value || state.code;
    const startDate = parseDate($('btStart')?.value);
    const endDate = parseDate($('btEnd')?.value);
    if (!startDate || !endDate) throw new Error('请先选择回测区间');
    if (startDate >= endDate) throw new Error('结束日期必须晚于开始日期');
    const costBps = parseFloat($('btCost')?.value) || 0;
    const notional = parseFloat($('btNotional')?.value) || 1;
    const freq = $('btFreq')?.value || 'daily';

    const all = await loadHistData(code);
    const slice = all.filter(([d]) => d >= startDate && d <= endDate);
    if (slice.length < 20) throw new Error(`区间仅 ${slice.length} 个交易日，至少需要 20 个`);

    const P = { ...P0, notional };
    const histPrices = slice.map(d => d[1]);
    const btP = { ...P, s0: histPrices[0] };
    return { code, startDate, endDate, slice, histPrices, btP, P, costBps, freq };
}

function tableKey(btP) {
    return [btP.s0, btP.kiPct, btP.koPct, btP.koMode, btP.koStartPct, btP.couponRate,
        btP.couponTiered, btP.couponEarly, btP.couponLate, btP.couponSwitchMonth,
        btP.tenorMonths, btP.lockoutMonths, btP.vol, btP.rf, btP.div,
        btP.useLocalVol, btP.useJump, btP.jumpLambda, btP.jumpMean, btP.jumpStd, btP.useBB,
    btP.histPricesLen || 0].join('|');
}

let progressT0 = 0;
function startProgress(stage) {
    const wrap = $('btProgress');
    if (wrap) wrap.style.display = '';
    if ($('btCancelBtn')) $('btCancelBtn').style.display = '';
    progressT0 = performance.now();
    setStage(stage, 0);
    cancelFlag = false;
}

function setStage(text, pct, detail) {
    if ($('btStage')) $('btStage').textContent = text;
    if ($('btPct')) $('btPct').textContent = Math.round(pct) + '%';
    if ($('btFill')) $('btFill').style.width = Math.max(1, Math.min(100, pct)) + '%';
    if ($('btElapsed')) $('btElapsed').textContent = ((performance.now() - progressT0) / 1000).toFixed(1) + 's';
    if (detail !== undefined && $('btStageDetail')) $('btStageDetail').textContent = detail;
}

function endProgress() {
    if ($('btCancelBtn')) $('btCancelBtn').style.display = 'none';
    setStage('完成', 100);
    setTimeout(() => {
        const wrap = $('btProgress');
        if (wrap) wrap.style.display = 'none';
    }, 900);
}

function setBusy(on, label) {
    running = on;
    ['btRunBtn', 'btMultiBtn', 'btCostBtn', 'btRollBtn'].forEach(id => {
        const b = $(id);
        if (b) b.disabled = on;
    });
    const run = $('btRunBtn');
    if (run) run.textContent = on ? (label || '计算中…') : '运行回测';
}

const TABLE_STORE = 'sb8-table-';

function loadTableCache(key) {
    try {
        const raw = localStorage.getItem(TABLE_STORE + key);
        if (!raw) return null;
        const o = JSON.parse(raw);
        if (!o?.priceGrid || !o?.data) return null;
        return o;
    } catch (_) {
        return null;
    }
}

function saveTableCache(key, table) {
    try {
        localStorage.setItem(TABLE_STORE + key, JSON.stringify(table));
    } catch (_) { /* 配额不足就放弃缓存 */ }
}

async function ensureTable(btP, histPrices, stageText) {
    const key = tableKey(btP) + '|' + histPrices.length;
    if (tableCache.key === key && tableCache.table) {
        setStage(stageText, 40, '命中内存缓存（同参数同窗口）');
        return tableCache.table;
    }
    const cached = loadTableCache(key);
    if (cached) {
        tableCache = { key, table: cached };
        setStage(stageText, 40, '命中本地缓存（同参数同窗口）');
        return cached;
    }
    const pool = getPool();
    const t0 = performance.now();
    const table = await pool.runTable(btP, histPrices, (done, total) => {
        if (cancelFlag) return;
        const pct = 40 * done / total;
        setStage(stageText, pct, `Greeks 查表 ${done}/${total} 格 · ${((performance.now() - t0) / 1000).toFixed(1)}s`);
    });
    tableCache = { key, table };
    saveTableCache(key, table);
    return table;
}

// ====== 主回测 ======
async function runBacktest(P0, opts = {}) {
    if (running) return;
    setBusy(true, '准备中…');
    try {
        const inputs = await readInputs(P0);
        setBusy(true, '回测中…');
        startProgress('构建 Greeks 查表');
        const stale = () => cancelFlag || opts.isStale?.();
        const { btP, P, slice, histPrices, costBps, freq } = inputs;

        const table = await ensureTable(btP, histPrices, '构建 Greeks 查表');
        if (stale()) throw new Error('已取消');

        setStage('逐日对冲', 45, `${slice.length} 个交易日 · ${FREQS.find(f => f[0] === freq)?.[1]}调仓`);
        const result = await backtestHedge(P, slice, table, freq, costBps, (cur, total) => {
            if (cancelFlag) return;
            const pct = 45 + 50 * cur / Math.max(1, total);
            setStage('逐日对冲与盯市', pct, `${cur}/${total} 个交易日`);
        });
        if (stale()) throw new Error('已取消');

        lastP = { ...P, code: inputs.code, costBps, freq };
        lastResult = result;
        renderHero(result, P, inputs);
        drawAll(result, lastP);
        endProgress();
        await nextFrame();
    } catch (e) {
        toast(e.message === '已取消' ? '已取消本次回测' : '回测失败：' + e.message, 'error', 5000);
    } finally {
        setBusy(false);
        setTimeout(() => {
            const wrap = $('btProgress');
            if (wrap && !running) wrap.style.display = 'none';
        }, 900);
    }
}

// ====== KPI ======
function renderHero(r, P, inputs) {
    const host = $('btHero');
    if (!host) return;
    const N = P.notional * 10000;
    const days = r.n;
    const pcts = v => v / N * 100;
    const eps = r.bookResidual;
    const epsRatio = Math.abs(eps) / Math.max(Math.abs(r.bookPnL), 1) * 100;
    const ann = (Math.pow(1 + r.bookPnL / N, 252 / Math.max(1, days)) - 1) * 100;
    const name = MARKET[inputs.code]?.name || inputs.code;
    const freqLabel = FREQS.find(f => f[0] === inputs.freq)?.[1] || inputs.freq;
    const bs = backtestStats(r);

    host.className = 'span-12 hero-card';
    host.innerHTML = `
    <div class="hero-card__top">
        <div class="hero-card__main">
            <div class="eyebrow">对冲回测 · ${name} · ${fmtDate(inputs.startDate)} – ${fmtDate(inputs.endDate)} · ${freqLabel}调仓 · 成本 ${inputs.costBps}bp · 名义 ${P.notional.toLocaleString()} 万元</div>
            <div class="hero-value-row">
                <span class="hero-value-label">账本盈亏</span>
                <span class="hero-value num ${signCls(r.bookPnL)}">${fmtMoney(r.bookPnL)}</span>
                <span class="hero-chip">占名义 ${pcts(r.bookPnL).toFixed(2)}% · 年化 ${ann >= 0 ? '+' : ''}${ann.toFixed(2)}%</span>
            </div>
            <div class="hero-meta">
                ${days} 个交易日 · 区间标的涨跌 ${fmtPct(r.totalReturn)} · 已实现波动 ${fmtPct(r.realizedVol)} ·
                最大回撤 ${fmtMoney(bs.maxDrawdown)} 元 · 最差单日 ${fmtMoney(bs.worstDay)} 元
            </div>
        </div>
        <div class="hero-card__terms">
            <div class="terms-grid">
                <div><span>未归因 ε</span><b class="num ${signCls(eps)}">${fmtMoney(eps)}</b><em>${epsRatio.toFixed(1)}% / 账本盈亏${epsRatio >= 50 ? ' · 分母效应' : ''}</em></div>
                <div><span>交易成本</span><b class="num">${fmtMoney(r.totalCost)}</b><em>${pcts(r.totalCost).toFixed(2)}% 名义</em></div>
                <div><span>覆盖率</span><b class="num">${(100 - Math.min(100, epsRatio)).toFixed(1)}%</b><em>Γ + Θ − 成本 对账本</em></div>
                <div><span>调仓频率</span><b class="num">${freqLabel}</b><em>${inputs.costBps}bp 单边</em></div>
            </div>
        </div>
    </div>
    <div class="kpi-grid kpi-grid--divided hero-kpis">
        <div class="kpi"><div class="kpi__label">对冲腿（费前）</div>
            <div class="kpi__value kpi__value--md ${signCls(r.hedgePnL)}">${fmtMoney(r.hedgePnL)}</div>
            <div class="kpi__foot">${pcts(r.hedgePnL).toFixed(2)}%N</div></div>
        <div class="kpi"><div class="kpi__label">负债腿盯市</div>
            <div class="kpi__value kpi__value--md ${signCls(r.liabPnL)}">${fmtMoney(r.liabPnL)}</div>
            <div class="kpi__foot">${pcts(r.liabPnL).toFixed(2)}%N</div></div>
        <div class="kpi"><div class="kpi__label">交易成本</div>
            <div class="kpi__value kpi__value--md">${fmtMoney(r.totalCost)}</div>
            <div class="kpi__foot">${pcts(r.totalCost).toFixed(2)}%N</div></div>
        <div class="kpi"><div class="kpi__label">未归因 ε</div>
            <div class="kpi__value kpi__value--md ${signCls(eps)}">${fmtMoney(eps)}</div>
            <div class="kpi__foot">${epsRatio.toFixed(1)}% / 账本盈亏${epsRatio >= 50 ? ' · 分母效应' : ''}</div></div>
        <div class="kpi"><div class="kpi__label">Gamma 归因</div>
            <div class="kpi__value kpi__value--md">${fmtMoney(r.bookGammaPnL)}</div>
            <div class="kpi__foot">${pcts(r.bookGammaPnL).toFixed(2)}%N</div></div>
        <div class="kpi"><div class="kpi__label">Theta 归因</div>
            <div class="kpi__value kpi__value--md">${fmtMoney(r.bookThetaPnL)}</div>
            <div class="kpi__foot">${pcts(r.bookThetaPnL).toFixed(2)}%N</div></div>
    </div>`;
}

// ====== 图表 ======
function drawAll(r, P) {
    drawPnl(r, P);
    drawWaterfall(r, P);
    drawPath(r, P);
    drawIV(r, P);
}

function drawPnl(r, P) {
    const cv = $('btCvPnl');
    if (!cv) return;
    const th = palette();
    const path = r.path;
    const xs = path.map((p, i) => [i, p.date]);
    const toSeries = (key, label, color, width, dash) => ({
        type: 'line',
        data: path.map((p, i) => [i, p[key]]),
        color, width, dash, label,
        format: v => fmtMoney(v) + '元',
    });
    chart(cv, {
        pad: { l: 58, r: 80, t: 14, b: 28 },
        x: {
            domain: [0, path.length - 1], tickCount: 6,
            format: i => {
                const d = path[Math.round(i)]?.date || '';
                return d ? `${d.slice(4, 6)}/${d.slice(6, 8)}` : '';
            },
        },
        y: { format: v => fmtMoney(v) },
        legend: 'end',
        series: [
            toSeries('bookCumPnL', '账本', th.series[0], 1.8),
            toSeries('cumPnL', '对冲腿', th.series[2], 1.3),
            toSeries('liabCumPnL', '负债腿', th.gold, 1.3),
        ],
        annotations: [{ type: 'hline', value: 0, label: '', color: th.text }],
        tooltip: {
            title: i => {
                const d = path[Math.round(i)]?.date || '';
                return d ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : '';
            },
        },
    });
    void xs; void P;
}

function drawWaterfall(r, P) {
    const cv = $('btCvWater');
    if (!cv) return;
    waterfall(cv, {
        notional: P.notional * 10000,
        items: [
            { label: 'Γ 归因', value: r.bookGammaPnL, type: 'delta' },
            { label: 'Θ 归因', value: r.bookThetaPnL, type: 'delta' },
            { label: '成本', value: -r.totalCost, type: 'delta' },
            { label: 'ε', value: r.bookResidual, type: 'delta' },
            { label: '账本', value: r.bookPnL, type: 'total' },
        ],
    });
}

function drawPath(r, P) {
    const cv = $('btCvPath');
    if (!cv) return;
    const th = palette();
    const path = r.path;
    chart(cv, {
        pad: { l: 56, r: 58, t: 14, b: 28 },
        x: {
            domain: [0, path.length - 1], tickCount: 6,
            format: i => {
                const d = path[Math.round(i)]?.date || '';
                return d ? `${d.slice(4, 6)}/${d.slice(6, 8)}` : '';
            },
        },
        y: { format: v => (v / 1000).toFixed(1) + 'k', label: '标的价格' },
        y2: { format: v => v.toFixed(2), label: 'Delta×S₀' },
        legend: 'end',
        series: [
            { type: 'line', data: path.map((p, i) => [i, p.S]), color: th.series[0], width: 1.6, label: '价格', format: v => v.toFixed(0) },
            { type: 'line', data: path.map((p, i) => [i, p.delta * r.s0]), color: th.gold, width: 1.2, yAxis: 2, label: 'Delta×S₀', format: v => v.toFixed(2) },
        ],
        annotations: [
            { type: 'hline', value: r.s0 * P.kiPct, label: '敲入', color: th.neg },
            { type: 'hline', value: r.s0 * P.koPct, label: '敲出', color: th.gold },
        ],
        tooltip: {
            title: i => {
                const d = path[Math.round(i)]?.date || '';
                return d ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : '';
            },
        },
    });
}

function drawIV(r, P) {
    const cv = $('btCvIV');
    if (!cv) return;
    const th = palette();
    const xs = r.rv20.map(x => [x.idx, x.rv]);
    const xs60 = r.rv60.map(x => [x.idx, x.rv]);
    chart(cv, {
        pad: { l: 46, r: 58, t: 14, b: 28 },
        x: {
            domain: [0, r.path.length - 1], tickCount: 5,
            format: i => {
                const d = r.path[Math.round(i)]?.date || '';
                return d ? `${d.slice(4, 6)}/${d.slice(6, 8)}` : '';
            },
        },
        y: { format: v => (v * 100).toFixed(0) + '%' },
        legend: 'end',
        series: [
            { type: 'line', data: xs, color: th.series[2], width: 1.5, label: 'RV20', format: v => (v * 100).toFixed(1) + '%' },
            { type: 'line', data: xs60, color: th.series[4], width: 1.2, label: 'RV60', format: v => (v * 100).toFixed(1) + '%' },
            { type: 'line', data: [[0, P.vol], [r.path.length - 1, P.vol]], color: th.gold, width: 1.2, dash: [4, 3], label: 'IV', format: v => (v * 100).toFixed(1) + '%' },
        ],
        annotations: [],
    });
}

// ====== 多频率 ======
async function runMulti(P0) {
    if (running) return;
    setBusy(true, '准备中…');
    try {
        const inputs = await readInputs(P0);
        setBusy(true, '对比中…');
        startProgress('构建 Greeks 查表');
        const { btP, P, slice, histPrices, costBps } = inputs;
        const table = await ensureTable(btP, histPrices, '构建 Greeks 查表');
        const N = P.notional * 10000;
        const rows = [];
        const freqs = ['daily', 'weekly', 'monthly'];
        for (let i = 0; i < freqs.length; i++) {
            if (cancelFlag) throw new Error('已取消');
            setStage(`回测 ${FREQS.find(f => f[0] === freqs[i])[1]}`, 45 + 50 * i / freqs.length, `频率 ${i + 1}/${freqs.length}`);
            const r = await backtestHedge(P, slice, table, freqs[i], costBps);
            rows.push({ freq: freqs[i], r, N });
        }
        renderMulti(rows);
        endProgress();
    } catch (e) {
        toast(e.message === '已取消' ? '已取消' : '多频率对比失败：' + e.message, 'error');
    } finally {
        setBusy(false);
        setTimeout(() => { const wrap = $('btProgress'); if (wrap && !running) wrap.style.display = 'none'; }, 900);
    }
}

function renderMulti(rows) {
    const panel = $('btMultiPanel');
    const body = $('btMultiBody');
    if (!panel || !body) return;
    panel.hidden = false;
    const best = Math.max(...rows.map(x => x.r.bookPnL));
    body.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr>
            <th>频率</th><th class="num">账本盈亏</th><th class="num">占名义</th><th class="num">对冲腿</th>
            <th class="num">负债腿</th><th class="num">成本</th><th class="num">Γ 归因</th><th class="num">Θ 归因</th><th class="num">ε</th>
        </tr></thead>
        <tbody>${rows.map(({ freq, r, N }) => {
            const isBest = r.bookPnL === best;
            return `<tr>
                <td class="table__rowlabel">${FREQS.find(f => f[0] === freq)[1]}${isBest ? ' <span class="badge badge--pos">最优</span>' : ''}</td>
                <td class="num ${signCls(r.bookPnL)}">${fmtMoney(r.bookPnL)}</td>
                <td class="num">${(r.bookPnL / N * 100).toFixed(2)}%</td>
                <td class="num">${fmtMoney(r.hedgePnL)}</td>
                <td class="num">${fmtMoney(r.liabPnL)}</td>
                <td class="num">${fmtMoney(r.totalCost)}</td>
                <td class="num">${fmtMoney(r.bookGammaPnL)}</td>
                <td class="num">${fmtMoney(r.bookThetaPnL)}</td>
                <td class="num">${fmtMoney(r.bookResidual)}</td>
            </tr>`;
        }).join('')}</tbody>
    </table></div>
    <div class="kpi__foot" style="margin-top:8px">
        表内金额单位元；名义本金 = 各频率同一窗口。ε 为未归因项（离散对冲误差），占比在账本基数较小时会放大，属分母效应。
    </div>`;
    exportCSV([
        ['频率', '账本盈亏', '占名义%', '对冲腿', '负债腿', '成本', 'Gamma', 'Theta', 'epsilon'],
        ...rows.map(({ freq, r, N }) => [
            FREQS.find(f => f[0] === freq)[1], r.bookPnL.toFixed(2), (r.bookPnL / N * 100).toFixed(3),
            r.hedgePnL.toFixed(2), r.liabPnL.toFixed(2), r.totalCost.toFixed(2),
            r.bookGammaPnL.toFixed(2), r.bookThetaPnL.toFixed(2), r.bookResidual.toFixed(2),
        ]),
    ], 'snowball-multi-freq');
}

// ====== 成本扫描 ======
async function runCostScan(P0) {
    if (running) return;
    setBusy(true, '准备中…');
    try {
        const inputs = await readInputs(P0);
        setBusy(true, '扫描中…');
        startProgress('构建 Greeks 查表');
        const { btP, P, slice, histPrices, freq } = inputs;
        const table = await ensureTable(btP, histPrices, '构建 Greeks 查表');
        const N = P.notional * 10000;
        const data = [];
        for (let i = 0; i < COST_SCAN.length; i++) {
            if (cancelFlag) throw new Error('已取消');
            const cb = COST_SCAN[i];
            setStage(`成本 ${cb}bp`, 45 + 50 * i / COST_SCAN.length, `${i + 1}/${COST_SCAN.length}`);
            const r = await backtestHedge(P, slice, table, freq, cb);
            data.push({ costBps: cb, pnl: r.bookPnL, cost: r.totalCost, N });
        }
        renderCost(data, freq);
        endProgress();
    } catch (e) {
        toast(e.message === '已取消' ? '已取消' : '成本扫描失败：' + e.message, 'error');
    } finally {
        setBusy(false);
        setTimeout(() => { const wrap = $('btProgress'); if (wrap && !running) wrap.style.display = 'none'; }, 900);
    }
}

function renderCost(data, freq) {
    const panel = $('btCostPanel');
    if (panel) panel.hidden = false;
    const cv = $('btCvCost');
    if (!cv) return;
    const th = palette();
    const breakeven = data.find(d => d.pnl <= 0);
    chart(cv, {
        pad: { l: 52, r: 24, t: 14, b: 30 },
        x: { tickCount: 6, format: v => `${v}bp` },
        y: { format: v => fmtMoney(v) },
        legend: 'end',
        series: [
            {
                type: 'line', data: data.map(d => [d.costBps, d.pnl]), color: th.series[0],
                width: 1.8, dots: true, dotR: 2.6, label: '账本盈亏',
                format: v => fmtMoney(v) + '元',
            },
        ],
        annotations: [
            { type: 'hline', value: 0, label: '', color: th.text },
            ...(breakeven ? [{ type: 'vline', value: breakeven.costBps, label: `盈亏平衡 ${breakeven.costBps}bp`, color: th.neg }] : []),
        ],
        tooltip: { title: v => `单边成本 ${v}bp · ${FREQS.find(f => f[0] === freq)[1]}调仓` },
    });
    exportCSV([['成本bps', '账本盈亏', '成本合计'], ...data.map(d => [d.costBps, d.pnl.toFixed(2), d.cost.toFixed(2)])], 'snowball-cost-scan');
}

// ====== 逐年滚动 ======
async function runRolling(P0) {
    if (running) return;
    setBusy(true, '准备中…');
    try {
        const inputs = await readInputs(P0);
        setBusy(true, '滚动中…');
        startProgress('构建 Greeks 查表');
        const { btP, P, slice, histPrices, costBps, freq } = inputs;
        const table = await ensureTable(btP, histPrices, '构建 Greeks 查表');
        const y0 = parseInt(inputs.startDate.slice(0, 4), 10);
        const y1 = parseInt(inputs.endDate.slice(0, 4), 10);
        const rows = [];
        for (let y = y0; y <= y1; y++) {
            if (cancelFlag) throw new Error('已取消');
            const ySlice = slice.filter(([d]) => d.startsWith(String(y)));
            if (ySlice.length < 20) continue;
            setStage(`${y} 年`, 45 + 50 * (y - y0 + 1) / Math.max(1, y1 - y0 + 1), `${ySlice.length} 个交易日`);
            const yP = { ...P, s0: ySlice[0][1] };
            const r = await backtestHedge(yP, ySlice, table, freq, costBps);
            rows.push({ year: y, r, N: yP.notional * 10000 });
        }
        renderRolling(rows);
        endProgress();
    } catch (e) {
        toast(e.message === '已取消' ? '已取消' : '逐年滚动失败：' + e.message, 'error');
    } finally {
        setBusy(false);
        setTimeout(() => { const wrap = $('btProgress'); if (wrap && !running) wrap.style.display = 'none'; }, 900);
    }
}

function renderRolling(rows) {
    const panel = $('btRollPanel');
    const body = $('btRollBody');
    if (!panel || !body) return;
    panel.hidden = false;
    if (!rows.length) {
        body.innerHTML = '<div class="state">窗口内没有满 20 个交易日的年度</div>';
        return;
    }
    body.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr><th>年度</th><th class="num">账本盈亏</th><th class="num">占名义</th><th class="num">标的涨跌</th><th class="num">已实现波动</th><th class="num">成本</th></tr></thead>
        <tbody>${rows.map(({ year, r, N }) => `<tr>
            <td class="table__rowlabel">${year}</td>
            <td class="num ${signCls(r.bookPnL)}">${fmtMoney(r.bookPnL)}</td>
            <td class="num">${(r.bookPnL / N * 100).toFixed(2)}%</td>
            <td class="num">${fmtPct(r.totalReturn)}</td>
            <td class="num">${fmtPct(r.realizedVol)}</td>
            <td class="num">${fmtMoney(r.totalCost)}</td>
        </tr>`).join('')}</tbody>
    </table></div>`;
}

// ====== 工具 ======
function nextFrame() {
    return new Promise(r => {
        let done = false;
        const fire = () => {
            if (done) return;
            done = true;
            r();
        };
        requestAnimationFrame(() => requestAnimationFrame(fire));
        setTimeout(fire, 220);
    });
}
