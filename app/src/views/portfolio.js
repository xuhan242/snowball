// portfolio.js - 组合风险：头寸列表、组合 Greeks 聚合、集中度与组合压力矩阵
import { state, buildParams, MARKET } from '../shell/store.js';
import {
    getPositions, toCorePosition, addPositionFromState, updatePosition,
    removePosition, resetExamples, clearPositions, positionParams,
} from '../shell/portfolioStore.js';
import {
    positionRowFromResult, aggregatePositions, portfolioStress, portfolioStressScenarios,
} from '../core/portfolio.js';
import { getPool } from '../workers/pool.js';
import { fmtVal, fmtPct, fmtMoney, signCls } from '../core/format.js';
import { heatmap } from '../charts/heatmap.js';
import { exportPNG } from '../charts/canvas.js';
import { toast } from '../ui/toast.js';

const $ = id => document.getElementById(id);

let rowsData = null;      // { positions, rows } rows: [{ pos, row, error }]
let stress = null;        // { baseValue, grossNotional, rows, scenarios, nPaths }
let stressChart = null;
let busy = false;
let dirty = true;
let revalTimer = 0;
let token = 0;

const GREEKS = [
    ['delta', 'Delta 敞口'],
    ['gamma', 'Gamma 敞口'],
    ['vega', 'Vega 敞口'],
    ['theta', 'Theta 敞口'],
    ['rho', 'Rho 敞口'],
    ['rhoQ', 'Rho(Q) 敞口'],
];

const TPL = `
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
`;

export function createView() {
    let onChange = null;
    return {
        mount(el) {
            el.innerHTML = TPL;
            wire();
            onChange = () => {
                dirty = true;
                stress = null;
                const host = document.getElementById('view-portfolio');
                if (host && !host.hidden) {
                    clearTimeout(revalTimer);
                    revalTimer = setTimeout(() => { void valuate(); }, 60);
                }
            };
            window.addEventListener('sb9:portfolio-changed', onChange);
            renderStressEmpty();
        },
        async enter() {
            if (!rowsData || dirty) await valuate();
        },
        async run() {
            stress = null;
            await valuate();
        },
        themeChanged() {
            if (stress) renderStress();
        },
        exportImage() {
            const cv = $('pfCvStress');
            if (cv && stress) exportPNG(cv, 'snowball-portfolio-stress');
            else toast('先运行组合压测', 'error');
        },
        paramsChanged() { },
        unmount() {
            if (onChange) window.removeEventListener('sb9:portfolio-changed', onChange);
        },
    };
}

