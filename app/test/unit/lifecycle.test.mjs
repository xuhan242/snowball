// lifecycle.test.mjs - 存续期估值：与核心定价同口径、闭式退化情形、应计票息、存续 Greeks
import url from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..', '..');
const { priceLifecycle, lifecycleAnalysis, observationSchedule, accruedCouponRate, computeLifecycleGreeks } =
    await import(url.pathToFileURL(path.join(root, 'src/core/lifecycle.js')).href);
const { priceSnowball } = await import(url.pathToFileURL(path.join(root, 'src/core/pricing.js')).href);
const { computeGreeks } = await import(url.pathToFileURL(path.join(root, 'src/core/greeks.js')).href);

const baseP = (over = {}) => {
    const P = {
        s0: 6487, koPct: 1.0, kiPct: 0.75,
        couponRate: 0.18, couponDiv: 0.18, couponTiered: false,
        couponEarly: 0, couponLate: 0, couponSwitchMonth: 12,
        tenorMonths: 24, lockoutMonths: 3,
        vol: 0.29, rf: 0.02, div: 0.0168,
        marginRate: 1, notional: 1000, nPaths: 1024,
        useLocalVol: true, useJump: false,
        jumpLambda: 0.5, jumpMean: 0, jumpStd: 0.08,
        koMode: 'fixed', koStartPct: 1.0, koStepPct: 0.005,
        useBB: true,
        ...over,
    };
    P.tenorYears = P.tenorMonths / 12;
    P.nSteps = Math.max(20, Math.round(P.tenorYears * 252));
    P.strikeRef = P.s0;
    return P;
};

export default async function run(t) {
    t.test('lifecycle: 已存续 0 月与核心定价逐位一致', () => {
        const P = baseP();
        const core = priceSnowball(P);
        const lc = priceLifecycle(P, { elapsedMonths: 0 });
        const eq = (a, b, label) => { if (a !== b) throw new Error(`${label}: lifecycle=${a} core=${b}`); };
        eq(lc.price, core.price, 'price');
        eq(lc.koProb, core.koProb, 'koProb');
        eq(lc.kiProb, core.kiProb, 'kiProb');
        eq(lc.kiLossProb, core.kiLossProb, 'kiLossProb');
        eq(lc.surviveProb, core.surviveProb, 'surviveProb');
    });

    t.test('lifecycle: GBM 已存续 0 月与核心逐位一致', () => {
        const P = baseP({ useLocalVol: false, useBB: false });
        const core = priceSnowball(P);
        const lc = priceLifecycle(P, { elapsedMonths: 0 });
        if (lc.price !== core.price) throw new Error(`price ${lc.price} ≠ ${core.price}`);
    });

    t.test('lifecycle: 永不敲出/敲入的退化结构对闭式解（含应计票息）', () => {
        const P = baseP({
            s0: 100, strikeRef: 100, koPct: 10, kiPct: 0.01, koStartPct: 10,
            couponRate: 0.12, couponDiv: 0.12,
            tenorMonths: 12, lockoutMonths: 0, vol: 0.01, rf: 0.03, div: 0,
            nPaths: 256, useLocalVol: false, useBB: false,
        });
        const elapsed = 6, rem = 6;
        const lc = priceLifecycle(P, { elapsedMonths: elapsed });
        const expect = Math.exp(-P.rf * rem / 12) * (1 + 0.12 * 12 / 12);
        if (Math.abs(lc.price - expect) > 1e-8) throw new Error(`price=${lc.price} expected=${expect}`);
        if (lc.koProb !== 0 || lc.kiProb !== 0) throw new Error(`unexpected KO/KI ${lc.koProb}/${lc.kiProb}`);
        if (Math.abs(lc.accruedCoupon - 0.06) > 1e-12) throw new Error(`accrued=${lc.accruedCoupon}`);
    });

    t.test('lifecycle: 已敲入状态使敲入未敲出概率等于 1−敲出概率', () => {
        const P = baseP({ nPaths: 256 });
        const lc = priceLifecycle(P, { elapsedMonths: 6, knockedIn: true });
        if (Math.abs(lc.kiProb - (1 - lc.koProb)) > 1e-12) throw new Error(`${lc.kiProb} vs ${1 - lc.koProb}`);
        if (!(lc.kiLossProb > 0)) throw new Error('敲入后亏损概率应大于 0');
        if (!(lc.accruedCoupon > 0)) throw new Error('应计票息应大于 0');
    });

    t.test('lifecycle: 未来观察日程跳过已过月份且递减敲出价连续', () => {
        const P = baseP({ koMode: 'descending', koStartPct: 1.0, koStepPct: 0.01, tenorMonths: 12, lockoutMonths: 2, nPaths: 64 });
        const sched = observationSchedule(P, 3.5).rows;
        if (sched[0].month !== 4) throw new Error(`first month=${sched[0].month}`);
        if (Math.abs(sched[0].remainingMonths - 0.5) > 1e-12) throw new Error(`rem=${sched[0].remainingMonths}`);
        const bars = sched.map(r => r.bar);
        for (let i = 1; i < bars.length; i++) {
            if (Math.abs((bars[i - 1] - bars[i]) - P.strikeRef * P.koStepPct) > 1e-9) throw new Error('递减步长不一致');
        }
    });

    t.test('lifecycle: 分段应计票息按切换月分段', () => {
        const P = baseP({ couponTiered: true, couponRate: 0.2, couponEarly: 0.2, couponLate: 0.1, couponSwitchMonth: 12, lockoutMonths: 3 });
        const early = accruedCouponRate(P, 12);
        if (Math.abs(early - 0.2) > 1e-12) throw new Error(`early=${early}`);
        const late = accruedCouponRate(P, 18);
        const expect = 0.2 * 15 / 12 + 0.1 * 3 / 12;
        if (Math.abs(late - expect) > 1e-12) throw new Error(`late=${late} expect=${expect}`);
    });

    t.test('lifecycle: 存续 Greeks 在 0 月时与核心 CRN Greeks 一致', () => {
        const P = baseP({ nPaths: 512 });
        const core = computeGreeks(P);
        const lc = computeLifecycleGreeks(P, { elapsedMonths: 0 });
        const rel = (a, b, label) => {
            const denom = Math.max(Math.abs(a), Math.abs(b), 1e-12);
            if (Math.abs(a - b) / denom > 1e-9) throw new Error(`${label}: lc=${a} core=${b}`);
        };
        rel(lc.delta, core.delta, 'delta');
        rel(lc.gamma, core.gamma, 'gamma');
        rel(lc.vega, core.vega, 'vega');
        rel(lc.rho, core.rho, 'rho');
        rel(lc.rhoQ, core.rhoQ, 'rhoQ');
        if (Math.abs(lc.p - core.p) > 1e-12) throw new Error(`p ${lc.p} ≠ ${core.p}`);
    });

    t.test('lifecycle: 估值日推进使剩余期限与价格结构合理', () => {
        const P = baseP({ nPaths: 256 });
        const a = lifecycleAnalysis(P, { elapsedMonths: 6 });
        if (Math.abs(a.remainingMonths - 18) > 1e-12) throw new Error(`rem=${a.remainingMonths}`);
        if (!(a.price > 0 && a.price < 1.5)) throw new Error(`price=${a.price}`);
        if (!Number.isFinite(a.greeks.delta) || !Number.isFinite(a.greeks.gamma)) throw new Error('Greeks 非有限');
        if (!a.pvs || a.pvs.length !== 256) throw new Error('detail 路径缺失');
    });
}
