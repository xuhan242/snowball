// lifecycle.js - 存续期估值：给定已存续月数与当前市场状态，对剩余期限重新模拟并定价
// 规则与 core/payoff.js 相同：锁定期后逐月观察敲出（固定或递减），逐日观察敲入；
// 差别在于估值日已过若干月：票息/到期收益按自发行日起的总月数计，贴现回估值日。
// 关键假设：估值日前未敲出；是否已敲入由 knockedIn 给定；波动率/利率/股息率为当前输入。
// elapsedMonths = 0 时与 core/pricing.js 的 priceSnowball 逐位一致（同一组 Sobol 路径）。

import { generateNormals } from './sobol.js';
import { simulatePathsDispatch } from './paths.js';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// 未来观察日程：返回总月份、剩余月份、敲出价与观察序号
export function observationSchedule(P, elapsedMonths) {
    const elapsed = clamp(elapsedMonths, 0, P.tenorMonths);
    const remainingMonths = Math.max(0, P.tenorMonths - elapsed);
    const ref = P.strikeRef || P.s0;
    const lastM = Math.floor(P.tenorMonths + 1e-9);
    const rows = [];
    for (let mm = P.lockoutMonths + 1; mm <= lastM; mm++) {
        const rem = mm - elapsed;
        if (rem <= 1e-9) continue;
        const bar = P.koMode === 'descending'
            ? ref * (P.koStartPct - (mm - P.lockoutMonths - 1) * P.koStepPct)
            : ref * P.koPct;
        rows.push({
            month: mm,
            remainingMonths: rem,
            bar,
            ratio: bar / ref,
            obsIdx: mm - P.lockoutMonths,
        });
    }
    return { elapsed, remainingMonths, rows };
}

// 截至估值日的累计应计票息率（按面值 1）：未敲出时在敲出/到期支付
export function accruedCouponRate(P, elapsedMonths) {
    if (!(elapsedMonths > 0)) return 0;
    const tiered = P.couponTiered;
    if (!tiered) return P.couponRate * elapsedMonths / 12;
    const cEarly = P.couponEarly !== undefined ? P.couponEarly : P.couponRate;
    const cLate = P.couponLate !== undefined ? P.couponLate : P.couponRate;
    const switchTotal = (P.couponSwitchMonth || 1) + P.lockoutMonths;
    const earlyPart = Math.min(elapsedMonths, switchTotal);
    let total = cEarly * earlyPart / 12;
    if (elapsedMonths > switchTotal) total += cLate * (elapsedMonths - switchTotal) / 12;
    return total;
}

export function priceLifecycle(P0, opts = {}, normalsOverride = null, detailArg = true) {
    const detail = detailArg !== false;
    const elapsed = clamp(opts.elapsedMonths ?? 0, 0, P0.tenorMonths);
    const remainingMonths = P0.tenorMonths - elapsed;
    if (!(remainingMonths > 1e-9)) throw new Error('已到期，无剩余期限');

    const remainingYears = remainingMonths / 12;
    const nPaths = opts.nPaths ?? P0.nPaths;
    const nSteps = opts.nSteps ?? Math.max(1, Math.round(remainingYears * 252));
    const spot = opts.spot ?? P0.s0;
    const vol = opts.vol ?? P0.vol;
    const rf = opts.rf ?? P0.rf;
    const div = opts.div ?? P0.div;
    const knockedIn = !!opts.knockedIn;
    const ref = P0.strikeRef || P0.s0;

    const Pnow = {
        ...P0,
        s0: spot,
        vol,
        rf,
        div,
        tenorMonths: remainingMonths,
        tenorYears: remainingYears,
        nSteps,
        nPaths,
        strikeRef: ref,
    };
    const normals = normalsOverride || generateNormals(nPaths, nSteps);
    const prices = simulatePathsDispatch(Pnow, normals);

    const schedule = observationSchedule(P0, elapsed).rows;
    const spm = nSteps / remainingMonths;
    const steps = [];
    for (const o of schedule) {
        const st = Math.round(o.remainingMonths * spm);
        if (st >= 1 && st <= nSteps) {
            steps.push({ ...o, step: st });
        }
    }

    const kiBar = ref * P0.kiPct;
    const cDiv = P0.couponDiv !== undefined ? P0.couponDiv : P0.couponRate;
    const tiered = P0.couponTiered;
    const cEarly = tiered ? (P0.couponEarly !== undefined ? P0.couponEarly : P0.couponRate) : P0.couponRate;
    const cLate = tiered ? (P0.couponLate !== undefined ? P0.couponLate : P0.couponRate) : P0.couponRate;
    const cSwitch = tiered ? (P0.couponSwitchMonth || 1) : 1;
    const endTy = remainingMonths / 12;
    const totalTenorYears = P0.tenorMonths / 12;

    let tp = 0, tpSq = 0, kc = 0, kic = 0, klc = 0;
    const pvs = detail ? new Array(nPaths) : null;
    const koTimes = detail ? new Array(nPaths) : null;
    const kiTimes = detail ? new Array(nPaths) : null;

    for (let i = 0; i < nPaths; i++) {
        const off = i * (nSteps + 1);
        let pmin = Infinity, firstKI = Infinity;
        for (let j = 1; j <= nSteps; j++) {
            const v = prices[off + j];
            if (v < pmin) pmin = v;
            if (firstKI === Infinity && v <= kiBar) firstKI = j;
        }
        const everKI = knockedIn || firstKI !== Infinity;
        let ko = false, pathPV = 0, koStepIdx = Infinity;

        for (const ob of steps) {
            if (prices[off + ob.step] >= ob.bar) {
                const mo = ob.step / spm;
                const tyRem = mo / 12;
                const tyTotal = (elapsed + mo) / 12;
                const cpRate = tiered ? (ob.obsIdx >= cSwitch ? cLate : cEarly) : P0.couponRate;
                const cp = cpRate * tyTotal;
                const pv = (1 + cp) * Math.exp(-rf * tyRem);
                tp += pv; tpSq += pv * pv; pathPV = pv; kc++; ko = true; koStepIdx = ob.step;
                break;
            }
        }
        if (ko) {
            if (detail) {
                pvs[i] = pathPV;
                koTimes[i] = koStepIdx;
                kiTimes[i] = (everKI && firstKI < koStepIdx) ? firstKI : Infinity;
            }
            continue;
        }

        const disc = Math.exp(-rf * endTy);
        if (!everKI) {
            const pv = (1 + cDiv * totalTenorYears) * disc;
            tp += pv; tpSq += pv * pv;
            if (detail) { pvs[i] = pv; koTimes[i] = Infinity; kiTimes[i] = Infinity; }
        } else {
            kic++;
            const tr = prices[off + nSteps] / ref - 1;
            if (tr < 0) {
                klc++;
                const pv = (1 + Math.max(tr, -1)) * disc;
                tp += pv; tpSq += pv * pv;
                if (detail) pvs[i] = pv;
            } else {
                tp += disc; tpSq += disc * disc;
                if (detail) pvs[i] = disc;
            }
            if (detail) { koTimes[i] = Infinity; kiTimes[i] = firstKI === Infinity ? Infinity : firstKI; }
        }
    }

    const mean = tp / nPaths;
    const variance = (tpSq / nPaths) - (mean * mean);
    const std = Math.sqrt(Math.max(0, variance));
    const out = {
        price: mean,
        priceSE: std / Math.sqrt(nPaths),
        koProb: kc / nPaths,
        kiProb: kic / nPaths,
        kiLossProb: klc / nPaths,
        surviveProb: 1 - kc / nPaths - kic / nPaths,
        pathStd: std,
        pathCount: nPaths,
        nPaths,
        nSteps,
        elapsed,
        remainingMonths,
        remainingYears,
        Pnow,
        schedule,
        accruedCoupon: accruedCouponRate(P0, elapsed),
    };
    if (detail) {
        out.pvs = pvs;
        out.koTimes = koTimes;
        out.kiTimes = kiTimes;
        out.paths = prices;
    }
    return out;
}

