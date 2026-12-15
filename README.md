# 雪球定价台 v9

> 雪球结构期权的定价、存续监控、组合风险、账本口径对冲回测与压力测试。
> 浏览器内完成全部计算，在线站点与单文件离线版同源。

在线：**https://xuhan242.github.io/snowball/**
单文件：仓库 [`download/index.html`](download/index.html)（约 490KB，双击即可运行）

![定价分析](docs/screenshots/v9-pricing-light.png)

---

## 六个视图

**定价分析** —— 理论价值、敲出/敲入/亏损/存续四概率、期望存续期与最大亏损、标准误与 95% 区间；条款摘要与风险速览；GBM / CEV / Merton 三模型风险对比（与主定价同路径数、同随机数）；路径分位带与路径密度；敲出/敲入逐月累积演化；到期价值核密度分布与 VaR/ES；八项 Greeks（含敲入/敲出 Vega）；沿价格 × 剩余期限的 Greeks 曲面（可拖拽旋转 3D 与热力图双模，按需构建）；标的价格 × 波动率的九格敏感度；反推票息。

**存续监控** —— 输入当前标的价、当前波动率、已存续月数（可标记期间已敲入），按发行条款为锚对剩余期限重新模拟：当前理论价值、相对面值、应计票息、障碍位置条与距敲出/敲入距离；剩余敲出/敲入/亏损/存续概率；未来观察日程与若当期敲出的累计票息；存续 Greeks（CRN 差分）；剩余期路径带、价值分布与敲出/敲入演化。

**组合风险** —— 多张雪球头寸的本地台账（localStorage 持久化）：从参数单一键录入当前票（默认发行空头，可切多/空）、名义本金与存续月数可改、按快照刷新现价与波动率；逐头寸存续期重估并聚合组合 Greeks；标的集中度；15 个情景（标的 ±10% × 波动率 ±5pp）的组合同组随机数精算压力矩阵。

**对冲回测** —— 负债腿逐日盯市的账本口径。查表 552 格随参数缓存；三阶段长任务带真实进度与取消；账本累计盈亏曲线；盈亏归因水瀑；标的路径与 Delta 持仓双轴；隐含 vs 已实现波动率；最大回撤与最差单日摘要；多频率对比、成本敏感度扫描、逐年滚动。

**压力测试** —— 波动率 7 档、价格跳跃 7 档、5×5 组合矩阵、三段历史危机（按区间实际已实现波动率重估）。全部 42 个情景共用一组 Sobol 随机数，ΔPV 严格可比。

**方法与验证** —— 数据源与快照日、模型公式、v9 新增分析层口径、回归与独立验证证据、已知限制。

| 存续监控 | 组合风险 |
|---|---|
| ![存续监控](docs/screenshots/v9-lifecycle-light.png) | ![组合风险](docs/screenshots/v9-portfolio-light.png) |

| 对冲回测 | 压力测试 |
|---|---|
| ![回测](docs/screenshots/v9-backtest-light.png) | ![压测](docs/screenshots/v9-stress-light.png) |

---

## 数值可信

三层 v8 基线原样保留、逐位回归（`npm test`）：

| 基线 | 覆盖 |
|---|---|
| `tests/baseline-v8/core.json` | Sobol 指纹、CEV/GBM/BB 定价、Greeks、反推票息、曲面、查表 552 格、压测 30 组 |
| `tests/baseline-v8/scaled.json` | 回测腿级键（对冲腿口径） |
| `tests/baseline-v8/book.json` | 查表 PV 552 格 + 账本回测三频率 |

算法层 `src/core/` 中 v8 已有文件逐字未改；v9 新增能力放在独立模块中：

- `core/analytics.js`：期望存续期、逐月敲出分布、毛收益亏损尾部、回测最大回撤
- `core/lifecycle.js`：存续期估值与存续 Greeks（已存续 0 月时与核心 `priceSnowball` 逐位一致；永不敲出/敲入退化结构对闭式解；0 月 Greeks 与核心 CRN Greeks 一致）
- `core/portfolio.js`：组合 Greek 金额换算、方向符号、聚合与情景重估（同一头寸跨情景共用 Sobol 随机数）

`tests/independent/` 是不依赖自身基线的外部效度检验：

1. 退化结构对 **Black-Scholes 闭式解**（3 个月期限，4 个标准误内）
2. 离散敲出对 **CRR 二叉树**（240 步，相对偏差 < 2%）
3. Sobol 二维投影 **χ² 均匀性**
4. 查表插值**节点精确性**与格内双线性一致性

