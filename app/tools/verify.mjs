// verify.mjs - 跑全量回归并把结果写成 src/data/verify.json（方法页展示真实数字）
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

const COVERS = {
    'analytics.test.mjs': '期望存续期、逐月敲出分布、毛收益亏损尾部、回测回撤',
    'lifecycle.test.mjs': '存续估值与核心逐位一致、闭式退化、应计票息、存续 Greeks',
    'portfolio.test.mjs': '组合 Greek 金额换算、方向符号、聚合、情景重估',
    'sensitivity.test.mjs': '九格敏感度行计算与存续 Worker 任务一致性',
    'coupon.test.mjs': '票息阶梯与到期结算',
    'payoff.test.mjs': '障碍判定、敲出/敲入时点、贴现',
    'sobol.test.mjs': '方向数表、Gray 码、逆正态',
    'stress.test.mjs': '情景构建与 CRN 一致性',
    'backtest.test.mjs': '回测引擎与滚动波动率',
    'pool.test.mjs': '分片合并与主线程降级一致性',
    'form-contract.test.mjs': '参数校验分支与利率曲线插值',
    'baseline.test.mjs': '定价 / Greeks / 曲面 / 查表 / 回测 / 压测逐位回归',
    'independent.test.mjs': 'Black-Scholes 闭式解、CRR 二叉树、Sobol 均匀性、插值误差',
};

const t0 = Date.now();
const res = spawnSync(process.execPath, [path.join(root, 'test', 'run.mjs')], {
    cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
});
const out = (res.stdout || '') + (res.stderr || '');
fs.writeFileSync(path.join(root, '.test-run.log'), out);
const lines = out.split(/\r?\n/);

const groups = [];
let cur = null;
let baselineCases = 0;
for (const line of lines) {
    const head = line.match(/^▶ (.+)$/);
    if (head) {
        cur = { name: path.basename(head[1]), file: head[1], count: 0, failed: 0, covers: '' };
        groups.push(cur);
        continue;
    }
    if (/^\s+✓ /.test(line) && cur) cur.count++;
    if (/^\s+✗ /.test(line) && cur) {
        cur.count++;
        cur.failed++;
    }
}
for (const g of groups) g.covers = COVERS[g.name] || '';
const summary = lines.find(l => l.includes('测试摘要'));
const durationSec = (Date.now() - t0) / 1000;
const baselineFile = path.join(root, 'tests', 'baseline-v8', 'core.json');
if (fs.existsSync(baselineFile)) {
    const core = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
    baselineCases = Object.keys(core.table?.cells || {}).length
        + (core.surface?.delta || []).reduce((a, r) => a + r.length, 0)
        + Object.keys(core.stress.vol || {}).length;
}

const payload = {
    generatedAt: new Date().toLocaleString('sv-SE').replace('T', ' '),
    durationSec: Number(durationSec.toFixed(1)),
    exitCode: res.status,
    summary: summary || '',
    baselineCases,
    groups,
};
fs.mkdirSync(path.join(root, 'src', 'data'), { recursive: true });
fs.writeFileSync(path.join(root, 'src', 'data', 'verify.json'), JSON.stringify(payload, null, 2));
console.log(payload.summary || out.split(/\r?\n/).slice(-6).join('\n'));
console.log(`写入 src/data/verify.json（${groups.length} 组）`);
process.exit(res.status ?? 0);
