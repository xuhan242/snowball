// portfolio.test.mjs - 组合聚合、Greeks 符号、压力重估与障碍距离
import url from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..', '..');
const { positionMoney, barrierDistances, valuePosition, aggregatePositions, portfolioStress, portfolioStressScenarios } =
    await import(url.pathToFileURL(path.join(root, 'src/core/portfolio.js')).href);

const baseP = (over = {}) => {
    const P = {
        s0: 100, koPct: 1.0, kiPct: 0.75,
        couponRate: 0.18, couponDiv: 0.18, couponTiered: false,
        couponEarly: 0, couponLate: 0, couponSwitchMonth: 12,
        tenorMonths: 6, lockoutMonths: 1,
        vol: 0.25, rf: 0.02, div: 0.01,
        marginRate: 1, notional: 100, nPaths: 128,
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
    t.test('portfolio: Greek 金额换算与 v8 展示口径一致且方向计符号', () => {
        const g = { delta: 0.5, gamma: 0.02, vega: 0.3, theta: -0.04, rho: -0.1, rhoQ: -0.05 };
        const long = positionMoney(g, 100, 10, 1);
        const short = positionMoney(g, 100, 10, -1);
        if (Math.abs(long.delta - 0.5 * 0.01 * 100 * 1e5) > 1e-6) throw new Error(`delta=${long.delta}`);
        if (Math.abs(short.delta + long.delta) > 1e-6) throw new Error('空头符号未翻转');
        if (Math.abs(long.theta - (-0.04 / 12 * 1e5)) > 1e-9) throw new Error(`theta=${long.theta}`);
    });

    t.test('portfolio: 组合聚合按方向求和并给加权价格', () => {
        const rows = [
            { notionalWan: 1000, value: 10100000, pnl: 100000, price: 1.01, money: { delta: 100, gamma: 1, vega: 10, theta: -2, rho: -1, rhoQ: -0.5 } },
            { notionalWan: 500, value: -4900000, pnl: 10000, price: 0.98, money: { delta: -50, gamma: -1, vega: -5, theta: 1, rho: 0.5, rhoQ: 0.2 } },
        ];
        const agg = aggregatePositions(rows);
        if (agg.grossNotional !== 1500) throw new Error(`gross=${agg.grossNotional}`);
        if (Math.abs(agg.value - 5200000) > 1e-6) throw new Error(`value=${agg.value}`);
        if (Math.abs(agg.delta - 50) > 1e-12) throw new Error(`delta=${agg.delta}`);
        if (Math.abs(agg.weightedPrice - (1.01 * 1000 + 0.98 * 500) / 1500) > 1e-12) throw new Error(`wp=${agg.weightedPrice}`);
    });

    t.test('portfolio: 障碍距离与下一观察敲出价', () => {
        const P = baseP({ koMode: 'descending', koStartPct: 1.0, koStepPct: 0.01 });
        const sched = [{ month: 3, bar: 98 }];
        const d = barrierDistances(P, 100, sched);
        if (Math.abs(d.kiDistance - (100 / 75 - 1)) > 1e-12) throw new Error(`ki=${d.kiDistance}`);
        if (Math.abs(d.koDistance - (-0.02)) > 1e-12) throw new Error(`ko=${d.koDistance}`);
    });

    t.test('portfolio: 单头寸估值方向符号与 Greeks 有限', () => {
        const P = baseP();
        const long = valuePosition({ P0: P, direction: 1, notionalWan: 100, elapsedMonths: 1, spot: 100, vol: 0.25 }, { nPaths: 128 });
        const short = valuePosition({ P0: P, direction: -1, notionalWan: 100, elapsedMonths: 1, spot: 100, vol: 0.25 }, { nPaths: 128 });
        if (!(long.price > 0 && long.price < 1.3)) throw new Error(`price=${long.price}`);
        if (Math.abs(long.value + short.value) > 1e-6) throw new Error('多空价值不对称');
        if (Math.abs(long.money.delta + short.money.delta) > 1e-6) throw new Error('多空 Greeks 不对称');
        if (!Number.isFinite(long.greeks.vega)) throw new Error('vega 非有限');
        if (!(long.remainingMonths === 5)) throw new Error(`rem=${long.remainingMonths}`);
    });

    t.test('portfolio: 情景重估基准行 ΔPV=0 且深度敲入结构顺标的单调', async () => {
        // 必然敲入、永不敲出：价值退化为 min(S_T/ref,1) 的贴现，随标的价格单调上升
        const P = baseP({ kiPct: 2.0, koPct: 10, koStartPct: 10, couponRate: 0, couponDiv: 0 });
        const pos = { id: 'a', P0: P, direction: 1, notionalWan: 100, elapsedMonths: 0, spot: 100, vol: 0.25 };
        const scenarios = portfolioStressScenarios();
        const res = await portfolioStress([pos], scenarios, { nPaths: 128 });
        if (res.rows.length !== 15) throw new Error(`rows=${res.rows.length}`);
        const base = res.rows.find(r => r.spotShock === 0 && r.volShock === 0);
        if (Math.abs(base.deltaPv) > 1e-9) throw new Error(`base ΔPV=${base.deltaPv}`);
        const down = res.rows.find(r => r.spotShock === -0.10 && r.volShock === 0);
        const up = res.rows.find(r => r.spotShock === 0.10 && r.volShock === 0);
        if (!(up.deltaPv > base.deltaPv && down.deltaPv < base.deltaPv)) {
            throw new Error(`spot 单调性异常: down=${down.deltaPv} up=${up.deltaPv}`);
        }
    });

    t.test('portfolio: 空头组合压力方向翻转', async () => {
        const P = baseP({ kiPct: 2.0, koPct: 10, koStartPct: 10, couponRate: 0, couponDiv: 0 });
        const scenarios = [{ spotShock: 0, volShock: 0, label: '基准' }, { spotShock: 0.1, volShock: 0, label: '涨10%' }];
        const longPos = { id: 'l', P0: P, direction: 1, notionalWan: 100, elapsedMonths: 0, spot: 100, vol: 0.25 };
        const shortPos = { ...longPos, id: 's', direction: -1 };
        const lr = await portfolioStress([longPos], scenarios, { nPaths: 128 });
        const sr = await portfolioStress([shortPos], scenarios, { nPaths: 128 });
        const lp = lr.rows[1], sp = sr.rows[1];
        if (!(sp.deltaPv < 0 && lp.deltaPv > 0)) throw new Error(`方向未翻转 long=${lp.deltaPv} short=${sp.deltaPv}`);
    });
}
