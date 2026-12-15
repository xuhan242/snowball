// main.js - 装配：主题、命令条、参数单、命令面板、视图路由与运行调度
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/print.css';

import { initTheme } from './shell/theme.js';
import { initRouter, goto, currentView, getView } from './shell/router.js';
import { initCommandBar, renderChips, syncRfForCurve, fmtSnapshot } from './shell/commandbar.js';
import { initDrawer, openDrawer, showError, syncFieldValues, renderDrawer } from './shell/drawer.js';
import { initPalette } from './shell/palette.js';
import { state, set, readUrl, buildParams, validate, subscribe, MARKET_SNAPSHOT_DATE, applyPreset, applyMarketForCode } from './shell/store.js';
import { toast } from './ui/toast.js';
import { initWorkers, probeWorkers } from './workers/workerLoader.js';
import { getPool } from './workers/pool.js';

const $ = id => document.getElementById(id);

let runSeq = 0;
let autoTimer = 0;

// ====== 运行调度：所有视图共用一个入口，旧任务通过 seq 判废 ======
async function run(reason = 'button') {
    const name = currentView();
    const inst = getView(name);
    if (!inst?.run) return;
    const P = buildParams();
    const errs = validate(P, state.mode);
    if (errs.length) {
        showError();
        toast(errs[0], 'error');
        openDrawer();
        return;
    }
    const seq = ++runSeq;
    try {
        await inst.run(P, { seq, isStale: () => seq !== runSeq, reason });
    } catch (e) {
        console.error(e);
        toast('计算失败：' + (e?.message || e), 'error', 6000);
    }
}

function scheduleAutoRun(reason) {
    if (reason !== 'field' && reason !== 'code' && reason !== 'preset') return;
    const name = currentView();
    if (name !== 'pricing' && name !== 'stress' && name !== 'lifecycle') return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => run('auto'), 520);
}

// ====== 执行模式显示 ======
async function refreshExecMode() {
    try {
        await initWorkers();
        const pool = getPool();
        if ($('footExec')) {
            $('footExec').textContent = probeWorkers()
                ? `执行模式 ${pool.size} worker 并行`
                : '执行模式 主线程';
        }
    } catch (_) {
        if ($('footExec')) $('footExec').textContent = '执行模式 主线程';
    }
}

// ====== 启动 ======
async function boot() {
    initTheme();

    const fromUrl = readUrl();
    const hasUrlParams = Object.keys(fromUrl).length > 0;
    if (hasUrlParams) {
        // 分享链接只带 code 时，期初价/波动率/股息率按该指数快照补齐，避免张冠李戴
        if (fromUrl.code && fromUrl.s0 === undefined) {
            Object.assign(fromUrl, applyMarketForCode(fromUrl.code), fromUrl);
        }
        set(fromUrl, 'url');
    }

    initCommandBar({ run, openDrawer });
    renderDrawer();
    initDrawer({ run });
    syncFieldValues(true);
    syncRfForCurve();

    initRouter();
    initPalette({
        goto,
        run,
        openDrawer,
        exportImage: () => getView(currentView())?.exportImage?.(),
    });

    subscribe((s, reason) => {
        renderChips();
        if (reason === 'field' || reason === 'code' || reason === 'preset') syncFieldValues();
        scheduleAutoRun(reason);
        getView(currentView())?.paramsChanged?.(reason);
    });

    document.addEventListener('sb8:theme-changed', () => {
        for (const name of ['pricing', 'lifecycle', 'portfolio', 'backtest', 'stress']) getView(name)?.themeChanged?.();
    });

    if ($('footSource')) {
        $('footSource').textContent = `数据：Wind 转载库快照 ${fmtSnapshot(MARKET_SNAPSHOT_DATE)}`;
    }
    if ($('navHint')) $('navHint').textContent = '⌘K 命令面板 · 1–6 切换视图';
    refreshExecMode();

    // 首屏：不带 URL 参数时载入默认预设并直接算一次，打开链接即见真实结果
    if (!hasUrlParams) applyPreset(0);
    await goto(state.view || 'pricing');
    const initialView = currentView();
    if (initialView === 'pricing' || initialView === 'stress') run('boot');
}

// 快捷键
function initShortcuts() {
    document.addEventListener('keydown', e => {
        const tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const map = { '1': 'pricing', '2': 'lifecycle', '3': 'portfolio', '4': 'backtest', '5': 'stress', '6': 'method' };
        if (map[e.key]) {
            goto(map[e.key]);
            return;
        }
        if (e.key === 'r' || e.key === 'R') run('key');
        if (e.key === 'p' || e.key === 'P') openDrawer();
        if (e.key === 't' || e.key === 'T') document.getElementById('themeBtn')?.click();
        if (e.key === 'd' || e.key === 'D') document.getElementById('densityBtn')?.click();
    });
}

window.addEventListener('unhandledrejection', e => {
    console.error(e.reason);
    toast('计算异常中断：' + (e.reason?.message || e.reason), 'error', 6000);
});

initShortcuts();
boot();
