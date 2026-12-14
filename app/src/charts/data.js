// data.js - 图表派生数据：只做聚合与分箱，不改变 core 输出
export function mcSteps(mc, P) {
    return P.nSteps;
}

// 敲出/敲入累积概率演化（按月观测点标出阶跃）
export function koEvolution(mc, P) {
    const { koTimes, kiTimes } = mc;
    const n = koTimes?.length || 0;
    const nSteps = P.nSteps;
    const spm = nSteps / P.tenorMonths;
    const koDelta = new Float64Array(nSteps + 1);
    const kiDelta = new Float64Array(nSteps + 1);
    for (let i = 0; i < n; i++) {
        const kt = koTimes[i], it = kiTimes[i];
        if (it !== Infinity && it <= nSteps) kiDelta[it]++;
        else if (kt !== Infinity && kt <= nSteps) koDelta[kt]++;
    }
    for (let j = 1; j <= nSteps; j++) {
        koDelta[j] += koDelta[j - 1];
        kiDelta[j] += kiDelta[j - 1];
    }
    const pts = [];
    for (let j = 0; j <= nSteps; j += 1) {
        // 步采样过密：按月抽样，保留阶跃点
        const m = j / spm;
        pts.push({ m, ko: koDelta[j] / n, ki: kiDelta[j] / n });
    }
    const koObsMonths = [];
    for (let m = P.lockoutMonths + 1; m <= P.tenorMonths; m++) koObsMonths.push(m);
    return { points: pts, koObsMonths, spm, n };
}

// PV 概率密度（Silverman 带宽 KDE）+ VaR/ES
export function pvDistribution(mc) {
    const pvs = mc.pvs;
    const n = pvs.length;
    const sorted = Float64Array.from(pvs).sort();
    const varIdx = Math.floor(n * 0.05);
    const var95 = sorted[varIdx];
    let esSum = 0;
    for (let i = 0; i <= varIdx; i++) esSum += sorted[i];
    const es95 = esSum / (varIdx + 1);

    let mean = 0;
    for (let i = 0; i < n; i++) mean += pvs[i];
    mean /= n;
    let varSum = 0;
    for (let i = 0; i < n; i++) varSum += (pvs[i] - mean) ** 2;
    const std = Math.sqrt(varSum / n);

    const range = sorted[n - 1] - sorted[0];
    const bandwidth = Math.max(1.06 * std * Math.pow(n, -0.2), range / 80) || 0.01;

    const nSamples = 260;
    let pMin = sorted[0] - (sorted[n - 1] - sorted[0]) * 0.06;
    let pMax = sorted[n - 1] + (sorted[n - 1] - sorted[0]) * 0.06;
    if (!(pMax > pMin)) { pMin -= 0.01; pMax += 0.01; }
    const norm = 1 / (n * bandwidth * Math.sqrt(2 * Math.PI));
    const density = new Float64Array(nSamples);
    let peak = 0;
    for (let s = 0; s < nSamples; s++) {
        const x = pMin + (pMax - pMin) * s / (nSamples - 1);
        let d = 0;
        for (let i = 0; i < n; i++) {
            const u = (x - pvs[i]) / bandwidth;
            d += Math.exp(-0.5 * u * u);
        }
        d *= norm;
        density[s] = d;
        if (d > peak) peak = d;
    }
    return { pMin, pMax, density, nSamples, peak, var95, es95, mean, std, bandwidth };
}

// 路径密度：价格分箱 × 月份分箱
// CEV 路径尾部会拉到数倍 S0，按 1%–99% 分位取显示窗口并钳到 [0.5, 1.5]×S0，
// 窗口外的样本不计入（与 v7 固定 ±50% 显示口径一致）。
export function pathDensity(mc, P, priceBins = 44) {
    const paths = mc.paths;
    const nSteps = P.nSteps;
    const stride = nSteps + 1;
    const nPaths = mc.pathCount || (paths.length / stride);
    const months = Math.max(1, Math.round(P.tenorMonths));
    const spm = nSteps / P.tenorMonths;

    const monthSteps = [];
    for (let m = 0; m <= months; m++) monthSteps.push(Math.min(nSteps, Math.round(m * spm)));

    // 显示窗口：月度采样点的 1% / 99% 分位
    const sample = [];
    const stepPick = Math.max(1, Math.floor(nPaths / 4000));
    for (let i = 0; i < nPaths; i += stepPick) {
        const base = i * stride;
        for (const s of monthSteps) sample.push(paths[base + s]);
    }
    sample.sort((a, b) => a - b);
    const q = f => sample[Math.min(sample.length - 1, Math.max(0, Math.floor(f * sample.length)))];
    let lo = Math.max(q(0.01), P.s0 * 0.5);
    let hi = Math.min(q(0.99), P.s0 * 1.5);
    if (!(hi > lo)) { lo = P.s0 * 0.7; hi = P.s0 * 1.3; }

    const cols = months + 1;
    const grid = new Float32Array(cols * priceBins);
    for (let i = 0; i < nPaths; i++) {
        const base = i * stride;
        for (let m = 0; m <= months; m++) {
            const v = paths[base + monthSteps[m]];
            if (!(v >= lo && v <= hi)) continue;
            let b = Math.floor((v - lo) / (hi - lo) * priceBins);
            if (b >= priceBins) b = priceBins - 1;
            grid[m * priceBins + b] += 1;
        }
    }
    let max = 0;
    for (let i = 0; i < grid.length; i++) if (grid[i] > max) max = grid[i];
    return { grid, months, cols, priceBins, lo, hi, max, nPaths, monthSteps, spm };
}

