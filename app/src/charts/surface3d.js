// surface3d.js - 三维曲面：等距投影 + 画家算法 + 光照分层 + 底座网格 + 拖拽旋转
import { palette, fitCanvas, onResize, showTip, hideTip, animate, easeOut, alpha } from './canvas.js';
import { colorFor } from './heatmap.js';

const store = new WeakMap();
const DEFAULT_CAM = { yaw: -0.66, pitch: 0.56 };

export function surface3d(cv, spec) {
    store.get(cv)?.dispose?.();

    let yaw = spec.yaw ?? DEFAULT_CAM.yaw;
    let pitch = spec.pitch ?? DEFAULT_CAM.pitch;
    let hover = null;
    let drag = null;

    const redraw = (t = 1) => {
        const { ctx, w, h } = fitCanvas(cv);
        if (!w || !h) return;
        const th = palette();
        ctx.clearRect(0, 0, w, h);
        drawSurface(ctx, w, h, th, spec, { yaw, pitch, hover, grow: t });
    };

    const onDown = (e) => {
        drag = { x: e.clientX, y: e.clientY, yaw, pitch };
        cv.setPointerCapture?.(e.pointerId);
        cv.style.cursor = 'grabbing';
    };
    const onMove = (e) => {
        const rect = cv.getBoundingClientRect();
        if (drag) {
            yaw = drag.yaw + (e.clientX - drag.x) * 0.007;
            pitch = Math.max(0.14, Math.min(1.15, drag.pitch + (e.clientY - drag.y) * 0.004));
            hover = null;
            hideTip();
            redraw(1);
            return;
        }
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const hit = pick(rect.width, rect.height, spec, { yaw, pitch }, px, py);
        const same = hit && hover && hit.i === hover.i && hit.j === hover.j;
        if (same) return;
        hover = hit;
        redraw(1);
        if (hit) {
            const v = spec.grid[hit.j * spec.nx + hit.i];
            showTip(`<div class="chart__tip-title">${spec.tipTitle ? spec.tipTitle(hit.i, hit.j) : ''}</div>
                <div class="chart__tip-row"><span class="chart__tip-key">${spec.valueLabel || '数值'}</span>
                <span class="chart__tip-val">${spec.format ? spec.format(v) : v.toFixed(4)}</span></div>`,
                px, py, cv.parentElement);
        } else {
            hideTip();
        }
    };
    const onUp = () => {
        drag = null;
        cv.style.cursor = 'grab';
    };
    const onLeave = () => {
        if (!drag) {
            hover = null;
            hideTip();
            redraw(1);
        }
    };
    const onDbl = () => {
        yaw = spec.yaw ?? DEFAULT_CAM.yaw;
        pitch = spec.pitch ?? DEFAULT_CAM.pitch;
        redraw(1);
    };

    cv.style.cursor = 'grab';
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointerleave', onLeave);
    cv.addEventListener('dblclick', onDbl);

    const stopResize = onResize(cv, () => redraw(1));
    const anim = animate(p => redraw(easeOut(p)), 560);

    const dispose = () => {
        anim();
        stopResize();
        cv.removeEventListener('pointerdown', onDown);
        cv.removeEventListener('pointermove', onMove);
        cv.removeEventListener('pointerup', onUp);
        cv.removeEventListener('pointerleave', onLeave);
        cv.removeEventListener('dblclick', onDbl);
    };
    store.set(cv, { dispose, redraw: () => redraw(1) });
    return { redraw: () => redraw(1), dispose };
}

export function refreshSurface(cv) {
    store.get(cv)?.redraw?.();
}

function box(w, h) {
    const usable = w - 96;
    return {
        cx: usable * 0.5 + 10,
        cy: h * 0.5,
        sx: Math.min(usable * 0.94, 720),
        sy: Math.min(h * 0.98, 360),
    };
}

function project(i, j, z, spec, cam, b) {
    const nx = spec.nx, ny = spec.ny;
    const cx = i / (nx - 1) - 0.5;
    const cy = j / (ny - 1) - 0.5;
    const cz = z - 0.34;
    const ca = Math.cos(cam.yaw), sa = Math.sin(cam.yaw);
    const rx = cx * ca - cy * sa;
    const ry = cx * sa + cy * ca;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    return {
        x: b.cx + rx * b.sx,
        y: b.cy + (ry * cp - cz * sp) * b.sy * 0.78,
        depth: ry * sp + cz * cp,
    };
}