function wire() {
    $('pfAddBtn')?.addEventListener('click', () => {
        const P = buildParams();
        if (!P.s0 || !P.kiPct) {
            toast('当前参数不完整，无法加入组合', 'error');
            return;
        }
        const pos = addPositionFromState();
        toast(`已加入组合：${pos.name}（发行空头，${pos.notionalWan} 万元）`, 'ok', 3200);
    });
    $('pfResetBtn')?.addEventListener('click', () => {
        resetExamples();
        stress = null;
        toast('已恢复示例组合');
    });
    $('pfClearBtn')?.addEventListener('click', () => {
        clearPositions();
        stress = null;
        toast('已清空组合');
    });
    $('pfStressBtn')?.addEventListener('click', () => { void runPortfolioStress(); });

    $('pfTable')?.addEventListener('click', e => {
        const sideBtn = e.target.closest('[data-pf-side]');
        if (sideBtn) {
            const id = sideBtn.dataset.id;
            const dir = Number(sideBtn.dataset.pfSide);
            updatePosition(id, { direction: dir });
            return;
        }
        const refresh = e.target.closest('[data-pf-refresh]');
        if (refresh) {
            const id = refresh.dataset.pfRefresh;
            const pos = getPositions().find(p => p.id === id);
            const m = pos && MARKET[pos.code];
            if (!pos || !m) return toast('该标的无快照行情', 'error');
            updatePosition(id, { spot: m.price, vol: m.vol });
            toast(`已按快照刷新 ${pos.name}：现价 ${m.price.toFixed(2)} · 波动率 ${(m.vol * 100).toFixed(2)}%`);
            return;
        }
        const del = e.target.closest('[data-pf-remove]');
        if (del) {
            const id = del.dataset.pfRemove;
            const pos = getPositions().find(p => p.id === id);
            removePosition(id);
            stress = null;
            if (pos) toast(`已移除：${pos.name}`);
        }
    });

    $('pfTable')?.addEventListener('change', e => {
        const nEl = e.target.closest('[data-pf-notional]');
        if (nEl) {
            const id = nEl.dataset.pfNotional;
            const v = parseFloat(nEl.value);
            if (!(v > 0)) { toast('名义本金必须大于 0', 'error'); return; }
            stress = null;
            updatePosition(id, { notionalWan: v });
            return;
        }
        const eEl = e.target.closest('[data-pf-elapsed]');
        if (eEl) {
            const id = eEl.dataset.pfElapsed;
            const pos = getPositions().find(p => p.id === id);
            if (!pos) return;
            const tenor = parseInt(pos.terms.tenor, 10) || 0;
            let v = parseFloat(eEl.value);
            if (!Number.isFinite(v) || v < 0) v = 0;
            if (v > tenor - 0.1) { v = Math.max(0, tenor - 0.1); toast(`存续月数已钳制到 ${v.toFixed(1)} 月`); }
            stress = null;
            updatePosition(id, { elapsedMonths: v });
        }
    });
}

function setBusy(on) {
    busy = on;
    $('pfAddBtn')?.toggleAttribute('disabled', on);
    $('pfStressBtn')?.toggleAttribute('disabled', on);
    const badge = $('pfBadge');
    if (badge) {
        badge.textContent = on ? '重估中…' : '已重估';
        badge.className = 'badge ' + (on ? 'badge--quiet' : 'badge--pos');
    }
}

async function valuate() {
    const positions = getPositions();
    if (!positions.length) {
        rowsData = { positions: [], rows: [] };
        dirty = false;
        renderAll();
        return;
    }
    const myToken = ++token;
    if (busy) token++;
    setBusy(true);
    const pool = getPool();
    const rows = [];
    for (const pos of positions) {
        if (myToken !== token) return;
        try {
            const core = toCorePosition(pos);
            const P0 = core.P0;
            const remaining = P0.tenorMonths - core.elapsedMonths;
            if (!(remaining > 1e-6)) throw new Error('已到期');
            const res = await pool.runLifecycle(P0, {
                elapsedMonths: core.elapsedMonths,
                spot: core.spot,
                vol: core.vol,
                rf: core.rf,
                div: core.div,
                knockedIn: core.knockedIn,
                nPaths: 2048,
                detail: false,
            });
            if (myToken !== token) return;
            rows.push({ pos, core, row: positionRowFromResult(core, res), error: null });
        } catch (e) {
            rows.push({ pos, core: null, row: null, error: e.message || String(e) });
        }
    }
    if (myToken !== token) return;
    rowsData = { positions, rows };
    dirty = false;
    renderAll();
    setBusy(false);
    const foot = $('footExec');
    if (foot) foot.textContent = `执行模式 ${pool.lastMode === 'workers' ? `${pool.size} worker 并行` : '主线程'}`;
}

function renderAll() {
    renderHero();
    renderGreeks();
    renderTable();
    renderExpo();
    if (stress) renderStress();
    else renderStressEmpty();
}

function okRows() {
    return (rowsData?.rows || []).filter(x => x.row);
}

