// lifecycle.js - 存续监控：已存续月数 + 当前标的价/波动率 → 剩余期重估、障碍距离、观察日程
import { state, set, buildParams, MARKET } from '../shell/store.js';
import { getPool } from '../workers/pool.js';
import { expectedLife, modelLabel } from '../core/analytics.js';
import { barrierDistances } from '../core/portfolio.js';
import { fmtVal, fmtPct, fmtMoney, greeksToMoney, signCls } from '../core/format.js';
import { pvDistribution, pathBand, koEvolution } from '../charts/data.js';
import { chart } from '../charts/chart.js';
import { exportPNG, palette } from '../charts/canvas.js';
import { toast } from '../ui/toast.js';

const $ = id => document.getElementById(id);

let last = null;
let busy = false;
const charts = {};

const GREEKS = [
    { key: 'delta', label: 'Delta', note: '标的变动 1% 的金额敞口' },
    { key: 'gamma', label: 'Gamma', note: 'Delta 对标的变动的敏感度' },
    { key: 'vega', label: 'Vega', note: '波动率 1% 变化的敞口' },
    { key: 'theta', label: 'Theta', note: '时间推进一日的衰减' },
    { key: 'rho', label: 'Rho', note: '利率变化的敞口' },
    { key: 'rhoQ', label: 'Rho(Q)', note: '股息率变化的敞口' },
];

const TPL = `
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
`;

export function createView() {
    const view = {
        mount(el) {
            el.innerHTML = TPL;
            wire();
            syncInputs(true);
        },
        async enter() {
            syncInputs(true);
            if (!last) await runCurrent({});
        },
        async run(P, opts = {}) {
            await runCurrent(opts);
        },
        themeChanged() {
            if (last) drawCharts(last);
        },
        exportImage() {
            if ($('lcCvBand')) exportPNG($('lcCvBand'), 'snowball-lifecycle-path');
        },
        paramsChanged(reason) {
            if (reason !== 'field') syncInputs(true);
            else syncInputs(false);
            updateRemain();
        },
    };
    return view;
}

function num(v, fb = 0) {
    const x = parseFloat(v);
    return Number.isFinite(x) ? x : fb;
}

function syncInputs(force) {
    const spotEl = $('lcSpot'), volEl = $('lcVol'), elEl = $('lcElapsed'), kiEl = $('lcKI');
    if (!spotEl) return;
    const setVal = (el, v) => {
        if (!el || (!force && el === document.activeElement)) return;
        if (el.type === 'checkbox') el.checked = !!v;
        else if (String(el.value) !== String(v)) el.value = v;
    };
    setVal(spotEl, state.curS);
    setVal(volEl, state.curVol);
    setVal(elEl, state.elapsed);
    setVal(kiEl, !!state.knockedIn);
    updateRemain();
}

function updateRemain() {
    const rem = $('lcRemain');
    if (!rem) return;
    const tenor = parseInt(state.tenor, 10) || 0;
    const el = num(state.elapsed, 0);
    rem.value = Math.max(0, Math.round((tenor - el) * 10) / 10);
    const hint = $('lcHint');
    if (hint) {
        hint.textContent = `已存续 ${Math.min(el, tenor).toFixed(1)} / ${tenor} 月 · 观测点按发行后整月对齐，估值日可为任意时点 · 存续估值默认 4,096 路径`;
    }
}

function wire() {
    const onNum = (id, key) => {
        const el = $(id);
        if (!el) return;
        el.addEventListener('input', () => {
            const v = el.value === '' ? '' : parseFloat(el.value);
            if (v === '' || !Number.isFinite(v)) return;
            set({ [key]: v }, 'field');
            updateRemain();
        });
    };
    onNum('lcSpot', 'curS');
    onNum('lcVol', 'curVol');
    onNum('lcElapsed', 'elapsed');
    $('lcKI')?.addEventListener('change', e => {
        set({ knockedIn: e.target.checked }, 'field');
    });
    $('lcExportBand')?.addEventListener('click', () => {
        if ($('lcCvBand')) exportPNG($('lcCvBand'), 'snowball-lifecycle-path');
    });
}

function setBadge(text, kind = 'quiet') {
    const el = $('lcBadge');
    if (!el) return;
    el.textContent = text;
    el.className = 'badge ' + (kind === 'ok' ? 'badge--pos' : kind === 'warn' ? 'badge--warn' : 'badge--quiet');
}

