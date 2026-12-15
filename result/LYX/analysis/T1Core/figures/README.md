# 主线指标、玩法、过程与时长 · 图 01～15

每组提供 PNG 和可缩放的 SVG。先看图下方的样本和分组，再比较数值。口碑与同类参照见[图 16～21](../../T2Sum/figures/README.md)。

| 序号 | 图与PNG预览 | SVG | 含义 |
|---|---|---|---|
| 01 | [game_stages](01_game_stages.png) | [SVG](01_game_stages.svg) | 五款示例的首中末覆盖、前后及全程推进比 |
| 02 | [type_coverage](02_type_coverage.png) | [SVG](02_type_coverage.svg) | 主类型分组：首、中、末主线节点覆盖 |
| 03 | [type_progress](03_type_progress.png) | [SVG](03_type_progress.svg) | 主类型分组：前段、后段与全程主线推进比 |
| 04 | [type_distribution](04_type_distribution.png) | [SVG](04_type_distribution.svg) | 主类型分组：全程推进比的游戏分布与中位数区间 |
| 05 | [tag_coverage](05_tag_coverage.png) | [SVG](05_tag_coverage.svg) | 完整多标签分组：首、中、末主线节点覆盖 |
| 06 | [tag_progress](06_tag_progress.png) | [SVG](06_tag_progress.svg) | 完整多标签分组：前段、后段与全程主线推进比 |
| 07 | [stage_cases](07_stage_cases.png) | [SVG](07_stage_cases.svg) | 全程相近而前后段不同的三组游戏案例 |
| 08 | [story_curves](08_story_curves.png) | [SVG](08_story_curves.svg) | 同主类型、全程相近案例的完整节点覆盖曲线 |
| 09 | [adjacent_progress](09_adjacent_progress.png) | [SVG](09_adjacent_progress.svg) | 对应六款游戏的逐相邻区间推进比与最大相对差距 |
| 10 | [time_comparison](10_time_comparison.png) | [SVG](10_time_comparison.svg) | 同69款的HLTB主线参考耗时与RAWG平均游玩时长对照 |
| 11 | [length_progress](11_length_progress.png) | [SVG](11_length_progress.svg) | 主线参考耗时与三个阶段推进比 |
| 12 | [playtime_progress](12_playtime_progress.png) | [SVG](12_playtime_progress.svg) | 平均游玩时长与三个阶段推进比 |
| 13 | [time_ratio](13_time_ratio.png) | [SVG](13_time_ratio.svg) | 两类时长之比与全程推进及探索性案例 |
| 14 | [extra_time_ratio](14_extra_time_ratio.png) | [SVG](14_extra_time_ratio.svg) | 平均游玩时长除以主线＋额外内容参考耗时，纵轴为全程推进比 |
| 15 | [completionist_time_ratio](15_completionist_time_ratio.png) | [SVG](15_completionist_time_ratio.svg) | 平均游玩时长除以全收集参考耗时，纵轴为全程推进比 |

## 如何读图

- **01～07** 先看图 01 的覆盖和推进，再看图 02～04 的互斥主类型、图 05～06 的重叠标签和图 07 的阶段案例。主分析限 183 款，198 款的有效字段另作补充。
- **08～09** 从 198 款的 1,741 个节点得到 1,543 个相邻区间。在至少 6 个节点的 133 款中，63 对候选选出 3 对不重复案例。图 08 横轴为相对节点位置，纵轴以首覆盖归一。图 09 每柱对应一段真实相邻区间。
- **10～13** 固定 69 款。图 10 斜线表示平均游玩时长与主线参考耗时相等。图 13 竖线表示两者之比为 1，横线为全程比中位数。
- **14～15** 保留图 13 的样本和纵轴，分母改为主线＋额外内容、全收集耗时。比值至少为 1 的分别有 5 款、2 款。图 15 有一个空象限。全收集耗时不能等同于 Steam 全成就耗时。

## 出图入口

[运行说明](../README.md)列出 `compare`（01）、`types`（02～07）、`trajectory`（08～09）和 `duration`（10～13）。图 14～15 由 [analyze_duration_references.py](../analyze_duration_references.py) 生成，见[补充报告](../output/duration_references/report.md)。

`--output` 可将图片隔离到指定目录的 `figures/` 下。图 01 重复相同选择会覆盖对应图，其余选择按摘要和视图命名。图 08～09 支持[自选分组](trajectory_comparisons/README.md)，每组 1～5 款，默认 2 款。
