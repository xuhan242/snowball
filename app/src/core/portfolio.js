// portfolio.js - 组合头寸估值、Greeks 聚合与情景重估（基于 core/lifecycle.js）
// 头寸方向：direction = +1 为持有（多），-1 为发行（空），金额敞口均按方向计符号。

import { lifecycleAnalysis, priceLifecycle } from './lifecycle.js';
import { generateNormals } from './sobol.js';

const clampVol = v => Math.max(v, 0.01);

// 与 core/format.js greeksToMoney 同口径的金额换算，带方向符号
export function positionMoney(g, spot, notionalWan, direction = 1) {
    const N = notionalWan * 1e4 * direction;
    return {
        delta: g.delta * 0.01 * spot * N,
        gamma: g.gamma * 0.01 * spot * N,
        vega: g.vega * N,
        theta: g.theta / 12 * N,
        rho: g.rho * N,
        rhoQ: g.rhoQ * N,
    };
}

export function barrierDistances(P0, spot, schedule) {
    const ref = P0.strikeRef || P0.s0;
    const kiPrice = ref * P0.kiPct;
    const nextObs = schedule && schedule.length ? schedule[0] : null;
    const koPrice = nextObs
        ? nextObs.bar
        : ref * (P0.koMode === 'descending' ? P0.koStartPct : P0.koPct);
    return {
        ref,
        kiPrice,
        koPrice,
        nextObs,
        koDistance: nextObs ? koPrice / spot - 1 : null,
        kiDistance: spot / kiPrice - 1,
    };
}

// 对单个头寸做存续期估值与 Greeks
export function valuePosition(pos, opts = {}) {
    const P0 = pos.P0;
    const res = lifecycleAnalysis(P0, {
        elapsedMonths: pos.elapsedMonths ?? 0,
        spot: pos.spot ?? P0.s0,
        vol: pos.vol ?? P0.vol,
        rf: pos.rf ?? P0.rf,
        div: pos.div ?? P0.div,
        knockedIn: !!pos.knockedIn,
        nPaths: opts.nPaths ?? 2048,
        detail: false,
    });
    return positionRowFromResult(pos, res);
}

// 由已算好的存续期结果组装头寸行（供 Worker 路径复用，避免重复模拟）
export function positionRowFromResult(pos, res) {
    const P0 = pos.P0;
    const direction = pos.direction ?? 1;
    const spot = pos.spot ?? P0.s0;
    const notionalWan = pos.notionalWan ?? 1000;
    const N = notionalWan * 1e4 * direction;
    const money = positionMoney(res.greeks, spot, notionalWan, direction);
    const dist = barrierDistances(P0, spot, res.schedule);
    return {
        id: pos.id,
        price: res.price,
        value: res.price * N,
        pnl: (res.price - 1) * N,
        notionalWan,
        direction,
        koProb: res.koProb,
        kiProb: res.kiProb,
        kiLossProb: res.kiLossProb,
        surviveProb: res.surviveProb,
        accruedCoupon: res.accruedCoupon,
        remainingMonths: res.remainingMonths,
        greeks: res.greeks,
        money,
        ...dist,
    };
}

export function aggregatePositions(rows) {
    const agg = {
        count: rows.length,
        grossNotional: 0,
        value: 0,
        pnl: 0,
        delta: 0,
        gamma: 0,
        vega: 0,
        theta: 0,
        rho: 0,
        rhoQ: 0,
        weightedPrice: 0,
    };
    let absNotional = 0;
    for (const r of rows) {
        agg.grossNotional += r.notionalWan;
        absNotional += Math.abs(r.notionalWan);
        agg.value += r.value;
        agg.pnl += r.pnl;
        agg.delta += r.money.delta;
        agg.gamma += r.money.gamma;
        agg.vega += r.money.vega;
        agg.theta += r.money.theta;
        agg.rho += r.money.rho;
        agg.rhoQ += r.money.rhoQ;
        agg.weightedPrice += r.price * Math.abs(r.notionalWan);
    }
    agg.weightedPrice = absNotional > 0 ? agg.weightedPrice / absNotional : 0;
    return agg;
}

// 组合情景重估：所有头寸同步施加标的与波动率冲击，同一头寸跨情景共用一组 Sobol 数
export async function portfolioStress(positions, scenarios, opts = {}) {
    const nPaths = opts.nPaths ?? 1024;
    const onProgress = opts.onProgress;
    const totals = new Array(scenarios.length).fill(0);
    let baseValue = 0;
    let grossNotionalWan = 0;

    for (let p = 0; p < positions.length; p++) {
        const pos = positions[p];
        const P0 = pos.P0;
        const direction = pos.direction ?? 1;
        const spot = pos.spot ?? P0.s0;
        const vol = pos.vol ?? P0.vol;
        const rf = pos.rf ?? P0.rf;
        const div = pos.div ?? P0.div;
        const elapsed = pos.elapsedMonths ?? 0;
        const remainingMonths = P0.tenorMonths - elapsed;
        if (!(remainingMonths > 1e-9)) continue;
        const nSteps = Math.max(1, Math.round(remainingMonths / 12 * 252));
        const normals = generateNormals(nPaths, nSteps);
        const common = {
            elapsedMonths: elapsed,
            spot, vol, rf, div,
            knockedIn: !!pos.knockedIn,
            nPaths, nSteps,
        };
        const N = (pos.notionalWan ?? 1000) * 1e4 * direction;
        const basePrice = priceLifecycle(P0, common, normals, false).price;
        baseValue += basePrice * N;
        grossNotionalWan += pos.notionalWan ?? 1000;
        for (let s = 0; s < scenarios.length; s++) {
            const sc = scenarios[s];
            const pv = priceLifecycle(P0, {
                ...common,
                spot: spot * (1 + (sc.spotShock ?? 0)),
                vol: clampVol(vol + (sc.volShock ?? 0)),
            }, normals, false).price;
            totals[s] += pv * N;
            if (s % 4 === 3) await new Promise(r => setTimeout(r, 0));
        }
        if (onProgress) onProgress(p + 1, positions.length);
        await new Promise(r => setTimeout(r, 0));
    }

    const notionalYuan = grossNotionalWan * 1e4;
    const rows = scenarios.map((sc, s) => {
        const deltaPv = totals[s] - baseValue;
        return {
            label: sc.label,
            spotShock: sc.spotShock ?? 0,
            volShock: sc.volShock ?? 0,
            value: totals[s],
            deltaPv,
            deltaPvBp: notionalYuan > 0 ? deltaPv / notionalYuan * 1e4 : 0,
        };
    });
    return { baseValue, grossNotional: grossNotionalWan, rows };
}

// 组合压力网格：标的 ±10%（5 档） × 波动率 ±5pp（3 档）
export function portfolioStressScenarios() {
    const spotShocks = [-0.10, -0.05, 0, 0.05, 0.10];
    const volShocks = [-0.05, 0, 0.05];
    const out = [];
    for (const spotShock of spotShocks) {
        for (const volShock of volShocks) {
            out.push({
                spotShock,
                volShock,
                label: `标的${spotShock >= 0 ? '+' : ''}${(spotShock * 100).toFixed(0)}% × 波动${volShock >= 0 ? '+' : ''}${(volShock * 100).toFixed(0)}pp`,
            });
        }
    }
    return out;
}
