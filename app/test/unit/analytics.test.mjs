// analytics.test.mjs - 派生统计：期望存续期、敲出分布、毛收益亏损分布、回测回撤
import url from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..', '..');
const { expectedLife, koHistogram, payoffStats, backtestStats } = await import(url.pathToFileURL(path.join(root, 'src/core/analytics.js')).href);
const { priceSnowball } = await import(url.pathToFileURL(path.join(root, 'src/core/pricing.js')).href);

const baseP = (over = {}) => {
    const P = {
        s0: 100, koPct: 1.0, kiPct: 0.75,
        couponRate: 0.18, couponDiv: 0.18, couponTiered: false,
        couponEarly: 0, couponLate: 0, couponSwitchMonth: 12,
        tenorMonths: 12, lockoutMonths: 3,
        vol: 0.25, rf: 0.02, div: 0.01,
        marginRate: 1, notional: 100, nPaths: 512,
        useLocalVol: false, useJump: false,
        jumpLambda: 0.5, jumpMean: 0, jumpStd: 0.08,
        koMode: 'fixed', koStartPct: 1.0, koStepPct: 0.005,
        useBB: false,
        ...over,
    };
    P.tenorYears = P.tenorMonths / 12;
    P.nSteps = Math.max(20, Math.round(P.tenorYears * 252));
    P.strikeRef = P.s0;
    return P;
};

export default async function run(t) {
    t.test('analytics: 期望存续期按敲出时点与到期加权', () => {
        const P = { nSteps: 12, tenorMonths: 12 };
        const mc = { koTimes: [6, Infinity, Infinity] };
        const r = expectedLife(mc, P);
        if (Math.abs(r.months - 10) > 1e-12) throw new Error(`months=${r.months}`);
        if (Math.abs(r.years - 10 / 12) > 1e-12) throw new Error(`years=${r.years}`);
    });

    t.test('analytics: 逐月敲出分布归一且峰值月份正确', () => {
        const P = { nSteps: 12, tenorMonths: 12 };
        const mc = { koTimes: [3, 3, 5, Infinity] };
        const h = koHistogram(mc, P);
        if (h.length !== 12) throw new Error(`len=${h.length}`);
        if (Math.abs(h[2].prob - 0.5) > 1e-12) throw new Error(`m3=${h[2].prob}`);
        if (Math.abs(h[4].prob - 0.25) > 1e-12) throw new Error(`m5=${h[4].prob}`);
        const sum = h.reduce((a, x) => a + x.prob, 0);
        if (Math.abs(sum - 0.75) > 1e-12) throw new Error(`sum=${sum}`);
    });

    t.test('analytics: 毛收益亏损分布与手算一致', () => {
        const P = { nSteps: 12, tenorMonths: 12, rf: 0 };
        const mc = { pvs: [1.09, 0.85, 1.0, 0.6], koTimes: [6, Infinity, Infinity, Infinity] };
        const s = payoffStats(mc, P);
        const close = (a, b, label) => { if (Math.abs(a - b) > 1e-12) throw new Error(`${label}: ${a} ≠ ${b}`); };
        close(s.lossProb, 0.5, 'lossProb');
        close(s.avgLoss, 0.275, 'avgLoss');
        close(s.maxLoss, 0.4, 'maxLoss');
        close(s.avgGain, 0.09, 'avgGain');
        close(s.maxGain, 0.09, 'maxGain');
        close(s.expectedGross, 0.885, 'expectedGross');
    });

    t.test('analytics: 定价样本上亏损概率与 core kiLossProb 一致', () => {
        const P = baseP();
        const mc = priceSnowball(P);
        const s = payoffStats(mc, P);
        if (Math.abs(s.lossProb - mc.kiLossProb) > 1e-9) {
            throw new Error(`lossProb ${s.lossProb} ≠ kiLossProb ${mc.kiLossProb}`);
        }
        const life = expectedLife(mc, P);
        if (!(life.months > 0 && life.months <= P.tenorMonths + 1e-9)) throw new Error(`life=${life.months}`);
        if (!(s.maxLoss >= 0 && s.maxLoss < 1)) throw new Error(`maxLoss=${s.maxLoss}`);
    });

    t.test('analytics: 回测账本最大回撤与最差单日', () => {
        const res = {
            bookPnL: 10,
            bookResidual: -2,
            path: [
                { bookCumPnL: 5 }, { bookCumPnL: 12 }, { bookCumPnL: 8 }, { bookCumPnL: 10 },
            ],
        };
        const s = backtestStats(res);
        if (Math.abs(s.maxDrawdown - 4) > 1e-12) throw new Error(`dd=${s.maxDrawdown}`);
        if (Math.abs(s.worstDay - -4) > 1e-12) throw new Error(`worst=${s.worstDay}`);
        if (Math.abs(s.bestDay - 7) > 1e-12) throw new Error(`best=${s.bestDay}`);
        if (Math.abs(s.residualRatio - 0.2) > 1e-12) throw new Error(`ratio=${s.residualRatio}`);
    });
}
