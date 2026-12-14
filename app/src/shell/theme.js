// theme.js - 三态主题（auto / light / dark）与密度切换
import { ICONS } from '../ui/icons.js';

const THEME_KEY = 'sb8-theme';
const DENSITY_KEY = 'sb8-density';

let themeMode = localStorage.getItem(THEME_KEY) || 'auto';
let density = localStorage.getItem(DENSITY_KEY) || 'comfortable';

const mq = window.matchMedia('(prefers-color-scheme: dark)');

export function resolvedTheme() {
    if (themeMode !== 'auto') return themeMode;
    return mq.matches ? 'dark' : 'light';
}

export function getThemeMode() {
    return themeMode;
}

function paintTheme() {
    const root = document.documentElement;
    if (themeMode === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', themeMode);
    const btn = document.getElementById('themeBtn');
    if (btn) {
        const name = themeMode === 'auto' ? 'auto' : themeMode === 'light' ? 'sun' : 'moon';
        btn.innerHTML = ICONS[name];
        btn.title = `主题：${themeMode === 'auto' ? '跟随系统' : themeMode === 'light' ? '浅色' : '深色'}`;
    }
    const meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (meta) meta.setAttribute('content', resolvedTheme() === 'dark' ? '#0e1013' : '#fbfaf8');
}

export function setThemeMode(mode) {
    themeMode = mode;
    localStorage.setItem(THEME_KEY, mode);
    paintTheme();
    document.dispatchEvent(new CustomEvent('sb8:theme-changed', { detail: { theme: resolvedTheme(), mode } }));
}

export function cycleTheme() {
    setThemeMode(themeMode === 'auto' ? 'light' : themeMode === 'light' ? 'dark' : 'auto');
}

export function setDensity(next) {
    density = next;
    localStorage.setItem(DENSITY_KEY, next);
    document.documentElement.setAttribute('data-density', next);
    const btn = document.getElementById('densityBtn');
    if (btn) {
        btn.innerHTML = ICONS.density;
        btn.title = `密度：${next === 'compact' ? '紧凑' : '舒适'}（点击切换）`;
    }
}

export function toggleDensity() {
    setDensity(density === 'compact' ? 'comfortable' : 'compact');
}

export function initTheme() {
    paintTheme();
    setDensity(density);
    mq.addEventListener('change', () => {
        if (themeMode === 'auto') {
            paintTheme();
            document.dispatchEvent(new CustomEvent('sb8:theme-changed', { detail: { theme: resolvedTheme(), mode: themeMode } }));
        }
    });
    document.getElementById('themeBtn')?.addEventListener('click', cycleTheme);
    document.getElementById('densityBtn')?.addEventListener('click', toggleDensity);
}
