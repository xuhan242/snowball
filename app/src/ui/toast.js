// toast.js - 轻提示
const host = () => document.getElementById('toasts');

export function toast(message, type = '', ms = 2800) {
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ` toast--${type}` : '');
    el.textContent = message;
    host()?.appendChild(el);
    setTimeout(() => {
        el.style.transition = 'opacity 220ms ease, transform 220ms ease';
        el.style.opacity = '0';
        el.style.transform = 'translateY(6px)';
        setTimeout(() => el.remove(), 240);
    }, ms);
}

export const toastOk = (m, ms) => toast(m, 'ok', ms);
export const toastErr = (m, ms) => toast(m, 'error', ms);