async function runCurrent(opts = {}) {
    if (busy) return;
    const stale = () => opts.isStale?.();
    const P = buildParams();
    const elapsed = Math.max(0, Math.min(num(state.elapsed, 0), P.tenorMonths));
    const spot = num(state.curS, P.s0);
    const volPct = num(state.curVol, P.vol * 100);
    const vol = volPct / 100;
    if (!(P.tenorMonths - elapsed > 1e-6)) {
        renderExpired(P, elapsed);
        setBadge('已到期', 'warn');
        return;
    }
    if (!(spot > 0) || !(vol > 0)) {
        toast('当前标的价与波动率必须大于 0', 'error');
        return;
    }
    busy = true;
    setBadge('计算中', 'quiet');
    const btn = $('runBtn');
    if (btn) { btn.disabled = true; btn.textContent = '计算中…'; }
    try {
        const nPaths = Math.min(P.nPaths, 4096);
        const res = await getPool().runLifecycle(P, {
            elapsedMonths: elapsed,
            spot,
            vol,
            rf: P.rf,
            div: P.div,
            knockedIn: !!state.knockedIn,
            nPaths,
            detail: true,
        });
        if (stale()) return;
        const Pview = {
            ...P,
            s0: spot,
            tenorMonths: res.remainingMonths,
            tenorYears: res.remainingMonths / 12,
            nSteps: res.nSteps,
            nPaths: res.nPaths,
            strikeRef: P.strikeRef || P.s0,
            lockoutMonths: Math.max(0, P.lockoutMonths - elapsed),
        };
        last = { P, Pview, res, elapsed, spot, vol, volPct, knockedIn: !!state.knockedIn };
        render(last);
        setBadge('已计算', 'ok');
    } catch (e) {
        console.error(e);
        toast('存续估值失败：' + e.message, 'error', 5000);
        setBadge('失败', 'warn');
    } finally {
        busy = false;
        if (btn) { btn.disabled = false; btn.textContent = '运行'; }
    }
}

function renderExpired(P, elapsed) {
    const hero = $('lcHero');
    if (!hero) return;
    hero.className = 'span-12 hero-card';
    hero.innerHTML = `
        <div class="eyebrow">存续监控 · ${MARKET[state.code]?.name || state.code}</div>
        <div class="hero-value-row"><span class="hero-value-label">已到期</span><span class="hero-value" style="font-size:34px">${elapsed.toFixed(1)} / ${P.tenorMonths} 月</span></div>
        <div class="hero-meta">剩余期限不足，无法继续估值。请把「已存续」调到期限以内，或更换期限。</div>`;
    ['lcCvBand', 'lcCvPV', 'lcCvEvo'].forEach(id => {
        const cv = $(id);
        if (!cv) return;
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, cv.width, cv.height);
    });
    if ($('lcGreeks')) $('lcGreeks').innerHTML = '<div class="state">已到期</div>';
    if ($('lcSchedule')) $('lcSchedule').innerHTML = '<div class="state">已到期</div>';
}

