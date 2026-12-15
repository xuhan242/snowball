// analytics.js - 定价与回测结果的派生统计（只消费 core 输出，不改变定价口径）
// 毛收益口径：把每路径贴现现值按退出时点还原为面值=1 的到期/敲出总收益。

export function expectedLife(mc, P) {
    const koTimes = mc.koTimes || [];
    const n = koTimes.length || mc.pathCount || 0;
    if (!n) return { months: P.tenorMonths, years: P.tenorMonths / 12 };
    const spm = P.nSteps / P.tenorMonths;
    let sum = 0;
    for (let i = 0; i < n; i++) {
        const kt = koTimes[i];
        sum += Number.isFinite(kt) && kt > 0 ? kt / spm : P.tenorMonths;
    }
    const months = sum / n;
    return { months, years: months / 12 };
}

// 逐月敲出概率分布（恰好在该月敲出）
export function koHistogram(mc, P) {
    const koTimes = mc.koTimes || [];
    const n = koTimes.length || mc.pathCount || 0;
    const months = Math.max(1, Math.round(P.tenorMonths));
    const counts = new Float64Array(months + 1);
    const spm = P.nSteps / P.tenorMonths;
    for (let i = 0; i < koTimes.length; i++) {
        const kt = koTimes[i];
        if (!Number.isFinite(kt) || kt <= 0) continue;
        const m = Math.min(months, Math.max(1, Math.round(kt / spm)));
        counts[m]++;
    }
    const out = [];
    for (let m = 1; m <= months; m++) out.push({ month: m, prob: n ? counts[m] / n : 0 });
    return out;
}

export function payoffStats(mc, P) {
    const pvs = mc.pvs || [];
    const koTimes = mc.koTimes || [];
    const n = pvs.length || mc.pathCount || 0;
    if (!n || !pvs.length) {
        return {
            lossProb: Number.isFinite(mc.kiLossProb) ? mc.kiLossProb : 0,
            avgLoss: 0, maxLoss: 0, avgGain: 0, maxGain: 0,
            expectedGross: 0, minGross: 1, maxGross: 1,
        };
    }
    const spm = P.nSteps / P.tenorMonths;
    const endYears = P.tenorMonths / 12;
    const tol = 1e-9;
    let lossCount = 0, lossSum = 0, maxLoss = 0;
    let gainCount = 0, gainSum = 0, maxGain = 0;
    let grossSum = 0, minGross = Infinity, maxGross = -Infinity;

    for (let i = 0; i < n; i++) {
        const kt = koTimes[i];
        const years = Number.isFinite(kt) && kt > 0 ? (kt / spm) / 12 : endYears;
        const disc = Math.exp(-P.rf * years);
        const gross = pvs[i] / disc;
        grossSum += gross;
        if (gross < minGross) minGross = gross;
        if (gross > maxGross) maxGross = gross;
        if (gross < 1 - tol) {
            const loss = 1 - gross;
            lossCount++;
            lossSum += loss;
            if (loss > maxLoss) maxLoss = loss;
        } else if (gross > 1 + tol) {
            const gain = gross - 1;
            gainCount++;
            gainSum += gain;
            if (gain > maxGain) maxGain = gain;
        }
    }
    return {
        lossProb: lossCount / n,
        avgLoss: lossCount ? lossSum / lossCount : 0,
        maxLoss,
        avgGain: gainCount ? gainSum / gainCount : 0,
        maxGain,
        expectedGross: grossSum / n,
        minGross,
        maxGross,
    };
}

// 回测账本摘要：最大回撤、最差单日、未归因项占比
export function backtestStats(result) {
    const path = result.path || [];
    let peak = 0, maxDrawdown = 0;
    let prev = 0, worstDay = 0, bestDay = 0;
    for (const row of path) {
        const v = row.bookCumPnL;
        if (v > peak) peak = v;
        const dd = peak - v;
        if (dd > maxDrawdown) maxDrawdown = dd;
        const d = v - prev;
        if (d < worstDay) worstDay = d;
        if (d > bestDay) bestDay = d;
        prev = v;
    }
    const residualRatio = result.bookPnL !== 0 ? Math.abs(result.bookResidual / result.bookPnL) : Infinity;
    return {
        maxDrawdown,
        worstDay,
        bestDay,
        residualRatio,
        days: path.length,
    };
}

export function modelLabel(P) {
    if (P.useJump) return 'Merton 跳跃';
    if (P.useLocalVol) return 'CEV 局部波动率';
    return P.useBB ? 'GBM + BB' : 'GBM 常数波动率';
}
