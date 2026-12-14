// chart.js - 折线/面积/柱状/带状图渲染器：坐标轴、网格、直标图例、十字准线、浮层读数
import { palette, fitCanvas, onResize, animate, easeOut, showTip, hideTip, alpha, fmtAxis } from './canvas.js';

const DEFAULT_PAD = { l: 54, r: 20, t: 14, b: 30 };

export function niceTicks(min, max, count = 5) {
    if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
        const base = Number.isFinite(min) ? min : 0;
        return [base - 1, base, base + 1];
    }
    const span = max - min;
    const step0 = span / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const norm = step0 / mag;
    const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
    const start = Math.ceil(min / step) * step;
    const out = [];
    for (let v = start; v <= max + step * 1e-6; v += step) out.push(Number(v.toFixed(12)));
    return out;
}

const finite = v => Number.isFinite(v);

function extent(arr, key = 1) {
    let lo = Infinity, hi = -Infinity;
    for (const d of arr) {
        const v = d[key];
        if (!finite(v)) continue;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
    }
    if (lo === Infinity) return [0, 1];
    if (lo === hi) return [lo - Math.abs(lo || 1) * 0.05, hi + Math.abs(hi || 1) * 0.05];
    return [lo, hi];
}

const store = new WeakMap();

export function chart(cv, spec) {
    const prev = store.get(cv);
    prev?.dispose?.();

    let animStop = null;
    let hoverIdx = -1;

    const redraw = (t = 1) => {
        const { ctx, w, h } = fitCanvas(cv);
        if (!w || !h) return;
        const th = palette();
        ctx.clearRect(0, 0, w, h);
        drawChart(ctx, w, h, th, spec, t);
        if (hoverIdx >= 0 && t >= 1) drawCrosshair(ctx, w, h, th, spec, hoverIdx);
    };

    const play = () => {
        animStop?.();
        animStop = animate(p => redraw(easeOut(p)), spec.animate === false ? 0 : 380);
    };

    const onMove = (e) => {
        const rect = cv.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const geo = computeGeo(rect.width, rect.height, spec);
        const xv = invX(geo, px);
        const idx = nearestIndex(spec, xv);
        if (idx < 0) {
            hoverIdx = -1;
            hideTip();
            redraw(1);
            return;
        }
        hoverIdx = idx;
        redraw(1);
        const rows = tipRows(spec, geo, idx);
        if (!rows.length) {
            hideTip();
            return;
        }
        const xv2 = spec.series[0].data[idx]?.[0];
        const title = spec.tooltip?.title ? spec.tooltip.title(xv2, idx) : fmtX(spec, xv2, geo);
        const html = `<div class="chart__tip-title">${title}</div>` + rows.map(r =>
            `<div class="chart__tip-row">
                <span class="chart__tip-key"><i class="chart__tip-swatch" style="color:${r.color}"></i>${r.label}</span>
                <span class="chart__tip-val">${r.value}</span>
            </div>`).join('');
        showTip(html, px, py, cv.parentElement);
        void py;
    };

    const onLeave = () => {
        hoverIdx = -1;
        hideTip();
        redraw(1);
    };

    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerleave', onLeave);
    cv.addEventListener('pointerdown', onMove);

    const stopResize = onResize(cv, () => redraw(1));
    play();

    const dispose = () => {
        animStop?.();
        stopResize();
        cv.removeEventListener('pointermove', onMove);
        cv.removeEventListener('pointerleave', onLeave);
        cv.removeEventListener('pointerdown', onMove);
    };
    store.set(cv, { dispose, redraw: () => redraw(1), replay: play });
    return { redraw: () => redraw(1), replay: play, dispose };
}

export function refreshChart(cv) {
    const s = store.get(cv);
    if (s) s.redraw();
    else throw new Error('chart 未初始化');
}

export function replayChart(cv) {
    store.get(cv)?.replay();
}

// ====== 几何 ======
function computeGeo(w, h, spec) {
    const pad = { ...DEFAULT_PAD, ...(spec.pad || {}) };
    const x0 = pad.l, y0 = h - pad.b, x1 = w - pad.r, y1 = pad.t;
    return { x0, y0, x1, y1, w, h, pad, pw: x1 - x0, ph: y0 - y1 };
}

