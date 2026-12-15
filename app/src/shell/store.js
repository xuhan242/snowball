// store.js - 参数状态唯一来源：字段契约、P 构造、URL 同步、订阅
// P 字段与单位沿用 v7 参数契约（core/ 只消费不构造）。
// v9 增加存续监控状态：elapsed（已存续月数）、curS（当前标的价）、curVol（当前波动率%）、knockedIn。

import { MARKET, PRESETS, RF_CURVE, MARKET_SNAPSHOT_DATE, rfFromCurve } from '../data/market.js';

const FALLBACK_PRESET = PRESETS[0];

// 用户态字段（与表单输入同单位：百分数、月、万元）
export const DEFAULT_STATE = Object.freeze({
    code: FALLBACK_PRESET.code,
    s0: FALLBACK_PRESET.s0,
    ki: FALLBACK_PRESET.ki,
    ko: FALLBACK_PRESET.ko,
    koMode: FALLBACK_PRESET.koMode,
    koStart: FALLBACK_PRESET.koStart,
    koStep: FALLBACK_PRESET.koStep,
    couponMode: FALLBACK_PRESET.couponMode,
    coupon: FALLBACK_PRESET.coupon,
    couponEarly: FALLBACK_PRESET.couponEarly,
    couponLate: FALLBACK_PRESET.couponLate,
    couponDiv: FALLBACK_PRESET.couponDiv,
    couponSwitchMonth: FALLBACK_PRESET.couponSwitchMonth,
    vol: FALLBACK_PRESET.vol,
    div: FALLBACK_PRESET.div,
    tenor: FALLBACK_PRESET.tenor,
    lockout: FALLBACK_PRESET.lockout,
    npaths: FALLBACK_PRESET.npaths,
    volModel: FALLBACK_PRESET.volModel,
    margin: FALLBACK_PRESET.margin,
    notional: FALLBACK_PRESET.notional,
    jumpLambda: FALLBACK_PRESET.jumpLambda,
    jumpMean: FALLBACK_PRESET.jumpMean,
    jumpStd: FALLBACK_PRESET.jumpStd,
    useBB: FALLBACK_PRESET.useBB,
    rf: +(rfFromCurve(FALLBACK_PRESET.tenor) * 100).toFixed(4),
    rfMode: 'curve',
    mode: 'pricing',
    targetPrice: 1.0,
    elapsed: 6,
    curS: FALLBACK_PRESET.s0,
    curVol: FALLBACK_PRESET.vol,
    knockedIn: false,
    view: 'pricing',
});

export const state = { ...DEFAULT_STATE };

const listeners = new Set();

export function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

export function emit(reason = 'set') {
    for (const fn of listeners) fn(state, reason);
}

export function set(patch, reason = 'set') {
    let changed = false;
    for (const [k, v] of Object.entries(patch)) {
        if (state[k] !== v) {
            state[k] = v;
            changed = true;
        }
    }
    if (changed) {
        syncUrl();
        emit(reason);
    }
    return changed;
}

// ====== 数值契约 ======
const num = (v, fallback = 0) => {
    const x = parseFloat(v);
    return Number.isFinite(x) ? x : fallback;
};

export function buildParams(s = state) {
    const isTiered = s.couponMode === 'tiered';
    const cFixed = num(s.coupon) / 100;
    const cEarly = num(s.couponEarly) / 100;
    const cLate = num(s.couponLate) / 100;
    const cDiv = s.couponDiv === '' || s.couponDiv === null || s.couponDiv === undefined
        ? (isTiered ? cLate : cFixed)
        : num(s.couponDiv) / 100;
    const koStart = (num(s.koStart, 100)) / 100;
    const P = {
        s0: num(s.s0),
        koPct: s.koMode === 'descending' ? koStart : num(s.ko) / 100,
        kiPct: num(s.ki) / 100,
        couponRate: isTiered ? cEarly : cFixed,
        couponDiv: cDiv,
        couponTiered: isTiered,
        couponEarly: cEarly,
        couponLate: cLate,
        couponSwitchMonth: parseInt(s.couponSwitchMonth, 10) || 1,
        tenorMonths: parseInt(s.tenor, 10),
        lockoutMonths: parseInt(s.lockout, 10),
        vol: num(s.vol) / 100,
        rf: num(s.rf) / 100,
        div: num(s.div) / 100,
        marginRate: num(s.margin, 100) / 100,
        notional: num(s.notional, 1) || 1,
        nPaths: parseInt(s.npaths, 10),
        useLocalVol: s.volModel === 'cev',
        useJump: s.volModel === 'jump',
        jumpLambda: num(s.jumpLambda, 0.5),
        jumpMean: num(s.jumpMean, 0),
        jumpStd: num(s.jumpStd, 0.08),
        koMode: s.koMode,
        koStartPct: koStart,
        koStepPct: (num(s.koStep, 0.5)) / 100,
        useBB: s.volModel === 'jump' ? false : !!s.useBB,
    };
    P.tenorYears = P.tenorMonths / 12;
    P.nSteps = Math.max(Math.round(P.tenorYears * 252), 1);
    P.strikeRef = P.s0;
    return P;
}

