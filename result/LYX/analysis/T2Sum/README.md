# T2Sum · 口碑与同类参照

本页介绍任务 5 的口碑分析。任务 6 复用同一批 183 款游戏，比较单款游戏与同类的阶段差。口碑分析中的配对案例和同类参照的群体统计分别保存。

[运行入口](run.py) · [图 16～21](figures/README.md) · [口碑报告](output/reputation/report.md) · [同类参照规则](BENCHMARK.md) · [同类参照报告](output/benchmark/report.md) · [读图指南](../../docs/INSTRUCT.md)

## 做了什么、为什么做

口碑与推进是不同的观测维度：评论者认可一款游戏，不意味着成就统计人群都推进到结局。本任务把评分与三个阶段推进并置，分析相关、分布与反例，不以某一个指标代替游戏质量或玩家忠诚度。

| 子方向 | 固定范围 | 输出 | 读图重点 |
|---|---:|---|---|
| Steam口碑与全程推进 | 完整三节点183款 | 16_reputation_quadrants | 看中位线两侧分布和探索案例，“低组”仅指低于本样本中位数 |
| Steam口碑与前/后/全程推进 | 同183款 | 17_reputation_stages | 看三个阶段的相关系数和区间；它们不是三个独立实验 |
| Steam、媒体、RAWG玩家评分对照 | 同142款评分齐全游戏 | 18_rating_sources | 各评分保留原单位，比较秩相关及成对系数差，不能直接比较散点斜率 |

198 款中有 15 款只有两个节点。其余 183 款的首、中、末节点互异，首、中覆盖为正，三项推进比均有效。节点位置和代表结局沿用 T1。

## 来源与字段

| 来源 | 读取内容 | 用途 |
|---|---|---|
| T1Core/output/game_metrics.csv及manifest.json | p_s/p_m/p_f、前/后/全程比、类型、结局与质量标记 | 指标与固定范围；先核验CSV和借用库指纹 |
| NewDB/wwh5.sqlite3的games.payload | name_en/name_zh、positive、negative、review_count、steamspy_fetched_at | Steam好评率=positive/(positive+negative)；183款全部有效，逐款核对总数 |
| 同一payload.rawg叠加inputs/manual_rating_supplements.csv | metacritic、rating、ratings_count、fetched_at和逐字段补充来源 | 叠加评分更新后媒体142款；正值玩家评分174款；三评分共同142款 |
| 同一借用库game_labels.payload | 完整gameplay及theme/presentation/player_mode | 四象限及后段区域的多标签构成；与T1玩法列表核对，原样保留自由文本标签 |
| database/achievements.sqlite的games_time | appid、main_hours | 仅为同类型/同结局/相近长度补充案例提供HLTB参考时长，68款有正值 |

