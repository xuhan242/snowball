// market.js - 由 tools/build_snapshot.mjs 生成于 2026-12-14，勿手改
// 快照日期：20261211（指数收盘/股息率同源）；取数脚本：tools/fetch_market.py
export const MARKET = {
    '000300.SH': { name: '沪深300', price: 3989.7512, vol: 0.1796, div: 0.0307 },
    '000905.SH': { name: '中证500', price: 6486.8816, vol: 0.2916, div: 0.0168 },
    '000852.SH': { name: '中证1000', price: 6135.9113, vol: 0.305, div: 0.0133 },
    '000016.SH': { name: '上证50', price: 2799.5388, vol: 0.1519, div: 0.0361 },
    '399006.SZ': { name: '创业板指', price: 2316.9576, vol: 0.3829, div: 0.0138 },
    '000688.SH': { name: '科创50', price: 1347.9738, vol: 0.4647, div: 0.0027 },
};

export const MARKET_SNAPSHOT_DATE = '20261211';

// RF_CURVE - 中债国债收益率曲线关键期限点（到期收益率，小数）
export const RF_CURVE = {
    date: '20261211',
    source: '中债国债收益率曲线',
    provider: '行情转载库 cbondcurvecnbd',
    provisional: [],
    points: [
        [0.25, 0.011126],
        [0.5, 0.011198],
        [1, 0.011104],
        [2, 0.011093],
        [3, 0.011347],
        [5, 0.012676],
        [7, 0.013397],
        [10, 0.015379]
    ]
};

// 按期限（月）线性插值，端点钳位
export function rfFromCurve(tenorMonths) {
    const t = tenorMonths / 12;
    const pts = RF_CURVE.points;
    if (t <= pts[0][0]) return pts[0][1];
    const last = pts.length - 1;
    if (t >= pts[last][0]) return pts[last][1];
    for (let i = 1; i < pts.length; i++) {
        if (t <= pts[i][0]) {
            const x0 = pts[i - 1][0], y0 = pts[i - 1][1];
            const x1 = pts[i][0], y1 = pts[i][1];
            return y0 + (y1 - y0) * (t - x0) / (x1 - x0);
        }
    }
    return pts[last][1];
}

// 预设模板（6 指数标准结构），vol/div/coupon 为百分数形式，与抽屉输入口径一致。
export const PRESETS = [
    { code: '000905.SH', name: '中证500标准', s0: 6486.8816, ki: 75, ko: 100, koMode: 'fixed', koStart: 100, koStep: 0.5, vol: 29.16, div: 1.68, tenor: 24, lockout: 3, couponMode: 'fixed', coupon: 18, couponEarly: 0, couponLate: 0, couponDiv: 0, couponSwitchMonth: 12, npaths: 8192, volModel: 'cev', margin: 100, notional: 1000, jumpLambda: 0.5, jumpMean: 0, jumpStd: 0.08, useBB: true },
    { code: '000300.SH', name: '沪深300增强', s0: 3989.7512, ki: 80, ko: 100, koMode: 'fixed', koStart: 100, koStep: 0.5, vol: 17.96, div: 3.07, tenor: 24, lockout: 3, couponMode: 'fixed', coupon: 15, couponEarly: 0, couponLate: 0, couponDiv: 0, couponSwitchMonth: 12, npaths: 8192, volModel: 'cev', margin: 100, notional: 1000, jumpLambda: 0.5, jumpMean: 0, jumpStd: 0.08, useBB: true },
    { code: '000852.SH', name: '中证1000进取', s0: 6135.9113, ki: 70, ko: 100, koMode: 'fixed', koStart: 100, koStep: 0.5, vol: 30.50, div: 1.33, tenor: 24, lockout: 3, couponMode: 'fixed', coupon: 22, couponEarly: 0, couponLate: 0, couponDiv: 0, couponSwitchMonth: 12, npaths: 8192, volModel: 'cev', margin: 100, notional: 1000, jumpLambda: 0.5, jumpMean: 0, jumpStd: 0.08, useBB: true },
    { code: '000016.SH', name: '上证50稳健', s0: 2799.5388, ki: 85, ko: 100, koMode: 'fixed', koStart: 100, koStep: 0.5, vol: 15.19, div: 3.61, tenor: 24, lockout: 3, couponMode: 'fixed', coupon: 12, couponEarly: 0, couponLate: 0, couponDiv: 0, couponSwitchMonth: 12, npaths: 8192, volModel: 'cev', margin: 100, notional: 1000, jumpLambda: 0.5, jumpMean: 0, jumpStd: 0.08, useBB: true },
    { code: '399006.SZ', name: '创业板指高波', s0: 2316.9576, ki: 75, ko: 100, koMode: 'fixed', koStart: 100, koStep: 0.5, vol: 38.29, div: 1.38, tenor: 24, lockout: 3, couponMode: 'fixed', coupon: 28, couponEarly: 0, couponLate: 0, couponDiv: 0, couponSwitchMonth: 12, npaths: 8192, volModel: 'cev', margin: 100, notional: 1000, jumpLambda: 0.5, jumpMean: 0, jumpStd: 0.08, useBB: true },
    { code: '000688.SH', name: '科创50极值', s0: 1347.9738, ki: 70, ko: 100, koMode: 'fixed', koStart: 100, koStep: 0.5, vol: 46.47, div: 0.27, tenor: 24, lockout: 3, couponMode: 'fixed', coupon: 32, couponEarly: 0, couponLate: 0, couponDiv: 0, couponSwitchMonth: 12, npaths: 8192, volModel: 'cev', margin: 100, notional: 1000, jumpLambda: 0.5, jumpMean: 0, jumpStd: 0.08, useBB: true },
];
