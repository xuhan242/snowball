// weekly-update.mjs - 每周收盘数据巡检：拉数 → 重建快照 → 有变化才构建并推送
// 由计划任务或手动触发；无新交易日时直接退出，不产生提交。
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { spawnSync } from 'node:child_process';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const log = (...a) => console.log(`[${new Date().toISOString().slice(0, 19).replace('T', ' ')}]`, ...a);
const run = (cmd, args) => {
    const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', shell: true });
    return r.status === 0;
};

const readDate = () => {
    const file = path.join(root, 'src', 'data', 'market.js');
    const m = fs.readFileSync(file, 'utf8').match(/MARKET_SNAPSHOT_DATE\s*=\s*'(\d{8})'/);
    return m ? m[1] : null;
};

const before = readDate();
log('当前快照日', before || '—');

log('① 拉取行情');
if (!run('python', ['tools/fetch_market.py'])) {
    log('取数失败，保留现有快照并退出');
    process.exit(1);
}

log('② 重建前端快照');
if (!run('node', ['tools/build_snapshot.mjs'])) {
    log('快照构建失败');
    process.exit(1);
}

const after = readDate();
log('新快照日', after || '—');
if (after === before) {
    log('无需更新（最近交易日未变）');
    process.exit(0);
}

log('③ 构建并推送');
if (!run('node', ['tools/publish.mjs', '--commit'])) {
    log('发布失败');
    process.exit(1);
}
log('完成：', before, '→', after);
