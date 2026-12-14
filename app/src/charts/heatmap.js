// heatmap.js - 热力图：路径密度、Greeks 曲面、压测矩阵共用
import { palette, fitCanvas, onResize, showTip, hideTip, alpha, fmtAxis, animate, easeOut } from './canvas.js';

const lerp = (a, b, t) => a + (b - a) * t;
const hex2rgb = (h) => {
    const n = h.length === 4 ? '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h;
    return [parseInt(n.slice(1, 3), 16), parseInt(n.slice(3, 5), 16), parseInt(n.slice(5, 7), 16)];
};
const mix = (c1, c2, t) => {
    const a = hex2rgb(c1), b = hex2rgb(c2);
    return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
};

export function colorFor(t, th, mode = 'sequential') {
    t = Math.max(0, Math.min(1, t));
    if (mode === 'diverging') {
        // 负=红，正=绿，中=纸色
        if (t < 0.5) return mix(th.bg, th.neg, (0.5 - t) * 2 * 0.92);
        return mix(th.bg, th.pos, (t - 0.5) * 2 * 0.92);
    }
    if (mode === 'banded') {
        return mix(th.band1, th.accent, Math.pow(t, 0.75));
    }
    return mix(th.band1, th.accent, Math.pow(t, 1.05));
}

const store = new WeakMap();

export function heatmap(cv, spec) {
    store.get(cv)?.dispose?.();
    let hover = null;

    const redraw = (t = 1) => {
        const { ctx, w, h } = fitCanvas(cv);
        if (!w || !h) return;
        const th = palette();
        ctx.clearRect(0, 0, w, h);
        const geo = draw(ctx, w, h, th, spec, t);
        if (hover && t >= 1) drawHover(ctx, th, geo, spec, hover);
    };

    const onMove = (e) => {
        const rect = cv.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const th = palette();
        const geo = layout(rect.width, rect.height, spec);
        if (px < geo.x0 || px > geo.x1 || py < geo.y0 || py > geo.y1) {
            hover = null;
            hideTip();
            redraw(1);
            return;
        }
        const col = Math.min(spec.cols - 1, Math.floor((px - geo.x0) / geo.cw));
        const row = Math.min(spec.rows - 1, Math.floor((py - geo.y0) / geo.ch));
        hover = { row, col };
        redraw(1);
        const v = spec.grid[row * spec.cols + col];
        const rows = spec.tipRows
            ? spec.tipRows(row, col, v)
            : [{ label: spec.valueLabel || '数值', color: th.accent, value: spec.format ? spec.format(v) : fmtAxis(v) }];
        const title = spec.tipTitle ? spec.tipTitle(row, col) : `${spec.yLabels?.[row] ?? row} · ${spec.xLabels?.[col] ?? col}`;
        showTip(`<div class="chart__tip-title">${title}</div>` + rows.map(r =>
            `<div class="chart__tip-row"><span class="chart__tip-key">${r.label}</span><span class="chart__tip-val">${r.value}</span></div>`).join(''),
            px, py, cv.parentElement);
    };

    const onLeave = () => {
        hover = null;
        hideTip();
        redraw(1);
    };

    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerleave', onLeave);
    const stop = onResize(cv, () => redraw(1));
    const anim = animate(p => redraw(easeOut(p)), spec.animate === false ? 0 : 420);

    const dispose = () => {
        anim();
        stop();
        cv.removeEventListener('pointermove', onMove);
        cv.removeEventListener('pointerleave', onLeave);
    };
    store.set(cv, { dispose, redraw: () => redraw(1) });
    return { redraw: () => redraw(1), dispose };
}

export function refreshHeatmap(cv) {
    store.get(cv)?.redraw?.();
}

function layout(w, h, spec) {
    const pad = { l: spec.padL ?? 46, r: spec.padR ?? (spec.colorbar === false ? 16 : 78), t: spec.padT ?? 14, b: spec.padB ?? 34 };
    const x0 = pad.l, y0 = pad.t, x1 = w - pad.r, y1 = h - pad.b;
    const cols = spec.cols, rows = spec.rows;
    return { x0, y0, x1, y1, cw: (x1 - x0) / cols, ch: (y1 - y0) / rows, pad, w, h };
}

