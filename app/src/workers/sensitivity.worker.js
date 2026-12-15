// sensitivity.worker.js - 九格敏感度按行分片：可跑在 Worker，也可主线程降级
import { generateNormals } from '../core/sobol.js';
import { priceWithNormals } from '../core/pricing.js';

export function computeSensitivityRow(data) {
    const { P, spots, vols, si, nPaths } = data;
    const base = { ...P, nPaths };
    const sMul = spots[si];
    const normals = generateNormals(nPaths, P.nSteps);
    const row = [];
    for (const v of vols) {
        const pp = { ...base, s0: P.s0 * sMul, vol: v, strikeRef: P.s0 };
        const pv = priceWithNormals(pp, normals);
        const up = priceWithNormals({ ...pp, s0: pp.s0 * 1.01 }, normals);
        const dn = priceWithNormals({ ...pp, s0: pp.s0 * 0.99 }, normals);
        const delta = (up - dn) / (2 * 0.01 * pp.s0);
        row.push({ pv, delta });
    }
    return { si, row };
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
    self.onmessage = (e) => {
        const { id, P, spots, vols, si, nPaths } = e.data;
        try {
            const result = computeSensitivityRow({ P, spots, vols, si, nPaths });
            self.postMessage({ id, result });
        } catch (err) {
            self.postMessage({ id, error: err.message });
        }
    };
}

export async function runInMainThread(data) {
    return computeSensitivityRow(data);
}