function domains(spec) {
    const all = spec.series.flatMap(s => s.data || []);
    const [xlo, xhi] = spec.x?.domain || extent(all, 0);
    const ySeries = spec.series.filter(s => (s.yAxis || 1) === 1);
    const y2Series = spec.series.filter(s => s.yAxis === 2);
    let [ylo, yhi] = spec.y?.domain || extent(ySeries.flatMap(s => s.data || []), 1);
    if (spec.y?.includeZero) {
        ylo = Math.min(ylo, 0);
        yhi = Math.max(yhi, 0);
    }
    if (spec.y?.pad !== false) {
        const d = (yhi - ylo) * 0.08;
        ylo -= d;
        yhi += d;
    }
    let [y2lo, y2hi] = spec.y2?.domain || (y2Series.length ? extent(y2Series.flatMap(s => s.data || []), 1) : [0, 1]);
    if (spec.y2?.pad !== false && y2Series.length) {
        const d = (y2hi - y2lo) * 0.1;
        y2lo -= d;
        y2hi += d;
    }
    return { xlo, xhi, ylo, yhi, y2lo, y2hi };
}

const xAt = (geo, d, v) => geo.x0 + ((v - d.xlo) / (d.xhi - d.xlo || 1)) * geo.pw;
const yAt = (geo, d, v) => geo.y0 - ((v - d.ylo) / (d.yhi - d.ylo || 1)) * geo.ph;
const y2At = (geo, d, v) => geo.y0 - ((v - d.y2lo) / (d.y2hi - d.y2lo || 1)) * geo.ph;
const invX = (geo, px) => {
    void geo;
    return px;
};

function fmtX(spec, v, geo) {
    if (spec.x?.format) return spec.x.format(v);
    if (spec.x?.type === 'time') {
        const dt = new Date(v);
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    }
    return fmtAxis(v);
}

// ====== 绘制 ======
function drawChart(ctx, w, h, th, spec, t) {
    const geo = computeGeo(w, h, spec);
    const d = domains(spec);
    const yOf = v => geo.y0 - ((v - d.ylo) / (d.yhi - d.ylo || 1)) * geo.ph;
    spec.__geo = geo;
    spec.__d = d;

    const xTicks = spec.x?.ticks || niceTicks(d.xlo, d.xhi, spec.x?.tickCount || 6);
    const yTicks = spec.y?.ticks || niceTicks(d.ylo, d.yhi, spec.y?.tickCount || 4);

    // 网格（仅横线，编辑风）
    ctx.lineWidth = 1;
    ctx.strokeStyle = th.grid;
    ctx.font = '10px var(--mono, monospace)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const v of yTicks) {
        const y = Math.round(yAt(geo, d, v)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(geo.x0, y);
        ctx.lineTo(geo.x1, y);
        ctx.stroke();
        ctx.fillStyle = th.text;
        ctx.fillText(spec.y?.format ? spec.y.format(v) : fmtAxis(v), geo.x0 - 6, y);
    }

    // 纵轴标签
    if (spec.y?.label) {
        ctx.save();
        ctx.translate(11, (geo.y0 + geo.y1) / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.fillStyle = th.text;
        ctx.font = '10px var(--sans, sans-serif)';
        ctx.fillText(spec.y.label, 0, 0);
        ctx.restore();
    }

    // 横轴
    ctx.strokeStyle = th.axis;
    ctx.beginPath();
    ctx.moveTo(geo.x0, Math.round(geo.y0) + 0.5);
    ctx.lineTo(geo.x1, Math.round(geo.y0) + 0.5);
    ctx.stroke();

    ctx.font = '10px var(--mono, monospace)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const v of xTicks) {
        const x = Math.round(xAt(geo, d, v)) + 0.5;
        if (x < geo.x0 - 1 || x > geo.x1 + 1) continue;
        ctx.beginPath();
        ctx.moveTo(x, geo.y0);
        ctx.lineTo(x, geo.y0 + 3);
        ctx.strokeStyle = th.axis;
        ctx.stroke();
        ctx.fillStyle = th.text;
        ctx.fillText(fmtX(spec, v, geo), x, geo.y0 + 6);
    }

    if (spec.y2) {
        const ticks2 = spec.y2.ticks || niceTicks(d.y2lo, d.y2hi, 4);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        for (const v of ticks2) {
            const y = Math.round(y2At(geo, d, v)) + 0.5;
            ctx.fillStyle = th.text;
            ctx.fillText(spec.y2.format ? spec.y2.format(v) : fmtAxis(v), geo.x1 + 6, y);
        }
    }

    // 注释线（障碍、零轴、锁定期）：先算标签位置，纵向避让
    const anns = [];
    for (const a of spec.annotations || []) {
        const dup = anns.find(b => b.type === a.type && b.type === 'hline' &&
            Math.abs(yOf(a.value) - yOf(b.value)) < 7);
        if (dup) {
            if (a.label && dup.label && !dup.label.includes(a.label)) dup.label += ` · ${a.label}`;
            continue;
        }
        anns.push({ ...a });
    }
    const placed = [];
    for (const a of anns) {
        if (a.type !== 'hline' || !a.label) continue;
        let y = yAt(geo, d, a.value);
        for (let k = 0; k < placed.length && k < 8; k++) {
            if (Math.abs(y - placed[k]) < 13) y = placed[k] + (a.value >= (anns[0]?.value ?? 0) ? -13 : 13);
        }
        a.__labelY = y;
        placed.push(y);
    }
    for (const a of anns) drawAnnotation(ctx, geo, d, th, a);

    // 数据系列
    const clipW = geo.pw * t;
    ctx.save();
    ctx.beginPath();
    ctx.rect(geo.x0, geo.y1 - 2, clipW, geo.ph + 4);
    ctx.clip();
    for (const s of spec.series) {
        if (s.hidden) continue;
        const color = s.color || th.series[0];
        const yy = s.yAxis === 2 ? (v) => y2At(geo, d, v) : (v) => yAt(geo, d, v);
        if (s.type === 'bar') drawBars(ctx, geo, d, s, color, yy);
        else if (s.type === 'band') drawBand(ctx, geo, d, s, color, yy, t);
        else if (s.type === 'scatter') drawScatter(ctx, geo, d, s, color, yy);
        else if (s.type === 'step') drawLine(ctx, geo, d, s, color, yy, true);
        else drawLine(ctx, geo, d, s, color, yy, false, t);
    }
    ctx.restore();

    // 直标（线尾标签）
    if (spec.legend === 'end') drawEndLabels(ctx, geo, d, th, spec);
    if (spec.legend === 'top') drawTopLegend(ctx, geo, th, spec);
}