基线由 `tools/baseline/extract.mjs` 从 v7.1.0 源码生成。v5 legacy 运行时没有随仓库发布、也无法复原，所以这层基线声明的是「v9 相对 v7 无漂移」，不等价于与 v5 逐位一致；外部效度由上面四项独立检验承担。

回测的 `ε/账本盈亏` 在账本基数小时会显著放大（分母效应），面板按 50% 阈值如实标注，不做事后调平。

---

## 算法

- **路径**：GBM；CEV 局部波动率 `σ(S)=σ_ATM·S₀/S`（上限 5σ）；Brownian Bridge 方差缩减（桥噪声取独立确定性流）；Merton 跳跃（泊松强度 λ、对数跳幅 N(μ_J,σ_J²)，漂移含 −λκ 补偿）
- **随机数**：Sobol 低差异序列（756 维方向数、Gray 码增量）+ Acklam 逆正态
- **Greeks**：CRN 有限差分，扰动重定价共用同一组随机数
- **查表**：价格 24 格 × 期限 24 格 × 4096 路径，存 Δ/Γ/ν/Θ 与每格 PV，双线性插值
- **回测**：负债腿逐日盯市入账，归因恒等式 `账本盈亏 = Γ + Θ − 成本 + ε` 逐位闭合
- **存续监控**：以发行条款为锚，按已存续月数（支持小数月）与当前市场状态重模拟剩余期限；观察日仍对齐发行后整月，票息按自发行日起累计月份计、贴现回估值日；假设估值日前未敲出，已敲入由用户标记。存续估值上限 4,096 路径（Worker 单任务 / 主线程降级）
- **组合风险**：逐头寸 2,048 路径存续重估并按方向（空为负）聚合；组合压力 15 情景 × 1,024 路径 CRN 精算

---

## 数据

快照由 `tools/fetch_market.py` 从行情转载库拉取，`tools/build_snapshot.mjs` 生成前端快照：

- 6 个指数日线，2018 年起 + 2015 危机补段
- 中债国债收益率曲线 8 个关键期限点，期限线性插值
- 股息率取指数估值表最新交易日

凭据只从环境变量或本机文档读取，不写入仓库任何文件。刷新流程：

```bash
cd app
python tools/fetch_market.py     # 拉取原始数据到 tools/.cache/
node tools/build_snapshot.mjs    # 生成 src/data/{market,hist-data}.js
npm run build                    # 重建产物
```

页面显示的快照日即实际取数日，取数失败时保留旧快照，不会伪装成最新。

---

## 本地开发

> `app/index.html` 是 Vite 源码入口，不能直接双击；要双击运行请用根目录的 `download/index.html`。

```bash
cd app
npm install
npm run dev          # 开发服务器
npm test             # 全量回归（含三层基线与独立验证）
npm run verify       # 跑回归并把结果写入方法页展示的 verify.json
npm run build        # 在线版产物 dist/
npm run build:single # 单文件版产物 dist-single/index.html
npm run publish      # 构建并同步到仓库根（--dry 只看不写，--commit 提交推送）
```

---

## 目录

```
├─ index.html            # 在线站入口（构建产物）
├─ assets/               # 在线站静态资源（构建产物）
├─ download/index.html   # 单文件离线版（构建产物）
├─ app/                  # 源码
│  ├─ src/core/          # 算法层：Sobol、路径、定价、Greeks、查表、回测、压测 + v9 analytics / lifecycle / portfolio
│  ├─ src/workers/       # Worker 池与三级降级（含曲面、存续估值、九格敏感度并行）
│  ├─ src/shell/         # 应用壳：常驻参数单、命令条、路由、URL 状态、命令面板、组合台账
│  ├─ src/charts/        # ChartKit：折线/面积/柱状、热力图、3D 曲面、水瀑
│  ├─ src/views/         # 六个视图
│  ├─ src/data/          # 快照（脚本生成）
│  └─ test/              # 单测 + 三层基线 + 独立验证
└─ archive/v7.1.0/       # v7 归档
```

---

## 浏览器要求

ES2020、Canvas 2D、Web Worker（离线单文件版自动降级到主线程）。桌面端最小宽 1240px 显示常驻参数单，窄屏下参数单收为右侧抽屉、栅格自动折行。

## 许可

MIT

---

## 工作记录

- 2026-12-15｜v9 升级：重构设计系统与应用壳（常驻参数单 + 六视图）、新增存续监控与组合风险视图、定价页增加收益统计/模型对比/风险速览、新增 core/analytics.js、core/lifecycle.js、core/portfolio.js 与对应 Worker 和单测、更新 README 与验收报告、重建在线版与单文件版并发布。结果：全量回归见 `app/docs/acceptance-v9.md`。