function renderHero() {
    const host = $('pfHero');
    if (!host) return;
    const rows = rowsData?.rows || [];
    const oks = rows.filter(x => x.row);
    if (!rows.length) {
        host.className = 'span-12 hero-card';
        host.innerHTML = `
            <div class="eyebrow">组合风险 · 空组合</div>
            <div class="hero-value-row"><span class="hero-value-label">暂无头寸</span><span class="hero-value" style="font-size:30px">0</span></div>
            <div class="hero-meta">点击「＋ 当前票」把参数单当前条款录入组合，或点「示例组合」载入三只指数示例。</div>`;
        return;
    }
    const agg = aggregatePositions(oks.map(x => x.row));
    const totalNotionalYuan = agg.grossNotional * 1e4;
    const pnlPct = totalNotionalYuan > 0 ? agg.pnl / totalNotionalYuan * 100 : 0;
    let weightedRemaining = 0;
    let weightSum = 0;
    for (const x of oks) {
        weightedRemaining += x.row.remainingMonths * x.row.notionalWan;
        weightSum += x.row.notionalWan;
    }
    weightedRemaining = weightSum > 0 ? weightedRemaining / weightSum : 0;
    const byCode = new Map();
    for (const x of oks) {
        const key = x.pos.code || '—';
        byCode.set(key, (byCode.get(key) || 0) + x.row.notionalWan);
    }
    const topEntry = [...byCode.entries()].sort((a, b) => b[1] - a[1])[0] || ['—', 0];
    const topShare = agg.grossNotional > 0 ? topEntry[1] / agg.grossNotional * 100 : 0;
    const closest = oks.slice().sort((a, b) => a.row.kiDistance - b.row.kiDistance)[0];
    let shortNotional = 0, longNotional = 0;
    for (const x of oks) {
        if ((x.row.direction ?? -1) < 0) shortNotional += x.row.notionalWan;
        else longNotional += x.row.notionalWan;
    }
    let stressTxt = '点击「运行组合压测」计算全组合情景 ΔPV';
    if (stress) {
        const worst = stress.rows.reduce((a, b) => (b.deltaPv < a.deltaPv ? b : a), stress.rows[0]);
        stressTxt = `最劣 ${worst.label}：ΔPV <b>${fmtMoney(worst.deltaPv)}</b> 元（${worst.deltaPvBp.toFixed(0)}bp 名义）`;
    }

    host.className = 'span-12 hero-card';
    host.innerHTML = `
    <div class="hero-card__top">
        <div class="hero-card__main">
            <div class="eyebrow">组合风险 · ${oks.length} 个头寸 · ${byCode.size} 个标的</div>
            <div class="hero-value-row">
                <span class="hero-value-label">组合浮动盈亏</span>
                <span class="hero-value num ${signCls(agg.pnl)}">${fmtMoney(agg.pnl)}</span>
                <span class="hero-chip">${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(2)}% 名义</span>
            </div>
            <div class="hero-meta">
                名义本金 ${agg.grossNotional.toLocaleString()} 万元 · 净价值 ${fmtMoney(agg.value)} 元 · 加权价格 ${fmtVal(agg.weightedPrice)} ·
                加权剩余 ${weightedRemaining.toFixed(1)} 月<br />
                存续期重估 · 2,048 路径 CRN · 方向「空」为发行方负债
            </div>
        </div>
        <div class="hero-card__terms">
            <div class="terms-grid">
                <div><span>空头名义</span><b class="num">${shortNotional.toLocaleString()} 万</b><em>发行（空）</em></div>
                <div><span>多头名义</span><b class="num">${longNotional.toLocaleString()} 万</b><em>持有（多）</em></div>
                <div><span>最大标的</span><b class="num">${MARKET[topEntry[0]]?.name || topEntry[0]}</b><em>占名义 ${topShare.toFixed(1)}%</em></div>
                <div><span>最贴近敲入</span><b class="num">${closest ? `${(closest.row.kiDistance * 100).toFixed(1)}%` : '—'}</b><em>${closest ? closest.pos.name : '—'}</em></div>
            </div>
        </div>
    </div>
    <div class="insight-strip">
        <div class="brief-item">
            <span class="brief-item__k">标的集中度</span>
            <span class="brief-item__v">${MARKET[topEntry[0]]?.name || topEntry[0]} 占名义 <b>${topShare.toFixed(1)}%</b></span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">敲入缓冲</span>
            <span class="brief-item__v">${closest ? `${closest.pos.name} 距敲入 <b>−${(closest.row.kiDistance * 100).toFixed(1)}%</b>${closest.row.kiDistance < 0 ? '（已低于敲入价）' : ''}` : '—'}</span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">方向结构</span>
            <span class="brief-item__v">空头 <b>${shortNotional.toLocaleString()}</b> 万 / 多头 <b>${longNotional.toLocaleString()}</b> 万</span>
        </div>
        <div class="brief-item">
            <span class="brief-item__k">组合压力</span>
            <span class="brief-item__v">${stressTxt}</span>
        </div>
    </div>`;
    void rows;
}