function draw(ctx, w, h, th, spec, t) {
    const geo = layout(w, h, spec);
    const { x0, y0, x1, y1, cw, ch } = geo;
    const mode = spec.colorMode || 'sequential';
    const [lo, hi] = spec.domain || [0, Math.max(1e-9, spec.max || 1)];

    // 单元格
    for (let r = 0; r < spec.rows; r++) {
        for (let c = 0; c < spec.cols; c++) {
            const v = spec.grid[r * spec.cols + c];
            const norm = (v - lo) / (hi - lo || 1);
            const visibleCols = Math.max(1, Math.ceil(spec.cols * t));
            if (c >= visibleCols) continue;
            ctx.fillStyle = colorFor(norm, th, mode);
            ctx.fillRect(x0 + c * cw - 0.4, y0 + r * ch - 0.4, cw + 0.8, ch + 0.8);
        }
    }

    // 单元格文字（够大才画）
    if (spec.cellText && cw >= 34 && ch >= 20) {
        ctx.font = '9px var(--mono, monospace)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let r = 0; r < spec.rows; r++) {
            for (let c = 0; c < spec.cols; c++) {
                const v = spec.grid[r * spec.cols + c];
                if (!Number.isFinite(v)) continue;
                const norm = (v - lo) / (hi - lo || 1);
                ctx.fillStyle = norm > 0.55 ? '#fff' : th.textStrong;
                ctx.globalAlpha = 0.85;
                ctx.fillText(spec.cellText(v), x0 + c * cw + cw / 2, y0 + r * ch + ch / 2);
                ctx.globalAlpha = 1;
            }
        }
    }

    // 网格线
    ctx.strokeStyle = alpha(th.bg, 0.55);
    ctx.lineWidth = 1;
    for (let c = 0; c <= spec.cols; c++) {
        const x = Math.round(x0 + c * cw) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x, y1);
        ctx.stroke();
    }
    for (let r = 0; r <= spec.rows; r++) {
        const y = Math.round(y0 + r * ch) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x1, y);
        ctx.stroke();
    }

    // 轴标签
    ctx.fillStyle = th.text;
    ctx.font = '10px var(--mono, monospace)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const yStep = Math.max(1, Math.round(spec.rows / (spec.yTickCount || 6)));
    for (let r = 0; r < spec.rows; r += yStep) {
        ctx.fillText(spec.yLabels?.[r] ?? String(r), x0 - 6, y0 + r * ch + ch / 2);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const xStep = Math.max(1, Math.round(spec.cols / (spec.xTickCount || 8)));
    for (let c = 0; c < spec.cols; c += xStep) {
        ctx.fillText(spec.xLabels?.[c] ?? String(c), x0 + c * cw + cw / 2, y1 + 6);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = th.text;
    ctx.fillText(spec.xTitle || '', (x0 + x1) / 2, y1 + 18);
    if (spec.yTitle) {
        ctx.save();
        ctx.translate(12, (y0 + y1) / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(spec.yTitle, 0, 0);
        ctx.restore();
    }

    // 参考线（障碍价、S0）
    for (const a of spec.annotations || []) {
        ctx.save();
        ctx.strokeStyle = a.color || th.textStrong;
        ctx.lineWidth = a.width || 1;
        ctx.setLineDash(a.dash || [3, 3]);
        ctx.beginPath();
        if (a.axis === 'y') {
            const y = y0 + (a.pos) * (y1 - y0);
            ctx.moveTo(x0, y);
            ctx.lineTo(x1, y);
            ctx.stroke();
        } else {
            const x = x0 + (a.pos) * (x1 - x0);
            ctx.moveTo(x, y0);
            ctx.lineTo(x, y1);
            ctx.stroke();
        }
        ctx.restore();
        if (a.label) {
            ctx.fillStyle = a.color || th.text;
            ctx.font = '9px var(--sans, sans-serif)';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'bottom';
            if (a.axis === 'y') ctx.fillText(a.label, x0 + 3, y0 + a.pos * (y1 - y0) - 2);
            else ctx.fillText(a.label, x0 + a.pos * (x1 - x0) + 3, y0 + 10);
        }
    }

    // 色标
    if (spec.colorbar !== false) {
        const cbd = 10;
        const cbx = x1 + 14;
        const cby = y0;
        const cbh = Math.min(96, y1 - y0);
        const grad = ctx.createLinearGradient(0, cby + cbh, 0, cby);
        for (let i = 0; i <= 10; i++) {
            grad.addColorStop(i / 10, colorFor(i / 10, th, mode));
        }
        ctx.fillStyle = grad;
        ctx.fillRect(cbx, cby, cbd, cbh);
        ctx.strokeStyle = th.axis;
        ctx.lineWidth = 1;
        ctx.strokeRect(cbx + 0.5, cby + 0.5, cbd, cbh);
        ctx.fillStyle = th.text;
        ctx.font = '9px var(--mono, monospace)';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(spec.legendHigh || fmtAxis(hi), cbx - 4, cby + 2);
        ctx.fillText(spec.legendLow || fmtAxis(lo), cbx - 4, cby + cbh - 2);
    }
    return geo;
}

function drawHover(ctx, th, geo, spec, hover) {
    const { x0, y0, cw, ch } = geo;
    ctx.save();
    ctx.strokeStyle = th.textStrong;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x0 + hover.col * cw + 0.5, y0 + hover.row * ch + 0.5, cw, ch);
    ctx.restore();
}
