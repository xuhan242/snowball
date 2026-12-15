// router.js - 视图注册与切换（懒挂载；切走保留 DOM 与结果，切回不重算）
import { state, set } from './store.js';

const DEFS = {
    pricing: () => import('../views/pricing.js'),
    lifecycle: () => import('../views/lifecycle.js'),
    portfolio: () => import('../views/portfolio.js'),
    backtest: () => import('../views/backtest.js'),
    stress: () => import('../views/stress.js'),
    method: () => import('../views/method.js'),
};

const instances = new Map();
let activeName = null;
let switching = null;

export function currentView() {
    return activeName;
}

export function getView(name) {
    return instances.get(name);
}

export async function goto(name, opts = {}) {
    const target = DEFS[name] ? name : 'pricing';
    if (switching === target) return instances.get(target);
    switching = target;

    const el = document.getElementById('view-' + target);
    if (!instances.has(target)) {
        const mod = await DEFS[target]();
        const inst = mod.createView({ goto });
        el.innerHTML = '';
        inst.mount(el);
        instances.set(target, inst);
    }

    for (const [name, inst] of instances) {
        const host = document.getElementById('view-' + name);
        const on = name === target;
        if (host) {
            host.hidden = !on;
            if (on) {
                host.classList.remove('view-enter');
                void host.offsetWidth;
                host.classList.add('view-enter');
            }
        }
        inst.el = host;
    }

    document.querySelectorAll('.view-nav__btn').forEach(btn => {
        btn.setAttribute('aria-selected', String(btn.dataset.view === target));
    });

    activeName = target;
    try { window.scrollTo(0, 0); } catch (_) { /* ignore */ }
    if (!opts.fromUrl) set({ view: target }, 'view');
    const inst = instances.get(target);
    if (!opts.skipEnter) await inst.enter?.();
    document.dispatchEvent(new CustomEvent('sb9:view-changed', { detail: { view: target } }));
    switching = null;
    return inst;
}

export function initRouter() {
    document.querySelectorAll('.view-nav__btn').forEach(btn => {
        btn.addEventListener('click', () => goto(btn.dataset.view));
    });
    window.addEventListener('popstate', () => {
        const v = new URLSearchParams(location.search).get('view') || 'pricing';
        goto(v, { fromUrl: true });
    });
}

export function notifyParamsChanged(reason) {
    const inst = instances.get(activeName);
    inst?.paramsChanged?.(reason);
}

export function notifyThemeChanged(theme) {
    for (const inst of instances.values()) inst?.themeChanged?.(theme);
}

export { state };
