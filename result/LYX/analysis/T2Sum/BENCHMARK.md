# 任务 6 · 同类参照与阶段差

给每款游戏单独选取参照，比较实际推进与同类中位数，检查条件变化后差值方向是否稳定。

[任务 5 口碑分析](README.md) · [同类参照报告](output/benchmark/report.md) · [图 19～21](figures/README.md)

## 研究含义

任务 5 描述口碑和推进的共同分布。本专题使用相同的 183 款三节点游戏和 T1 玩法标签。全程推进高的游戏，相对同类的差值仍可能为负。分析描述游戏间的差异，不预测玩家行为。

主条件下 181 款有足够参照。Clustertruck（397950）有 4 款，Session: Skate Sim（861650）为 0，保留原值和不足原因。198 款目录中的 15 款两节点游戏仍可选择，但不进入本专题统计。

## 数据与参照规则

| 输入 | 使用内容 |
|---|---|
| T2Sum/output/reputation/data.json及manifest | 183款指标、Steam好评率、HLTB、来源与保护；先验证全部上游产物指纹 |
| T1Core/output/game_metrics.csv及manifest | 完整gameplay、结局口径、原数组选点、来源质量标记 |
| 借用SQLite的achievements | 原始首/中/末成就展示名与描述，只读用于案例解释 |
| 旧SQLite | 本任务不另查数值；使用任务5已保存的games_time.main_hours快照，旧库仍纳入保护核验 |

完整玩法标签计算Jaccard=共同标签数/不同标签并集数，忽略other、uncertain但保留原列表；主条件要求目标与参照 Jaccard≥0.5、结局unified/multi相同，始终排除自身。集合相似度使用精确分数判定边界，参照排序按相似度降序、AppID升序，仅用于名单展示，统计中每款等权。

参照选择不使用首中末解锁率或派生推进值，也不使用hard_ratio。这里排除的是用结果挑参照的直接偏向，不宣称已经排除所有混杂。相同结局标记不代表任务要求相同。

| 条件 | 待分析范围 | 至少5参照 | 至少10参照 |
|---|---:|---:|---:|
| 多标签主参照，Jaccard≥0.5 | 183 | 181 | 160 |
| Jaccard≥0.4 | 183 | 182 | 175 |
| Jaccard≥0.6 | 183 | 157 | 120 |
| 主参照＋好评差≤10个百分点 | 183 | 165 | 138 |
| 主参照＋HLTB主线时长比≤2 | 68 | 46 | 33 |

每个条件保存 183 行，共 915 行。长度条件使用原库的 68 款，另 115 款缺目标时长。68 款中有 22 款参照不足。长度比按较长耗时除以较短耗时计算，参照上限为 2，任务 5 配对上限为 1.25。口碑和长度分别加在主条件上。

## 指标与单位

对前段、后段、全程分别计算：

- reference_q1/median/q3：参照游戏该阶段的四分位数及中位数。
- delta：目标实际值−参照中位数。内部0～1，显示乘100为百分点；例如0.25是＋25个百分点。
- peer_percentile：`(参照低于目标款数 + 0.5 × 与目标相同款数) / 参照数`，0～1。
- peer_n：参照游戏数，不能当成玩家数；至少5款才计算上述统计。

三阶段使用同一参照名单，但分别求中位数；三中位数不能相乘，三阶段差不能相加。箱体四分位范围描述游戏间分散程度，不是置信区间；本专题不以显著性或玩家数虚构误差条。

主参照中91款高于、90款低于各自参照。条件对照只比较两套条件都有效的同一批目标：加入相近口碑后165款中161款方向一致；加入相近时长后46款中42款方向一致。方向一致不代表因果稳健或统计显著，参照名单和中位数依然可能变化。

## 命令：从result/LYX目录运行

```powershell
# 默认全183款计算，图19显示181款有效目标，图20/21展示自动挑选的最多5个案例。
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py benchmark

# AppID、已有英文名、已有中文名可混用；选择1～5款，参照始终固定。
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py benchmark --games "Hollow Knight" "艾尔登法环" 379720 397950 861650

# 仅AppID或仅名称，三种选择参数互斥。
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py benchmark --appids 1245620 367520
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py benchmark --game-names "Emily is Away" "Sanfu"

# 已运行默认benchmark后，只读列出198款名称、任务6状态与参照数，不出图。
uv --cache-dir analysis/T2Sum/runtime/uv-cache run --frozen --no-sync python -X utf8 -B analysis/T2Sum/run.py benchmark --list-games
```

默认写入output/benchmark，19～21图写入T2Sum/figures。手动选择独立存入output/benchmark_selections/<有序AppID摘要>/及其figures，不覆盖默认图或任务5结果；相同选择复跑会更新自己的结果。

