// portfolioStore.js - 组合头寸的本地持久化与当前参数录入
import { state, buildParams, MARKET, PRESETS, curveRf } from './store.js';

const STORE_KEY = 'sb9-portfolio-v1';

export const TERM_STATE_KEYS = [
    'code', 's0', 'ki', 'ko', 'koMode', 'koStart', 'koStep', 'couponMode', 'coupon',
    'couponEarly', 'couponLate', 'couponDiv', 'couponSwitchMonth', 'vol', 'div',
    'tenor', 'lockout', 'npaths', 'volModel', 'margin', 'notional', 'jumpLambda',
    'jumpMean', 'jumpStd', 'useBB', 'rf', 'rfMode',
];

export function snapshotTerms(s) {
    const out = {};
    for (const k of TERM_STATE_KEYS) if (s[k] !== undefined) out[k] = s[k];
    return out;
}

function termsFromPreset(p, notionalWan) {
    const terms = snapshotTerms({ ...p, rf: curveRf(p.tenor), rfMode: 'curve', notional: notionalWan });
    return terms;
}

function makeExample(nameSuffix, presetIdx, { elapsedMonths, notionalWan, direction = -1 }) {
    const p = PRESETS[presetIdx];
    const terms = termsFromPreset(p, notionalWan);
    const koLevel = p.koMode === 'descending' ? p.koStart : p.ko;
    return {
        id: 'ex' + presetIdx,
        name: `${MARKET[p.code]?.name || p.code} · ${p.tenor}M · 敲入${p.ki} / 敲出${koLevel}${nameSuffix ? ' · ' + nameSuffix : ''}`,
        code: p.code,
        terms,
        direction,
        notionalWan,
        elapsedMonths,
        spot: p.s0,
        vol: p.vol / 100,
        knockedIn: false,
        addedAt: 1700000000000 + presetIdx,
    };
}

export function examplePositions() {
    return [
        makeExample('', 0, { elapsedMonths: 6, notionalWan: 1200 }),
        makeExample('', 1, { elapsedMonths: 12, notionalWan: 800 }),
        makeExample('', 2, { elapsedMonths: 3, notionalWan: 600 }),
    ];
}

let memo = null;

function persist(list) {
    memo = list;
    try {
        localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, positions: list }));
    } catch (_) { /* 隐私模式或配额不足时仅保留内存态 */ }
    try {
        window.dispatchEvent(new CustomEvent('sb9:portfolio-changed'));
    } catch (_) { /* Node 环境 */ }
}

export function getPositions() {
    if (memo) return memo;
    try {
        const raw = localStorage.getItem(STORE_KEY);
        if (raw) {
            const o = JSON.parse(raw);
            if (o && Array.isArray(o.positions)) {
                memo = o.positions;
                return memo;
            }
        }
    } catch (_) { /* 解析失败回退示例 */ }
    memo = examplePositions();
    return memo;
}

export function positionParams(pos) {
    const P = buildParams(pos.terms);
    P.notional = pos.notionalWan;
    return P;
}

// 头寸 → core/portfolio.js 需要的纯计算描述
export function toCorePosition(pos) {
    const P0 = positionParams(pos);
    return {
        id: pos.id,
        P0,
        direction: pos.direction ?? -1,
        notionalWan: pos.notionalWan,
        elapsedMonths: pos.elapsedMonths,
        spot: pos.spot,
        vol: pos.vol,
        rf: P0.rf,
        div: P0.div,
        knockedIn: !!pos.knockedIn,
    };
}

export function addPositionFromState(s = state) {
    const P = buildParams(s);
    const koLevel = P.koMode === 'descending' ? P.koStartPct : P.koPct;
    const elapsed = Math.min(Math.max(0, Number(s.elapsed) || 0), Math.max(0, P.tenorMonths - 0.1));
    const cv = Number(s.curVol);
    const pos = {
        id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name: `${MARKET[s.code]?.name || s.code} · ${P.tenorMonths}M · 敲入${Math.round(P.kiPct * 100)} / 敲出${Math.round(koLevel * 100)}`,
        code: s.code,
        terms: snapshotTerms(s),
        direction: -1,
        notionalWan: Number(s.notional) || 1000,
        elapsedMonths: elapsed,
        spot: Number(s.curS) || P.s0,
        vol: Number.isFinite(cv) && cv > 0 ? cv / 100 : P.vol,
        knockedIn: !!s.knockedIn,
        addedAt: Date.now(),
    };
    persist([pos, ...getPositions()]);
    return pos;
}

export function addPosition(pos) {
    persist([pos, ...getPositions()]);
}

export function updatePosition(id, patch) {
    persist(getPositions().map(p => (p.id === id ? { ...p, ...patch } : p)));
}

export function removePosition(id) {
    persist(getPositions().filter(p => p.id !== id));
}

export function clearPositions() {
    persist([]);
}

export function resetExamples() {
    persist(examplePositions());
}
