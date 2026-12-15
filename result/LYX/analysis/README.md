# 主线推进分析 · 代码与结果

先看[线上看板](https://www.soyorinlove.cn/#research/retention)或[技术分析](../docs/ANALYSIS.md)。复核某一项数字时，从下表的专题报告进入同目录结果表，再按需查看程序。

| 目录 | 实现与输入 |
|---|---|
| [T0Pre](T0Pre/README.md) | 复现 WWH 的 `highest` 基线，固定 198 款游戏和原始顺序 |
| [T1Core](T1Core/README.md) | 以首节点为分母建立指标，计算类型、过程和时长结果 |
| [T2Sum](T2Sum/README.md) | 比较评分来源，按[同类参照规则](T2Sum/BENCHMARK.md)解释单款游戏 |
| [delivery](delivery/README.md) | 定位正式产物、查看历史交接包和审计工具 |

## 六项任务和图表范围

| 任务 | 样本与主要计算 | 图号 | 当前结果 |
|---|---|---|---|
| 1. 主线指标准备与游戏对比 | 固定198款，183款完整三节点，15款中间留空；首/中/末覆盖及前/后/全程比 | 01 | [底表报告](T1Core/output/report.md) |
| 2. 类型与阶段 | 主183款、补充198款；主类型与完整多标签分别汇总 | 02～07 | [类型报告](T1Core/output/type_analysis/report.md) |
| 3. 完整主线过程 | 198款、1741个序列节点、1543段相邻区间；自动案例及自选分组 | 08～09 | [过程报告](T1Core/output/trajectory_analysis/report.md) |
| 4. 时长与推进 | 同69款；RAWG平均游玩时长、HLTB三类参考耗时及比值 | 10～15 | [主分析](T1Core/output/duration_analysis/report.md)、[补充参照](T1Core/output/duration_references/report.md) |
| 5. 口碑与推进 | Steam183款、三评分共同142款；四象限、阶段相关和多标签探索 | 16～18 | [口碑报告](T2Sum/output/reputation/report.md) |
| 6. 同类参照 | 183款目标，主条件181款参照充足；五条件915行及21294条有向参照 | 19～21 | [同类参照报告](T2Sum/output/benchmark/report.md) |

固定图索引：[T1图集01～15](T1Core/figures/README.md)、[T2图集16～21](T2Sum/figures/README.md)。T0Pre的三张基线图在其自身figures中，不占上述编号；过程自选例图另见[分组图集](T1Core/figures/trajectory_comparisons/README.md)。

## 运行入口与刷新顺序

从仓库根目录同步代码并进入个人目录。完整复算需要匹配的 [WWH 快照](../docs/DATA_SOURCES.md#wwh-冻结快照)、[LYX 数据库](../docs/DATA_SOURCES.md#lyx-个人数据库)、T0 基线文件和两份人工补充表。分析程序只读 SQLite，不调用模型或云库。

```powershell
git pull origin main
Set-Location result/LYX
```

以下示例用项目已有的 uv 环境生成游戏对比图。只查看已有结果可跳过。

```powershell
uv --cache-dir analysis/T1Core/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T1Core/run.py compare --games 367520 "艾尔登法环"
```

| 目的 | 示例中 `-B` 之后的脚本和参数 | 运行条件 |
|---|---|---|
| 基线复现 | analysis/T0Pre/run.py analyze --baseline highest | 需要复现/刷新时运行，默认产物仍在T0Pre |
| 公共指标 | analysis/T1Core/run.py prepare | 固定198款，不出图 |
| 游戏阶段对比 | analysis/T1Core/run.py compare --games 367520 "艾尔登法环" | 1～5款，支持互斥的--appids/--game-names |
| 类型总体 | analysis/T1Core/run.py types | 固定样本，不接受游戏选择 |
| 自动过程案例 | analysis/T1Core/run.py trajectory | 固定全量过程明细及自动案例 |
| 自选过程分组 | analysis/T1Core/run.py trajectory --games 367520 220240 1245620 --games-per-group 2 | 默认每组2款，余数保留；只指定--groups时尽量均分 |
| 时长主分析 | analysis/T1Core/run.py duration | 固定69款，生成10～13 |
| 时长补图 | analysis/T1Core/analyze_duration_references.py | 同69款，生成14～15 |
| 口碑总体/高亮 | analysis/T2Sum/run.py reputation | 可加--games/--appids/--game-names选1～5款 |
| 同类参照总体/自选 | analysis/T2Sum/run.py benchmark | 需默认reputation结果，可选1～5款 |

T2Sum建议使用自身缓存路径 `--cache-dir analysis/T2Sum/runtime/uv-cache`；T0Pre、delivery同理。完整可复制命令和参数见[INSTRUCT](../docs/INSTRUCT.md#3-运行前提与命令总览)。

如需完整刷新，先核对 T0 基线并执行 `prepare`，再分别更新类型、过程、时长和口碑。时长补图依赖时长主分析，同类参照依赖默认口碑结果。仅更新媒体分或 RAWG 评分时，若任务 6 的来源和实际输入通过兼容性检查，可沿用已有参照。

## 游戏选择与网页能力

| 分析 | 已实现的选择方式 | 网页背景与联动 |
|---|---|---|
| 任务1 | CLI及WEB支持1～5款AppID/已有中英文名 | 网页展示所选节点覆盖或阶段推进 |
| 任务2 | CLI固定总体；WEB可切主类型/完整标签并查看成员 | 类型统计固定183款，不随选择改变 |
| 任务3 | CLI/query_trajectory自选分组；WEB支持最多5款的分组对比 | 默认每组2款或指定组数均分，保留全部有效节点与原顺序 |
| 任务4 | CLI固定69款；WEB已实现高亮和三种参考切换 | 始终固定69款及对应统计；缺失保留说明 |
| 任务5 | CLI静态高亮/query_reputation；WEB可切视图、阶段和评分 | 固定183/142款，保留缺评分/缺三节点状态 |
| 任务6 | CLI/query_benchmark；WEB按五条件真实结果切换 | 各条件总体背景不随选择变；参照不足不补零 |

Python 遇到歧义或重复选择会报错。网页按 AppID 或已有中英文名列出候选，已选游戏不会重复加入。`query_benchmark` 提供主条件查询，网页从结果表另外读取五种条件的摘要和参照成员。

## 从结果表到网页

公共底表包括[样本范围](T1Core/output/cohort.csv)、[游戏指标](T1Core/output/game_metrics.csv)和[候选节点](T1Core/output/checkpoints.csv)。任务 4 另读[时长补充](T1Core/inputs/manual_duration_supplements.csv)，任务 5 另读[评分补充](T2Sum/inputs/manual_rating_supplements.csv)。

T1、T2 的正式 `output` 含 CSV、JSON、清单和报告。部分 Python 查询仍要读取 SQLite。[网页构建](../WEB/README.md)只使用 35 份来源，浏览时数据已内嵌。有关共享看板副本与相对路径，见[交接说明](../docs/DASHBOARD_HANDOFF.md)。
