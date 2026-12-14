// publish.mjs - 构建并发布到仓库根（GitHub Pages 分支根目录部署）
// 用法：node tools/publish.mjs [--dry] [--commit]
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { spawnSync } from 'node:child_process';

const here = path.dirname(url.fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');        // app/
const repo = path.resolve(root, '..');        // 仓库根
const dry = process.argv.includes('--dry');
const commit = process.argv.includes('--commit');

const run = (cmd, args, cwd = root) => {
    const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: true });
    if (r.status !== 0) {
        console.error(`命令失败：${cmd} ${args.join(' ')}`);
        process.exit(r.status || 1);
    }
};

console.log('① 构建在线版与单文件版');
run('npx', ['vite', 'build']);
run('node', ['tools/build-single.mjs']);

console.log('② 同步产物到仓库根');
const dist = path.join(root, 'dist');
const distSingle = path.join(root, 'dist-single');

const copyDir = (from, to) => {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
        const src = path.join(from, entry.name);
        const dst = path.join(to, entry.name);
        if (entry.isDirectory()) copyDir(src, dst);
        else fs.copyFileSync(src, dst);
    }
};

const removeDir = (p) => {
    if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
};

if (!dry) {
    removeDir(path.join(repo, 'assets'));
    copyDir(path.join(dist, 'assets'), path.join(repo, 'assets'));
    fs.copyFileSync(path.join(dist, 'index.html'), path.join(repo, 'index.html'));

    removeDir(path.join(repo, 'download'));
    fs.mkdirSync(path.join(repo, 'download'), { recursive: true });
    fs.copyFileSync(path.join(distSingle, 'index.html'), path.join(repo, 'download', 'index.html'));

    fs.writeFileSync(path.join(repo, '.nojekyll'), '');
    console.log('   已写入 index.html / assets/ / download/index.html / .nojekyll');
} else {
    console.log('   [dry] 跳过写入');
}

const rel = p => path.relative(repo, p);
const sizeOf = p => fs.existsSync(p) ? (fs.statSync(p).size / 1024).toFixed(0) + 'KB' : '—';
console.log('   在线首页', sizeOf(path.join(repo, 'index.html')), '· 单文件', sizeOf(path.join(repo, 'download', 'index.html')));

if (commit && !dry) {
    console.log('③ 提交并推送');
    run('git', ['add', '-A'], repo);
    const stamp = new Date().toISOString().slice(0, 10);
    run('git', ['commit', '-m', `release: v8 站点产物（${stamp}）`, '--no-verify'], repo);
    run('git', ['push', 'origin', 'HEAD:master'], repo);
    console.log('   已推送');
}

void rel;