function renderGreeks() {
    const host = $('pfGreeks');
    if (!host) return;
    const oks = okRows();
    const agg = aggregatePositions(oks.map(x => x.row));
    host.innerHTML = GREEKS.map(([key, label]) => {
        const v = agg[key];
        return `<div class="kpi">
            <div class="kpi__label">${label}</div>
            <div class="kpi__value kpi__value--md ${signCls(v)}">${fmtMoney(v)}<span class="kpi__unit">元</span></div>
            <div class="kpi__foot">${key === 'delta' ? '标的每变动 1% 的金额敞口' : key === 'vega' ? '波动率 1% 变化的金额敞口' : key === 'theta' ? '时间推进的金额变化' : '方向计符号合计'}</div>
        </div>`;
    }).join('');
}

function renderTable() {
    const table = $('pfTable');
    if (!table) return;
    const rows = rowsData?.rows || [];
    if (!rows.length) {
        table.innerHTML = '<tbody><tr><td colspan="10"><div class="state">组合为空：点击「＋ 当前票」或「示例组合」开始</div></td></tr></tbody>';
        return;
    }
    table.innerHTML = `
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
        <tbody>${rows.map(({ pos, row, error }) => {
        const tenor = parseInt(pos.terms.tenor, 10) || 0;
        if (error) {
            return `<tr>
                <td><div class="folio-name"><b>${pos.name}</b><span>${pos.code}</span></div></td>
                <td>${sideToggle(pos)}</td>
                <td class="num"><input class="input table__input" data-pf-notional="${pos.id}" type="number" step="100" min="1" value="${pos.notionalWan}" /></td>
                <td class="num"><input class="input table__input" data-pf-elapsed="${pos.id}" type="number" step="0.5" min="0" max="${tenor}" value="${pos.elapsedMonths}" /></td>
                <td class="num" colspan="5"><span class="neg">${error}</span></td>
                <td><button class="btn btn--sm btn--quiet" data-pf-remove="${pos.id}" title="移除">×</button></td>
            </tr>`;
        }
        const kiDist = row.kiDistance;
        const koDist = row.koDistance;
        const pnlPct = (row.price - 1) * 100;
        const statusBadge = pos.knockedIn ? '<span class="badge badge--neg">已敲入</span>' : '';
        return `<tr>
            <td><div class="folio-name"><b>${pos.name} ${statusBadge}</b><span>${pos.code} · 存续估值</span></div></td>
            <td>${sideToggle(pos)}</td>
            <td class="num"><input class="input table__input" data-pf-notional="${pos.id}" type="number" step="100" min="1" value="${pos.notionalWan}" /></td>
            <td class="num"><input class="input table__input" data-pf-elapsed="${pos.id}" type="number" step="0.5" min="0" max="${tenor}" value="${pos.elapsedMonths}" /></td>
            <td class="num"><div>${pos.spot.toFixed(2)}</div><div class="kpi__foot">${positionParams(pos).s0.toFixed(2)}</div></td>
            <td class="num"><div class="${kiDist >= 0 ? 'pos' : 'neg'}">敲入 ${kiDist >= 0 ? '−' : '+'}${Math.abs(kiDist * 100).toFixed(1)}%</div><div class="${koDist !== null && koDist >= 0 ? 'pos' : 'neg'}">敲出 ${koDist === null ? '—' : `${koDist >= 0 ? '+' : ''}${(koDist * 100).toFixed(1)}%`}</div></td>
            <td class="num"><div>${fmtVal(row.price)}</div><div class="kpi__foot">${fmtMoney(row.value)} 元</div></td>
            <td class="num ${signCls(row.pnl)}"><div>${fmtMoney(row.pnl)}</div><div class="kpi__foot">${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(2)}%</div></td>
            <td class="num ${signCls(row.money.delta)}">${fmtMoney(row.money.delta)}</td>
            <td>
                <div class="row" style="gap:2px;justify-content:flex-end">
                    <button class="btn btn--sm btn--quiet" data-pf-refresh="${pos.id}" title="按最新快照刷新现价与波动率">刷新</button>
                    <button class="btn btn--sm btn--quiet" data-pf-remove="${pos.id}" title="移除">×</button>
                </div>
            </td>
        </tr>`;
    }).join('')}</tbody>`;
    const sub = $('pfTableSub');
    if (sub) sub.textContent = rows.length ? `${rows.length} 个头寸 · 按存续状态逐日重估` : '—';
}