export function validate(P, mode = state.mode) {
    const errs = [];
    if (!P.s0 || P.s0 <= 0) errs.push('期初价格必须 > 0');
    if (!P.kiPct || P.kiPct <= 0) errs.push('敲入价必须 > 0');
    if (!P.tenorMonths || P.tenorMonths < 3) errs.push('期限至少 3 个月');
    if (!P.vol || P.vol <= 0) errs.push('波动率必须 > 0');
    if (P.koMode === 'fixed' && !P.koPct) errs.push('敲出价不能为空');
    if (P.koMode === 'descending' && !P.koStartPct) errs.push('起始敲出价不能为空');
    if (P.koMode === 'fixed' && P.koPct > 0 && P.koPct <= P.kiPct) errs.push('固定敲出价必须高于敲入价');
    if (P.lockoutMonths >= P.tenorMonths) errs.push('锁定期必须短于期限');
    if (mode === 'pricing' && P.couponRate <= 0) errs.push('敲出票息率必须 > 0');
    if (P.couponTiered && (!P.couponEarly || !P.couponLate)) errs.push('分段票息模式需填写早期/晚期票息');
    return errs;
}

// ====== 联动 ======
export function applyMarketForCode(code) {
    const m = MARKET[code];
    if (!m) return {};
    return {
        s0: m.price,
        vol: +(m.vol * 100).toFixed(2),
        div: +(m.div * 100).toFixed(2),
        curS: m.price,
        curVol: +(m.vol * 100).toFixed(2),
    };
}

export function curveRf(tenorMonths) {
    return +(rfFromCurve(tenorMonths) * 100).toFixed(4);
}

export function applyPreset(idx, extra = {}) {
    const p = PRESETS[idx];
    if (!p) return;
    const patch = {
        code: p.code, s0: p.s0, ki: p.ki, ko: p.ko, koMode: p.koMode,
        koStart: p.koStart, koStep: p.koStep, vol: p.vol, div: p.div,
        tenor: p.tenor, lockout: p.lockout, couponMode: p.couponMode,
        coupon: p.coupon, couponEarly: p.couponEarly, couponLate: p.couponLate,
        couponDiv: p.couponDiv, couponSwitchMonth: p.couponSwitchMonth,
        npaths: p.npaths, volModel: p.volModel, margin: p.margin, notional: p.notional,
        jumpLambda: p.jumpLambda, jumpMean: p.jumpMean, jumpStd: p.jumpStd, useBB: p.useBB,
        rfMode: 'curve', rf: curveRf(p.tenor),
        elapsed: Math.min(6, Math.max(0, p.tenor - 1)),
        curS: p.s0, curVol: p.vol, knockedIn: false,
        ...extra,
    };
    set(patch, 'preset');
    return p;
}

// ====== URL 同步 ======
const URL_KEYS = {
    view: 'view', code: 'p', s0: 's0', ki: 'ki', ko: 'ko', koMode: 'kom',
    koStart: 'kos', koStep: 'kst', couponMode: 'cm', coupon: 'cp',
    couponEarly: 'ce', couponLate: 'cl', couponDiv: 'cd', couponSwitchMonth: 'csm',
    vol: 'vol', div: 'div', tenor: 't', lockout: 'lk', npaths: 'np', volModel: 'vm',
    margin: 'mg', notional: 'nt', jumpLambda: 'jl', jumpMean: 'jm', jumpStd: 'js',
    useBB: 'bb', rf: 'rf', rfMode: 'rfm', mode: 'md', targetPrice: 'tp',
    elapsed: 'el', curS: 'cs', curVol: 'cv', knockedIn: 'pki',
};

function enc(k, v) {
    if (typeof v === 'boolean') return v ? '1' : '0';
    return String(v);
}

function dec(k, raw) {
    const dflt = DEFAULT_STATE[k];
    if (typeof dflt === 'boolean') return raw === '1' || raw === 'true';
    if (typeof dflt === 'number') {
        const x = parseFloat(raw);
        return Number.isFinite(x) ? x : dflt;
    }
    return raw;
}

export function syncUrl() {
    const q = new URLSearchParams();
    for (const [k, short] of Object.entries(URL_KEYS)) {
        const v = state[k];
        if (v === undefined) continue;
        // 默认值不入 URL，保持链接干净；view 始终带上
        if (k !== 'view' && enc(k, v) === enc(k, DEFAULT_STATE[k])) continue;
        q.set(short, enc(k, v));
    }
    const qs = q.toString();
    const next = `${location.pathname}${qs ? '?' + qs : ''}${location.hash}`;
    try {
        history.replaceState(null, '', next);
    } catch (_) { /* file:// 下忽略 */ }
}

export function readUrl() {
    const q = new URLSearchParams(location.search);
    const patch = {};
    for (const [k, short] of Object.entries(URL_KEYS)) {
        if (!q.has(short)) continue;
        patch[k] = dec(k, q.get(short));
    }
    return patch;
}

export function shareUrl() {
    const q = new URLSearchParams();
    for (const [k, short] of Object.entries(URL_KEYS)) {
        if (k === 'view') continue;
        q.set(short, enc(k, state[k]));
    }
    return `${location.origin}${location.pathname}?${q.toString()}`;
}

export { MARKET, PRESETS, RF_CURVE, MARKET_SNAPSHOT_DATE };
