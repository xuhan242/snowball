// palette.js - ⌘K 命令面板
import { PRESETS, applyPreset, shareUrl } from './store.js';
import { addPositionFromState } from './portfolioStore.js';
import { ICONS } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { cycleTheme, toggleDensity } from './theme.js';

const $ = id => document.getElementById(id);

let commands = [];
let filtered = [];
let cursor = 0;

function build(ctx) {
    const cmds = [
        { group: '视图', label: '定价分析', hint: '1', run: () => ctx.goto('pricing') },
        { group: '视图', label: '存续监控', hint: '2', run: () => ctx.goto('lifecycle') },
        { group: '视图', label: '组合风险', hint: '3', run: () => ctx.goto('portfolio') },
        { group: '视图', label: '对冲回测', hint: '4', run: () => ctx.goto('backtest') },
        { group: '视图', label: '压力测试', hint: '5', run: () => ctx.goto('stress') },
        { group: '视图', label: '方法与验证', hint: '6', run: () => ctx.goto('method') },
        { group: '动作', label: '运行当前视图', hint: 'R', run: () => ctx.run('palette') },
        { group: '动作', label: '按当前参数加入组合（发行空头）', run: () => {
            const pos = addPositionFromState();
            toast(`已加入组合：${pos.name}（${pos.notionalWan} 万元）`, 'ok');
            ctx.goto('portfolio');
        } },
        { group: '动作', label: '复制分享链接（含全部参数）', hint: 'C', run: async () => {
            const url = shareUrl();
            try {
                await navigator.clipboard.writeText(url);
                toast('分享链接已复制，打开即还原当前参数');
            } catch (_) {
                toast('复制失败：' + url, 'error', 6000);
            }
        } },
        { group: '动作', label: '导出当前视图为图片', hint: 'E', run: () => ctx.exportImage?.() },
        { group: '动作', label: '切换主题（跟随/浅色/深色）', hint: 'T', run: () => cycleTheme() },
        { group: '动作', label: '切换密度（舒适/紧凑）', hint: 'D', run: () => toggleDensity() },
        { group: '动作', label: '打开参数面板', hint: 'P', run: () => ctx.openDrawer() },
        { group: '动作', label: '重置为默认预设', run: () => { applyPreset(0); toast('已重置为默认预设'); } },
    ];
    PRESETS.forEach((p, i) => {
        cmds.push({
            group: '预设',
            label: `${p.name} · ${p.ki}/${p.ko} · 票息 ${p.coupon}%`,
            run: () => { applyPreset(i); ctx.goto('pricing'); ctx.run('preset'); },
        });
    });
    return cmds;
}

function render() {
    const list = $('paletteList');
    if (!list) return;
    if (!filtered.length) {
        list.innerHTML = '<div class="state" style="padding:24px">没有匹配的命令</div>';
        return;
    }
    let lastGroup = '';
    list.innerHTML = filtered.map((c, i) => {
        const head = c.group !== lastGroup ? `<div class="palette__group">${c.group}</div>` : '';
        lastGroup = c.group;
        return head + `<button class="palette__item" role="option" data-idx="${i}" aria-selected="${i === cursor}">
            ${c.hint ? `<span class="kbd">${c.hint}</span>` : `<span style="width:18px"></span>`}
            <span class="grow">${c.label}</span>
        </button>`;
    }).join('');
    list.querySelectorAll('[data-idx]').forEach(btn => {
        btn.addEventListener('click', () => exec(Number(btn.dataset.idx)));
        btn.addEventListener('mousemove', () => { cursor = Number(btn.dataset.idx); paintCursor(); });
    });
}

function paintCursor() {
    const list = $('paletteList');
    if (!list) return;
    list.querySelectorAll('[data-idx]').forEach(btn => {
        btn.setAttribute('aria-selected', String(Number(btn.dataset.idx) === cursor));
    });
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}

function exec(idx) {
    const cmd = filtered[idx];
    if (!cmd) return;
    close();
    cmd.run();
}

export function openPalette(ctx) {
    commands = build(ctx);
    filtered = commands.slice();
    cursor = 0;
    render();
    const back = $('paletteBackdrop');
    back?.classList.add('is-open');
    const input = $('paletteInput');
    if (input) {
        input.value = '';
        input.focus();
    }
}

export function close() {
    $('paletteBackdrop')?.classList.remove('is-open');
}

export function isOpen() {
    return $('paletteBackdrop')?.classList.contains('is-open') || false;
}

export function initPalette(ctx) {
    const input = $('paletteInput');
    input?.addEventListener('input', () => {
        const q = input.value.trim().toLowerCase();
        filtered = q
            ? commands.filter(c => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q))
            : commands.slice();
        cursor = 0;
        render();
    });
    input?.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            cursor = Math.min(filtered.length - 1, cursor + 1);
            paintCursor();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            cursor = Math.max(0, cursor - 1);
            paintCursor();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            exec(cursor);
        } else if (e.key === 'Escape') {
            close();
        }
    });
    $('paletteBackdrop')?.addEventListener('click', e => {
        if (e.target === $('paletteBackdrop')) close();
    });
    $('paletteBtn')?.addEventListener('click', () => openPalette(ctx));
    document.addEventListener('keydown', e => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            isOpen() ? close() : openPalette(ctx);
        }
        if (e.key === 'Escape' && isOpen()) close();
    });
    return { open: () => openPalette(ctx), close };
}

export const PALETTE_ICON = ICONS.search;