function sideToggle(pos) {
    const dir = pos.direction ?? -1;
    return `<div class="side-toggle">
        <button data-pf-side="-1" data-id="${pos.id}" aria-pressed="${dir < 0}" title="发行（空）">空</button>
        <button data-pf-side="1" data-id="${pos.id}" aria-pressed="${dir > 0}" title="持有（多）">多</button>
    </div>`;
}

function renderExpo() {
    const host = $('pfExpo');
    if (!host) return;
    const oks = okRows();
    if (!oks.length) {
        host.innerHTML = '<div class="state">暂无头寸</div>';
        return;
    }
    const map = new Map();
    let total = 0;
    for (const x of oks) {
        const key = x.pos.code || '—';
        map.set(key, (map.get(key) || 0) + x.row.notionalWan);
        total += x.row.notionalWan;
    }
    const entries = [...map.entries()].sort((a, b) => b[1] - a[1]);
    const max = entries[0][1] || 1;
    host.innerHTML = entries.map(([code, v]) => {
        const share = total > 0 ? v / total * 100 : 0;
        return `<div class="expo-row">
            <span>${MARKET[code]?.name || code}<span class="muted"> ${code}</span></span>
            <span class="expo-bar"><span style="width:${(v / max * 100).toFixed(1)}%"></span></span>
            <span class="expo-row__val">${v.toLocaleString()} 万 · ${share.toFixed(1)}%</span>
        </div>`;
    }).join('');
    void state;
}

// ====== 组合压力 ======
function renderStressEmpty() {
    const wrap = $('pfStressWrap');
    if (!wrap) return;
    stressChart?.dispose?.();
    stressChart = null;
    wrap.innerHTML = `<div class="state" style="padding:36px 12px">
        <div class="state__title">组合情景重估</div>
        <div class="kpi__foot">标的 ±10% × 波动率 ±5pp 共 15 个情景；以各头寸同一组随机数重算当前价值</div>
        <div class="kpi__foot">点击右上角「运行组合压测」后展示 ΔPV 矩阵</div>
    </div>`;
}

async function runPortfolioStress() {
    if (!rowsData || !okRows().length) {
        toast('组合为空，先加入头寸', 'error');
        return;
    }
    if (busy) return;
    const btn = $('pfStressBtn');
    if (btn) { btn.disabled = true; btn.textContent = '压测中…'; }
    const wrap = $('pfStressWrap');
    if (wrap) wrap.innerHTML = '<div class="state">正在重估 15 个情景…</div>';
    try {
        const coreList = okRows().map(x => x.core);
        const scenarios = portfolioStressScenarios();
        const nPaths = 1024;
        const res = await portfolioStress(coreList, scenarios, { nPaths });
        stress = { ...res, scenarios, nPaths };
        renderStress();
        renderHero();
        toast('组合压力测试完成', 'ok');
    } catch (e) {
        console.error(e);
        if (wrap) wrap.innerHTML = `<div class="state neg">组合压测失败：${e.message}</div>`;
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = '运行组合压测'; }
    }
}

