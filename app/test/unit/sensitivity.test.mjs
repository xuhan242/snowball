// sensitivity.test.mjs - 九格敏感度 Worker 行计算与主线程一致
import url from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..', '..');
const { computeSensitivityRow } = await import(url.pathToFileURL(path.join(root, 'src/workers/sensitivity.worker.js')).href);
const { computeLifecycleTask } = await import(url.pathToFileURL(path.join(root, 'src/workers/lifecycle.worker.js')).href);
const { priceWithNormals } = await import(url.pathToFileURL(path.join(root, 'src/core/pricing.js')).href);
const { generateNormals } = await import(url.pathToFileURL(path.join(root, 'src/core/sobol.js')).href);
const { lifecycleAnalysis } = await import(url.pathToFileURL(path.join(root, 'src/core/lifecycle.js')).href);

const baseP = (over = {}) => {
    const P = {
        s0: 100, koPct: 1.0, kiPct: 0.75,
        couponRate: 0.18, couponDiv: 0.18, couponTiered: false,
        couponEarly: 0, couponLate: 0, couponSwitchMonth: 12,
        tenorMonths: 6, lockoutMonths: 1,
        vol: 0.25, rf: 0.02, div: 0.01,
        marginRate: 1, notional: 100, nPaths: 64,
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
    t.test('sensitivity: 行计算中心格与直接定价一致', () => {
        const P = baseP();
        const spots = [0.9, 1.0, 1.1];
        const vols = [0.20, 0.25, 0.30];
        const nPaths = 64;
        const row = computeSensitivityRow({ P, spots, vols, si: 1, nPaths }).row;
        if (row.length !== 3) throw new Error(`cols=${row.length}`);
        const normals = generateNormals(nPaths, P.nSteps);
        const expect = priceWithNormals({ ...P, nPaths }, normals);
        if (Math.abs(row[1].pv - expect) > 1e-12) throw new Error(`pv=${row[1].pv} expect=${expect}`);
        if (!Number.isFinite(row[1].delta)) throw new Error('delta 非有限');
        const other = computeSensitivityRow({ P, spots, vols, si: 0, nPaths }).row;
        if (!(other[1].pv > row[1].pv)) throw new Error('低价行应低于期初行');
    });

    t.test('sensitivity: 生命周期 Worker 任务与直接调用一致', () => {
        const P = baseP();
        const opts = { elapsedMonths: 1, spot: 102, vol: 0.28, nPaths: 64, detail: false };
        const viaWorker = computeLifecycleTask({ P0: P, opts });
        const direct = lifecycleAnalysis(P, opts);
        if (viaWorker.price !== direct.price) throw new Error(`price ${viaWorker.price} ≠ ${direct.price}`);
        if (Math.abs(viaWorker.greeks.delta - direct.greeks.delta) > 1e-12) throw new Error('delta 不一致');
        if (viaWorker.paths) throw new Error('detail=false 不应返回 paths');
    });
}