基线为 `wwh5-2026-10-13T10:26:09.722887+00:00`。Steam 好评率用 SteamSpy 正负评价数计算，媒体分取 [RAWG](https://rawg.io/) 中的 Metacritic 字段。

2026 年 10 月 20 日确认的[评分补充表](inputs/manual_rating_supplements.csv)包含 5 个值。《光与影：33 号远征队》媒体分 92、RAWG 4.42，《战神》媒体分 94、RAWG 4.54、评分人数 5,310。原值（包括前者的 4.44）保留在 `*_raw` 字段。`*_source` 和 `rating_provided_on` 记录补充来源与确认日期，`rawg_fetched_at` 只对应原快照。

原 140 款全部保留，新增两款后共同样本为 142 款，RAWG 评分人数均至少 50 人。183 款中仍有 41 款缺媒体分。RAWG 评分缺失 4 款、零分 5 款，都不按低分参与计算。HLTB 主线耗时为正的 68 款中，62 款评分齐全。长度只用于案例配对。

## 命令

在`result/LYX`目录运行：

```powershell
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py reputation
```

默认生成全部统计、CSV、JSON、报告及三组PNG/SVG；不调用DeepSeek、不连接云库、不修改SQLite。无需重跑前四项；若前置CSV或源库指纹变化，会停止并提示先核验来源。使用现有依赖，不执行uv sync、不改锁文件。

只读查看可选的198款名称和任务5状态，不出图：

```powershell
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py reputation --list-games
```

可以输入1～5款用于在总体图上高亮；这是选择观察对象，**不是把总体改成只分析这几款**：

```powershell
# 混合AppID、英文名、已有中文名。此例覆盖正常、缺评分和缺三节点三种状态。
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py reputation --games 367520 "God of War" "艾尔登法环" 379720 "Raft"

# 仅AppID；或仅名称，三种选择参数互斥。
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py reputation --appids 1245620 367520
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py reputation --game-names "Hollow Knight" "艾尔登法环"
```

名称复用T1的大小写/符号归一、完整名及唯一简称匹配；重复、超过5款、名称歧义或不在198款内均报错，不扩大总体范围。不补造缺失中文名。选中后用描边和AppID标记，原四象限颜色保留。

默认结果位于`output/reputation/`，默认图在`figures/`。自选另存`output/selections/<有序AppID摘要>/`及其`figures/`，相同有序选择可复跑更新，不覆盖总体图；来源、背景样本、阈值和统计均不随选择改变。

## 保存了哪些数据

| 输出 | 行数/含义 |
|---|---|
| reputation_eligibility.csv | 198款的三节点状态、排除原因、各评分原值及状态、名称与来源时间 |
| reputation_cohort.csv | 完整三节点183款底表 |
| rating_common.csv | 三评分共同有效142款，同顺序用于所有评分面板 |
| score_coverage.csv / score_summary.csv | 覆盖数与游戏级分布 |
| reputation_correlations.csv | Steam183的3项关联；共同142的3评分×3阶段，共12行 |
| correlation_differences.csv | 共同142款上3组评分差×3阶段，共9行 |
| sensitivity_correlations.csv | 单一start 170款、统一结局107款、多结局代理76款，各3项关联 |
| reputation_quadrants.csv / quadrant_cases.csv | 183款四象限归属、分界及四个探索案例 |
| matched_candidates.csv / matched_cases.csv | 相近长度且同主类型/结局的99对候选、3对不重复反向案例 |
| data.json | 两个固定背景、选择状态、统计量和单位，供程序复核 |
| manifest.json | 版本、参数、来源、AppID指纹、输出指纹、数据库/前四项产物前后保护核验 |
| report.md | 完整统计表、样本来源、案例规则、图表及解释 |

[口碑结果](output/reputation)包含 CSV、JSON、清单和报告。图 16、17 的 Steam 总体统计保持不变，图 18 在共同 142 款上重算。默认三图都标注两款补充游戏，显式选择另存。

## 统计与案例规则

- 游戏等权Spearman，评分不按评论数加权；评论数不是成就玩家数。
- 整行联合Bootstrap 2000次，种子42，每次重新计算平均秩；共同142款的三评分共用同一批抽样下标，系数差区间由同轮差值计算。
- 不合成三平台评分总分、不自动挑显著结果；全量数值及区间均保留。区间表示游戏集合重采样波动，不是用户级误差，不保证对全部Steam有代表性。好评率和全程推进的综合秩只用于挑选案例。
- 四象限采用183款Steam和全程推进各自中位数（91.0575%、32.6203%），等于分界归高组；四组为50、42、42、49款。案例按两轴百分位秩偏离0.5的乘积选极端，并列按AppID；不是典型游戏排名。
- 匹配案例只用同183款中68款有HLTB的游戏，要求同主类型、同结局口径，主线参考时长之比≤1.25；从评分差/推进差方向相反的候选中按乘积选最多3对不重复游戏。完整99对留档，不虚构因果对照。

当前Steam183前/后/全程ρ分别为+0.255、+0.108、+0.164；同142款全程ρ分别为Steam +0.140、媒体+0.239、RAWG +0.295。这个量级说明口碑不能代替主线推进。评分人群不同、结局代理及节点跨度仍影响解释，数值不是玩家忠诚度或真实留存率。

## 图16～18的探索解读补充

[reputation_exploration.py](reputation_exploration.py) 随 `reputation` 运行，结果见[完整报告](output/reputation/report.md)的探索部分。

- 四象限按完整gameplay多标签统计，分母为象限游戏数，每个标签每款计一次。保存相对183款背景的占比、百分点差、提升倍数及区域外占比；标签占比之和可超过100%，并保存共现组合，不能把重叠标签当成独立证据。
- 后段右上区域明确为Steam≥90%、末/中≥80%，共28款；解谜19款（67.9%），背景38/183（20.8%），占比为背景的 3.27 倍。同为高口碑的102款作为额外背景，另有9组85/90/95%×70/80/90%边界对照。自由题材/表现/人数标签原样读取，未合并近义词；Singleplayer在区域内100%、背景99.5%，不是有区分度的共性。
- 排序只用图16两轴：先在183款内求好评与全程推进平均秩百分位，50/50等权，共同表现分为两百分位均值×100。先合并整数/半整数秩再除以样本数，避免浮点误差拆散理论并列；同分展示按AppID，保留全部183款与边界并列名单。25/75、50/50、75/25权重另存，前五/后五只作为当前规则下案例。
- 前五有3款The Room系列，提示系列聚集；后五边界还存在Pathfinder/Arma/Dragon's Dogma 2同分，不能按展示名额认定谁更差。保存所有榜单/边界并列游戏及反直觉案例的首中末成就原文、描述和原始百分数；不修订模型节点或数据库。
- Outward 的末节点要求完成三条任务线，Balatro 对应一局胜利。Sniper Elite 3 的战役要求、Dragon's Dogma 2 的模式限制、Arma 的教程节点和 Persona 4 Golden 的缺失描述也会影响比较。详见[案例节点](output/reputation/exploration_case_checkpoints.csv)。

10 张 `exploration_*.csv` 分别保存成员、标签、组合、分布、边界、排序、权重、节点原文和描述性相关等结果。`data.json` 的 `exploration` 字段保存完整结果，参数和文件指纹见 `manifest.json`。

## Python 只读查询与网页展示

在 `result/LYX` 调用 [query_reputation](reputation_data.py)。`kind` 支持 `mixed`、`appid`、`name`。函数核验 T1 底表和数据库，构造固定背景与所选游戏，不写文件。

```python
import sys
from pathlib import Path
sys.path.insert(0, str(Path("analysis/T2Sum").resolve()))
from reputation_data import query_reputation
data = query_reputation(["367520", "God of War", "艾尔登法环", "379720", "Raft"])
```

查询返回背景、来源和选择状态。完整统计、中位线和案例另存于 `data.json`。示例中五款游戏的展示范围如下。

| 选择状态 | 游戏 | 处理 |
|---|---|---|
| `available_all_panels` | 《空洞骑士》《战神》《艾尔登法环》 | 三图均可定位 |
| `available_steam_only` | Raft | 缺媒体分，只进入图 16、17 |
| `incomplete_three_point` | DOOM | 只有两节点，保留原因，不画点 |

[网页](../../WEB/README.md)从正式结果表构建，在浏览器中切换评分、阶段和高亮，选择不会改变中位数或相关系数。任务 6 不使用媒体分或 RAWG 玩家评分，能否沿用参照结果取决于[上游输入核验](BENCHMARK.md)。
