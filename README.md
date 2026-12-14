# 雪球定价台 v8

> 雪球结构期权的定价、风险分解、账本口径对冲回测与压力测试。
> 浏览器内完成全部计算，在线站点与单文件离线版同源。

在线：**https://xuhan242.github.io/snowball/**
单文件：仓库 [`download/index.html`](download/index.html)（约 420KB，双击即可运行）

![定价分析](docs/screenshots/v8-pricing-light.png)

---

## 四个视图

**定价分析** —— 理论价值、敲出/敲入/亏损/存续四概率、标准误与 95% 区间；路径分位带与路径密度；敲出/敲入的逐月累积演化；到期价值核密度分布与 VaR/ES；八项 Greeks（含敲入/敲出 Vega）；沿价格 × 剩余期限的 Greeks 曲面（可拖拽旋转的 3D 与热力图双模）；标的价格 × 波动率的九格敏感度；反推票息。

**对冲回测** —— 负债腿逐日盯市的账本口径。查表 552 格随参数缓存；三阶段长任务带真实进度与取消；账本累计盈亏曲线；盈亏归因水瀑；标的路径与 Delta 持仓双轴；隐含 vs 已实现波动率；多频率对比、成本敏感度扫描、逐年滚动。

**压力测试** —— 波动率 7 档、价格跳跃 7 档、5×5 组合矩阵、三段历史危机（按区间实际已实现波动率重估）。全部情景共用一组 Sobol 随机数，ΔPV 严格可比。

**方法与验证** —— 数据源与快照日、模型公式、回测口径、回归与独立验证证据、已知限制。

| 对冲回测 | 压力测试 |
|---|---|
| ![回测](docs/screenshots/v8-backtest-light.png) | ![压测](docs/screenshots/v8-stress-light.png) |

---

## 数值可信

三层基线逐位回归（`npm test`）：

| 基线 | 覆盖 |
|---|---|
| `tests/baseline-v8/core.json` | Sobol 指纹、CEV/GBM/BB 定价、Greeks、反推票息、曲面、查表 552 格、压测 30 组 |
| `tests/baseline-v8/scaled.json` | 回测腿级键（对冲腿口径） |
| `tests/baseline-v8/book.json` | 查表 PV 552 格 + 账本回测三频率 |

`tests/independent/` 是不依赖自身基线的外部效度检验：

1. 退化结构对 **Black-Scholes 闭式解**（3 个月期限，4 个标准误内）
2. 离散敲出对 **CRR 二叉树**（240 步，相对偏差 < 2%）
3. Sobol 二维投影 **χ² 均匀性**
4. 查表插值**节点精确性**与格内双线性一致性

基线由 `tools/baseline/extract.mjs` 从 v7.1.0 源码生成。v5 legacy 运行时没有随仓库发布、也无法复原，所以这层基线声明的是「v8 相对 v7 无漂移」，不等价于与 v5 逐位一致；外部效度由上面四项独立检验承担。

回测的 `ε/账本盈亏` 在账本基数小时会显著放大（分母效应），面板按 50% 阈值如实标注，不做事后调平。

---

## 算法

- **路径**：GBM；CEV 局部波动率 `σ(S)=σ_ATM·S₀/S`（上限 5σ）；Brownian Bridge 方差缩减（桥噪声取独立确定性流）；Merton 跳跃（泊松强度 λ、对数跳幅 N(μ_J,σ_J²)，漂移含 −λκ 补偿）
- **随机数**：Sobol 低差异序列（756 维方向数、Gray 码增量）+ Acklam 逆正态
- **Greeks**：CRN 有限差分，扰动重定价共用同一组随机数
- **查表**：价格 24 格 × 期限 24 格 × 4096 路径，存 Δ/Γ/ν/Θ 与每格 PV，双线性插值
- **回测**：负债腿逐日盯市入账，归因恒等式 `账本盈亏 = Γ + Θ − 成本 + ε` 逐位闭合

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
│  ├─ src/core/          # 算法层：Sobol、路径、定价、Greeks、查表、回测、压测
│  ├─ src/workers/       # Worker 池与三级降级（含曲面并行）
│  ├─ src/shell/         # 应用壳：命令条、参数抽屉、路由、URL 状态、命令面板
│  ├─ src/charts/        # ChartKit：折线/面积/柱状、热力图、3D 曲面、水瀑
│  ├─ src/views/         # 四个视图
│  ├─ src/data/          # 快照（脚本生成）
│  └─ test/              # 单测 + 三层基线 + 独立验证
└─ archive/v7.1.0/       # v7 归档
```

---

## 浏览器要求

ES2020、Canvas 2D、Web Worker（离线单文件版自动降级到主线程）。桌面端最小宽 1200px 体验最佳，窄屏下栅格自动折行。

## 许可

MIT
