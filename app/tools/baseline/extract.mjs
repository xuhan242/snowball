// extract.mjs - v8 基线提取：以 v7.1.0 恢复出的 core 为唯一事实源，
// 重立 tests/baseline-v8/{core,scaled,book}.json。
//
// 与 v7 tools/extract-golden 的差别：v5 legacy 运行时已不可复原（原始仓库从未收录），
// 因此这里不再有「与 v5 逐位一致」这一层；替代方案是：
//   1) 用独立复刻循环（replicaBacktest / replicaBookBacktest）复算回测，与引擎逐位对照；
//   2) 用 priceWithNormals 直接复算查表 552 格的 p 列，与查表结果逐位对照；
//   3) 外部效度由 test/independent/ 下的 Black-Scholes / CRR 二叉树 / Sobol 检验提供。
// 基线本身只声明一件事：v8 的数值行为相对 v7.1.0 没有漂移。
//
// 用法： node tools/baseline/extract.mjs [--only core|book]
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const outDir = path.join(root, 'tests', 'baseline-v8');

const { generateNormals } = await import(url.pathToFileURL(path.join(root, 'src/core/sobol.js')).href);
const { priceSnowball, priceWithNormals, findCouponForPrice } = await import(url.pathToFileURL(path.join(root, 'src/core/pricing.js')).href);
const { computeGreeks, buildGreeksSurface } = await import(url.pathToFileURL(path.join(root, 'src/core/greeks.js')).href);
const { buildGreeksTable, lookupGreeksTable, buildGrids } = await import(url.pathToFileURL(path.join(root, 'src/core/table.js')).href);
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
const log = (...a) => console.log(`[${new Date().toISOString().slice(11, 19)}]`, ...a);

function mapGreeks(x) {
    return {
        delta: round(x.delta), gamma: round(x.gamma), vega: round(x.vega), theta: round(x.theta),
        rho: round(x.rho, 12), rhoQ: round(x.rhoQ, 12), vegaKI: round(x.vegaKI), vegaKO: round(x.vegaKO),
    };
}

// ====== 独立复刻：腿级回测（与 src/core/backtest.js 逐语句同序，用于交叉验证） ======
function replicaBacktest(P, histSlice, greeksTable, freq, costBps) {
    const n = histSlice.length;
    if (n < 20) throw new Error('历史数据不足 20 条');
    const prices = histSlice.map(d => d[1]);
    const dates = histSlice.map(d => d[0]);
    const btS0 = prices[0];
    const N = P.notional * 10000;
    const costRate = costBps / 10000;
    const rebalanceDays = { weekly: 5, monthly: 21 }[freq] || 1;

    let position = 0, cumPnL = 0, totalCost = 0, gammaPnL = 0, thetaPnL = 0;
    let prevGamma = 0, prevTheta = 0;
    const totalDays = n - 1;
    const path = [];

    for (let i = 0; i < totalDays; i++) {
        const S_cur = prices[i];
        const S_next = prices[i + 1];
        const dS = S_next - S_cur;
        const ratio = S_cur / btS0;
        const remainingDays = totalDays - i;
        const remainingMonths = Math.max(1, remainingDays / 252 * 12);
        const g = lookupGreeksTable(greeksTable, ratio, remainingMonths);

        const subPnL = position * dS;
        if (i > 0) {
            gammaPnL += 0.5 * prevGamma * dS * dS * N;
            thetaPnL += prevTheta * N / 12;
        }
        if (i % rebalanceDays === 0) {
            const tradeShares = (g.delta - position) * N;
            totalCost += Math.abs(tradeShares) * S_cur * costRate;
            position = g.delta;
        }
        cumPnL += subPnL * N;
        path.push({ date: dates[i], delta: g.delta, cumPnL });
        prevGamma = g.gamma;
        prevTheta = g.theta;
    }

    let sumSq = 0, cnt = 0;
    for (let i = 1; i < n; i++) {
        if (prices[i - 1] > 0) {
            const r = Math.log(prices[i] / prices[i - 1]);
            sumSq += r * r;
            cnt++;
        }
    }
    return {
        s0: btS0, totalReturn: prices[n - 2] / btS0 - 1,
        realizedVol: cnt > 0 ? Math.sqrt(sumSq / cnt * 252) : 0,
        cumPnL, gammaPnL, thetaPnL, totalCost,
        residual: cumPnL - gammaPnL - thetaPnL + totalCost,
        pathLast: path[path.length - 1],
    };
}

