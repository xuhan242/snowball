// shots.mjs - 用本地预览服务 + CDP 批量截取 v9 六视图明暗双主题截图
// 用法：node tools/shots.mjs [--only=pricing,lifecycle,portfolio,backtest,stress,method] [--out=../docs/screenshots]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const arg = (k, d) => {
    const hit = process.argv.find(a => a.startsWith(`--${k}=`));
    return hit ? hit.slice(k.length + 3) : d;
};
const only = arg('only', 'pricing,lifecycle,portfolio,backtest,stress,method').split(',').filter(Boolean);
const outDir = path.join(root, arg('out', '../docs/screenshots'));
const PORT = 4200 + Math.floor(Math.random() * 300);
const CDP = 9344;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

fs.mkdirSync(outDir, { recursive: true });

const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
    cwd: root, stdio: 'ignore', shell: true,
});
const cleanup = () => {
    try { preview.kill(); } catch (_) { /* 已退出 */ }
    try { edge?.kill(); } catch (_) { /* 已退出 */ }
};
process.on('exit', cleanup);

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function waitServer() {
    for (let i = 0; i < 90; i++) {
        try {
            const res = await fetch(`http://127.0.0.1:${PORT}/`);
            if (res.ok) return;
        } catch (_) { /* 未就绪 */ }
        await sleep(400);
    }
    throw new Error(`preview 服务未就绪（端口 ${PORT}）`);
}

await waitServer();

let edge = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    `--remote-debugging-port=${CDP}`,
    '--user-data-dir=' + (process.env.TEMP + '/shots-v9-' + Date.now()),
    '--window-size=1600,1000', 'about:blank',
], { stdio: 'ignore' });

async function connect() {
    for (let i = 0; i < 40; i++) {
        try {
            const list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();
            const page = list.find(t => t.type === 'page');
            if (page) return page.webSocketDebuggerUrl;
        } catch (_) { /* 未就绪 */ }
        await sleep(250);
    }
    throw new Error('CDP 未就绪');
}

const ws = new WebSocket(await connect());
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let id = 0;
const pending = new Map();
ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
        pending.get(m.id)(m);
        pending.delete(m.id);
    }
};
const send = (method, params = {}) => new Promise(res => {
    const mid = ++id;
    pending.set(mid, res);
    ws.send(JSON.stringify({ id: mid, method, params }));
});

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {
    width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
});

async function evaluate(expression) {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    return r.result?.result?.value;
}

async function waitFor(expr, tries, intervalMs = 1000) {
    for (let i = 0; i < tries; i++) {
        if (await evaluate(expr)) return true;
        await sleep(intervalMs);
    }
    return false;
}

async function gotoView(view, theme) {
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?view=${view}` });
    await sleep(1000);
    await evaluate(`localStorage.setItem('sb8-theme','${theme}'); location.reload();`);
    await sleep(1400);
    await waitFor(`(() => { const b = document.getElementById('runBtn'); return b && b.textContent.trim() === '运行'; })()`, 60, 400);

    if (view === 'pricing') {
        await waitFor(`(document.getElementById('sensState')?.textContent || '').includes('已计算')`, 60, 500);
        await evaluate(`document.getElementById('surfaceBuildBtn')?.click()`);
        await waitFor(`(document.getElementById('surfaceBuildBtn')?.textContent || '').includes('重新构建')`, 240, 1000);
        await sleep(3500);
    }
    if (view === 'lifecycle') {
        await waitFor(`(document.getElementById('lcBadge')?.textContent || '').includes('已计算')`, 40, 500);
        await sleep(900);
    }
    if (view === 'portfolio') {
        await waitFor(`(document.getElementById('pfBadge')?.textContent || '').includes('已重估')`, 60, 500);
        await evaluate(`document.getElementById('pfStressBtn')?.click()`);
        await waitFor(`!!document.getElementById('pfCvStress')`, 60, 500);
        await sleep(3500);
    }
    if (view === 'backtest') {
        await waitFor(`!!document.getElementById('btStart')?.value`, 40, 500);
        await evaluate(`document.getElementById('btRunBtn')?.click()`);
        await waitFor(`(document.getElementById('btHero')?.innerText || '').includes('账本盈亏')`, 300, 1000);
        await sleep(2000);
    }
    if (view === 'stress') {
        await evaluate(`document.getElementById('stressRunBtn')?.click()`);
        await waitFor(`(document.getElementById('stressState')?.textContent || '').includes('已计算')`, 90, 1000);
        await sleep(3500);
    }
    if (view === 'method') await sleep(600);
}

async function shoot(name) {
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true });
    if (r.result?.data) {
        const file = path.join(outDir, name + '.png');
        fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
        console.log('   ', path.relative(root, file));
    }
}

for (const view of only) {
    for (const theme of ['light', 'dark']) {
        process.stdout.write(`截取 ${view} / ${theme}\n`);
        await gotoView(view, theme);
        await shoot(`v9-${view}-${theme}`);
    }
}

ws.close();
cleanup();
console.log('完成 →', path.relative(root, outDir));
process.exit(0);