function renderStress() {
    const wrap = $('pfStressWrap');
    if (!wrap || !stress) return;
    const rows = stress.rows;
    const worst = rows.reduce((a, b) => (b.deltaPv < a.deltaPv ? b : a), rows[0]);
    const best = rows.reduce((a, b) => (b.deltaPv > a.deltaPv ? b : a), rows[0]);
    const neg = rows.filter(r => r.deltaPv < 0).length;
    wrap.innerHTML = `
        <div class="kpi-grid kpi-grid--divided" style="margin-bottom:10px">
            <div class="kpi"><div class="kpi__label">基准组合价值</div>
                <div class="kpi__value kpi__value--md">${fmtMoney(stress.baseValue)}<span class="kpi__unit">元</span></div>
                <div class="kpi__foot">${stress.nPaths.toLocaleString()} 路径重估</div></div>
            <div class="kpi"><div class="kpi__label">最劣情景</div>
                <div class="kpi__value kpi__value--md neg">${fmtMoney(worst.deltaPv)}<span class="kpi__unit">元</span></div>
                <div class="kpi__foot">${worst.label} · ${worst.deltaPvBp.toFixed(0)}bp 名义</div></div>
            <div class="kpi"><div class="kpi__label">最优情景</div>
                <div class="kpi__value kpi__value--md pos">${fmtMoney(best.deltaPv)}<span class="kpi__unit">元</span></div>
                <div class="kpi__foot">${best.label} · ${best.deltaPvBp.toFixed(0)}bp 名义</div></div>
            <div class="kpi"><div class="kpi__label">负向情景</div>
                <div class="kpi__value kpi__value--md">${neg}/${rows.length}</div>
                <div class="kpi__foot">ΔPV &lt; 0 占比 ${(neg / rows.length * 100).toFixed(0)}%</div></div>
        </div>
        <div class="chart" style="height: 236px"><canvas id="pfCvStress"></canvas></div>
        <div class="kpi__foot" style="margin-top:8px">每格为组合 ΔPV（万元）；红=组合价值下降，绿=上升。同头寸跨情景共用同一组 Sobol 随机数。</div>`;
    const cv = $('pfCvStress');
    if (!cv) return;
    const spotShocks = [-0.10, -0.05, 0, 0.05, 0.10];
    const volShocks = [-0.05, 0, 0.05];
    const grid = new Float32Array(volShocks.length * spotShocks.length);
    let maxAbs = 0;
    for (const r of rows) {
        const vi = volShocks.findIndex(v => Math.abs(v - r.volShock) < 1e-9);
        const si = spotShocks.findIndex(v => Math.abs(v - r.spotShock) < 1e-9);
        if (vi < 0 || si < 0) continue;
        const v = r.deltaPv / 1e4;
        grid[vi * spotShocks.length + si] = v;
        maxAbs = Math.max(maxAbs, Math.abs(v));
    }
    const maxVal = maxAbs || 1;
    stressChart?.dispose?.();
    stressChart = heatmap(cv, {
        grid,
        rows: volShocks.length,
        cols: spotShocks.length,
        domain: [-maxVal, maxVal],
        colorMode: 'diverging',
        colorbar: false,
        xLabels: spotShocks.map(v => `${v > 0 ? '+' : ''}${(v * 100).toFixed(0)}%`),
        yLabels: volShocks.map(v => `${v > 0 ? '+' : ''}${(v * 100).toFixed(0)}pp`),
        xTitle: '标的冲击',
        yTitle: '波动率冲击',
        cellText: v => v.toFixed(1),
        format: v => v.toFixed(1) + ' 万元',
        valueLabel: 'ΔPV',
        tipTitle: (row, col) => `σ ${volShocks[row] > 0 ? '+' : ''}${(volShocks[row] * 100).toFixed(0)}pp × S ${spotShocks[col] > 0 ? '+' : ''}${(spotShocks[col] * 100).toFixed(0)}%`,
        padB: 40,
    });
}