function replicaBookBacktest(P, histSlice, greeksTable, freq, costBps) {
    const n = histSlice.length;
    const prices = histSlice.map(d => d[1]);
    const btS0 = prices[0];
    const N = P.notional * 10000;
    const costRate = costBps / 10000;
    const rebalanceDays = { weekly: 5, monthly: 21 }[freq] || 1;

    let position = 0;
    let cumPnL = 0, totalCost = 0, gammaPnL = 0, thetaPnL = 0;
    let prevGamma = 0, prevTheta = 0;
    let liabPnL = 0, bookGammaPnL = 0, bookThetaPnL = 0, bookPnL = 0;
    const totalDays = n - 1;

    for (let i = 0; i < totalDays; i++) {
        const S_cur = prices[i];
        const S_next = prices[i + 1];
        const dS = S_next - S_cur;
        const ratio = S_cur / btS0;
        const g = lookupGreeksTable(greeksTable, ratio, Math.max(1, (totalDays - i) / 252 * 12));
        const gNext = lookupGreeksTable(greeksTable, S_next / btS0, Math.max(1, (totalDays - i - 1) / 252 * 12));

        const subPnL = position * dS;
        if (i > 0) {
            gammaPnL += 0.5 * prevGamma * dS * dS * N;
            thetaPnL += prevTheta * N / 12;
        }

        let dayCost = 0;
        if (i % rebalanceDays === 0) {
            const tradeShares = (g.delta - position) * N;
            dayCost = Math.abs(tradeShares) * S_cur * costRate;
            totalCost += dayCost;
            position = g.delta;
        }
        cumPnL += subPnL * N;

        const liabMove = (g.p - gNext.p) * N;
        liabPnL += liabMove;
        bookGammaPnL += -0.5 * g.gamma * dS * dS * N;
        bookThetaPnL += -g.theta * N / 12;
        bookPnL += subPnL * N + liabMove - dayCost;

        prevGamma = g.gamma;
        prevTheta = g.theta;
    }

    return {
        cumPnL, gammaPnL, thetaPnL, totalCost,
        residual: cumPnL - gammaPnL - thetaPnL + totalCost,
        bookPnL, hedgePnL: cumPnL, liabPnL, bookGammaPnL, bookThetaPnL,
        bookResidual: bookPnL - bookGammaPnL - bookThetaPnL + totalCost,
    };
}

function packLeg(r) {
    return {
        s0: round(r.s0, 4), totalReturn: round(r.totalReturn, 8), realizedVol: round(r.realizedVol, 8),
        cumPnL: round(r.cumPnL, 4), gammaPnL: round(r.gammaPnL, 4), thetaPnL: round(r.thetaPnL, 4),
        totalCost: round(r.totalCost, 4), residual: round(r.residual, 4),
        pathLast: { date: r.pathLast.date, delta: round(r.pathLast.delta, 8), cumPnL: round(r.pathLast.cumPnL, 4) },
    };
}

function packBook(r) {
    return {
        bookPnL: round(r.bookPnL, 4), hedgePnL: round(r.hedgePnL, 4), liabPnL: round(r.liabPnL, 4),
        bookGammaPnL: round(r.bookGammaPnL, 4), bookThetaPnL: round(r.bookThetaPnL, 4),
        bookResidual: round(r.bookResidual, 4),
    };
}

function assertSame(label, got, exp, keys) {
    for (const k of keys) {
        if (got[k] !== exp[k]) throw new Error(`${label}.${k}: replica=${got[k]} engine=${exp[k]}`);
    }
}

