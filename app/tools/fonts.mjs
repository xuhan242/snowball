// fonts.mjs - 扫描源码实际用字，只为覆盖到的思源宋体子集生成 @font-face
// 用法：node tools/fonts.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const nm = path.join(root, 'node_modules/@fontsource');

function walk(dir, out = []) {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, f.name);
        if (f.isDirectory()) walk(p, out);
        else if (/\.(js|mjs|html|css)$/.test(f.name) && !p.includes('node_modules')) out.push(p);
    }
    return out;
}

const files = [...walk(path.join(root, 'src')), path.join(root, 'index.html')];
const text = files.map(f => fs.readFileSync(f, 'utf8')).join('\n');

const needed = new Set();
for (const ch of text) {
    const cp = ch.codePointAt(0);
    // 只关心可能落进中文字体子集的字符：CJK、CJK 标点、全角、常用符号
    if (cp <= 0x7f) continue;
    if ((cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3000 && cp <= 0x303f) ||
        (cp >= 0xff00 && cp <= 0xffef) || (cp >= 0x2000 && cp <= 0x206f) ||
        (cp >= 0x00a0 && cp <= 0x00ff) || cp === 0x03c3 || cp === 0x03a3 || cp === 0x0394 ||
        cp === 0x0398 || cp === 0x0393 || cp === 0x03bd || cp === 0x03c1 || cp === 0x03bb ||
        cp === 0x2080 || cp === 0x2192 || cp === 0x2190 || cp === 0x2264 || cp === 0x2265 ||
        cp === 0x2212 || cp === 0x2248 || cp === 0x00d7 || cp === 0x203b) {
        needed.add(cp);
    }
}

function parseBlocks(cssPath) {
    const css = fs.readFileSync(cssPath, 'utf8');
    const blocks = [];
    const re = /\/\* ([^*]+) \*\/\s*@font-face\s*\{([\s\S]*?)\}/g;
    let m;
    while ((m = re.exec(css))) {
        const name = m[1].trim();
        const body = m[2];
        const range = /unicode-range:\s*([^;]+);/.exec(body)?.[1] || '';
        const src = /src:\s*url\(([^)]+)\)/.exec(body)?.[1] || '';
        const ranges = [];
        for (const part of range.split(',')) {
            const t = part.trim().replace(/^U\+/i, '');
            if (!t) continue;
            const [a, b] = t.split('-');
            const lo = parseInt(a, 16);
            const hi = b ? parseInt(b, 16) : lo;
            if (Number.isFinite(lo)) ranges.push([lo, hi]);
        }
        blocks.push({ name, src, ranges, body, weight: /font-weight:\s*(\d+)/.exec(body)?.[1] });
    }
    return blocks;
}

function covers(block, cp) {
    return block.ranges.some(([lo, hi]) => cp >= lo && cp <= hi);
}

const result = [];
for (const weight of ['400', '600']) {
    const cssPath = path.join(nm, 'noto-serif-sc', `${weight}.css`);
    const blocks = parseBlocks(cssPath);
    const remaining = new Set(needed);
    const chosen = [];
    while (remaining.size) {
        let best = null, bestHit = null;
        for (const b of blocks) {
            if (chosen.includes(b)) continue;
            const hits = [...remaining].filter(cp => covers(b, cp));
            if (hits.length && (!bestHit || hits.length > bestHit.length)) {
                best = b;
                bestHit = hits;
            }
        }
        if (!best) break;
        chosen.push(best);
        bestHit.forEach(cp => remaining.delete(cp));
    }
    if (remaining.size) {
        const miss = [...remaining].map(cp => String.fromCodePoint(cp)).join('');
        console.warn(`[fonts] 权重 ${weight} 仍有 ${remaining.size} 个字符无覆盖：${miss.slice(0, 40)}`);
    }
    result.push({ weight, blocks: chosen });
    console.log(`[fonts] 权重 ${weight}: 选中 ${chosen.length} 个子集，覆盖 ${needed.size - remaining.size}/${needed.size} 字符`);
}

const out = [
    '/* fonts.css - 由 tools/fonts.mjs 生成：只引用覆盖实际用字的思源宋体子集 */',
    '/* 重新生成：node tools/fonts.mjs */',
    '@import "@fontsource/inter/latin-400.css";',
    '@import "@fontsource/inter/latin-500.css";',
    '@import "@fontsource/inter/latin-600.css";',
    '@import "@fontsource/jetbrains-mono/latin-400.css";',
    '@import "@fontsource/jetbrains-mono/latin-500.css";',
    '',
];
for (const { weight, blocks } of result) {
    for (const b of blocks) {
        out.push(`/* noto-serif-sc ${weight} ${b.name} */`);
        out.push('@font-face {');
        out.push("  font-family: 'Noto Serif SC';");
        out.push('  font-style: normal;');
        out.push('  font-display: swap;');
        out.push(`  font-weight: ${weight};`);
        const range = b.body.match(/unicode-range:\s*([^;]+);/)?.[1];
        out.push(`  src: url("../../node_modules/@fontsource/noto-serif-sc/${b.src.replace(/^\.\//, '')}") format('woff2');`);
        if (range) out.push(`  unicode-range: ${range};`);
        out.push('}');
        out.push('');
    }
}

const target = path.join(root, 'src/styles/fonts.css');
fs.writeFileSync(target, out.join('\n'));
console.log(`[fonts] 写入 ${path.relative(root, target)}（${out.length} 行）`);
