// build-single.mjs - 单文件版构建：从 index.html 派生 single.html（去掉在线字体），再打成一个 HTML
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { spawnSync } from 'node:child_process';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const stripped = src
    .replace(/\s*<link rel="stylesheet" href="\/src\/styles\/fonts\.css" \/>\s*/, '\n    ')
    .replace('<title>雪球定价台 v9 · 定价 / 存续 / 组合 / 回测 / 压测</title>',
        '<title>雪球定价台 v9 · 单文件版</title>');
fs.writeFileSync(path.join(root, 'single.html'), stripped);

const res = spawnSync('npx', ['vite', 'build', '--mode', 'single'], {
    cwd: root, stdio: 'inherit', shell: true,
});
if (res.status !== 0) process.exit(res.status || 1);

const raw = path.join(root, 'dist-single', 'single.html');
const out = path.join(root, 'dist-single', 'index.html');
if (fs.existsSync(raw)) fs.renameSync(raw, out);
const kb = (fs.statSync(out).size / 1024).toFixed(0);
console.log(`单文件产物 ${out}（${kb}KB）`);
fs.rmSync(path.join(root, 'single.html'), { force: true });