function drawSurface(ctx, w, h, th, spec, cam) {
    const [zlo, zhi] = spec.domain || [0, 1];
    const b = box(w, h);
    const nx = spec.nx, ny = spec.ny;
    const grow = cam.grow ?? 1;
    const zAt = v => {
        const t = (v - zlo) / (zhi - zlo || 1);
        return 0.5 + (t - 0.5) * grow;
    };
    const P = (i, j) => project(i, j, zAt(spec.grid[j * nx + i]), spec, cam, b);

    // 底座网格
    const floorZ = zAt(zlo) - 0.03;
    ctx.strokeStyle = alpha(th.textStrong, 0.09);
    ctx.lineWidth = 0.8;
    for (let i = 0; i < nx; i += 2) {
        const a = project(i, 0, floorZ, spec, cam, b);
        const c = project(i, ny - 1, floorZ, spec, cam, b);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(c.x, c.y);
        ctx.stroke();
    }
    for (let j = 0; j < ny; j += 2) {
        const a = project(0, j, floorZ, spec, cam, b);
        const c = project(nx - 1, j, floorZ, spec, cam, b);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(c.x, c.y);
        ctx.stroke();
    }

    // 面片（远→近）
    const quads = [];
    for (let j = 0; j < ny - 1; j++) {
        for (let i = 0; i < nx - 1; i++) {
            const p00 = P(i, j), p10 = P(i + 1, j), p11 = P(i + 1, j + 1), p01 = P(i, j + 1);
            const v = (spec.grid[j * nx + i] + spec.grid[j * nx + i + 1] +
                spec.grid[(j + 1) * nx + i] + spec.grid[(j + 1) * nx + i + 1]) / 4;
            quads.push({
                p00, p10, p11, p01,
                t: (v - zlo) / (zhi - zlo || 1),
                depth: (p00.depth + p10.depth + p11.depth + p01.depth) / 4,
            });
        }
    }
    quads.sort((a, b2) => a.depth - b2.depth);

    for (const q of quads) {
        const ax = q.p10.x - q.p00.x, ay = q.p10.y - q.p00.y;
        const bx = q.p01.x - q.p00.x, by = q.p01.y - q.p00.y;
        const shade = Math.max(-1, Math.min(1, (ax * by - ay * bx) / 9000));
        ctx.beginPath();
        ctx.moveTo(q.p00.x, q.p00.y);
        ctx.lineTo(q.p10.x, q.p10.y);
        ctx.lineTo(q.p11.x, q.p11.y);
        ctx.lineTo(q.p01.x, q.p01.y);
        ctx.closePath();
        ctx.fillStyle = colorFor(q.t, th, spec.colorMode || 'sequential');
        ctx.fill();
        ctx.fillStyle = shade > 0
            ? alpha('#ffffff', Math.min(0.30, shade * 0.34))
            : alpha('#0b0d10', Math.min(0.18, -shade * 0.2));
        ctx.fill();
        ctx.strokeStyle = alpha(th.bg, 0.5);
        ctx.lineWidth = 0.7;
        ctx.stroke();
    }

    // 外框
    const outline = [P(0, 0), P(nx - 1, 0), P(nx - 1, ny - 1), P(0, ny - 1)];
    ctx.strokeStyle = alpha(th.textStrong, 0.3);
    ctx.lineWidth = 1;
    ctx.beginPath();
    outline.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();

    // 轴标签
    ctx.fillStyle = th.text;
    ctx.font = '10px var(--mono, monospace)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const i of [0, Math.floor((nx - 1) / 2), nx - 1]) {
        const p = P(i, ny - 1);
        ctx.fillText(spec.xLabels?.[i] ?? i, p.x, p.y + 11);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const j of [0, Math.floor((ny - 1) / 2), ny - 1]) {
        const p = P(nx - 1, j);
        ctx.fillText(spec.yLabels?.[j] ?? j, p.x + 10, p.y);
    }
    const maxXLabelY = Math.max(P(0, ny - 1).y, P(nx - 1, ny - 1).y) + 26;
    ctx.textAlign = 'center';
    ctx.fillText(spec.xTitle || '', b.cx, Math.min(h - 10, maxXLabelY));
    ctx.save();
    ctx.translate(13, b.cy);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(spec.yTitle || '', 0, 0);
    ctx.restore();

    // z 轴
    const zBase = project(0, 0, zAt(zlo), spec, cam, b);
    const zTop = project(0, 0, zAt(zhi), spec, cam, b);
    ctx.strokeStyle = alpha(th.textStrong, 0.28);
    ctx.beginPath();
    ctx.moveTo(zBase.x, zBase.y);
    ctx.lineTo(zTop.x, zTop.y);
    ctx.stroke();
    ctx.fillStyle = th.text;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let k = 0; k <= 4; k++) {
        const v = zlo + (zhi - zlo) * (k / 4);
        const p = project(0, 0, zAt(v), spec, cam, b);
        ctx.beginPath();
        ctx.moveTo(p.x - 3, p.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.fillText(spec.format ? spec.format(v) : v.toFixed(2), p.x - 6, p.y);
    }

    // 色标
    const cbx = w - 26, cby = 26, cbd = 9, cbh = Math.min(120, h * 0.44);
    const grad = ctx.createLinearGradient(0, cby + cbh, 0, cby);
    for (let k = 0; k <= 10; k++) grad.addColorStop(k / 10, colorFor(k / 10, th, spec.colorMode || 'sequential'));
    ctx.fillStyle = grad;
    ctx.fillRect(cbx, cby, cbd, cbh);
    ctx.strokeStyle = th.axis;
    ctx.lineWidth = 1;
    ctx.strokeRect(cbx + 0.5, cby + 0.5, cbd, cbh);
    if (spec.zTitle) {
        ctx.fillStyle = th.text;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText(spec.zTitle, w - 6, cby + cbh + 8);
    }

    if (cam.hover) {
        const { i, j } = cam.hover;
        const pts = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
        ctx.beginPath();
        pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.strokeStyle = th.textStrong;
        ctx.lineWidth = 1.6;
        ctx.stroke();
    }
}

function pick(w, h, spec, cam, px, py) {
    const [zlo, zhi] = spec.domain || [0, 1];
    const b = box(w, h);
    const nx = spec.nx, ny = spec.ny;
    let best = null, bestD = Infinity;
    for (let j = 0; j < ny - 1; j++) {
        for (let i = 0; i < nx - 1; i++) {
            const v = spec.grid[j * nx + i];
            const t = (v - zlo) / (zhi - zlo || 1);
            const p = project(i + 0.5, j + 0.5, 0.5 + (t - 0.5), spec, cam, b);
            const d = (p.x - px) ** 2 + (p.y - py) ** 2;
            if (d < bestD) {
                bestD = d;
                best = { i, j };
            }
        }
    }
    return bestD < 1600 ? best : null;
}
