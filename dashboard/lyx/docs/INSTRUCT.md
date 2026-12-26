# 主线推进与玩家投入 · 操作与读图指南

[在线交互看板](https://www.soyorinlove.cn/#research/retention) · [打开与核验](#31-已有网页的打开预览与核验) · [分析命令](#32-python分析与出图接口) · [图 01～15](../analysis/T1Core/figures/README.md) · [图 16～21](../analysis/T2Sum/figures/README.md)

第 3 节汇总运行命令，第 4～9 节按图号介绍选择方式和读图要点。分析原理见[研究设计](ANALYSIS.md#一研究设计与分工)和[统计方法](ANALYSIS.md#23-统计方法)，复核结论可查[证据索引](ANALYSIS.md#十复现与证据索引)。

## 1. 六项任务如何连起来

任务 1 建立指标，后五个专题从不同角度解释同一批游戏的主线推进。分析单位是游戏。成就解锁率不能还原个人的连续游玩过程或每日留存。

| 任务 | 回答的问题 | 已完成的内容 | 样本与图 |
|---|---|---|---|
| 1. 建立指标 | 如何统一比较不同游戏的主线推进？ | 首/中/末节点选择、原始覆盖、前/后/全程推进比、任选游戏柱状对比 | 198款；图01 |
| 2. 类型差异 | 不同玩法的差异出现在入门、前段还是后段？ | 主类型与完整多标签分组，中位数、分布、样本量与重采样区间 | 主183款、补充198款；图02～07 |
| 3. 完整过程 | 全程表现相近，过程是否也相近？ | 全节点曲线、真实相邻区间、最大相对降幅与百分点差、自动案例和自选分组 | 198款、1741个序列节点、1543段区间；图08～09及自选图 |
| 4. 时长关联 | 内容参考长度、平均游玩投入与主线推进有什么关系？ | 两类时长对照、阶段关联、三类参考耗时比值与案例 | 固定同69款；图10～15 |
| 5. 口碑关联 | 高评价的游戏是否也有较高主线推进，差异在哪个阶段？ | Steam四象限、阶段关联、三评分共同样本、多标签共性和探索案例 | Steam183款、共同评分142款；图16～18 |
| 6. 同类参照 | 与玩法及结局口径相近的游戏相比，目标处于什么位置？ | 留一同类参照、三阶段差值、五条件对照、解释卡片 | 183目标、主参照181有效；图19～21 |

从 1,000 款游戏中筛出 198 款有效曲线，其中 183 款有完整三节点。时长、评分和同类参照各自从这 183 款出发，按表中条件筛选。

## 2. 数据来源与结果表

### 2.1 两份数据库和两份补充表

| 来源 | 使用范围 |
|---|---|
| [WWH 快照](DATA_SOURCES.md#wwh-冻结快照) · `NewDB/wwh5.sqlite3` | 游戏、分类、剧情顺序、玩法、Steam 评价计数、RAWG 时长和评分 |
| [LYX 个人库](DATA_SOURCES.md#lyx-个人数据库) · `database/achievements.sqlite` | 按 AppID 核对名称，提供三类 HLTB 耗时并核对 RAWG 时长副本 |
| [时长补充](../analysis/T1Core/inputs/manual_duration_supplements.csv) | 任务 4 补入三款游戏的三种 HLTB 耗时及《战神》RAWG 15 小时。71 款有正值主线耗时，69 款同时有正值平均时长。 |
| [评分补充](../analysis/T2Sum/inputs/manual_rating_supplements.csv) | 任务 5 更新《光与影：33 号远征队》和《战神》的评分，三来源共同样本增至 142 款。 |

两份补充表于 2026 年 10 月 20 日确认，均未写回数据库。任务 5 的长度配对和任务 6 的长度限制仍使用原库有主线耗时的 68 款。

### 2.2 结果表

| 位置 | 核心内容 |
|---|---|
| [game_metrics.csv](../analysis/T1Core/output/game_metrics.csv)、[cohort.csv](../analysis/T1Core/output/cohort.csv) | 198款游戏指标与范围 |
| [checkpoints.csv](../analysis/T1Core/output/checkpoints.csv) | 1824项有效公共节点，含未选中的备选结局；其中1741项进入最终序列 |
| [type_analysis](../analysis/T1Core/output/type_analysis) | 类型汇总、游戏成员关系、口径对照、案例 |
| [trajectory_analysis](../analysis/T1Core/output/trajectory_analysis) | 198款过程摘要、1543段相邻区间、63对候选及自动案例报告 |
| [trajectory_comparisons](../analysis/T1Core/output/trajectory_comparisons) | 各次手动选择的分组数据JSON、节点/摘要/区间CSV、报告 |
| [duration_analysis](../analysis/T1Core/output/duration_analysis) | 69款主线时长底表、198款筛选记录、时长分组、10项关联及案例 |
| [reference_cohort.csv](../analysis/T1Core/output/duration_references/reference_cohort.csv) | 同69款的RAWG时长、三类HLTB耗时、三个时长比及主线指标 |
| [duration_references](../analysis/T1Core/output/duration_references) | 图14～15的两项关联、案例与报告 |
| [reputation](../analysis/T2Sum/output/reputation) | 评分覆盖、四象限、阶段相关、共同样本与配对案例 |
| [benchmark](../analysis/T2Sum/output/benchmark) | 同类成员、目标差值、参照覆盖和条件对照 |

CSV 空值与 JSON 的 `null` 都表示缺失。比例通常为 0～1，显示为百分数时乘 100。`*_pp` 已用百分点表示，后段减前段的比例差须另乘 100。各目录的 `manifest.json` 记录参数、来源和文件指纹。

## 3. 运行前提与命令总览

### 3.1 已有网页的打开、预览与核验

直接用浏览器打开 [WEB/index.html](../WEB/index.html) 即可操作。默认选中《空洞骑士》《刺客信条：奥德赛》《光与影：33 号远征队》《战神》和《艾尔登法环》。改选 1～5 款只改变对比、高亮和明细。

保留 `result/LYX` 目录结构可查看 21 张原图和 35 份来源。以下命令从仓库根目录执行，只检查现有网页，不连接数据库。

```powershell
uv run --frozen --no-sync python -X utf8 -B result/LYX/WEB/verify.py
```

HTTP 预览和重建步骤见 [WEB 使用说明](../WEB/README.md)。共享看板的副本更新见[看板交接](DASHBOARD_HANDOFF.md)。

### 3.2 Python分析与出图接口

以下命令在已配好项目环境的仓库根目录开始。

```powershell
git pull origin main
Set-Location result/LYX
```

完整复算需要两份匹配的 SQLite 和 [T0Pre 冻结基线](../analysis/T0Pre/README.md)。无需 DeepSeek 密钥或云库。表中简写的 `run.py` 指 `analysis/T1Core/run.py`。

| 目的 | 入口 | 是否选择游戏 |
|---|---|---|
| 准备指标 | run.py prepare；省略子命令也等同prepare | 固定198款，不出图 |
| 任务1对比 | run.py compare | 1～5款；不传时使用既有五款示例 |
| 任务2总体分析 | run.py types | 固定主分析及补充子集 |
| 任务3自动案例 | run.py trajectory | 不传选择参数时，按原规则选三对案例 |
| 任务3自选 | run.py trajectory加选择参数 | 每组1～5款，可多组 |
| 任务4主分析 | run.py duration | 固定69款，生成10～13 |
| 任务4补充 | analyze_duration_references.py | 固定同69款，生成14～15 |
| 任务5总体/高亮 | analysis/T2Sum/run.py reputation | 无选择为固定总体；1～5款选择仅高亮，生成16～18 |
| 任务6总体/自选 | analysis/T2Sum/run.py benchmark | 无选择为固定背景＋自动案例；1～5款选择只更新关注对象，生成19～21 |

[T1Core](../analysis/T1Core/README.md) 的 `--output` 只指定写入位置，下游仍从默认位置读底表。[T2Sum](../analysis/T2Sum/README.md) 不提供该参数，自选结果按选择摘要另存。

## 4. 任务1：主线覆盖与阶段推进

### 4.1 选点与指标

图 01 按有效剧情顺序取首项、中位项和代表结局。偶数个节点取靠前的中位项，两节点游戏不画中间值。多个结局取解锁率最高者，并列时取数组中靠前者。详见[选点规则](ANALYSIS.md#31-节点选择顺序来自剧情数组)。

| 符号/字段 | 定义 | 主要说明 |
|---|---|---|
| p_s / p_m / p_f | 首、中、末成就的原始解锁率 | 观察这些节点在全局统计中的覆盖 |
| early_progress_ratio | p_m / p_s | 从首节点到位置中位节点的相对覆盖 |
| late_progress_ratio | p_f / p_m | 从位置中位节点到代表结局的相对覆盖 |
| overall_progress_ratio | p_f / p_s | 从首节点到代表结局的相对覆盖 |

例如首、中、末覆盖为 80%、48%、24%，对应前段、后段和全程比为 60%、50%、30%。分母非正或缺失时留空。198 款中有 15 款只有首末节点，只能比较全程。WWH 原基线另存，分母区别见[六个核心指标](ANALYSIS.md#32-六个核心指标及解释)。

### 4.2 出图命令

先在需要准备/刷新底表时运行：

```powershell
uv --cache-dir analysis/T1Core/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T1Core/run.py prepare
```

任选游戏，AppID和名称可混合：

```powershell
uv --cache-dir analysis/T1Core/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T1Core/run.py compare --games 1593500 "Far Cry 3" "Hollow Knight" 489830 "Little Nightmares"
```

可替换为互斥的`--appids`或`--game-names`；`--view both`为默认上下两图，coverage只画覆盖，progress只画推进比。用`compare --list-games`查看198款清单。名称先规范化精确匹配，再尝试唯一片段；歧义/重复报错。中文名只认数据库已有别名，并非任意中文译名都可查。

默认五款图为[01](../analysis/T1Core/figures/01_game_stages.png)，其他选择使用摘要命名，实际值和来源另存在output/comparisons。相同选择/视图重跑覆盖自身结果。

### 4.3 怎么看图，研究意义是什么

图 01 上图看首节点覆盖，下图看相对推进。首覆盖高、全程比低，说明早期节点普及，首末覆盖差距仍大。前段低于后段时，可用图 08～09 继续定位前段落差。缺少中节点的游戏不画前后段柱，空白不能按零值解释。

## 5. 任务2：类型与阶段差异

### 5.1 调用与两套分组

```powershell
uv --cache-dir analysis/T1Core/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T1Core/run.py types
```

该命令生成固定图 02～07，不接受游戏选择参数。主分析用同一批 183 款，按游戏等权取组内中位数。主类型每款只计一次，完整标签允许跨组重叠。主图至少 5 款才展示一组，至少 10 款才显示区间。其他样本口径见[类型对照](ANALYSIS.md#41-为什么同时保留主类型和多标签)。

### 5.2 逐图读法

| 图 | 看什么 | 能观察的模式 |
|---|---|---|
| [02](../analysis/T1Core/figures/02_type_coverage.png) | 主类型×首/中/末原始覆盖；同时看n | 哪类起点覆盖较高，结局覆盖是否仍较高 |
| [03](../analysis/T1Core/figures/03_type_progress.png) | 主类型×前/后/全程推进比 | 相对差距更偏前段还是后段，类型内部汇总有何不同 |
| [04](../analysis/T1Core/figures/04_type_distribution.png) | 每点一款、四分位范围、中位数与适用区间 | 类型内是否分散，少量极端游戏是否影响直觉 |
| [05](../analysis/T1Core/figures/05_tag_coverage.png)、[06](../analysis/T1Core/figures/06_tag_progress.png) | 全部玩法标签下的同类覆盖与推进 | 主类型结论是否依赖“谁被归入这一组” |
| [07](../analysis/T1Core/figures/07_stage_cases.png) | 同主类型、全程相近的成对阶段柱 | 全程相近时，前后段是否存在明显反差 |

热力图色阶相同，先确认行的样本数，再横向比较阶段、纵向比较类型；颜色深浅不是显著性判断。04中的分布反映“游戏之间不同”，不是每款游戏内部玩家的时长或留存分布。

按主类型分组，冒险组 21 款，全程中位数 58.8%。按完整标签分组，冒险组 146 款，中位数 35.9%。读图时先看成员和样本量，再看分布。重叠标签组共享游戏，区间是否重叠也不能替代组间差异检验。

## 6. 任务3：完整主线过程与相邻区间

### 6.1 自动案例与手动选择

保留原自动入口：

```powershell
uv --cache-dir analysis/T1Core/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T1Core/run.py trajectory
```

默认计算 198 款的完整过程，从 63 对候选中挑出 3 对不重复案例，生成图 08～09。[自动配对条件](ANALYSIS.md#52-关键案例近乎相同的全程推进呈现不同的过程)仅用于选择示例。

手动选择五款，默认按2＋2＋1分组：

```powershell
uv --cache-dir analysis/T1Core/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T1Core/run.py trajectory --games 1593500 "Far Cry 3" "Hollow Knight" 489830 "Little Nightmares"
```

| 改变方式 | 五款的结果 |
|---|---|
| 加`--games-per-group 5` | 5款同组 |
| 加`--games-per-group 3` | 3＋2 |
| 只加`--groups 2`或`--group-count 2` | 尽量均分3＋2 |
| 加`--games-per-group 2 --groups 3` | 2＋2＋1，两参数一致 |
| 加`--games-per-group 2 --groups 2` | 报错，实际应为3组，不丢弃第5款 |

每组1～5款，跨组总选择不超过既有198款；按输入顺序分组。支持与任务1相同的三种互斥选择参数；用`trajectory --list-games`列出appid/name_en/name_zh。单款中文示例：

```powershell
uv --cache-dir analysis/T1Core/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T1Core/run.py trajectory --game-names "机械迷城"
```

手动选择不套自动案例的六节点、同类型等条件。两节点游戏仍出图，但只描述首末一个区间；不能据此判断内部哪一章出现变化。分组参数必须搭配手动选择；`--view`只用于任务1，任务3每组都输出两种图。

### 6.2 图08：完整节点曲线

横轴按 `(序号−1)/(节点数−1)` 表示相对位置，纵轴按本游戏首节点覆盖归一，起点为 100%。同一横坐标可能对应不同章节或游玩时长。

先找粗线标记的最大相对降幅，再看终点和图例中的原始首覆盖。并列时标出最早区间，CSV 保留全部并列项。《细胞分裂：黑名单》和《死亡细胞》的全程推进比都约为 44%，最大相对降幅却分别出现在首个和末个区间。

### 6.3 图09：相邻区间

| 指标 | 公式 | 读法 |
|---|---|---|
| 相邻推进比 | 后节点覆盖 / 前节点覆盖 | 柱越低，两个标注节点间的相对差距越大 |
| 相对降幅 | 1-相邻推进比 | 相对于前节点覆盖的差距 |
| 原始覆盖差 | 100×(前覆盖-后覆盖) | 以百分点表达绝对差距 |

例如80%→60%与20%→15%的推进比都是75%，相对降幅都是25%，但原始覆盖差分别20和5个百分点。因而要把柱高与注释的百分点差一起看。

每款一个独立面板，横轴是该游戏自己的节点序号，橙色包括所有并列最大相对降幅区间；不同游戏的第3段不自动代表同一阶段。缺失分母留空、不跨节点；反向跳跃保留标记和原值，不截断。相邻比值全部可算时，其乘积等于首末全程比。

判断落差位置后，再查章节跨度、节点描述和分支限制。仅凭低柱无法认定玩家因难度或剧情停止游玩。

### 6.4 输出与网页复用

1～5款及余数组示例见[自选图集](../analysis/T1Core/figures/trajectory_comparisons/README.md)。每个实际组保存两组PNG/SVG，图片位于figures/trajectory_comparisons/分组摘要，数据位于output/trajectory_comparisons/同摘要；不覆盖固定01～15。同一有序AppID及实际分组重跑覆盖自身产物。

[query_trajectory](../analysis/T1Core/compare_trajectory.py) 只读返回结构化数据，仍需快照核对名称。命令行会导出 `data.json` 和节点、摘要、区间三张 CSV。浏览器直接使用内嵌数据。

## 7. 任务4：内容参考长度、游玩时长与推进

### 7.1 三种HLTB口径与固定69款

| 字段 | 本项目显示名称 | 含义 |
|---|---|---|
| [RAWG](https://rawg.io/) playtime | 平均游玩时长 | 按项目约定使用，单位为小时 |
| HLTB main_hours | 主线参考耗时 | 主线内容的参考投入，小时 |
| HLTB extra_hours | 主线＋额外内容参考耗时 | Main + Extras，图中简写为“主线＋支线” |
| HLTB completionist_hours | 全收集参考耗时 | Completionist完整游玩参考，不等于Steam全成就耗时 |

图 13～15 固定同一批 69 款游戏和相同的推进值，三类参考耗时均为正。RAWG、HLTB 与 Steam 分别汇总，无法匹配同一批玩家。

### 7.2 出图命令

生成10～13：

```powershell
uv --cache-dir analysis/T1Core/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T1Core/run.py duration
```

补充14～15，保持原10～13产物不变：

```powershell
uv --cache-dir analysis/T1Core/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T1Core/analyze_duration_references.py
```

两个 Python 入口都计算固定样本。网页在同一批 69 款上高亮所选游戏，切换参考耗时时无需重跑命令。

### 7.3 图10～12怎么看

| 图 | 横纵轴/编码 | 推荐读法 |
|---|---|---|
| [10](../analysis/T1Core/figures/10_time_comparison.png) | x=主线参考耗时，y=平均游玩时长，颜色=全程推进比；斜线y=x | 斜线上方表示平均游玩时长超过主线参考耗时。结合颜色看推进比，不能由时长判断是否通关 |
| [11](../analysis/T1Core/figures/11_length_progress.png) | x=主线参考耗时，三个面板y=前/后/全程推进比 | 内容参考长度与哪个阶段的推进更有关联？较长游戏是否仍有高推进的例外？ |
| [12](../analysis/T1Core/figures/12_playtime_progress.png) | x=平均游玩时长，三个面板y同11 | 平均投入较多的游戏是否对应更深主线推进？与参考长度的关系是否相同？ |

每点代表一款游戏。图中 ρ 比较两个变量的排名方向，区间反映 69 款游戏重抽样的波动。RAWG 的并列时长按平均名次处理。计算方法和四组样本量见[时长分析](ANALYSIS.md#61-共同样本与三个参考耗时)。

### 7.4 图13～15：三种时长比

三个横轴依次是R_main=playtime/main_hours、R_extra=playtime/extra_hours、R_completionist=playtime/completionist_hours；纵轴始终是同一个全程推进比p_f/p_s。R=0.6表示两个游戏级时长统计量之比为0.6，不表示某个玩家完成了60%内容。

| 图 | 分母 | R<1 / R>=1 | 与全程推进的Spearman及95%重采样区间 |
|---|---|---|---|
| [13](../analysis/T1Core/figures/13_time_ratio.png) | 主线 | 53 / 16 | +0.652［+0.462，+0.794］ |
| [14](../analysis/T1Core/figures/14_extra_time_ratio.png) | 主线＋额外内容 | 64 / 5 | +0.652［+0.457，+0.805］ |
| [15](../analysis/T1Core/figures/15_completionist_time_ratio.png) | 全收集 | 67 / 2 | +0.630［+0.442，+0.779］ |

竖线 R＝1 表示平均游玩时长等于参考耗时，横线表示全程比中位数。切换图 13～15 时只改变横轴分母，纵轴始终为主线推进。右下方游戏的相对投入高、主线推进较低，适合结合额外内容和结局要求查看。

每个有样本的象限优先选取 `abs(log2(R))` 最大的一款，并列时再按推进偏离中位数的距离和 AppID 排序。图 15 的右下象限没有游戏，保持空白。

### 7.5 当前观察如何讲解

同一批 69 款中，主线参考耗时、平均游玩时长、平均时长与主线参考耗时之比，分别与全程推进呈 −0.364、+0.289、+0.652 的秩相关。三个横轴含义不同，不能据此推断缩短主线有助于推进。

## 8. 任务5：口碑与主线推进

### 8.1 做了什么，为什么需要单独分析

先看 183 款完整三节点游戏的 Steam 好评率 `positive/(positive+negative)`，再固定三来源共同有效的 142 款，比较评分与推进的关系。这样可以区分评分差异和样本差异。

媒体分有 142 款有效，RAWG 有 174 款有效，另有 4 款缺失、5 款为零。零分不按低评价计入。共同样本的 RAWG 评分人数均至少 50 人。评分包含人工补充，观测时间不完全一致。

### 8.2 运行与1～5款选择

以下从result/LYX运行，默认计算完整统计和探索、生成16～18图：

```powershell
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py reputation
```

选择观察对象，背景和统计仍为183/142款：

```powershell
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py reputation --games 367520 "God of War" "艾尔登法环" 379720 "Raft"
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py reputation --appids 1245620 367520
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py reputation --game-names "Hollow Knight" "艾尔登法环"
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py reputation --list-games
```

`--games`、`--appids`、`--game-names` 三选一，最多 5 款。`--list-games` 只列出 198 款及资格。自选命令会重算固定总体并出图，另存到 `output/selections/` 的选择摘要目录。重复同一选择会覆盖该目录。

### 8.3 图16～18分别怎么看

| 图 | 比较内容 | 推荐读法 |
|---|---|---|
| [16 四象限](../analysis/T2Sum/figures/16_reputation_quadrants.png) | x=Steam好评率，y=全程推进；两条样本中位线划分183款 | 先看原始坐标，再看所属区域；“高/低”仅相对样本中位数，不是好坏定级 |
| [17 三阶段](../analysis/T2Sum/figures/17_reputation_stages.png) | 同183款的好评率与前段、后段、全程推进 | 对照三个阶段的秩关联和区间，看关联是否集中于某段；不是玩家随时间变化的轨迹 |
| [18 三评分](../analysis/T2Sum/figures/18_rating_sources.png) | 固定共同142款，Steam/Metacritic/RAWG分别与阶段推进对照 | 各自用原单位，看同样本的Spearman与成对系数差；不能直接比较横轴斜率或把三个分数相加 |

图 16 以好评率 91.0575%、全程比 32.6203% 为中位分界，等于分界归高组。四组为 50、42、42、49 款。标注案例按两轴百分位偏离程度选出。

图 17 的 Steam 全程相关为 +0.164（183 款），图 18 为 +0.140（142 款）。样本改变会影响系数。比较评分来源须在图 18 内横向看同一批游戏，用[成对相关差](ANALYSIS.md#74-三种评分正向关联总体有限来源差异需要同样本检验)判断差异的波动范围。

### 8.4 多标签共性和探索排名能说明什么

图 16 各象限按全部玩法标签计数，分母为象限内游戏数。标签可重叠。图 17 另取好评率至少 90%、后段推进至少 80% 的 28 款，其中解谜 19 款（67.9%），总体为 38/183（20.8%）。这一范围和图 16 的中位线分组不同。

辅助排序将好评率与全程推进的平均秩百分位等权合并，另存 25/75 和 75/25 两套权重。前五中有三款来自 The Room 系列，解读时需注意系列聚集、并列名次和结局要求。

### 8.5 输出表和选择状态

| 文件，均位于T2Sum/output/reputation | 用来做什么 |
|---|---|
| reputation_eligibility.csv / reputation_cohort.csv / rating_common.csv | 198资格台账、183主明细、共同142款；保留原值、评分状态与抓取时间 |
| score_coverage.csv / score_summary.csv | 覆盖和分布，防止把缺失评分补零 |
| reputation_correlations.csv / correlation_differences.csv | 12项主关联及9项共同样本评分差 |
| sensitivity_correlations.csv | 单一start170、统一结局107、多结局76的对照 |
| reputation_quadrants.csv / quadrant_cases.csv | 分界、象限归属与预置案例 |
| matched_candidates.csv / matched_cases.csv | 99对匹配候选和3对案例 |
| exploration_*.csv | 10张多标签、文本标签、共现、边界、排序、权重和节点原文等明细 |
| data.json / manifest.json / report.md | 完整背景与统计、来源和指纹、解释报告 |

上述示例中，《空洞骑士》《艾尔登法环》《战神》可在三图定位（`available_all_panels`）。Raft 缺媒体分，只进入图 16、17（`available_steam_only`）。DOOM 只有两节点，保留缺失原因（`incomplete_three_point`）。

## 9. 任务6：玩法多标签下的同类参照

### 9.1 研究问题与匹配规则

先选参照条件，再看参照数量和差值。主条件从 183 款中排除自身，要求结局口径相同、完整玩法标签的 Jaccard 相似度至少为 0.5。参照等权，筛选不使用推进结果。详见[匹配方法](ANALYSIS.md#81-为什么需要同类参照)。

| 条件 | 有资格目标 | 至少5参照可比较 | 至少10参照 |
|---|---:|---:|---:|
| 主口径Jaccard≥0.5 | 183 | 181 | 160 |
| Jaccard≥0.4 | 183 | 182 | 175 |
| Jaccard≥0.6 | 183 | 157 | 120 |
| 主口径＋Steam好评差≤10个百分点 | 183 | 165 | 138 |
| 主口径＋HLTB主线时长比≤2 | 68 | 46 | 33 |

五种条件各保留 183 行，共 915 行。好评和长度限制分别加在主条件上。长度条件中有 115 款缺少目标时长，另有 22 款时长有效但参照不足。两类缺失原因分别保留。

### 9.2 命令、前置关系和选择

默认先有任务5默认结果，再生成任务6：

```powershell
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py benchmark
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py benchmark --games "Hollow Knight" "艾尔登法环" 379720 397950 861650
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py benchmark --appids 1245620 367520
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py benchmark --game-names "Emily is Away" "Sanfu"
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py benchmark --list-games
```

三种选择互斥、1～5款，--list-games需已有默认benchmark，列出198款的三节点/参照状态，不出图。默认输出output/benchmark及figures/19～21；自选输出output/benchmark_selections/摘要及其figures。CLI没有--output。自选依然计算完整183目标及五条件，图19背景仍181，不只计算选择对象。

任务 6 检查默认 `reputation` 的来源和产物。若上游清单变化，程序会核对实际用到的字段和共同底表指纹。通过兼容性检查可继续读已有结果，未通过须核对输入、按依赖顺序重建。自选口碑结果不能替代默认输入。详见[同类参照说明](../analysis/T2Sum/BENCHMARK.md)。

### 9.3 指标怎么理解

| 指标 | 公式/定义 | 展示单位 |
|---|---|---|
| reference_q1/median/q3 | 参照群体各阶段推进值的四分位数/中位数 | 比例展示百分比 |
| delta | 目标实际推进−参照中位数 | 内部比例，乘100显示百分点；不是相对提升百分数 |
| peer_percentile | (低于目标的参照数＋0.5×并列数)/参照数 | 0～1或百分位位置，不是准确概率 |
| peer_n | 当前条件下其他游戏的数量 | 款，不是玩家数 |

至少5个参照才计算比较值，否则留空。三阶段用同一名单，各自求中位数；三个参照中位数不必满足前×后=全程，阶段差也不能相加。箱体表示参照游戏之间的四分位分散，不是置信区间。

一个真实例子：Hollow Knight实际全程34.22%，34款主参照中位42.95%，差为−8.72个百分点，参照内百分位约23.53%。这描述模型节点口径下的相对位置，不证明游戏粘性差。艾尔登法环实际54.00%，46款参照中位38.79%，差＋15.21个百分点；不同目标的参照名单不同，不能把这两个差简单当作同一条排名尺度。

### 9.4 图19～21逐图读法

| 图 | 看什么 | 可以观察什么 |
|---|---|---|
| [19 同类背景](../analysis/T2Sum/figures/19_peer_benchmark.png) | x=自身参照全程中位数，y=实际全程；虚线y=x，颜色为差值 | 线上方高于自身参照；同时保留绝对推进和参照难易背景，不能称作预测准确度 |
| [20 三阶段差](../analysis/T2Sum/figures/20_peer_stage_gaps.png) | 所选/预置案例前、后、全程各减自身参照中位数 | 相对差距集中在哪个阶段；0是持平参照，不是没有推进 |
| [21 参照分布](../analysis/T2Sum/figures/21_peer_cases.png) | 其他游戏的点/箱体与目标菱形，旁列相近参照和原节点提示 | 目标是否偏离主要参照分布，还是同类本来就很分散；展开完整名单核查可比性 |

图 19 主条件下有 91 款高于参照中位数，90 款低于。切换条件时先查两边共同有效的目标，再核对[方向一致率和差值变动](ANALYSIS.md#82-覆盖与条件变化)。

### 9.5 不足、案例与产物

DOOM在198款目录内但只有两节点，状态outside_three_point_cohort；Clustertruck主参照4款、Session为0款，状态insufficient_peers，仍可展示自身原值/标签与参照数，但比较中位数、差值和百分位留空，不在图19补零点。时长补充条件还可能missing_target_length。

自动案例要求主参照≥10、全程差绝对值≥10个百分点、Jaccard0.4/0.5/0.6都有效且方向一致，最多3正2负；六项已记录具体语义疑点的目标不自动推荐，但仍保留计算，也可能作为其他目标的参照。未列疑点不代表已人工审核。自动案例中的Pony Island末节点涉及全部秘密，STEINS;GATE中位描述缺失，Final Season末节点仅写Act Three，这些限制必须随案例说明。

| 文件，均位于T2Sum/output/benchmark | 用来做什么 |
|---|---|
| peer_benchmark.csv | 183款主条件统计、原值、差值与语义标记 |
| peer_conditions.csv / peer_membership.csv | 915条件结果、21294条有向参照关系；包含相似度与完整成员 |
| peer_coverage.csv | 五条件的资格、有效和参照数覆盖 |
| benchmark_sensitivity.csv / matched_sensitivity.csv | 逐目标条件变化、共同有效目标的汇总 |
| benchmark_cases.csv / semantic_caveats.csv | 自动选取的案例及 183 款游戏在结果生成时记录的语义疑点和审核状态 |
| data.json / manifest.json / report.md | 完整离线结果、来源/规则/指纹、解释与原节点文本 |

`query_benchmark` 只读默认结果。网页在浏览器中按 AppID 和条件筛选已算好的摘要及成员，无需调用 Python。

## 10. 快速使用顺序与核验

讲解时先交代样本和首末分母，再按问题选图。比较类型要说明分组，比较投入和评分要固定样本，解释同类位置要同时给出参照数量与条件。重点案例由 WWH 审核，其他游戏的节点语义仍需逐款判断。

历史复算见[实验记录](experiments.md)，网页联动和布局见[网页验收](../WEB/ACCEPTANCE.md)。复核当前数字以本页链接的结果表及对应清单为准。
