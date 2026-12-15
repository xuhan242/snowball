// workerLoader.js - Worker 创建与降级入口
// 用 Vite 的 ?worker 导入：开发与多文件构建下都拿到真实可用的 Worker 构造函数；
// 单文件/离线构建里 Worker 文件不存在，构造抛错由池降级到主线程。
import { setWorkerFactory } from './pool.js';
import PricingWorker from './pricing.worker.js?worker';
import GreeksWorker from './greeks.worker.js?worker';
import TableWorker from './table.worker.js?worker';
import SurfaceWorker from './surface.worker.js?worker';
import LifecycleWorker from './lifecycle.worker.js?worker';
import SensitivityWorker from './sensitivity.worker.js?worker';

export function isFileProtocol() {
    try {
        return location.protocol === 'file:';
    } catch (e) {
        return false;
    }
}

const FACTORIES = {
    pricing: () => new PricingWorker(),
    greeks: () => new GreeksWorker(),
    table: () => new TableWorker(),
    surface: () => new SurfaceWorker(),
    lifecycle: () => new LifecycleWorker(),
    sensitivity: () => new SensitivityWorker(),
};

const _unreachable = new Set();

function workerFactory(type) {
    if (isFileProtocol()) {
        throw new Error('file:// 协议不支持 ES module Worker，降级到主线程');
    }
    if (_unreachable.has(type)) {
        throw new Error(`Worker(${type}) 不可用（已缓存），降级到主线程`);
    }
    const make = FACTORIES[type];
    if (!make) throw new Error(`未知 Worker 类型: ${type}`);
    try {
        return make();
    } catch (e) {
        _unreachable.add(type);
        throw new Error(`Worker(${type}) 创建失败，降级到主线程`);
    }
}

export function initWorkers() {
    setWorkerFactory(workerFactory);
}

// 能力探测：真正构造一个 Worker 再销毁，供页脚如实显示并行能力
export function probeWorkers() {
    try {
        const w = workerFactory('table');
        w.terminate();
        return true;
    } catch (e) {
        return false;
    }
}

export function getWorkersParam() {
    try {
        const v = parseInt(new URLSearchParams(location.search).get('workers'));
        return Number.isFinite(v) && v >= 1 ? v : null;
    } catch (e) {
        return null;
    }
}
