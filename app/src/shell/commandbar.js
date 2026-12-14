// commandbar.js - 顶部命令条：标的选择、参数 chip、运行、快照徽标
import { MARKET, MARKET_SNAPSHOT_DATE, state, set, applyMarketForCode, curveRf } from './store.js';
import { CHIP_KEYS, chipText, CODE_OPTIONS } from './schema.js';
import { toast } from '../ui/toast.js';

const $ = id => document.getElementById(id);

let onRun = () => { };
let onOpenDrawer = () => { };

export function fmtSnapshot(d) {
    if (!d || d.length !== 8) return d || '—';
    return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
}

export function renderChips() {
    const host = $('paramChips');
    if (!host) return;
    host.innerHTML = CHIP_KEYS.map(([key, label, unit]) => {
        const v = chipText(state, key);
        return `<button class="chip" data-chip="${key}" title="调整${label}">
            <span class="chip__k">${label}</span>
            <span class="chip__v">${v}${v === '—' ? '' : unit}</span>
        </button>`;
    }).join('');
}

export function initCommandBar({ run, openDrawer }) {
    onRun = run;
    onOpenDrawer = openDrawer;

    const sel = $('code');
    if (sel) {
        sel.innerHTML = CODE_OPTIONS.map(([code, label]) => `<option value="${code}">${label}</option>`).join('');
        sel.value = state.code;
        sel.addEventListener('change', () => {
            const code = sel.value;
            const market = applyMarketForCode(code);
            set({ code, ...market }, 'code');
            toast(`已切换到 ${MARKET[code]?.name || code}，期初价/波动率/股息率按最新快照回填`);
        });
    }

    $('snapshotBadge').textContent = `数据 ${fmtSnapshot(MARKET_SNAPSHOT_DATE)}`;
    $('snapshotBadge').title = `指数收盘与国债收益率曲线快照日：${fmtSnapshot(MARKET_SNAPSHOT_DATE)}`;

    $('runBtn')?.addEventListener('click', () => onRun('button'));
    $('paramChips')?.addEventListener('click', e => {
        const chip = e.target.closest('[data-chip]');
        if (!chip) return;
        onOpenDrawer(chip.dataset.chip);
    });

    renderChips();
}

export function syncCodeSelect() {
    const sel = $('code');
    if (sel && sel.value !== state.code) sel.value = state.code;
}

export function syncRfForCurve() {
    if (state.rfMode === 'curve') {
        const rf = curveRf(state.tenor);
        if (Math.abs(state.rf - rf) > 1e-9) set({ rf }, 'rf-curve');
    }
}
