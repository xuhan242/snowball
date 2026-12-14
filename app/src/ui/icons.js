// icons.js - 内联图标（1.6 描边，14px 视口）
const wrap = (body, size = 16) =>
    `<svg class="btn__icon" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;

export const ICONS = {
    sun: wrap('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.4M12 19v2.4M2.6 12H5M19 12h2.4M5.4 5.4l1.7 1.7M16.9 16.9l1.7 1.7M18.6 5.4l-1.7 1.7M7.1 16.9l-1.7 1.7"/>'),
    moon: wrap('<path d="M20 14.4A8.2 8.2 0 019.6 4a8.4 8.4 0 108.8 10.4c.5.1 1 .1 1.6 0z"/>'),
    auto: wrap('<circle cx="12" cy="12" r="8.2"/><path d="M12 3.8v16.4" /><path d="M12 3.8a8.2 8.2 0 010 16.4z" fill="currentColor" stroke="none"/>'),
    density: wrap('<path d="M4 6h16M4 12h16M4 18h16"/>'),
    play: wrap('<path d="M8 5.5l10 6.5-10 6.5z"/>'),
    close: wrap('<path d="M6 6l12 12M18 6L6 18"/>'),
    menu: wrap('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    download: wrap('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14"/>'),
    copy: wrap('<rect x="9" y="9" width="10" height="10" rx="1.5"/><path d="M15 6.5A1.5 1.5 0 0013.5 5H6.5A1.5 1.5 0 005 6.5v7A1.5 1.5 0 006.5 15"/>'),
    chevron: wrap('<path d="M6 9l6 6 6-6"/>'),
    search: wrap('<circle cx="11" cy="11" r="6.2"/><path d="M15.6 15.6L20 20"/>'),
    reset: wrap('<path d="M4.5 12a7.5 7.5 0 111.9 5"/><path d="M4 20v-4.5h4.5"/>'),
    check: wrap('<path d="M5 12.5l4.5 4.5L19 7"/>'),
};
