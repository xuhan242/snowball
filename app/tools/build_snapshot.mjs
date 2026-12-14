// build_snapshot.mjs - 由 tools/.cache/market_raw.json 生成前端快照
// 产出：src/data/market.js（指数/曲线/预设）与 src/data/hist-data.js（deflate+base64）+ data-manifest.json
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const RAW = path.join(here, '.cache', 'market_raw.json');

if (!fs.existsSync(RAW)) {
    console.error('缺少 tools/.cache/market_raw.json，请先运行 python tools/fetch_market.py');
    process.exit(1);
}
const raw = JSON.parse(fs.readFileSync(RAW, 'utf8'));

const ORDER = ['000300.SH', '000905.SH', '000852.SH', '000016.SH', '399006.SZ', '000688.SH'];
const NAMES = {
    '000300.SH': '沪深300',
    '000905.SH': '中证500',
    '000852.SH': '中证1000',
    '000016.SH': '上证50',
    '399006.SZ': '创业板指',
    '000688.SH': '科创50',
};
const PRESET_META = {
    '000905.SH': { name: '中证500标准', ki: 75, ko: 100, coupon: 18 },
    '000300.SH': { name: '沪深300增强', ki: 80, ko: 100, coupon: 15 },
    '000852.SH': { name: '中证1000进取', ki: 70, ko: 100, coupon: 22 },
    '000016.SH': { name: '上证50稳健', ki: 85, ko: 100, coupon: 12 },
    '399006.SZ': { name: '创业板指高波', ki: 75, ko: 100, coupon: 28 },
    '000688.SH': { name: '科创50极值', ki: 70, ko: 100, coupon: 32 },
};
const CURVE_TERMS = [0.25, 0.5, 1, 2, 3, 5, 7, 10];
// 预设顺序：中证500 作为默认示例排第一（与旗舰示例一致）
const PRESET_ORDER = ['000905.SH', '000300.SH', '000852.SH', '000016.SH', '399006.SZ', '000688.SH'];

const codes = ORDER.filter(c => raw.indices[c]?.length);
if (!codes.length) {
    console.error('manifest 里没有指数序列');
    process.exit(1);
}

// ====== 每个指数的末值与统计量 ======
const stats = {};
for (const code of codes) {
    const series = raw.indices[code];
    const last = series[series.length - 1];
    const close = last[1];
    // 近 252 交易日对数收益年化
    const tail = series.slice(-253);
    let sumSq = 0, n = 0;
    for (let i = 1; i < tail.length; i++) {
        const r = Math.log(tail[i][1] / tail[i - 1][1]);
        sumSq += r * r;
        n++;
    }
    const vol = Math.sqrt(sumSq / n * 252);
    const div = raw.dividends?.[code]?.[1];
    stats[code] = {
        name: NAMES[code],
        price: Number(close.toFixed(4)),
        vol: Number(vol.toFixed(4)),
        div: Number(((div ?? 0) / 100).toFixed(4)),
        lastDate: last[0],
        rows: series.length,
    };
}

const curveDate = raw.curve?.date || Object.values(stats).map(s => s.lastDate).sort().pop();
const curvePoints = (raw.curve?.points || [])
    .filter(([t]) => CURVE_TERMS.some(x => Math.abs(x - t) < 1e-9))
    .map(([t, y]) => [t, Number(y.toFixed(6))]);

if (curvePoints.length < 6) {
    console.error('国债曲线期限点不足，拒绝写入（避免静默降级）');
    process.exit(1);
}

// ====== market.js ======
const marketJs = `// market.js - 由 tools/build_snapshot.mjs 生成于 ${new Date().toISOString().slice(0, 10)}，勿手改
// 快照日期：${curveDate}（指数收盘/股息率同源）；取数脚本：tools/fetch_market.py
export const MARKET = {
${codes.map(code => {
    const s = stats[code];
    return `    '${code}': { name: '${s.name}', price: ${s.price}, vol: ${s.vol}, div: ${s.div} },`;
}).join('\n')}
};

export const MARKET_SNAPSHOT_DATE = '${curveDate}';

// RF_CURVE - 中债国债收益率曲线关键期限点（到期收益率，小数）
export const RF_CURVE = {
    date: '${curveDate}',
    source: '中债国债收益率曲线',
    provider: '行情转载库 cbondcurvecnbd',
    provisional: [],
    points: [
${curvePoints.map(([t, y]) => `        [${t}, ${y}]`).join(',\n')}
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
${PRESET_ORDER.filter(c => stats[c]).map(code => {
    const s = stats[code];
    const m = PRESET_META[code];
    return `    { code: '${code}', name: '${m.name}', s0: ${s.price}, ki: ${m.ki}, ko: ${m.ko}, koMode: 'fixed', koStart: 100, koStep: 0.5, vol: ${(s.vol * 100).toFixed(2)}, div: ${(s.div * 100).toFixed(2)}, tenor: 24, lockout: 3, couponMode: 'fixed', coupon: ${m.coupon}, couponEarly: 0, couponLate: 0, couponDiv: 0, couponSwitchMonth: 12, npaths: 8192, volModel: 'cev', margin: 100, notional: 1000, jumpLambda: 0.5, jumpMean: 0, jumpStd: 0.08, useBB: true },`;
}).join('\n')}
];
`;
fs.writeFileSync(path.join(root, 'src', 'data', 'market.js'), marketJs);

// ====== hist-data.js ======
const blobs = {};
const manifest = { generatedAt: new Date().toISOString(), curveDate, indices: {} };
for (const code of codes) {
    const series = raw.indices[code];
    const text = series.map(([d, p]) => `${d} ${p.toFixed(4)}`).join(';');
    const deflated = zlib.deflateSync(Buffer.from(text, 'utf8'), { level: 9 });
    const b64 = deflated.toString('base64');
    blobs[code] = b64;
    manifest.indices[code] = {
        rows: series.length,
        start: series[0][0],
        end: series[series.length - 1][0],
        bytes: deflated.length,
        sha256: crypto.createHash('sha256').update(text).digest('hex').slice(0, 16),
    };
}

const histJs = `// hist-data.js - 由 tools/build_snapshot.mjs 生成于 ${new Date().toISOString().slice(0, 10)}，勿手改
// 明文格式 "YYYYMMDD close;..." -> deflate(level 9) -> base64
export const HIST_ENCODING = 'deflate+base64';
export const HIST_WINDOW = { start: '${codes.map(c => raw.indices[c][0][0]).sort()[0]}', end: '${curveDate}' };
export const HIST_DATA = {
${codes.map(code => `    '${code}': '${blobs[code]}',`).join('\n')}
};
`;
fs.writeFileSync(path.join(root, 'src', 'data', 'hist-data.js'), histJs);

fs.writeFileSync(path.join(root, 'data-manifest.json'), JSON.stringify(manifest, null, 2));

const totalKb = Object.values(blobs).reduce((a, b) => a + b.length, 0) / 1024;
console.log(`market.js · hist-data.js 已写入（${codes.length} 个指数，base64 ${totalKb.toFixed(0)}KB）`);
console.log('快照日', curveDate, '· 指数末值', codes.map(c => `${stats[c].name} ${stats[c].price}`).join(' / '));
