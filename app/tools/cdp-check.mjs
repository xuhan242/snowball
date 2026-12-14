// cdp-check.mjs - 无依赖 CDP 冒烟：收集控制台错误、等待条件、截图
// 用法: node tools/cdp-check.mjs <url> [--wait=ms] [--eval=expr] [--shot=path]
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const url = process.argv[2] || 'http://localhost:5178/';
const arg = (k, d) => {
    const hit = process.argv.find(a => a.startsWith(`--${k}=`));
    return hit ? hit.slice(k.length + 3) : d;
};
const waitMs = parseInt(arg('wait', '6000'), 10);
const evalExpr = arg('eval', '');
const shot = arg('shot', '');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9333;

const edge = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars',
    '--allow-file-access-from-files',
    `--remote-debugging-port=${PORT}`,
    '--user-data-dir=' + (process.env.TEMP + '/cdp-profile-' + Date.now()),
    '--window-size=1600,1100', 'about:blank',
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getJson(path) {
    const res = await fetch(`http://127.0.0.1:${PORT}${path}`);
    return res.json();
}

async function connect() {
    for (let i = 0; i < 40; i++) {
        try {
            const list = await getJson('/json/list');
            const page = list.find(t => t.type === 'page');
            if (page) return page.webSocketDebuggerUrl;
        } catch (_) { /* not ready */ }
        await sleep(250);
    }
    throw new Error('CDP 未就绪');
}

const wsUrl = await connect();
const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let id = 0;
const pending = new Map();
const logs = [];
ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
    } else if (msg.method === 'Runtime.consoleAPICalled') {
        logs.push(`[${msg.params.type}] ` + msg.params.args.map(a => a.value ?? a.description ?? a.type).join(' '));
    } else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        logs.push(`[exception] ${d.exception?.description || d.text}`);
    } else if (msg.method === 'Log.entryAdded') {
        logs.push(`[log:${msg.params.entry.level}] ${msg.params.entry.text}`);
    }
};

function send(method, params = {}) {
    const mid = ++id;
    return new Promise(res => {
        pending.set(mid, res);
        ws.send(JSON.stringify({ id: mid, method, params }));
    });
}

await send('Runtime.enable');
if (process.argv.includes('--dark')) {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
}
await send('Log.enable');
await send('Page.enable');
await send('Page.navigate', { url });
await sleep(waitMs);

const result = {};
if (evalExpr) {
    const r = await send('Runtime.evaluate', { expression: evalExpr, awaitPromise: true, returnByValue: true });
    result.eval = r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description ?? null;
}
if (shot) {
    const full = process.argv.includes('--full');
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full });
    if (r.result?.data) fs.writeFileSync(shot, Buffer.from(r.result.data, 'base64'));
}
const title = await send('Runtime.evaluate', { expression: 'document.title', returnByValue: true });
result.title = title.result?.result?.value;
result.console = logs;
console.log(JSON.stringify(result, null, 1));
ws.close();
edge.kill();
process.exit(0);
