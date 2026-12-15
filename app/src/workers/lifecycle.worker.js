// lifecycle.worker.js - 存续期估值与 Greeks 任务（可跑在 Worker，也可主线程降级直调）
import { lifecycleAnalysis } from '../core/lifecycle.js';

export function computeLifecycleTask(data) {
    const { P0, opts } = data;
    return lifecycleAnalysis(P0, opts || {});
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
    self.onmessage = (e) => {
        const { id, P0, opts } = e.data;
        try {
            const result = computeLifecycleTask({ P0, opts });
            const transfer = [];
            if (result.paths && result.paths.buffer) transfer.push(result.paths.buffer);
            self.postMessage({ id, result }, transfer);
        } catch (err) {
            self.postMessage({ id, error: err.message });
        }
    };
}

export async function runInMainThread(data) {
    return computeLifecycleTask(data);
}
