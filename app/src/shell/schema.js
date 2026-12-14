// schema.js - 参数字段契约：抽屉渲染、chip 摘要、校验提示共用一份
import { MARKET } from '../data/market.js';

export const GROUPS = [
    {
        title: '标的与期限',
        fields: [
            { key: 's0', label: '期初价格 S₀', type: 'number', step: '0.0001', min: 0 },
            { key: 'tenor', label: '期限', unit: '月', type: 'number', step: '1', min: 3, max: 60 },
            { key: 'lockout', label: '锁定期', unit: '月', type: 'number', step: '1', min: 0, max: 36 },
            { key: 'vol', label: '波动率', unit: '%', type: 'number', step: '0.01', min: 0.1 },
            { key: 'div', label: '股息率', unit: '%', type: 'number', step: '0.01', min: 0 },
            { key: 'rf', label: '无风险利率', unit: '%', type: 'number', step: '0.0001', rf: true },
        ],
    },
    {
        title: '障碍与票息',
        fields: [
            {
                key: 'koMode', label: '敲出结构', type: 'select', options: [
                    ['fixed', '固定敲出价'], ['descending', '逐期递减敲出'],
                ],
            },
            { key: 'ko', label: '敲出价', unit: '%', type: 'number', step: '0.1', showIf: s => s.koMode === 'fixed' },
            { key: 'koStart', label: '起始敲出价', unit: '%', type: 'number', step: '0.1', showIf: s => s.koMode === 'descending' },
            { key: 'koStep', label: '每期递减', unit: '%', type: 'number', step: '0.05', showIf: s => s.koMode === 'descending' },
            { key: 'ki', label: '敲入价', unit: '%', type: 'number', step: '0.1', min: 0 },
            {
                key: 'couponMode', label: '票息结构', type: 'select', options: [
                    ['fixed', '固定票息'], ['tiered', '分段票息'],
                ],
            },
            { key: 'coupon', label: '敲出票息率', unit: '%', type: 'number', step: '0.1', showIf: s => s.couponMode === 'fixed' },
            { key: 'couponEarly', label: '早期票息', unit: '%', type: 'number', step: '0.1', showIf: s => s.couponMode === 'tiered' },
            { key: 'couponLate', label: '晚期票息', unit: '%', type: 'number', step: '0.1', showIf: s => s.couponMode === 'tiered' },
            { key: 'couponSwitchMonth', label: '切换月', unit: '月', type: 'number', step: '1', showIf: s => s.couponMode === 'tiered' },
            { key: 'couponDiv', label: '红利票息率', unit: '%', type: 'number', step: '0.1', hint: '留空则同敲出票息' },
        ],
    },
    {
        title: '模型与精度',
        fields: [
            {
                key: 'volModel', label: '波动率模型', type: 'select', options: [
                    ['constant', '常数波动率 GBM'], ['cev', 'CEV 局部波动率'], ['jump', 'Merton 跳跃'],
                ],
            },
            { key: 'jumpLambda', label: '跳跃强度 λ', type: 'number', step: '0.1', min: 0, showIf: s => s.volModel === 'jump' },
            { key: 'jumpMean', label: '跳跃均值 μ_J', type: 'number', step: '0.01', showIf: s => s.volModel === 'jump' },
            { key: 'jumpStd', label: '跳跃波动 σ_J', type: 'number', step: '0.01', min: 0, showIf: s => s.volModel === 'jump' },
            { key: 'useBB', label: 'Brownian Bridge 方差缩减', type: 'check', showIf: s => s.volModel !== 'jump' },
            {
                key: 'npaths', label: '蒙特卡洛路径数', type: 'select', options: [
                    ['2048', '2,048'], ['4096', '4,096'], ['8192', '8,192'], ['16384', '16,384'],
                ], numeric: true,
            },
        ],
    },
    {
        title: '定价口径',
        fields: [
            {
                key: 'mode', label: '计算模式', type: 'select', options: [
                    ['pricing', '估值定价'], ['reverse', '反推票息'],
                ],
            },
            { key: 'targetPrice', label: '目标理论价值', type: 'number', step: '0.001', showIf: s => s.mode === 'reverse', hint: '对 1 元名义' },
            { key: 'notional', label: '名义本金', unit: '万元', type: 'number', step: '100', min: 1 },
            { key: 'margin', label: '保证金率', unit: '%', type: 'number', step: '1', min: 1 },
        ],
    },
];

export const CODE_OPTIONS = Object.entries(MARKET).map(([code, m]) => [code, `${m.name} ${code.slice(0, 6)}`]);

// 命令条上的常驻 chip（点开抽屉定位）
export const CHIP_KEYS = [
    ['tenor', '期限', '月'],
    ['coupon', '票息', '%'],
    ['ki', '敲入', '%'],
    ['ko', '敲出', '%'],
    ['vol', '波动率', '%'],
];

export function chipText(s, key) {
    if (key === 'ko' && s.koMode === 'descending') return `${s.koStart}→${s.koStep}`;
    const v = s[key];
    return v === '' || v === null || v === undefined ? '—' : String(v);
}
