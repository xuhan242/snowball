// stress.js - 压力测试：波动率/价格阶梯、历史危机、5×5 组合矩阵
// 全部情景共用一组 Sobol 随机数（CRN），只重算 PV，ΔPV 与基准严格可比。
import { state, MARKET, buildParams } from '../shell/store.js';
import { generateNormals } from '../core/sobol.js';
import { priceWithNormals } from '../core/pricing.js';
import { buildVolScenarios, buildSpotScenarios, buildMatrixScenarios, buildCrisisScenarios } from '../core/stress.js';
import { fmtVal, fmtMoney } from '../core/format.js';
import { chart } from '../charts/chart.js';
import { heatmap } from '../charts/heatmap.js';
import { exportPNG, palette } from '../charts/canvas.js';
import { toast } from '../ui/toast.js';

const $ = id => document.getElementById(id);

let result = null;
let running = false;

const TPL = `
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
`;

export function createView() {
    return {
        mount(el) {
            el.innerHTML = TPL;
            $('stressRunBtn')?.addEventListener('click', () => run(buildParams()));
            document.querySelectorAll('#view-stress [data-st-export]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.dataset.stExport === 'matrix' ? 'stCvMatrix' : 'stCvTornado';
                    if ($(id) && result) exportPNG($(id), `snowball-stress-${btn.dataset.stExport}`);
                });
            });
        },
        async enter() {
            if (!result) setState('待计算', 'quiet');
        },
        async run(P, opts) {
            await run(P, opts);
        },
        themeChanged() {
            if (result) draw(result);
        },
        exportImage() {
            if (result && $('stCvTornado')) exportPNG($('stCvTornado'), 'snowball-stress');
        },
        paramsChanged() {
            if (result) setState('参数已变更，需重跑', 'warn');
        },
    };
}

function setState(text, kind) {
    const el = $('stressState');
    if (!el) return;
    el.textContent = text;
    el.className = 'badge ' + (kind === 'ok' ? 'badge--pos' : kind === 'warn' ? 'badge--warn' : 'badge--quiet');
}

function setProgress(text, pct) {
    const wrap = $('stressProgress');
    if (wrap) wrap.style.display = '';
    if ($('stressStage')) $('stressStage').textContent = text;
    if ($('stressPct')) $('stressPct').textContent = Math.round(pct) + '%';
    if ($('stressFill')) $('stressFill').style.width = Math.max(1, pct) + '%';
}

async function run(P, opts = {}) {
    if (running) return;
    if (!P) {
        toast('参数不可用，请先在「定价分析」里运行一次', 'error');
        return;
    }
    running = true;
    const btn = $('stressRunBtn');
    if (btn) { btn.disabled = true; btn.textContent = '计算中…'; }
    setState('计算中', 'quiet');
    try {
        const normals = generateNormals(P.nPaths, P.nSteps);
        const volSc = buildVolScenarios(P);
        const spotSc = buildSpotScenarios(P);
        const matrixSc = buildMatrixScenarios(P);
        const crisisSc = await buildCrisisScenarios(P);
        const all = [...volSc, ...spotSc, ...matrixSc, ...crisisSc];
        const stale = () => opts.isStale?.();

        setProgress('基准定价', 2);
        const basePv = priceWithNormals(P, normals);
        const pvs = [];
        for (let i = 0; i < all.length; i++) {
            const sc = all[i];
            pvs.push(priceWithNormals(sc.P_prime, normals));
            if (i % 2 === 0) {
                setProgress(`情景 ${i + 1}/${all.length}`, 4 + 92 * (i + 1) / all.length);
                await new Promise(r => setTimeout(r, 0));
            }
            if (stale()) return;
        }
        const pack = (arr, off) => arr.map((sc, k) => ({
            label: sc.label,
            pv: pvs[off + k],
            dpv: pvs[off + k] - basePv,
            dpvBp: (pvs[off + k] - basePv) * 10000,
            dpvMoney: (pvs[off + k] - basePv) * P.notional * 10000,
            shock: sc.shock !== undefined ? sc.shock : (sc.volShock ?? 0),
            crisisVol: sc.crisisVol,
        }));
        result = {
            P,
            basePv,
            vol: pack(volSc, 0),
            spot: pack(spotSc, volSc.length),
            matrix: pack(matrixSc, volSc.length + spotSc.length),
            crisis: pack(crisisSc, volSc.length + spotSc.length + matrixSc.length),
        };
        setProgress('完成', 100);
        render(result);
        setState('已计算', 'ok');
        if (!opts.isStale) toast('压力测试完成', 'ok');
    } catch (e) {
        console.error(e);
        toast('压力测试失败：' + e.message, 'error');
        setState('失败', 'warn');
    } finally {
        running = false;
        setTimeout(() => {
            const wrap = $('stressProgress');
            if (wrap) wrap.style.display = 'none';
        }, 800);
        if (btn) { btn.disabled = false; btn.textContent = '运行压力测试'; }
    }
}

