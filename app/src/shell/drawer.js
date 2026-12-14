// drawer.js - 参数抽屉：按 schema 渲染、双向绑定、rf 三模式
import { state, set, DEFAULT_STATE, buildParams, validate, applyPreset, curveRf, RF_CURVE, PRESETS } from './store.js';
import { GROUPS } from './schema.js';
import { renderChips, syncCodeSelect } from './commandbar.js';
import { toast } from '../ui/toast.js';

const $ = id => document.getElementById(id);

let onRun = () => { };

const fieldHtml = (f) => {
    const v = state[f.key];
    if (f.type === 'check') {
        return `<label class="check" data-field-wrap="${f.key}">
            <input type="checkbox" data-field="${f.key}" ${v ? 'checked' : ''} />
            <span>${f.label}</span>
        </label>`;
    }
    if (f.type === 'select') {
        const opts = f.options.map(([val, label]) =>
            `<option value="${val}" ${String(v) === String(val) ? 'selected' : ''}>${label}</option>`).join('');
        return `<div class="field" data-field-wrap="${f.key}">
            <label class="field__label" for="fld-${f.key}">${f.label}</label>
            <select class="select" id="fld-${f.key}" data-field="${f.key}" ${f.numeric ? 'data-numeric="1"' : ''}>${opts}</select>
        </div>`;
    }
    const unit = f.unit ? `<span class="field__hint">${f.unit}</span>` : (f.hint ? `<span class="field__hint">${f.hint}</span>` : '');
    const step = f.step ? `step="${f.step}"` : '';
    const min = f.min !== undefined ? `min="${f.min}"` : '';
    const max = f.max !== undefined ? `max="${f.max}"` : '';
    const rfBtn = f.rf ? `<div class="row" style="gap:6px;margin-top:2px">
            <button class="btn btn--sm btn--quiet" data-rf="curve">曲线口径</button>
            <button class="btn btn--sm btn--quiet" data-rf="fixed2">固定 2%</button>
            <span class="field__hint" data-rf-note></span>
        </div>` : '';
    return `<div class="field" data-field-wrap="${f.key}">
        <label class="field__label" for="fld-${f.key}"><span>${f.label}</span>${unit}</label>
        <input class="input" id="fld-${f.key}" type="number" inputmode="decimal" ${step} ${min} ${max}
            data-field="${f.key}" value="${v ?? ''}" />
        ${rfBtn}
    </div>`;
};

export function renderDrawer() {
    const host = $('drawerBody');
    if (!host) return;
    host.innerHTML = GROUPS.map(g => `
        <section>
            <div class="drawer__group-title">${g.title}</div>
            <div class="stack-3">
                ${g.fields.map(f => fieldHtml(f)).join('')}
            </div>
        </section>`).join('');
    syncVisibility();
    renderRfNote();
    host.querySelectorAll('[data-field]').forEach(el => {
        el.addEventListener('input', onInput);
        el.addEventListener('change', onInput);
    });
    host.querySelectorAll('[data-rf]').forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.dataset.rf === 'curve') set({ rfMode: 'curve', rf: curveRf(state.tenor) }, 'rf');
            else set({ rfMode: 'fixed2', rf: 2 }, 'rf');
            syncFieldValues();
            renderRfNote();
        });
    });
}

function onInput(e) {
    const el = e.target;
    const key = el.dataset.field;
    if (!key) return;
    let value;
    if (el.type === 'checkbox') value = el.checked;
    else if (el.tagName === 'SELECT' && el.dataset.numeric) value = parseInt(el.value, 10);
    else if (el.tagName === 'SELECT') value = el.value;
    else value = el.value === '' ? '' : parseFloat(el.value);

    const patch = { [key]: value };
    // 期限变化：曲线口径下重算无风险利率
    if (key === 'tenor' && state.rfMode === 'curve') patch.rf = curveRf(value);
    // 自定义利率：进入 custom 态
    if (key === 'rf') patch.rfMode = 'custom';
    // 跳跃模型强制关闭 BB
    if (key === 'volModel' && value === 'jump') patch.useBB = false;

    set(patch, 'field');
    syncVisibility();
    renderChips();
    if (key === 'rf' || key === 'tenor' || key === 'volModel') {
        syncFieldValues(true);
        renderRfNote();
    }
}

