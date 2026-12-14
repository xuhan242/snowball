// baseline.test.mjs - v8 回归基线：断言相对 tests/baseline-v8/ 逐位一致
// 基线由 tools/baseline/extract.mjs 从 v7.1.0 恢复源码生成；
// v5 legacy 运行时已不可复原，这里声明的是「v8 相对 v7 无漂移」，外部效度见 test/independent/。
import fs from 'node:fs/promises';
import path from 'node:path';
import url from 'node:url';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const g = JSON.parse(await fs.readFile(path.join(root, 'tests', 'baseline-v8', 'core.json'), 'utf8'));
const gs = JSON.parse(await fs.readFile(path.join(root, 'tests', 'baseline-v8', 'scaled.json'), 'utf8'));
const gb = JSON.parse(await fs.readFile(path.join(root, 'tests', 'baseline-v8', 'book.json'), 'utf8'));

const { generateNormals } = await import(url.pathToFileURL(path.join(root, 'src/core/sobol.js')).href);
const { priceSnowball, priceWithNormals, findCouponForPrice } = await import(url.pathToFileURL(path.join(root, 'src/core/pricing.js')).href);
const { computeGreeks, surfaceGrids } = await import(url.pathToFileURL(path.join(root, 'src/core/greeks.js')).href);
const { computeSurfaceRow } = await import(url.pathToFileURL(path.join(root, 'src/workers/surface.worker.js')).href);
const { buildGreeksTable } = await import(url.pathToFileURL(path.join(root, 'src/core/table.js')).href);
const { backtestHedge } = await import(url.pathToFileURL(path.join(root, 'src/core/backtest.js')).href);
const { buildVolScenarios, buildSpotScenarios, buildMatrixScenarios, buildCrisisScenarios, runStressTest } = await import(url.pathToFileURL(path.join(root, 'src/core/stress.js')).href);
const { loadHistData } = await import(url.pathToFileURL(path.join(root, 'src/data/hist.js')).href);

export function preset500() {
    const P = {
        s0: 8745.26, koPct: 1.00, kiPct: 0.75,
        couponRate: 0.18, couponDiv: 0.18, couponTiered: false,
        couponEarly: 0, couponLate: 0, couponSwitchMonth: 12,
        tenorMonths: 24, lockoutMonths: 3,
        vol: 0.18, rf: 0.02, div: 0.0124,
        marginRate: 1.0, notional: 1000, nPaths: 8192,
        useLocalVol: true, useJump: false,
        jumpLambda: 0.5, jumpMean: 0, jumpStd: 0.08,
        koMode: 'fixed', koStartPct: 1.0, koStepPct: 0.005,
        useBB: true,
    };
    P.tenorYears = P.tenorMonths / 12;
    P.nSteps = Math.max(Math.round(P.tenorYears * 252), 1);
    P.strikeRef = P.s0;
    return P;
}

const round = (x, d = 10) => Number(x.toFixed(d));

function assertEq(label, actual, expected) {
    if (actual !== expected) throw new Error(`${label}: v8=${actual} baseline=${expected}`);
}

function mapGreeks(x) {
    return {
        delta: round(x.delta), gamma: round(x.gamma), vega: round(x.vega), theta: round(x.theta),
        rho: round(x.rho, 12), rhoQ: round(x.rhoQ, 12), vegaKI: round(x.vegaKI), vegaKO: round(x.vegaKO),
    };
}

async function btSlice2024H1() {
    const data = await loadHistData('000905.SH');
    return data.filter(([d]) => d >= '20240101' && d <= '20240630');
}

// 查表 552 格是整条回归里最贵的一步（约 3 分钟），三种基线共用同一份结果
let tablePromise = null;
const sharedTable = () => (tablePromise ||= buildGreeksTable(preset500(), null, null));

