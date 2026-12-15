# snowball-desk v9 · 雪球结构定价台源码

雪球结构期权的定价、存续监控、组合风险、账本口径对冲回测与压力测试。浏览器内完成全部计算（Vite + 原生 ESM，无第三方图表库），在线站与单文件离线版同源。

仓库根 [README.md](../README.md) 是产品说明与入口；[docs/acceptance-v9.md](docs/acceptance-v9.md) 是验收报告。

## 运行方式

```bash
npm install
npm run dev          # Vite 开发服务器（Worker 并行）
npm test             # 全量回归（单测 + 外层检验 + 三层 v8 基线）
npm run verify       # 跑回归并写入 src/data/verify.json（方法页展示）
npm run build        # 在线版产物 dist/
npm run build:single # 单文件版产物 dist-single/index.html（file:// 主线程降级）
npm run publish      # 构建在线版 + 单文件版并同步到仓库根
npm run shots        # 用 dist 预览 + CDP 截取六视图明暗截图
```

`index.html` 是 Vite 源码入口，不能直接双击；直接双击用仓库根 `download/index.html`。

## 视图与模块

| 视图 | 入口 | 说明 |
|---|---|---|
| 定价分析 | `src/views/pricing.js` | 理论价值、四概率、期望存续/亏损尾部、三模型对比、路径带/密度、敲出演化、PV 分布、Greeks、曲面、九格敏感度、反推票息 |
| 存续监控 | `src/views/lifecycle.js` | 按已存续月数/当前标的价/当前波动率重估剩余期限；障碍位置、观察日程、应计票息、存续 Greeks |
| 组合风险 | `src/views/portfolio.js` | localStorage 头寸台账、方向/名义/存续编辑、组合 Greek 聚合、集中度、15 情景压力矩阵 |
| 对冲回测 | `src/views/backtest.js` | 552 格查表缓存、账本口径逐日盯市、归因水瀑、多频率/成本扫描/逐年滚动 |
| 压力测试 | `src/views/stress.js` | 42 情景共用 Sobol 随机数（波动率/跳跃/5×5 矩阵/历史危机） |
| 方法与验证 | `src/views/method.js` | 数据源、口径、验证证据（读取 verify.json）、已知限制 |

算法层（`src/core/`）：

- v8 已有文件逐字未改：`sobol.js`、`rng.js`、`paths.js`、`payoff.js`、`pricing.js`、`greeks.js`、`table.js`、`backtest.js`、`stress.js`、`format.js`；三层基线在 `tests/baseline-v8/`。
- v9 新增：`analytics.js`（期望存续期、敲出分布、毛收益亏损尾部、回测回撤）、`lifecycle.js`（存续期估值与 CRN Greeks）、`portfolio.js`（组合金额换算、聚合、情景重估）。
- Worker：`workers/pool.js` 统一调度定价、Greeks、查表、曲面、存续估值（`lifecycle.worker.js`）、九格敏感度（`sensitivity.worker.js`）；file:// / 单文件版自动降级主线程。

数据快照由 `tools/fetch_market.py` → `tools/build_snapshot.mjs` 生成 `src/data/{market,hist-data}.js`；凭据只从环境变量或本机文档读取，不写入仓库任何文件。

## 数值与基线

- `tests/baseline-v8/{core,scaled,book}.json`：v7.1.0 口径的三层逐位基线，v9 原样保留。
- `test/independent/`：Black-Scholes 闭式解、CRR 二叉树、Sobol χ²、插值节点精确性四项外部效度检验。
- `test/unit/{analytics,lifecycle,portfolio,sensitivity}.test.mjs`：v9 新增模块；其中存续估值在已存续 0 月时与核心 `priceSnowball` 逐位一致、永不敲出/敲入退化结构对闭式解、0 月存续 Greeks 与核心 CRN Greeks 一致。
- 远端基线：`node test/run.mjs baseline` 可单跑基线；全量约 15 分钟。

## 目录

```
app/
├─ index.html               # Vite 入口（含源码 file:// 提示，构建时剥离）
├─ vite.config.js           # 在线多文件 / --mode single 单文件
├─ src/
│  ├─ core/                 # 算法层（零 DOM，Node 可测）
│  ├─ workers/              # Worker 池与降级
│  ├─ shell/                # 应用壳：参数单、命令条、路由、URL 状态、命令面板、组合台账
│  ├─ charts/               # Canvas 图表引擎
│  ├─ views/                # 六个视图
│  ├─ data/                 # 快照与 verify.json（脚本生成）
│  └─ styles/               # 令牌 / 骨架 / 组件 / 字体子集 / 打印
├─ tools/                   # 取数、快照、基线提取、验证、构建发布、截图
├─ test/                    # 单测 + 独立验证 + 基线断言
├─ tests/baseline-v8/       # v8 三层基线（只读）
└─ docs/                    # 设计与验收文档
```

## 工作记录

- 2026-12-14｜v8 交付：算法层自 v7.1.0 原样迁入，界面层重写为四视图，快照刷新至 2026-12-11，在线站 + 单文件版双产物，全量回归 48 断言通过。
- 2026-12-15｜v9 升级：设计系统与应用壳重做（常驻参数单 + 六视图），新增存续监控与组合风险视图，定价页增收益统计/模型对比/风险速览，新增 analytics/lifecycle/portfolio 模块与 Worker；全量回归与验收见 `docs/acceptance-v9.md`。
