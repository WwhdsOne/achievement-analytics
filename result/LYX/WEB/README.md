# 玩到哪里 · 主线推进交互简报

[打开小组看板](https://www.soyorinlove.cn/#research/retention) · [独立页面](https://www.soyorinlove.cn/assets/research/lyx/WEB/index.html) · [综合分析](../docs/ANALYSIS.md) · [图表与命令](../docs/INSTRUCT.md)

本页把六项分析放在同一个游戏选择器下。可以直接用浏览器打开 [index.html](index.html)，或通过小组看板比较。核心交互已内嵌在 HTML 中，无需安装 Python、连接数据库或调用模型。页面末尾的报告、原图和来源文件通过相对路径打开。

## 1. 选择游戏

开场用《细胞分裂：黑名单》和《死亡细胞》展示终点相近、落差位置不同的两条曲线。点击“用这两款继续探索”可以载入这对案例。**开场案例与默认选择是两组游戏。**

| 默认顺序 | 游戏 | AppID |
|---|---|---:|
| ① | 空洞骑士 | 367520 |
| ② | 刺客信条：奥德赛 | 812140 |
| ③ | 光与影：33号远征队 | 1903340 |
| ④ | 战神 | 1593500 |
| ⑤ | 艾尔登法环 | 1245620 |

- 在已有 198 款游戏中按 AppID、英文名或已收录的中文名搜索。默认已选满五款，点击游戏名旁的“×”腾出位置，也可清空后重新选择。
- 点击“五款一起看”或刷新页面可恢复默认顺序。点击背景上的游戏点可加入选择。可通过鼠标悬停或键盘焦点查看提示。
- 选择只改变对比、高亮与明细。清空后总体数据、固定案例和统计仍保留。例如从五款减到两款，时长背景仍为 69 款。

## 2. 从指标读到同类比较

| 分析 | 可以怎样操作 | 怎样理解结果 |
|---|---|---|
| 主线指标 | 切换节点覆盖和阶段推进，展开节点卡片查看成就名称与描述 | 先看首节点覆盖，再看首末比。中节点按有效数组位置选取 |
| 玩法差异 | 切换主类型和完整标签，点击类型查看成员 | 183 款游戏采用两种分组。多标签组会重叠，各组游戏数不能直接相加 |
| 完整过程 | 查看节点曲线、相邻降幅，按每组款数或组数排列 | 每组两款时，五款分成 2＋2＋1。分两组时为 3＋2。节点间距不代表时长 |
| 游玩投入 | 切换主线、主线＋额外内容和全收集参考耗时 | 比较固定 69 款游戏。分母改变会移动横坐标，纵轴仍为全程推进比 |
| 口碑关系 | 点击象限查看成员，切换推进阶段或评分来源 | Steam 总体使用 183 款。三评分对照的每个面板都使用相同的 142 款 |
| 同类参照 | 调整相似度或增加好评、长度限制，展开完整参照名单 | 参照条件决定比较对象，名单、中位数、阶段差值和有效目标数随之更新 |

在同类参照中，可以先选《空洞骑士》，先看主条件，再选长度接近。全程比都为 34.22%，但参照中位数从 42.95% 变为 21.03%。两次判断的差别来自参照组。

图中原始覆盖率与推进比使用百分数，两个比例相减用百分点。三种参考耗时和 [RAWG](https://rawg.io/) 平均游玩时长都用小时，来自不同统计人群。主线推进比反映游戏层面的覆盖差异，不能当作玩家留存率。更多解释见[研究设计](../docs/ANALYSIS.md#一研究设计与分工)。

### 看看缺失如何处理

快捷示例中可同时观察以下状态。

| 游戏 | 预期状态 |
|---|---|
| God of War | 10 月 20 日已补齐平均时长 15 小时和评分，可在 69 款时长样本及 142 款评分样本中定位 |
| DOOM | 只有首末两个节点，可显示全程比，前后段留空 |
| Clustertruck | 主条件只有 4 款参照，未达到计算要求 |
| Session: Skate Sim | 缺有效时长，主条件下有 0 款参照 |

缺失与零值分开处理。不符合某个专题条件时，仍保留游戏和原因，不画零值替代点。已选游戏指标可从页面下载为 CSV。使用“打印简报”可保存当前静态视图。页面末尾的 21 张原图保留生成时的案例，不跟随当前选择变化。

## 3. 预览与只读核验

本节命令在仓库根目录执行。先按仓库约定同步 main，使用已有的 Python 3.13 和 uv 项目环境。只浏览成品时可直接打开 HTML。

要同时查看文档、原图和来源附件，请以 `result/LYX` 为静态服务根目录。

```powershell
uv run --frozen --no-sync python -X utf8 -B -m http.server 8765 --bind 127.0.0.1 --directory result/LYX
```

浏览器访问 [http://127.0.0.1:8765/WEB/index.html](http://127.0.0.1:8765/WEB/index.html)。按 Ctrl+C 停止服务。若只提供 `WEB/` 目录，上一级的 `docs/` 与 `analysis/` 将无法访问。

检查网页源码、成品和内嵌数据是否一致，可单独运行以下只读命令。

```powershell
uv run --frozen --no-sync python -X utf8 -B result/LYX/WEB/verify.py
```

[verify.py](verify.py) 检查源文件及入口页指纹，从结果表重新整理数据，并与 HTML 中的实际内容逐项比较。它不启动浏览器，不重新估计统计量。对应的界面检查见[验收记录](ACCEPTANCE.md)。`--check-protected` 另需原机器上的 `runtime/protected_before.json`，常规核验无需此参数。

## 4. 重建网页

修改页面源码或正式输入后，先确认分析结果和清单匹配，再从仓库根目录执行以下命令。

```powershell
uv run --frozen --no-sync python -X utf8 -B result/LYX/WEB/build.py
uv run --frozen --no-sync python -X utf8 -B result/LYX/WEB/verify.py
```

| 文件 | 维护内容 |
|---|---|
| [page.html](page.html)、[style.css](style.css)、[app.js](app.js) | 结构模板、屏幕与打印样式、游戏选择、图形、条件切换和导出 |
| [data_adapter.py](data_adapter.py) | 读取正式结果与两份补充表，核对行数、标识、指标、参照关系和文件指纹 |
| [build.py](build.py) | 将模板、样式、脚本、内嵌数据及开场 SVG 写入成品，生成来源清单 |
| [index.html](index.html)、[source_manifest.json](source_manifest.json) | 构建输出。需要永久保留的修改应落在源码或正式结果中 |
| [preview.png](preview.png) | 首屏截图，供快速查看布局 |

构建只写 `WEB/index.html` 和 `WEB/source_manifest.json`。不访问数据库或模型，不改结果表和原图。已整合到共享看板的页面采用单独的发布副本，更新方法见[看板交接与维护](../docs/DASHBOARD_HANDOFF.md)。

## 5. 来源与核验范围

网页记录的主线快照版本为 `wwh5-2026-10-13T10:26:09.722887+00:00`。10 月 20 日构建的清单中有 **35 份来源**，包括 26 张结果 CSV、7 份分析清单、[时长补充表](../analysis/T1Core/inputs/manual_duration_supplements.csv)和[评分补充表](../analysis/T2Sum/inputs/manual_rating_supplements.csv)。

| 来源位置 | 消费的主要结果 |
| --- | --- |
| [T1Core/output](../analysis/T1Core/output/) | `game_metrics.csv`、`cohort.csv`、`checkpoints.csv`及核心manifest。 |
| [type_analysis](../analysis/T1Core/output/type_analysis/) | 类型分组摘要、敏感性结果及自身manifest。 |
| [trajectory_analysis](../analysis/T1Core/output/trajectory_analysis/) | 实际相邻节点、游戏过程摘要、候选／选中案例及自身manifest。 |
| [duration_analysis](../analysis/T1Core/output/duration_analysis/) | 时长资格、相关系数、长度组摘要及自身manifest。 |
| [duration_references](../analysis/T1Core/output/duration_references/) | 同69款的三种参考耗时、补充相关系数及自身manifest。 |
| [reputation](../analysis/T2Sum/output/reputation/) | 资格与名称、评分共同集、相关、四象限、标签构成、探索区域和配对案例。 |
| [benchmark](../analysis/T2Sum/output/benchmark/) | 5种配置的目标摘要、覆盖情况、参照成员和案例。 |

当前成品保留 4 条 `parent_manifest_fingerprint_drift` 警告，表示部分上游清单的记录指纹与现值不同。网页实际使用的 CSV 另有自身哈希、资格与数值关系检查。若 CSV 校验失败，构建会停止。换行格式变化也会影响文件指纹，排查时先对照仓库原始字节，再判断数值是否变化。
