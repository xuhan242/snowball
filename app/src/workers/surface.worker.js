// surface.worker.js - Greeks 曲面按行分片：可跑在 Worker，也可主线程降级
import { generateNormals } from '../core/sobol.js';
import { computeGreeks } from '../core/greeks.js';

export function computeSurfaceRow(P, priceGrid, tenorGrid, ti) {
    const tenor = tenorGrid[ti];
    const nSteps = Math.max(20, Math.round(tenor / 12 * 252));
    const normals = generateNormals(P.nPaths, nSteps);
    const baseP = { ...P };
    const row = [];
    for (let pi = 0; pi < priceGrid.length; pi++) {
        const pp = Object.assign({}, baseP, {
            s0: priceGrid[pi] * P.s0,
            tenorMonths: tenor,
            tenorYears: tenor / 12,
            nSteps,
            strikeRef: P.s0,
        });
        row.push({ pi, ti, g: computeGreeks(pp, normals) });
    }
    return { ti, tenor, row };
}

// Worker 环境才注册消息处理
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
    self.onmessage = (e) => {
        const { id, P, priceGrid, tenorGrid, ti } = e.data;
        try {
            const result = computeSurfaceRow(P, priceGrid, tenorGrid, ti);
            self.postMessage({ id, result });
        } catch (err) {
            self.postMessage({ id, error: err.message });
        }
    };
}

export async function runInMainThread(data) {
    const { P, priceGrid, tenorGrid, ti } = data;
    return computeSurfaceRow(P, priceGrid, tenorGrid, ti);
}