export default async function run(t) {
    const P = preset500();

    t.test('baseline: sobol 指纹 8192×504 前 8 值逐位一致', () => {
        const v = Array.from(generateNormals(8192, 504).slice(0, 8), x => round(x, 12));
        v.forEach((x, i) => assertEq(`[${i}]`, x, g.sobol.first8_of_8192x504[i]));
    });
    t.test('baseline: sobol 指纹 64×8 前 4 值逐位一致', () => {
        const v = Array.from(generateNormals(64, 8).slice(0, 4), x => round(x, 12));
        v.forEach((x, i) => assertEq(`[${i}]`, x, g.sobol.first4_of_64x8[i]));
    });

    t.test('baseline: CEV 定价 price/四概率/SE 逐位一致', () => {
        const mc = priceSnowball(P);
        const exp = g.pricing_cev;
        assertEq('price', round(mc.price), exp.price);
        assertEq('koProb', round(mc.koProb, 8), exp.koProb);
        assertEq('kiProb', round(mc.kiProb, 8), exp.kiProb);
        assertEq('kiLossProb', round(mc.kiLossProb, 8), exp.kiLossProb);
        assertEq('surviveProb', round(mc.surviveProb, 8), exp.surviveProb);
        assertEq('priceSE', round(mc.priceSE, 10), exp.priceSE);
    });

    t.test('baseline: GBM 定价 price 逐位一致', () => {
        const Pg = { ...P, useLocalVol: false, useBB: false };
        assertEq('price', round(priceSnowball(Pg).price), g.pricing_gbm.price);
    });

    t.test('baseline: GBM+BB 定价（v7 桥噪声修正后口径）逐位一致', () => {
        const Pb = { ...P, useLocalVol: false, useBB: true };
        assertEq('price', round(priceSnowball(Pb).price), g.pricing_bb.price);
    });

    t.test('baseline: CEV Greeks 八项逐位一致', () => {
        const v = mapGreeks(computeGreeks(P));
        for (const k of Object.keys(g.greeks_cev)) assertEq(k, v[k], g.greeks_cev[k]);
    });
    t.test('baseline: GBM Greeks 八项逐位一致', () => {
        const Pg = { ...P, useLocalVol: false, useBB: false };
        const v = mapGreeks(computeGreeks(Pg));
        for (const k of Object.keys(g.greeks_gbm)) assertEq(k, v[k], g.greeks_gbm[k]);
    });

    t.test('baseline: 反推票息 coupon/verifyPrice/iterations 逐位一致', () => {
        const cs = findCouponForPrice(1.0, P);
        assertEq('coupon', round(cs.coupon, 8), g.coupon_solve.coupon);
        assertEq('verifyPrice', round(cs.verifyPrice, 8), g.coupon_solve.verifyPrice);
        assertEq('iterations', cs.iterations, g.coupon_solve.iterations);
    });

    // 曲面 19 行 × 10 价全网格要 4 分钟，回归只抽首/中/末三行；
    // 单行计算与 buildGreeksSurface 内部逐行逻辑同源（surface.worker 的 computeSurfaceRow）。
    t.test('baseline: Greeks 曲面（首/中/末三行）逐位一致', async () => {
        const { priceGrid, tenorGrid } = surfaceGrids(P);
        assertEq('tenorGrid', JSON.stringify(tenorGrid), JSON.stringify(g.surface.tenorGrid));
        priceGrid.map(x => round(x, 6)).forEach((x, i) => assertEq(`priceGrid[${i}]`, x, g.surface.priceGrid[i]));
        const rows = [0, Math.floor(tenorGrid.length / 2), tenorGrid.length - 1];
        for (const ti of rows) {
            const { row } = computeSurfaceRow(P, priceGrid, tenorGrid, ti);
            for (const cell of row) {
                assertEq(`delta[${ti}][${cell.pi}]`, round(cell.g.delta), g.surface.delta[ti][cell.pi]);
                assertEq(`gamma[${ti}][${cell.pi}]`, round(cell.g.gamma), g.surface.gamma[ti][cell.pi]);
            }
        }
    });

    t.test('baseline: Greeks 查表 552 格逐位一致', async () => {
        const tab = await sharedTable();
        tab.priceGrid.map(x => round(x, 6)).forEach((x, i) => assertEq(`priceGrid[${i}]`, x, g.table.priceGrid[i]));
        assertEq('tenorGrid', JSON.stringify(tab.tenorGrid), JSON.stringify(g.table.tenorGrid));
        const keys = Object.keys(g.table.cells);
        if (keys.length !== 552) throw new Error(`baseline cells 数 ${keys.length} ≠ 552`);
        for (const k of keys) {
            const cell = g.table.cells[k];
            const v8 = tab.data[k];
            if (!v8) throw new Error(`查表缺格 ${k}`);
            assertEq(`${k}.d`, round(v8.delta), cell.d);
            assertEq(`${k}.gm`, round(v8.gamma), cell.gm);
            assertEq(`${k}.v`, round(v8.vega), cell.v);
            assertEq(`${k}.t`, round(v8.theta), cell.t);
        }
    });

    t.test('baseline: 回测 daily/weekly/monthly 腿级键逐位一致', async () => {
        const btSlice = await btSlice2024H1();
        if (btSlice.length !== gs.bt_window.n) throw new Error(`切片 ${btSlice.length} 条 ≠ baseline ${gs.bt_window.n}`);
        const tab = await sharedTable();
        for (const freq of ['daily', 'weekly', 'monthly']) {
            const r = await backtestHedge(P, btSlice, tab, freq, 5);
            const exp = gs.backtest[freq];
            assertEq(`${freq}.s0`, round(r.s0, 4), exp.s0);
            assertEq(`${freq}.totalReturn`, round(r.totalReturn, 8), exp.totalReturn);
            assertEq(`${freq}.realizedVol`, round(r.realizedVol, 8), exp.realizedVol);
            assertEq(`${freq}.cumPnL`, round(r.cumPnL, 4), exp.cumPnL);
            assertEq(`${freq}.gammaPnL`, round(r.gammaPnL, 4), exp.gammaPnL);
            assertEq(`${freq}.thetaPnL`, round(r.thetaPnL, 4), exp.thetaPnL);
            assertEq(`${freq}.totalCost`, round(r.totalCost, 4), exp.totalCost);
            assertEq(`${freq}.residual`, round(r.residual, 4), exp.residual);
            const last = r.path[r.path.length - 1];
            assertEq(`${freq}.pathLast.date`, last.date, exp.pathLast.date);
            assertEq(`${freq}.pathLast.delta`, round(last.delta, 8), exp.pathLast.delta);
            assertEq(`${freq}.pathLast.cumPnL`, round(last.cumPnL, 4), exp.pathLast.cumPnL);
        }
    });

    t.test('baseline: 查表 PV 552 格 + 账本回测三频率逐位一致', async () => {
        const btSlice = await btSlice2024H1();
        const tab = await sharedTable();
        tab.priceGrid.map(x => round(x, 6)).forEach((x, i) => assertEq(`table_p.priceGrid[${i}]`, x, gb.table_p.priceGrid[i]));
        assertEq('table_p.tenorGrid', JSON.stringify(tab.tenorGrid), JSON.stringify(gb.table_p.tenorGrid));
        const pKeys = Object.keys(gb.table_p.cells);
        if (pKeys.length !== 552) throw new Error(`baseline table_p 格数 ${pKeys.length} ≠ 552`);
        for (const k of pKeys) {
            const v8 = tab.data[k];
            if (!v8) throw new Error(`查表缺格 ${k}`);
            assertEq(`table_p[${k}]`, round(v8.p, 10), gb.table_p.cells[k]);
        }
        for (const freq of ['daily', 'weekly', 'monthly']) {
            const r = await backtestHedge(P, btSlice, tab, freq, 5);
            const exp = gb.backtest[freq];
            assertEq(`${freq}.bookPnL`, round(r.bookPnL, 4), exp.bookPnL);
            assertEq(`${freq}.hedgePnL`, round(r.hedgePnL, 4), exp.hedgePnL);
            assertEq(`${freq}.liabPnL`, round(r.liabPnL, 4), exp.liabPnL);
            assertEq(`${freq}.bookGammaPnL`, round(r.bookGammaPnL, 4), exp.bookGammaPnL);
            assertEq(`${freq}.bookThetaPnL`, round(r.bookThetaPnL, 4), exp.bookThetaPnL);
            assertEq(`${freq}.bookResidual`, round(r.bookResidual, 4), exp.bookResidual);
            assertEq(`${freq}.恒等式`, round(r.bookGammaPnL + r.bookThetaPnL - r.totalCost + r.bookResidual, 4), round(r.bookPnL, 4));
            const last = r.path[r.path.length - 1];
            assertEq(`${freq}.pathLast.bookCumPnL`, round(last.bookCumPnL, 4), exp.bookPnL);
        }
    });

    t.test('baseline: 压测 base_pv + vol/spot/matrix 逐位一致', async () => {
        const normals = generateNormals(P.nPaths, P.nSteps);
        assertEq('base_pv', round(priceWithNormals(P, normals)), g.stress.base_pv);
        const pack = rs => rs.map(r => ({
            label: r.scenario.label,
            pv: round(r.pv ?? NaN), delta_pv: round(r.delta_pv ?? NaN),
            delta: r.greeks ? round(r.greeks.delta) : null, vega: r.greeks ? round(r.greeks.vega) : null,
        }));
        const cases = [
            ['vol', pack(runStressTest(P, buildVolScenarios(P), normals)), g.stress.vol],
            ['spot', pack(runStressTest(P, buildSpotScenarios(P), normals)), g.stress.spot],
            ['matrix', pack(runStressTest(P, buildMatrixScenarios(P), normals)), g.stress.matrix],
        ];
        for (const [name, v8, exp] of cases) {
            if (v8.length !== exp.length) throw new Error(`${name} 数量 ${v8.length} ≠ ${exp.length}`);
            v8.forEach((r, i) => {
                assertEq(`${name}[${i}].label`, r.label, exp[i].label);
                assertEq(`${name}[${i}].pv`, r.pv, exp[i].pv);
                assertEq(`${name}[${i}].delta_pv`, r.delta_pv, exp[i].delta_pv);
                assertEq(`${name}[${i}].delta`, r.delta, exp[i].delta);
                assertEq(`${name}[${i}].vega`, r.vega, exp[i].vega);
            });
        }
    });

    // 危机情景按标签取基线：历史补段补齐后情景顺序会变，不能按下标
    t.test('baseline: 历史危机 crisisVol + delta_pv 逐位一致', async () => {
        const normals = generateNormals(P.nPaths, P.nSteps);
        const crises = await buildCrisisScenarios(P);
        if (crises.length !== g.crisis.length) {
            throw new Error(`危机情景数 ${crises.length} ≠ 基线 ${g.crisis.length}`);
        }
        for (const exp of g.crisis) {
            const got = crises.find(c => c.label === exp.label);
            if (!got) throw new Error(`缺少危机情景：${exp.label}`);
            assertEq(`${exp.label}.crisisVol`, round(got.crisisVol, 6), exp.crisisVol);
            const dpv = runStressTest(P, [got], normals)[0].delta_pv;
            assertEq(`${exp.label}.delta_pv`, round(dpv), exp.delta_pv);
        }
    });

    t.test('fixed: jump 两次调用逐位可复现、概率在 [0,1]', () => {
        const Pj = { ...P, useLocalVol: false, useBB: false, useJump: true };
        const a = priceSnowball(Pj), b = priceSnowball(Pj);
        assertEq('jump price 复现', round(a.price), round(b.price));
        assertEq('jump kiProb 复现', round(a.kiProb, 8), round(b.kiProb, 8));
        if (!(a.koProb >= 0 && a.koProb <= 1 && a.kiProb >= 0 && a.kiProb <= 1)) throw new Error('jump 概率越界');
    });
}