function render(r) {
    const P = r.P;
    const name = MARKET[state.code]?.name || state.code;
    if ($('stressBase')) $('stressBase').textContent = fmtVal(r.basePv);
    if ($('stressBaseFoot')) {
        $('stressBaseFoot').textContent = `${name} · 期限 ${P.tenorMonths} 月 · 波动率 ${(P.vol * 100).toFixed(1)}% · 敲入 ${(P.kiPct * 100).toFixed(0)}% · ${P.nPaths.toLocaleString()} 路径 CRN`;
    }

    const all = [...r.vol, ...r.spot, ...r.matrix, ...r.crisis];
    const worst = all.reduce((a, b) => (b.dpv < a.dpv ? b : a), all[0]);
    const best = all.reduce((a, b) => (b.dpv > a.dpv ? b : a), all[0]);
    const N = P.notional * 10000;
    const eps = all.filter(x => x.dpv < 0).length;

    $('stressKpi').innerHTML = `<div class="kpi-grid kpi-grid--divided">
        <div class="kpi"><div class="kpi__label">最劣情景</div>
            <div class="kpi__value kpi__value--md neg">${fmtVal(worst.pv)}</div>
            <div class="kpi__foot">${worst.label} · ΔPV ${worst.dpvBp.toFixed(0)}bp · ${fmtMoney(worst.dpvMoney)} 元</div></div>
        <div class="kpi"><div class="kpi__label">最优情景</div>
            <div class="kpi__value kpi__value--md pos">${fmtVal(best.pv)}</div>
            <div class="kpi__foot">${best.label} · ΔPV +${best.dpvBp.toFixed(0)}bp · ${fmtMoney(best.dpvMoney)} 元</div></div>
        <div class="kpi"><div class="kpi__label">情景数</div>
            <div class="kpi__value kpi__value--md">${all.length}</div>
            <div class="kpi__foot">波动 ${r.vol.length} · 跳跃 ${r.spot.length} · 矩阵 ${r.matrix.length} · 危机 ${r.crisis.length}</div></div>
        <div class="kpi"><div class="kpi__label">负向情景</div>
            <div class="kpi__value kpi__value--md">${eps}/${all.length}</div>
            <div class="kpi__foot">ΔPV &lt; 0 的占比 ${(eps / all.length * 100).toFixed(0)}%</div></div>
        <div class="kpi"><div class="kpi__label">最劣折算金额</div>
            <div class="kpi__value kpi__value--md">${fmtMoney(worst.dpvMoney)}</div>
            <div class="kpi__foot">按 ${P.notional.toLocaleString()} 万元名义</div></div>
    </div>`;

    draw(r);
    renderTables(r);
    const panel = $('stTablePanel');
    if (panel) panel.hidden = false;
}

function draw(r) {
    drawTornado(r);
    drawMatrix(r);
}

