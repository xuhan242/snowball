// waterfall.js - 归因水瀑图：Γ → Θ → −成本 → ε → 账本盈亏
import { palette, fitCanvas, onResize, showTip, hideTip, animate, easeOut, alpha, fmtAxis } from './canvas.js';
import { niceTicks } from './chart.js';

const store = new WeakMap();

export function waterfall(cv, spec) {
    store.get(cv)?.dispose?.();
    let hover = -1;

    const redraw = (t = 1) => {
        const { ctx, w, h } = fitCanvas(cv);
        if (!w || !h) return;
        const th = palette();
        ctx.clearRect(0, 0, w, h);
        draw(ctx, w, h, th, spec, t, hover);
    };

    const onMove = (e) => {
        const rect = cv.getBoundingClientRect();
        const geo = layout(rect.width, rect.height, spec);
        const px = e.clientX - rect.left;
        const idx = Math.floor((px - geo.x0) / (geo.pw / spec.items.length));
        if (idx >= 0 && idx < spec.items.length && idx !== hover) {
            hover = idx;
            redraw(1);
            const it = spec.items[idx];
            showTip(`<div class="chart__tip-title">${it.label}</div>
                <div class="chart__tip-row"><span class="chart__tip-key">金额</span><span class="chart__tip-val">${fmtAxis(it.value)}</span></div>
                <div class="chart__tip-row"><span class="chart__tip-key">占名义</span><span class="chart__tip-val">${(it.value / spec.notional * 100).toFixed(2)}%</span></div>`,
                px, e.clientY - rect.top, cv.parentElement);
        } else if (idx !== hover) {
            hover = -1;
            hideTip();
            redraw(1);
        }
    };
    const onLeave = () => {
        hover = -1;
        hideTip();
        redraw(1);
    };

    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerleave', onLeave);
    const stop = onResize(cv, () => redraw(1));
    const anim = animate(p => redraw(easeOut(p)), 420);

    const dispose = () => {
        anim();
        stop();
        cv.removeEventListener('pointermove', onMove);
        cv.removeEventListener('pointerleave', onLeave);
    };
    store.set(cv, { dispose, redraw: () => redraw(1) });
    return { redraw: () => redraw(1), dispose };
}

export function refreshWaterfall(cv) {
    store.get(cv)?.redraw?.();
}

function layout(w, h, spec) {
    const pad = { l: 58, r: 16, t: 22, b: 34, ...(spec.pad || {}) };
    const x0 = pad.l, y0 = h - pad.b, x1 = w - pad.r, y1 = pad.t;
    return { x0, y0, x1, y1, pw: x1 - x0, ph: y0 - y1 };
}

function draw(ctx, w, h, th, spec, t, hover) {
    const geo = layout(w, h, spec);
    const items = spec.items;
    const n = items.length;
    const slot = geo.pw / n;
    const bw = Math.min(56, slot * 0.56);

    // 累计区间
    let cum = 0;
    const bars = [];
    items.forEach((it, i) => {
        if (it.type === 'total') {
            bars.push({ ...it, from: 0, to: it.value, i });
            cum = it.value;
        } else {
            const from = cum;
            const to = cum + it.value;
            bars.push({ ...it, from, to, i });
            cum = to;
        }
    });

    const vals = bars.flatMap(b => [b.from, b.to, 0]);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const padY = (hi - lo) * 0.14 || 1;
    lo -= padY;
    hi += padY;
    const yAt = v => geo.y0 - (v - lo) / (hi - lo) * geo.ph;

    // 零线
    ctx.strokeStyle = th.axis;
    ctx.lineWidth = 1;
    const zeroY = Math.round(yAt(0)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(geo.x0, zeroY);
    ctx.lineTo(geo.x1, zeroY);
    ctx.stroke();

    // 网格
    ctx.font = '10px var(--mono, monospace)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const v of niceTicks(lo + padY, hi - padY, 4)) {
        const y = Math.round(yAt(v)) + 0.5;
        ctx.strokeStyle = alpha(th.grid, 0.9);
        ctx.beginPath();
        ctx.moveTo(geo.x0, y);
        ctx.lineTo(geo.x1, y);
        ctx.stroke();
        ctx.fillStyle = th.text;
        ctx.fillText(fmtAxis(v), geo.x0 - 6, y);
    }

    // 柱
    bars.forEach((b, k) => {
        const x = geo.x0 + slot * k + (slot - bw) / 2;
        const yTop = yAt(Math.max(b.from, b.to));
        const yBot = yAt(Math.min(b.from, b.to));
        const hgt = Math.max(1.5, (yBot - yTop) * t);
        const color = b.type === 'total'
            ? (b.value >= 0 ? th.pos : th.neg)
            : (b.value >= 0 ? th.accent : th.neg);
        ctx.fillStyle = b.i === hover ? alpha(color, 0.95) : alpha(color, 0.82);
        if (b.type === 'total') ctx.fillRect(x, yTop, bw, hgt);
        else ctx.fillRect(x, yTop + (1 - t) * (yBot - yTop) / 2, bw, hgt);
    });

    if (t >= 1) {
        // 连接线
        ctx.strokeStyle = alpha(th.text, 0.5);
        ctx.setLineDash([2, 3]);
        for (let k = 0; k < bars.length - 1; k++) {
            const a = bars[k], b = bars[k + 1];
            if (b.type === 'total') continue;
            const y = yAt(a.to);
            const xa = geo.x0 + slot * k + (slot + bw) / 2;
            const xb = geo.x0 + slot * (k + 1) + (slot - bw) / 2;
            ctx.beginPath();
            ctx.moveTo(xa, y);
            ctx.lineTo(xb, y);
            ctx.stroke();
        }
        ctx.setLineDash([]);

        // 数值与标签
        ctx.textAlign = 'center';
        for (let k = 0; k < bars.length; k++) {
            const b = bars[k];
            const x = geo.x0 + slot * k + slot / 2;
            const isTotal = b.type === 'total';
            const yTop = yAt(Math.max(b.from, b.to));
            ctx.fillStyle = isTotal ? (b.value >= 0 ? th.pos : th.neg) : th.textStrong;
            ctx.textBaseline = 'bottom';
            ctx.font = `${isTotal ? 600 : 400} 10px var(--mono, monospace)`;
            const txt = isTotal ? fmtAxis(b.value) : (b.value >= 0 ? '+' : '') + fmtAxis(b.value);
            ctx.fillText(txt, x, Math.min(yTop - 4, geo.y1 + 4));

            ctx.fillStyle = th.text;
            ctx.font = '10px var(--sans, sans-serif)';
            ctx.textBaseline = 'top';
            ctx.fillText(b.label, x, geo.y0 + 8);
        }
    }
}