名称匹配复用T1的规范化、完整名和唯一简称；歧义、重复、超过5款或不在原198款范围均报错。上面的五款示例覆盖：Hollow Knight和艾尔登法环可定位；DOOM只有两个节点；Clustertruck和Session参照不足。所有选择都保留说明，图19背景仍为181款。

绘图命令会重算固定范围并保存结果。`--list-games` 和下方查询读取已有默认结果，不重算参照。需要匹配的 T1 底表、默认口碑结果与 WWH 名称目录。

## 读图与自动案例

| 图 | 怎么看 | 可以判断什么 |
|---|---|---|
| 19_peer_benchmark | x是参照中位数，y是实际全程比；上方高于参照，颜色是差值，选择加描边 | 绝对位置与相对同类位置是否一致；不表示模型预测准确度 |
| 20_peer_stage_gaps | 前、后、全程各减自身对应参照中位数 | 相对差距主要表现在哪一段，不能归因于具体设计 |
| 21_peer_cases | 蓝点/箱体是其他游戏，黑菱形是目标，右侧列最近参照及节点提示 | 目标高于大多数参照，还是参照内部本来就很分散 |

自动案例要求主参照≥10、全程差绝对值≥10个百分点、Jaccard0.4/0.5/0.6均有效且方向一致；最多3个正向、2个负向，按差绝对值/参照数/AppID排序。已记录6个具体节点疑点的目标不自动推荐，但仍参与计算和其他目标的参照，其数量单列。未列疑点不代表通过人工审核。

当前自动核查案例：The Walking Dead: The Final Season、Emily is Away、Sanfu、Pony Island、STEINS;GATE。它们的三节点原文在报告中逐项列出。Pony Island末节点是全部秘密要求，STEINS;GATE中位描述缺失，Final Season末节点仅标Act Three；这些都提示“自动突出案例”不能直接称为更好/更差的普通通关设计。所有原标签和数据库保持不变。

## 输出与复现

| 文件 | 含义 |
|---|---|
| peer_benchmark.csv | 全183款主参照、原值、三阶段参照统计/差值、语义提示 |
| peer_conditions.csv | 5种条件×183款＝915行，缺失与不足均保留 |
| peer_membership.csv | 逐目标/条件的完整有向参照名单、相似度和背景/推进值 |
| peer_coverage.csv | 5种条件的范围、有效数、参照数量 |
| benchmark_sensitivity.csv | 同一目标的条件变化、方向与缺失状态 |
| matched_sensitivity.csv | 共同有效目标交集的汇总，避免换样本比较 |
| benchmark_cases.csv | 固定规则挑选的5个自动核查案例 |
| semantic_caveats.csv | 183 款游戏在结果生成时记录的语义疑点和审核状态 |
| data.json | 183款、915条件结果、全参照关系、198款名称目录、自动及当前选择 |
| manifest.json / report.md | 来源、规则、代码/数据指纹、先前产物保护及完整读图解释 |

正式 CSV、JSON、报告和清单随 [output/benchmark](output/benchmark) 保存。各条件的统计和成员关系必须使用同一版本、同一条件。

## 输入兼容性与只读查询

[read_prepared](benchmark.py) 检查已有结果及其上游来源。若任务 5 清单指纹变化，会核对当前口碑产物哈希，并逐款比较评价数、结局、主类型、HLTB 主线耗时、节点覆盖和阶段比，同时检查数据版本、指标与样本 CSV 指纹。实际用到的输入改变时，须先重新计算参照。

10 月 20 日补充的媒体分和 RAWG 评分未改变上述输入，图 19～21 沿用原结果。已有完整默认结果时，可直接从 `result/LYX` 调用下列查询。

```python
import sys
from pathlib import Path
sys.path.insert(0, str(Path("analysis/T2Sum").resolve()))
from benchmark import query_benchmark
payload = query_benchmark(["Hollow Knight", "艾尔登法环", "379720", "397950", "861650"])
```

`query_benchmark` 返回主条件背景（181 款）、目录（198 款）、条件覆盖、敏感性对照和所选游戏的参照明细。它不接受 `config` 参数，也不会重新计算或写入数据。

[网页适配器](../../WEB/data_adapter.py)另从[五条件结果](output/benchmark/peer_conditions.csv)和[参照成员](output/benchmark/peer_membership.csv)整理展示数据。切换条件会改变对应背景和成员，改选游戏只改变高亮与明细。

`peer_status` 区分可比较（`available`）、参照不足（`insufficient_peers`）和仅两节点（`outside_three_point_cohort`）。长度条件还可能缺少目标耗时（`missing_target_length`）。缺失保留原因，不补零。页面操作见[网页说明](../../WEB/README.md)。