function render(d) {
    const { P, Pview, res, elapsed, spot, vol, volPct, knockedIn } = d;
    const name = MARKET[state.code]?.name || state.code;
    const ref = P.strikeRef || P.s0;
    const N = P.notional * 10000;
    const kiPrice = ref * P.kiPct;
    const dist = barrierDistances(P, spot, res.schedule);
    const koPrice = dist.koPrice;
    const pnlPct = (res.price - 1);
    const life = expectedLife(res, Pview);
    const model = modelLabel(P);
    const couponTxt = P.couponTiered
        ? `${(P.couponEarly * 100).toFixed(1)}→${(P.couponLate * 100).toFixed(1)}%`
        : `${(P.couponRate * 100).toFixed(2)}%`;
    const nextObs = res.schedule[0];
    const statusText = knockedIn ? '已敲入' : '存续中';

    // 障碍位置条
    const lo = Math.min(kiPrice * 0.86, spot * 0.86, koPrice * 0.9);
    const hi = Math.max(koPrice * 1.06, spot * 1.06, kiPrice * 1.15);
    const pct = v => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100));
    const kiP = pct(kiPrice), koP = pct(koPrice), spP = pct(spot);
    const koDist = dist.koDistance;
    const barrierMap = `
    <div class="barrier-map">
        <div class="barrier-map__head">
            <span>障碍位置 · 相对期初 ${ref.toFixed(2)}</span>
            <span class="barrier-map__dists">
                <span>敲入距离 <b class="${knockedIn ? 'neg' : 'pos'}">${knockedIn ? '已触发' : `−${(dist.kiDistance * 100).toFixed(1)}%`}</b></span>
                <span>敲出距离 <b class="${koDist >= 0 ? 'pos' : 'neg'}">${koDist === null ? '—' : `${koDist >= 0 ? '+' : ''}${(koDist * 100).toFixed(1)}%`}</b></span>
            </span>
        </div>
        <div class="barrier-map__track" style="--ki-p:${kiP.toFixed(1)}%;--ko-p:${koP.toFixed(1)}%">
            <div class="barrier-map__rail"></div>
            <div class="barrier-map__tick barrier-map__tick--ki" style="left:${kiP.toFixed(1)}%"><span>敲入 ${kiPrice.toFixed(2)}</span></div>
            <div class="barrier-map__tick barrier-map__tick--ko" style="left:${koP.toFixed(1)}%"><span>${nextObs ? '下一敲出' : '敲出'} ${koPrice.toFixed(2)}</span></div>
            <div class="barrier-map__spot" style="left:${spP.toFixed(1)}%"><span>现价 ${spot.toFixed(2)}</span></div>
        </div>
    </div>`;

    const hero = $('lcHero');
    hero.className = 'span-12 hero-card';
    hero.innerHTML = `
    <div class="hero-card__top">
        <div class="hero-card__main">
            <div class="eyebrow">存续监控 · ${name} · 已存续 ${elapsed.toFixed(1)} / ${P.tenorMonths} 月 · ${statusText}</div>
            <div class="hero-value-row">
                <span class="hero-value-label">当前理论价值</span>
                <span class="hero-value num">${fmtVal(res.price)}</span>
                <span class="hero-chip">相对面值 ${pnlPct >= 0 ? '+' : ''}${(pnlPct * 100).toFixed(2)}%</span>
            </div>
            <div class="hero-meta">
                剩余 ${res.remainingMonths.toFixed(1)} 月 · ${res.nPaths.toLocaleString()} 路径 · ${model} ·
                当前标的 ${spot.toFixed(2)}（期初 ${(spot / ref * 100).toFixed(1)}%）· 波动率 ${volPct.toFixed(2)}%<br />
                标准误 ${res.priceSE.toFixed(4)} · 假设估值日前未敲出${knockedIn ? '，已敲入状态由用户标记' : ''}
            </div>
        </div>
        <div class="hero-card__terms">
            <div class="terms-grid">
                <div><span>下一敲出价</span><b class="num">${nextObs ? koPrice.toFixed(2) : '—'}</b><em>${nextObs ? `第 ${nextObs.month} 月观察 · 距今 ${nextObs.remainingMonths.toFixed(1)} 月` : '无剩余观察日'}</em></div>
                <div><span>敲入价</span><b class="num">${kiPrice.toFixed(2)}</b><em>${(P.kiPct * 100).toFixed(0)}% × 期初</em></div>
                <div><span>应计票息</span><b class="num">${(res.accruedCoupon * 100).toFixed(2)}%</b><em>若敲出/未敲入到期支付 · ${couponTxt}</em></div>
                <div><span>名义本金</span><b class="num">${P.notional.toLocaleString()} 万</b><em>${P.couponTiered ? '分段票息' : '固定票息'}</em></div>
            </div>
        </div>
    </div>
    ${barrierMap}
    <div class="kpi-grid kpi-grid--divided hero-kpis">
        <div class="kpi"><div class="kpi__label">剩余敲出概率</div>
            <div class="kpi__value" style="color:var(--hero-pos)">${fmtPct(res.koProb)}</div>
            <div class="kpi__foot">估值日后敲出</div></div>
        <div class="kpi"><div class="kpi__label">剩余敲入概率</div>
            <div class="kpi__value" style="color:var(--hero-neg)">${fmtPct(res.kiProb)}</div>
            <div class="kpi__foot">${knockedIn ? '已敲入且未敲出' : '敲入且未敲出'}</div></div>
        <div class="kpi"><div class="kpi__label">亏损概率</div>
            <div class="kpi__value">${fmtPct(res.kiLossProb)}</div>
            <div class="kpi__foot">敲入且到期价低于期初</div></div>
        <div class="kpi"><div class="kpi__label">剩余存续概率</div>
            <div class="kpi__value">${fmtPct(res.surviveProb)}</div>
            <div class="kpi__foot">到期未敲入、未敲出</div></div>
        <div class="kpi"><div class="kpi__label">期望剩余存续</div>
            <div class="kpi__value">${life.months.toFixed(1)}<span class="kpi__unit">月</span></div>
            <div class="kpi__foot">剩余期间加权</div></div>
        <div class="kpi"><div class="kpi__label">Delta 敞口</div>
            <div class="kpi__value ${signCls(greeksToMoney(res.greeks, spot, P.notional).delta)}">${fmtMoney(greeksToMoney(res.greeks, spot, P.notional).delta)}<span class="kpi__unit">元</span></div>
            <div class="kpi__foot">标的每变动 1% 的金额</div></div>
    </div>`;

    // Greeks 卡片
    const money = greeksToMoney(res.greeks, spot, P.notional);
    if ($('lcNotional')) $('lcNotional').textContent = P.notional.toLocaleString();
    if ($('lcGreeks')) {
        $('lcGreeks').innerHTML = GREEKS.map(g => {
            const m = money[g.key];
            return `<div class="kpi">
                <div class="kpi__label">${g.label}<span class="kpi__foot" style="margin-left:auto">${res.greeks[g.key].toExponential(2)}</span></div>
                <div class="kpi__value kpi__value--md ${signCls(m)}">${fmtMoney(m)}<span class="kpi__unit">元</span></div>
                <div class="kpi__foot">${g.note}</div>
            </div>`;
        }).join('');
    }

    // 观察日程
    renderSchedule(P, res, spot);

    // 图表
    drawCharts(d);
}

