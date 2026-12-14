// canvas.js - 画布基础设施：DPR 适配、尺寸观察、入场动画、浮层读数、导出

const RAF = (cb) => requestAnimationFrame(cb);

export function palette() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n, fb) => (cs.getPropertyValue(n) || fb).trim();
    return {
        bg: v('--chart-bg', '#fbfaf8'),
        grid: v('--chart-grid', '#eae6de'),
        axis: v('--chart-axis', '#d5d0c6'),
        text: v('--chart-text', '#8a8f98'),
        textStrong: v('--chart-text-strong', '#16181d'),
        series: [1, 2, 3, 4, 5, 6, 7, 8].map(i => v(`--chart-series-${i}`, '#1b3a5c')),
        pos: v('--chart-pos', '#1f7a4d'),
        neg: v('--chart-neg', '#b3261e'),
        gold: v('--gold', '#a67c00'),
        accent: v('--accent', '#1b3a5c'),
        band1: v('--chart-band-1', '#dfe7ee'),
        band2: v('--chart-band-2', '#f0e8d6'),
        paper: v('--paper', '#fbfaf8'),
        rule: v('--rule', '#e4e0d8'),
    };
}

export const alpha = (hex, a) => {
    const h = hex.trim();
    if (!h.startsWith('#')) return h;
    const n = h.length === 4
        ? '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]
        : h;
    const r = parseInt(n.slice(1, 3), 16);
    const g = parseInt(n.slice(3, 5), 16);
    const b = parseInt(n.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${a})`;
};

export function fitCanvas(cv) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const rect = cv.getBoundingClientRect();
    const w = Math.max(0, Math.round(rect.width || cv.parentElement?.clientWidth || 600));
    const h = Math.max(0, Math.round(rect.height || cv.parentElement?.clientHeight || 240));
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h, dpr };
}

export function clearCanvas(cv, w, h) {
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    return ctx;
}

// 尺寸变化（含首次布局）与字体就绪都触发重绘
export function onResize(cv, redraw) {
    let raf = 0;
    const fire = () => {
        cancelAnimationFrame(raf);
        raf = RAF(() => redraw());
    };
    const ro = new ResizeObserver(fire);
    if (cv.parentElement) ro.observe(cv.parentElement);
    ro.observe(cv);
    document.fonts?.ready.then(fire).catch(() => { });
    return () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
    };
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 入场动画：t ∈ [0,1]
export function animate(draw, ms = 360) {
    if (reduced()) {
        draw(1);
        return () => { };
    }
    const t0 = performance.now();
    let id = 0;
    let cancelled = false;
    const step = (now) => {
        if (cancelled) return;
        const t = Math.min(1, (now - t0) / ms);
        draw(t);
        if (t < 1) id = RAF(step);
    };
    id = RAF(step);
    return () => {
        cancelled = true;
        cancelAnimationFrame(id);
    };
}

export const easeOut = t => 1 - Math.pow(1 - t, 3);

// ====== 浮层读数 ======
let tipEl = null;
function tip() {
    if (!tipEl) tipEl = document.getElementById('chartTip');
    return tipEl;
}

export function showTip(html, x, y, host) {
    const el = tip();
    if (!el) return;
    el.innerHTML = html;
    el.classList.add('is-on');
    const hostRect = (host || document.body).getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    let left = x + 14;
    let top = y - elRect.height - 10;
    if (left + elRect.width > hostRect.width - 4) left = x - elRect.width - 14;
    if (top < 0) top = y + 16;
    el.style.left = `${Math.max(4, left)}px`;
    el.style.top = `${Math.max(4, top)}px`;
}

export function hideTip() {
    tip()?.classList.remove('is-on');
}

// ====== 导出 ======
export function download(filename, blobOrUrl) {
    const a = document.createElement('a');
    a.download = filename;
    a.href = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (typeof blobOrUrl !== 'string') setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function exportPNG(cv, name) {
    // 2x 重绘：临时放大画布，画完还原
    const src = cv.getBoundingClientRect();
    const scale = 2;
    const tmp = document.createElement('canvas');
    tmp.width = Math.round(src.width * scale);
    tmp.height = Math.round(src.height * scale);
    const ctx = tmp.getContext('2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = palette().bg;
    ctx.fillRect(0, 0, src.width, src.height);
    ctx.drawImage(cv, 0, 0, src.width, src.height);
    tmp.toBlob(b => download(`${name || 'chart'}.png`, b));
    void ctx;
}

export function exportCSV(rows, name) {
    const csv = rows.map(r => r.map(cell => {
        const s = String(cell ?? '');
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(',')).join('\n');
    download(`${name || 'data'}.csv`, new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
}

// ====== 数字格式 ======
export const fmtNum = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '—');
export const fmtPct1 = (v, d = 1) => (Number.isFinite(v) ? (v * 100).toFixed(d) + '%' : '—');
export const fmtAxis = (v) => {
    const a = Math.abs(v);
    if (a >= 1e8) return (v / 1e8).toFixed(1) + '亿';
    if (a >= 1e4) return (v / 1e4).toFixed(0) + '万';
    if (a >= 1000) return (v / 1000).toFixed(1) + 'k';
    if (a >= 10) return v.toFixed(0);
    if (a >= 1) return v.toFixed(1);
    return v.toFixed(2);
};