// 存续期 Greeks：与 core/greeks.js 同口径的 CRN 有限差分
//（ΔS=1%·当前价、Δσ=1pp、时间推进 12/252 月并保持 nSteps、Δr=Δq=10bp）
export function lifecycleAnalysis(P0, opts = {}) {
    const detail = opts.detail !== false;
    const elapsed = clamp(opts.elapsedMonths ?? 0, 0, P0.tenorMonths);
    const remainingMonths = P0.tenorMonths - elapsed;
    if (!(remainingMonths > 1e-9)) throw new Error('已到期，无剩余期限');

    const nPaths = opts.nPaths ?? P0.nPaths;
    const nSteps = opts.nSteps ?? Math.max(1, Math.round(remainingMonths / 12 * 252));
    const spot = opts.spot ?? P0.s0;
    const vol = opts.vol ?? P0.vol;
    const rf = opts.rf ?? P0.rf;
    const div = opts.div ?? P0.div;
    const knockedIn = !!opts.knockedIn;

    const normals = generateNormals(nPaths, nSteps);
    const common = {
        ...opts,
        elapsedMonths: elapsed,
        spot, vol, rf, div, knockedIn,
        nPaths, nSteps,
    };
    const mc = priceLifecycle(P0, common, normals, detail);
    const vBase = mc.price;
    const priceAt = patch => priceLifecycle(P0, { ...common, ...patch }, normals, false).price;

    const epsS = 0.01, ds = spot * epsS;
    const vUp = priceAt({ spot: spot + ds });
    const vDown = priceAt({ spot: spot - ds });
    const delta = (vUp - vDown) / (2 * ds);
    const gamma = (vUp - 2 * vBase + vDown) / (ds * ds);

    const epsV = 0.01;
    const vVU = priceAt({ vol: vol + epsV });
    const vVD = priceAt({ vol: Math.max(vol - epsV, 1e-4) });
    const vega = (vVU - vVD) / (2 * epsV) / 100;

    let theta = 0;
    if (remainingMonths - 12 / 252 > 1e-9) {
        theta = priceAt({ elapsedMonths: elapsed + 12 / 252 }) - vBase;
    }

    const epsR = 0.001;
    const vRU = priceAt({ rf: rf + epsR });
    const vRD = priceAt({ rf: Math.max(rf - epsR, 1e-4) });
    const rho = (vRU - vRD) / (2 * epsR) / 100;
    const vQU = priceAt({ div: div + epsR });
    const vQD = priceAt({ div: Math.max(div - epsR, 1e-4) });
    const rhoQ = (vQU - vQD) / (2 * epsR) / 100;

    mc.greeks = { delta, gamma, vega, theta, rho, rhoQ, p: vBase };
    return mc;
}

export function computeLifecycleGreeks(P0, opts = {}) {
    return lifecycleAnalysis(P0, { ...opts, detail: false }).greeks;
}