function renderSchedule(P, res, spot) {
    const host = $('lcSchedule');
    if (!host) return;
    if (!res.schedule.length) {
        host.innerHTML = '<div class="state">无剩余观察日</div>';
        return;
    }
    const tiered = P.couponTiered;
    const cEarly = tiered ? (P.couponEarly ?? P.couponRate) : P.couponRate;
    const cLate = tiered ? (P.couponLate ?? P.couponRate) : P.couponRate;
    const cSwitch = tiered ? (P.couponSwitchMonth || 1) : 1;
    host.innerHTML = `<table class="table table--compact">
        <thead><tr><th>观察月</th><th class="num">距今(月)</th><th class="num">敲出价</th><th class="num">较现价</th><th class="num">敲出累计票息</th></tr></thead>
        <tbody>${res.schedule.map((r, i) => {
            const rate = tiered ? (r.obsIdx >= cSwitch ? cLate : cEarly) : P.couponRate;
            const cp = rate * (r.month / 12);
            const dist = r.bar / spot - 1;
            return `<tr style="${i === 0 ? 'background:var(--accent-soft)' : ''}">
                <td class="table__rowlabel">第 ${r.month} 月${i === 0 ? ' · 下一期' : ''}</td>
                <td class="num">${r.remainingMonths.toFixed(1)}</td>
                <td class="num">${r.bar.toFixed(2)}</td>
                <td class="num ${dist >= 0 ? 'pos' : 'neg'}">${dist >= 0 ? '+' : ''}${(dist * 100).toFixed(1)}%</td>
                <td class="num">${(cp * 100).toFixed(2)}%</td>
            </tr>`;
        }).join('')}</tbody></table>`;
}

function drawCharts(d) {
    if (!d) return;
    drawBand(d);
    drawPV(d);
    drawEvo(d);
}