// 路径分位带 + 抽样路径
export function pathBand(mc, P, sampleCount = 24) {
    const paths = mc.paths;
    const nSteps = P.nSteps;
    const stride = nSteps + 1;
    const nPaths = mc.pathCount || (paths.length / stride);
    const months = Math.max(1, Math.round(P.tenorMonths));
    const spm = nSteps / P.tenorMonths;

    const q = [0.05, 0.25, 0.5, 0.75, 0.95];
    const out = { months: [], p: q.map(() => []) };
    for (let m = 0; m <= months; m++) {
        const step = Math.min(nSteps, Math.round(m * spm));
        const col = new Float64Array(nPaths);
        for (let i = 0; i < nPaths; i++) col[i] = paths[i * stride + step];
        col.sort();
        out.months.push(m);
        q.forEach((qq, k) => out.p[k].push(col[Math.min(nPaths - 1, Math.floor(qq * nPaths))]));
    }

    const stepEvery = Math.max(1, Math.floor(nPaths / sampleCount));
    const samples = [];
    for (let i = 0; i < nPaths; i += stepEvery) {
        const line = [];
        for (let m = 0; m <= months; m++) {
            const step = Math.min(nSteps, Math.round(m * spm));
            line.push([m, paths[i * stride + step]]);
        }
        samples.push(line);
    }
    // 抽样路径只保留落在分位窗外侧不过分的（避免长尾毁掉坐标轴）
    const lo = Math.max(out.p[0][out.p[0].length - 1] * 0.55, P.s0 * 0.45);
    const hi = Math.min(out.p[4][out.p[4].length - 1] * 1.6, P.s0 * 1.6);
    const clipped = samples.map(line => line.map(([m, v]) => [m, Math.max(lo, Math.min(hi, v))]));
    return {
        ...out, samples: clipped,
        domain: [Math.max(lo, Math.min(...out.p[0])), Math.min(hi, Math.max(...out.p[4]))],
    };
}

// 逐月敲出概率（恰好在该月敲出）
export function koMonthly(mc, P) {
    const { koTimes } = mc;
    const n = koTimes?.length || 0;
    const nSteps = P.nSteps;
    const spm = nSteps / P.tenorMonths;
    const months = Math.max(1, Math.round(P.tenorMonths));
    const counts = new Float64Array(months + 1);
    for (let i = 0; i < n; i++) {
        const kt = koTimes[i];
        if (!Number.isFinite(kt)) continue;
        const m = Math.round(kt / spm);
        if (m >= 1 && m <= months) counts[m]++;
    }
    const out = [];
    for (let m = P.lockoutMonths + 1; m <= months; m++) out.push([m, counts[m] / n]);
    return out;
}

// 期望累计票息（仅敲出路径计票息）
export function couponAccrual(mc, P) {
    const { koTimes } = mc;
    const n = koTimes?.length || 0;
    const nSteps = P.nSteps;
    const spm = nSteps / P.tenorMonths;
    const months = Math.max(1, Math.round(P.tenorMonths));
    const koByMonth = new Float64Array(months + 1);
    for (let i = 0; i < n; i++) {
        const kt = koTimes[i];
        if (!Number.isFinite(kt)) continue;
        const m = Math.min(months, Math.max(1, Math.round(kt / spm)));
        koByMonth[m]++;
    }
    const out = [];
    let cum = 0;
    for (let m = 1; m <= months; m++) {
        const rate = P.couponTiered
            ? (m <= P.couponSwitchMonth ? P.couponEarly : P.couponLate)
            : P.couponRate;
        const paid = koByMonth[m] / n * rate * (m / 12);
        cum += paid;
        out.push([m, cum]);
    }
    return out;
}