// ====== 主流程 ======
async function main() {
    const onlyIdx = process.argv.indexOf('--only');
    const only = onlyIdx >= 0 ? (process.argv[onlyIdx + 1] || '').trim() : '';
    const P = preset500();
    fs.mkdirSync(outDir, { recursive: true });

    log('构建查表（552 格）…');
    const t0 = Date.now();
    const table = await buildGreeksTable(P, (d, tot) => {
        if (d % 48 === 0) log(`  查表 ${d}/${tot}`);
    }, null);
    log(`查表完成 ${((Date.now() - t0) / 1000).toFixed(1)}s`);

    log('交叉验证 A：查表 p 列 vs priceWithNormals 直接定价（552 格）…');
    {
        const grids = buildGrids(P, null);
        const { priceGrid, finalTenorGrid, maxSteps, nPaths } = grids;
        let checked = 0;
        for (let ti = 0; ti < finalTenorGrid.length; ti++) {
            const tenor = finalTenorGrid[ti];
            const nSteps = Math.max(20, Math.round(tenor / 12 * 252));
            const shared = generateNormals(nPaths, maxSteps);
            const trunc = new Float64Array(nPaths * nSteps);
            for (let p = 0; p < nPaths; p++) {
                const s = p * maxSteps, d = p * nSteps;
                for (let j = 0; j < nSteps; j++) trunc[d + j] = shared[s + j];
            }
            for (let pi = 0; pi < priceGrid.length; pi++) {
                const pp = Object.assign({}, P, {
                    nPaths, s0: priceGrid[pi] * P.s0, tenorMonths: tenor,
                    tenorYears: tenor / 12, nSteps, strikeRef: P.s0,
                });
                const direct = priceWithNormals(pp, trunc);
                const cellP = table.data[pi + '_' + ti].p;
                if (Number(direct.toFixed(12)) !== Number(cellP.toFixed(12))) {
                    throw new Error(`格 ${pi}_${ti} p 不一致: direct=${direct} table=${cellP}`);
                }
                checked++;
            }
        }
        if (checked !== 552) throw new Error(`p 校验格数 ${checked} ≠ 552`);
        log(`  ✓ ${checked} 格 p 与直接定价一致（toFixed(12) 口径）`);
    }

    const all = await loadHistData('000905.SH');
    const btSlice = all.filter(([d]) => d >= '20240101' && d <= '20240630');
    if (btSlice.length < 20) throw new Error(`回测切片仅 ${btSlice.length} 条`);

    log('交叉验证 B：腿级/账本复刻 vs 引擎 …');
    const engineLeg = {}, engineBook = {};
    for (const freq of ['daily', 'weekly', 'monthly']) {
        const r = await backtestHedge(P, btSlice, table, freq, 5);
        engineLeg[freq] = packLeg({
            s0: r.s0, totalReturn: r.totalReturn, realizedVol: r.realizedVol,
            cumPnL: r.cumPnL, gammaPnL: r.gammaPnL, thetaPnL: r.thetaPnL,
            totalCost: r.totalCost, residual: r.residual,
            pathLast: r.path[r.path.length - 1],
        });
        engineBook[freq] = packBook(r);

        const leg = replicaBacktest(P, btSlice, table, freq, 5);        assertSame(`replica ${freq}`, packLeg(leg), engineLeg[freq],
            ['s0', 'totalReturn', 'realizedVol', 'cumPnL', 'gammaPnL', 'thetaPnL', 'totalCost', 'residual']);
        if (leg.pathLast.date !== engineLeg[freq].pathLast.date) throw new Error(`${freq} pathLast.date 不一致`);

        const bk = replicaBookBacktest(P, btSlice, table, freq, 5);
        assertSame(`replicaBook ${freq}`, packBook(bk), engineBook[freq],
            ['bookPnL', 'hedgePnL', 'liabPnL', 'bookGammaPnL', 'bookThetaPnL', 'bookResidual']);
        log(`  ✓ ${freq} 腿级 + 账本复刻与引擎逐位一致`);
    }

    const meta = {
        source: 'snowball v7.1.0 恢复源码（github.com/xuhan242/snowball, 41637ec）',
        preset: '中证500标准: s0=8745.26 ki=75% ko=100% vol=18% rf=2% div=1.24% tenor=24M lockout=3M coupon=18% nPaths=8192 CEV',
        generatedAt: new Date().toISOString().slice(0, 10),
        provenance: [
            'v5 legacy 运行时未随仓库发布且已无法复原，故本基线不声明与 v5 等价',
            '本基线声明：v8 数值行为相对 v7.1.0 无漂移（逐位）',
            '外部效度由 test/independent/ 的 Black-Scholes / CRR / Sobol 检验独立提供',
        ],
        crossChecks: ['查表 552 格 p ≡ priceWithNormals', '腿级复刻 ≡ 引擎', '账本复刻 ≡ 引擎'],
    };

    if (!only || only === 'core') {
        log('提取 core 基线（定价/Greeks/曲面/查表/压测）…');
        const g = { meta };
        g.sobol = {
            first8_of_8192x504: Array.from(generateNormals(8192, 504).slice(0, 8), x => round(x, 12)),
            first4_of_64x8: Array.from(generateNormals(64, 8).slice(0, 4), x => round(x, 12)),
        };

        const mc = priceSnowball(P);
        g.pricing_cev = {
            price: round(mc.price), koProb: round(mc.koProb, 8), kiProb: round(mc.kiProb, 8),
            kiLossProb: round(mc.kiLossProb, 8), surviveProb: round(mc.surviveProb, 8), priceSE: round(mc.priceSE, 10),
        };
        const Pg = { ...P, useLocalVol: false, useBB: false };
        g.pricing_gbm = { price: round(priceSnowball(Pg).price) };
        g.greeks_gbm = mapGreeks(computeGreeks(Pg));
        const Pb = { ...P, useLocalVol: false, useBB: true };
        g.pricing_bb = { price: round(priceSnowball(Pb).price) };
        g.greeks_cev = mapGreeks(computeGreeks(P));

        const cs = findCouponForPrice(1.0, P);
        g.coupon_solve = { target: 1.0, coupon: round(cs.coupon, 8), verifyPrice: round(cs.verifyPrice, 8), iterations: cs.iterations };

        const surf = await buildGreeksSurface(P, null, null);
        g.surface = {
            priceGrid: surf.priceGrid.map(x => round(x, 6)),
            tenorGrid: surf.tenorGrid,
            delta: surf.rowData.map(r => r.row.map(c => round(c.g.delta))),
            gamma: surf.rowData.map(r => r.row.map(c => round(c.g.gamma))),
        };

        g.table = {
            priceGrid: table.priceGrid.map(x => round(x, 6)),
            tenorGrid: table.tenorGrid,
            cells: Object.fromEntries(Object.entries(table.data).map(([k, v]) => [k, {
                d: round(v.delta), gm: round(v.gamma), v: round(v.vega), t: round(v.theta),
            }])),
        };

        const normals = generateNormals(P.nPaths, P.nSteps);
        const pack = rs => rs.map(r => ({
            label: r.scenario.label,
            pv: round(r.pv ?? NaN), delta_pv: round(r.delta_pv ?? NaN),
            delta: r.greeks ? round(r.greeks.delta) : null, vega: r.greeks ? round(r.greeks.vega) : null,
        }));
        g.stress = {
            base_pv: round(priceWithNormals(P, normals)),
            vol: pack(runStressTest(P, buildVolScenarios(P), normals)),
            spot: pack(runStressTest(P, buildSpotScenarios(P), normals)),
            matrix: pack(runStressTest(P, buildMatrixScenarios(P), normals)),
        };
        const crises = await buildCrisisScenarios(P);
        g.crisis = crises.map(c => ({
            label: c.label, crisisVol: round(c.crisisVol, 6),
            delta_pv: round(runStressTest(P, [c], normals)[0].delta_pv),
        }));

        fs.writeFileSync(path.join(outDir, 'core.json'), JSON.stringify(g, null, 1));
        log(`✓ core.json 写入（${Object.keys(g).join(', ')}）`);
    }

    if (!only || only === 'book') {
        const scaled = {
            meta: { ...meta, scope: '腿级回测键（cumPnL 仅期货腿）' },
            bt_window: { code: '000905.SH', start: '20240101', end: '20240630', n: btSlice.length },
            backtest: engineLeg,
        };
        fs.writeFileSync(path.join(outDir, 'scaled.json'), JSON.stringify(scaled, null, 1));
        log('✓ scaled.json 写入');

        const book = {
            meta: { ...meta, scope: '账本级回测键（负债腿逐日盯市）' },
            bt_window: { code: '000905.SH', start: '20240101', end: '20240630', n: btSlice.length },
            table_p: {
                priceGrid: table.priceGrid.map(x => round(x, 6)),
                tenorGrid: table.tenorGrid,
                cells: Object.fromEntries(Object.entries(table.data).map(([k, v]) => [k, round(v.p, 10)])),
            },
            backtest: engineBook,
        };
        fs.writeFileSync(path.join(outDir, 'book.json'), JSON.stringify(book, null, 1));
        log('✓ book.json 写入');
    }

    log('完成');
}

if (import.meta.url === url.pathToFileURL(process.argv[1] || '').href) {
    await main();
}