function drawBand(d) {
    const cv = $('lcCvBand');
    if (!cv) return;
    const { P, Pview, res, spot } = d;
    const th = palette();
    const ref = P.strikeRef || P.s0;
    const ki = P.kiPct * ref;
    const nextObs = res.schedule[0];
    const ko = nextObs ? nextObs.bar : ref * (P.koMode === 'descending' ? P.koStartPct : P.koPct);
    const band = pathBand(res, Pview, 16);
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
    band.samples.forEach((line, i) => {
        series.push({
            type: 'line', data: line, color: th.series[3], width: 0.65, opacity: 0.42,
            label: i === 0 ? '样本路径' : undefined, legend: false, format: v => v.toFixed(0),
        });
    });
    series.push({
        type: 'line', data: xs.map((m, i) => [m, band.p[2][i]]),
        color: th.series[0], width: 1.8, label: '中位数', format: v => v.toFixed(0),
    });
    const anns = [];
    const close = (a, b) => Math.abs(a - b) / Math.max(1, b) < 0.004;
    if (close(ko, spot)) anns.push({ type: 'hline', value: ko, label: `现价 = 下一敲出 ${ko.toFixed(0)}`, color: th.gold });
    else anns.push({ type: 'hline', value: ko, label: `下一敲出 ${ko.toFixed(0)}`, color: th.gold });
    if (!close(spot, ko) && !close(spot, ref)) anns.push({ type: 'hline', value: spot, label: '现价', color: th.text });
    if (!close(ref, spot) && !close(ref, ko)) anns.push({ type: 'hline', value: ref, label: '期初', color: th.text });
    anns.push({ type: 'hline', value: ki, label: `敲入 ${ki.toFixed(0)}`, color: th.neg });
    charts.band = chart(cv, {
        pad: { l: 52, r: 64, t: 14, b: 26 },
        x: { domain: [0, Pview.tenorMonths], tickCount: 6, format: v => `${v.toFixed(0)}月` },
        y: { domain: band.domain, format: v => (v / 1000).toFixed(1) + 'k', label: '价格', tickCount: 4 },
        legend: 'end',
        series,
        annotations: anns,
        tooltip: { title: v => `剩余 ${v.toFixed(1)} 月` },
    });
}

function drawPV(d) {
    const cv = $('lcCvPV');
    if (!cv) return;
    const th = palette();
    const dist = pvDistribution(d.res);
    const data = [];
    for (let i = 0; i < dist.nSamples; i++) {
        data.push([dist.pMin + (dist.pMax - dist.pMin) * i / (dist.nSamples - 1), dist.density[i]]);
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
            { type: 'vline', value: dist.var95, label: `VaR95 ${dist.var95.toFixed(3)}`, color: th.neg },
            { type: 'vline', value: dist.mean, label: `均值 ${dist.mean.toFixed(3)}`, color: th.text },
        ],
        tooltip: { title: v => `当前价值 ${v.toFixed(3)}` },
    });
}

function drawEvo(d) {
    const cv = $('lcCvEvo');
    if (!cv) return;
    const th = palette();
    const { Pview, res } = d;
    const ev = koEvolution(res, Pview);
    const stride = Math.max(1, Math.round(ev.points.length / 260));
    const pts = ev.points.filter((_, i) => i % stride === 0 || i === ev.points.length - 1);
    const xs = pts.map(p => p.m);
    const koLine = pts.map(p => [p.m, p.ko]);
    const kiLine = pts.map(p => [p.m, p.ki]);
    const aliveLine = pts.map(p => [p.m, Math.max(0, 1 - p.ko - p.ki)]);
    charts.evo = chart(cv, {
        pad: { l: 46, r: 86, t: 14, b: 26 },
        x: { domain: [0, Pview.tenorMonths], tickCount: 6, format: v => `${v.toFixed(0)}月` },
        y: { domain: [0, 1], format: v => (v * 100).toFixed(0) + '%', tickCount: 4 },
        legend: 'end',
        series: [
            { type: 'band', data: xs.map((x, i) => [x, kiLine[i][1]]), lower: xs.map(x => [x, 0]), color: th.neg, opacity: 0.07 },
            { type: 'step', data: koLine, color: th.gold, width: 1.7, label: '累计敲出', format: v => (v * 100).toFixed(1) + '%' },
            { type: 'step', data: kiLine, color: th.neg, width: 1.7, label: '累计敲入', format: v => (v * 100).toFixed(1) + '%' },
            { type: 'step', data: aliveLine, color: th.series[0], width: 1.3, dash: [4, 3], label: '存续', format: v => (v * 100).toFixed(1) + '%' },
        ],
        tooltip: { title: v => `剩余 ${v.toFixed(1)} 月` },
    });
}