function syncVisibility() {
    for (const g of GROUPS) {
        for (const f of g.fields) {
            const wrap = $('drawerBody')?.querySelector(`[data-field-wrap="${f.key}"]`);
            if (!wrap) continue;
            const show = !f.showIf || f.showIf(state);
            wrap.style.display = show ? '' : 'none';
        }
    }
    // 勾选项单独占一行
    $('drawerBody')?.querySelectorAll('.check').forEach(el => {
        el.style.display = '';
    });
}

export function syncFieldValues(force = false) {
    const body = $('drawerBody');
    if (!body) return;
    body.querySelectorAll('[data-field]').forEach(el => {
        const key = el.dataset.field;
        if (!force && el === document.activeElement && el.type !== 'checkbox') return;
        const v = state[key];
        if (el.type === 'checkbox') {
            el.checked = !!v;
        } else if (el.tagName === 'SELECT') {
            el.value = String(v);
        } else if (String(el.value) !== String(v)) {
            el.value = v ?? '';
        }
    });
    syncCodeSelect();
}

function renderRfNote() {
    const note = $('drawerBody')?.querySelector('[data-rf-note]');
    if (!note) return;
    const d = RF_CURVE.date;
    const dateTxt = d && d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : d;
    if (state.rfMode === 'curve') note.textContent = `中债曲线 ${dateTxt}`;
    else if (state.rfMode === 'fixed2') note.textContent = '固定口径 2%';
    else note.textContent = `自定义 · 曲线 ${curveRf(state.tenor).toFixed(4)}%`;
}

export function showError() {
    const box = $('drawerError');
    const P = buildParams();
    const errs = validate(P, state.mode);
    if (box) box.textContent = errs[0] || '';
    $('drawerBody')?.querySelectorAll('.input').forEach(el => el.removeAttribute('aria-invalid'));
    if (errs.length) {
        const first = errs[0];
        const map = {
            '期初价格必须 > 0': 's0', '敲入价必须 > 0': 'ki', '期限至少 3 个月': 'tenor',
            '波动率必须 > 0': 'vol', '固定敲出价必须高于敲入价': 'ko', '锁定期必须短于期限': 'lockout',
            '敲出票息率必须 > 0': 'coupon', '敲出价不能为空': 'ko',
        };
        const key = Object.keys(map).find(k => first.startsWith(k));
        if (key) $(`fld-${map[key]}`)?.setAttribute('aria-invalid', 'true');
    }
    return errs;
}

function openState(open) {
    const drawer = $('drawer');
    const back = $('drawerBackdrop');
    drawer?.classList.toggle('is-open', open);
    back?.classList.toggle('is-open', open);
    drawer?.setAttribute('aria-hidden', String(!open));
    $('drawerBtn')?.setAttribute('aria-expanded', String(open));
    if (open) {
        syncFieldValues(true);
        renderRfNote();
        setTimeout(() => $('fld-s0')?.focus(), 120);
    } else {
        $('drawerBtn')?.focus();
    }
}

export function openDrawer(focusKey) {
    openState(true);
    if (focusKey) {
        setTimeout(() => {
            const el = $(`fld-${focusKey}`);
            el?.focus();
            el?.select?.();
        }, 140);
    }
}

export function initDrawer({ run }) {
    onRun = run;
    const host = $('drawerBody');
    if (host) {
        const err = document.createElement('div');
        err.className = 'drawer__error';
        err.id = 'drawerError';
        host.after(err);
    }
    renderDrawer();
    $('drawerBtn')?.addEventListener('click', () => openState(true));
    $('drawerClose')?.addEventListener('click', () => openState(false));
    $('drawerBackdrop')?.addEventListener('click', () => openState(false));
    $('drawerRun')?.addEventListener('click', () => {
        const errs = showError();
        if (errs.length) {
            toast(errs[0], 'error');
            return;
        }
        openState(false);
        onRun('drawer');
    });
    $('drawerReset')?.addEventListener('click', () => {
        applyPreset(0);
        syncFieldValues(true);
        renderRfNote();
        toast(`已重置为「${PRESETS[0].name}」`);
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && $('drawer')?.classList.contains('is-open')) openState(false);
    });
}

export function seedDefaults() {
    // 保留给「重置为默认」以外的场景（URL 恢复后同步一次 UI）
    const s = DEFAULT_STATE;
    void s;
    syncFieldValues(true);
    renderRfNote();
}