function drawLine(ctx, geo, d, s, color, yy, step, t = 1) {
    const data = s.data;
    if (!data || data.length < 2) return;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < data.length; i++) {
        const [xv, yv] = data[i];
        if (!finite(yv)) continue;
        const x = xAt(geo, d, xv);
        const y = yy(yv);
        if (!started) {
            ctx.moveTo(x, y);
            started = true;
        } else if (step) {
            const prev = data[i - 1];
            ctx.lineTo(x, yy(prev[1]));
            ctx.lineTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    }
    if (s.area) {
        const pts = data.filter(p => finite(p[1]));
        if (pts.length) {
            const last = pts[pts.length - 1], first = pts[0];
            ctx.save();
            ctx.lineTo(xAt(geo, d, last[0]), yy(d.ylo));
            ctx.lineTo(xAt(geo, d, first[0]), yy(d.ylo));
            ctx.closePath();
            const grad = ctx.createLinearGradient(0, geo.y1, 0, geo.y0);
            grad.addColorStop(0, alpha(color, s.areaAlpha ?? 0.16));
            grad.addColorStop(1, alpha(color, 0.01));
            ctx.fillStyle = grad;
            ctx.fill();
            ctx.restore();
            // 重画线，避免被填充覆盖
            ctx.beginPath();
            started = false;
            for (const [xv, yv] of data) {
                if (!finite(yv)) continue;
                const x = xAt(geo, d, xv), y = yy(yv);
                if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
            }
        }
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = s.width || 1.6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.setLineDash(s.dash || []);
    if (s.opacity !== undefined && t < 1) ctx.globalAlpha = s.opacity * t;
    else if (s.opacity !== undefined) ctx.globalAlpha = s.opacity;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);

    if (s.dots) {
        ctx.fillStyle = color;
        for (const [xv, yv] of data) {
            if (!finite(yv)) continue;
            ctx.beginPath();
            ctx.arc(xAt(geo, d, xv), yy(yv), s.dotR || 2, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

function drawBand(ctx, geo, d, s, color, yy, t) {
    const up = s.data;
    const lo = s.lower;
    if (!up || !lo) return;
    ctx.beginPath();
    for (let i = 0; i < up.length; i++) {
        const x = xAt(geo, d, up[i][0]);
        const y = yy(up[i][1]);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let i = lo.length - 1; i >= 0; i--) {
        ctx.lineTo(xAt(geo, d, lo[i][0]), yy(lo[i][1]));
    }
    ctx.closePath();
    ctx.fillStyle = alpha(color, (s.opacity ?? 0.12) * t);
    ctx.fill();
}

function drawBars(ctx, geo, d, s, color, yy) {
    const data = s.data;
    if (!data || !data.length) return;
    const bw = s.barWidth || Math.max(1, (geo.pw / data.length) * 0.62);
    for (const [xv, yv] of data) {
        if (!finite(yv)) continue;
        const x = xAt(geo, d, xv);
        const y0 = yy(Math.max(0, Math.min(d.ylo, 0)));
        const y1 = yy(yv);
        const top = Math.min(y0, y1);
        const hgt = Math.abs(y1 - y0);
        ctx.fillStyle = typeof s.colorOf === 'function' ? s.colorOf(yv) : color;
        ctx.globalAlpha = s.opacity ?? 0.9;
        ctx.fillRect(x - bw / 2, top, bw, Math.max(0.5, hgt));
        ctx.globalAlpha = 1;
    }
}

function drawScatter(ctx, geo, d, s, color, yy) {
    ctx.fillStyle = color;
    for (const [xv, yv] of s.data || []) {
        if (!finite(yv)) continue;
        ctx.beginPath();
        ctx.arc(xAt(geo, d, xv), yy(yv), s.r || 1.8, 0, Math.PI * 2);
        ctx.globalAlpha = s.opacity ?? 0.8;
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

function drawAnnotation(ctx, geo, d, th, a) {
    const color = a.color || th.text;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = a.width || 1;
    ctx.setLineDash(a.dash || [3, 3]);
    ctx.beginPath();
    if (a.type === 'hline') {
        const y = Math.round(yAt(geo, d, a.value)) + 0.5;
        ctx.moveTo(geo.x0, y);
        ctx.lineTo(geo.x1, y);
        ctx.stroke();
        if (a.label) {
            ctx.setLineDash([]);
            ctx.fillStyle = color;
            ctx.font = '10px var(--sans, sans-serif)';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            const ly = a.__labelY ?? y;
            const tw = ctx.measureText(a.label).width;
            ctx.fillText(a.label, geo.x0 + 6, ly);
            ctx.fillRect(geo.x0 + 6 + tw + 4, ly - 0.5, 10, 1);
        }
    } else if (a.type === 'vline') {
        const x = Math.round(xAt(geo, d, a.value)) + 0.5;
        ctx.moveTo(x, geo.y1);
        ctx.lineTo(x, geo.y0);
        ctx.stroke();
        if (a.label) {
            ctx.setLineDash([]);
            ctx.fillStyle = color;
            ctx.font = '10px var(--sans, sans-serif)';
            const tw = ctx.measureText(a.label).width;
            ctx.textBaseline = 'top';
            if (x + 6 + tw <= geo.x1) {
                ctx.textAlign = 'left';
                ctx.fillText(a.label, x + 4, geo.y1 + 2);
            } else if (x - 6 - tw >= geo.x0) {
                ctx.textAlign = 'right';
                ctx.fillText(a.label, x - 4, geo.y1 + 2);
            } else {
                ctx.textAlign = 'center';
                ctx.fillText(a.label, Math.min(geo.x1 - tw / 2 - 2, Math.max(geo.x0 + tw / 2 + 2, x)), geo.y1 + 2);
            }
        }
    } else if (a.type === 'rect') {
        ctx.setLineDash([]);
        ctx.fillStyle = alpha(color, a.opacity ?? 0.06);
        const xa = xAt(geo, d, a.x0), xb = xAt(geo, d, a.x1);
        ctx.fillRect(Math.min(xa, xb), geo.y1, Math.abs(xb - xa), geo.ph);
    } else if (a.type === 'text') {
        ctx.setLineDash([]);
        ctx.fillStyle = color;
        ctx.font = `${a.weight || 400} 10px var(--sans, sans-serif)`;
        ctx.textAlign = a.align || 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(a.label, xAt(geo, d, a.x), yAt(geo, d, a.y));
    }
    ctx.restore();
}

function drawEndLabels(ctx, geo, d, th, spec) {
    const items = spec.series
        .filter(s => s.type !== 'bar' && s.type !== 'band' && !s.hidden && s.label && s.legend !== false)
        .map(s => {
            const last = [...(s.data || [])].reverse().find(p => finite(p[1]));
            return last ? { s, y: yAt(geo, d, last[1]), v: last[1] } : null;
        })
        .filter(Boolean)
        .sort((a, b) => a.y - b.y);

    // 防重叠：最小间距 13px
    const minGap = 12;
    for (let i = 1; i < items.length; i++) {
        if (items[i].y - items[i - 1].y < minGap) items[i].y = items[i - 1].y + minGap;
    }
    ctx.font = '10px var(--sans, sans-serif)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const it of items) {
        const color = it.s.color || th.series[0];
        ctx.fillStyle = color;
        ctx.fillRect(geo.x1 - 1, it.y - 0.5, 2, 1);
        ctx.fillText(it.s.label, geo.x1 + 5, it.y);
    }
}

function drawTopLegend(ctx, geo, th, spec) {
    let x = geo.x0;
    ctx.font = '10px var(--sans, sans-serif)';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    for (const s of spec.series) {
        if (!s.label || s.type === 'band') continue;
        const color = s.color || th.series[0];
        ctx.fillStyle = color;
        ctx.fillRect(x, geo.y1 - 9, 8, 2);
        ctx.fillStyle = th.text;
        ctx.fillText(s.label, x + 12, geo.y1 - 8);
        x += ctx.measureText(s.label).width + 34;
    }
}

// ====== 悬停 ======
function nearestIndex(spec, px) {
    const geo = spec.__geo, d = spec.__d;
    if (!geo || !d) return -1;
    const s = spec.series.find(x => x.type !== 'bar' && x.type !== 'band' && x.data?.length);
    if (!s) return -1;
    let best = -1, bestDist = Infinity;
    for (let i = 0; i < s.data.length; i++) {
        const x = xAt(geo, d, s.data[i][0]);
        const dist = Math.abs(x - px);
        if (dist < bestDist) {
            bestDist = dist;
            best = i;
        }
    }
    return bestDist <= Math.max(24, geo.pw / 12) ? best : -1;
}

function tipRows(spec, geo, idx) {
    const rows = [];
    for (const s of spec.series) {
        if (!s.label || s.hidden) continue;
        const point = s.data?.[idx];
        if (!point) continue;
        const v = point[1];
        if (!finite(v)) continue;
        rows.push({
            label: s.label,
            color: s.color || palette().series[0],
            value: s.format ? s.format(v) : fmtAxis(v),
        });
    }
    void geo;
    return rows;
}

function drawCrosshair(ctx, w, h, th, spec, idx) {
    const geo = spec.__geo, d = spec.__d;
    if (!geo || !d) return;
    const s = spec.series.find(x => x.type !== 'bar' && x.type !== 'band' && x.data?.length);
    const point = s?.data?.[idx];
    if (!point) return;
    const x = Math.round(xAt(geo, d, point[0])) + 0.5;
    ctx.save();
    ctx.strokeStyle = alpha(th.textStrong, 0.35);
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(x, geo.y1);
    ctx.lineTo(x, geo.y0);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const ser of spec.series) {
        const p = ser.data?.[idx];
        if (!p || !finite(p[1])) continue;
        const yy = ser.yAxis === 2 ? y2At(geo, d, p[1]) : yAt(geo, d, p[1]);
        ctx.beginPath();
        ctx.arc(xAt(geo, d, p[0]), yy, 3, 0, Math.PI * 2);
        ctx.fillStyle = th.bg;
        ctx.fill();
        ctx.strokeStyle = ser.color || th.series[0];
        ctx.lineWidth = 1.6;
        ctx.stroke();
    }
    ctx.restore();
}