function drawTornado(r) {
    const cv = $('stCvTornado');
    if (!cv) return;
    const th = palette();
    const series = [...r.vol.map(x => ({ ...x, kind: 'vol' })), ...r.spot.map(x => ({ ...x, kind: 'spot' }))];
    const data = series.map((x, i) => [i, x.dpvBp]);
    const labels = series.map(x => (x.kind === 'vol' ? `σ ${x.label}` : `S ${x.label}`));
    chart(cv, {
        pad: { l: 56, r: 60, t: 14, b: 46 },
        x: { domain: [-0.5, series.length - 0.5], ticks: series.map((_, i) => i), format: i => labels[Math.round(i)] || '' },
        y: { format: v => v.toFixed(0) + 'bp', includeZero: true, pad: true },
        legend: 'none',
        series: [{
            type: 'bar',
            data,
            barWidth: 12,
            colorOf: v => (v < 0 ? th.neg : th.pos),
            format: v => v.toFixed(0) + 'bp',
            color: th.accent,
        }],
        annotations: [{ type: 'hline', value: 0, label: '', color: th.text }],
        tooltip: {
            title: i => {
                const x = series[Math.round(i)];
                return x ? `${x.kind === 'vol' ? '波动率' : '标的价格'} ${x.label}` : '';
            },
        },
    });
    // x 轴标签旋转由 chart 固定水平绘制，这里额外提示分组
    cv.setAttribute('aria-label', '阶梯冲击 ΔPV');
}

function drawMatrix(r) {
    const cv = $('stCvMatrix');
    if (!cv) return;
    const rows = 5, cols = 5;
    const grid = new Float32Array(rows * cols);
    let maxAbs = 0;
    for (let i = 0; i < r.matrix.length; i++) {
        const ri = Math.floor(i / 5);
        const ci = i % 5;
        grid[ri * 5 + ci] = r.matrix[i].dpvBp;
        maxAbs = Math.max(maxAbs, Math.abs(r.matrix[i].dpvBp));
    }
    const volShocks = [-10, -5, 0, 5, 10];
    const spotJumps = [-10, -5, 0, 5, 10];
    heatmap(cv, {
        grid,
        rows, cols,
        domain: [-maxAbs, maxAbs],
        colorMode: 'diverging',
        colorbar: false,
        xLabels: spotJumps.map(v => `${v > 0 ? '+' : ''}${v}%`),
        yLabels: volShocks.map(v => `${v > 0 ? '+' : ''}${v}pp`),
        xTitle: '标的价格冲击',
        yTitle: '波动率冲击',
        cellText: v => v.toFixed(0),
        format: v => v.toFixed(0) + 'bp',
        valueLabel: 'ΔPV',
        tipTitle: (row, col) => `σ ${volShocks[row] > 0 ? '+' : ''}${volShocks[row]}pp × S ${spotJumps[col] > 0 ? '+' : ''}${spotJumps[col]}%`,
        padB: 40,
    });
}

function renderTables(r) {
    const fmtRow = (x, note) => `<tr>
        <td class="table__rowlabel">${x.label}${note || ''}</td>
        <td class="num">${fmtVal(x.pv)}</td>
        <td class="num ${x.dpvBp < 0 ? 'neg' : 'pos'}">${x.dpvBp > 0 ? '+' : ''}${x.dpvBp.toFixed(0)}bp</td>
        <td class="num">${fmtMoney(x.dpvMoney)}</td>
    </tr>`;
    const head = '<thead><tr><th>情景</th><th class="num">PV</th><th class="num">ΔPV</th><th class="num">金额</th></tr></thead>';
    if ($('stVolTable')) {
        $('stVolTable').innerHTML = `<div class="eyebrow" style="margin-bottom:6px">波动率冲击</div>
            <div class="table-wrap"><table class="table">${head}<tbody>
            ${r.vol.map(x => fmtRow(x)).join('')}</tbody></table></div>`;
    }
    if ($('stSpotTable')) {
        $('stSpotTable').innerHTML = `<div class="eyebrow" style="margin-bottom:6px">标的价格跳跃</div>
            <div class="table-wrap"><table class="table">${head}<tbody>
            ${r.spot.map(x => fmtRow(x)).join('')}</tbody></table></div>`;
    }
    if ($('stCrisisTable')) {
        $('stCrisisTable').innerHTML = `<div class="eyebrow" style="margin-bottom:6px">历史危机（实际波动率）</div>
            <div class="table-wrap"><table class="table">${head}<tbody>
            ${r.crisis.length ? r.crisis.map(x => fmtRow(x, x.crisisVol ? `<span class="kpi__foot"> · σ ${(x.crisisVol * 100).toFixed(1)}%</span>` : '')).join('')
            : '<tr><td colspan="3" class="muted">数据窗口未覆盖危机区间</td></tr>'}
            </tbody></table></div>`;
    }
}
