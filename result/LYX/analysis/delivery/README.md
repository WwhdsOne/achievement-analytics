# 分析结果交接与历史核验

## 当前交付用哪些文件

| 用途 | 交付内容 |
|---|---|
| 浏览交互 | [共享看板](https://www.soyorinlove.cn/#research/retention)或 [WEB/index.html](../../WEB/index.html)。单页已内嵌交互数据 |
| 保留原图、报告和来源链接 | 按 [看板交接说明](../../docs/DASHBOARD_HANDOFF.md) 保留 60 个文件的相对路径。包括 1 个入口、3 份文档、21 张 PNG 和 35 份来源 |
| 核对统计和代码 | [T1Core 结果](../T1Core/output)、[T2Sum 结果](../T2Sum/output)、两份补充表及[分析说明](../README.md)。正式结果中的 CSV、JSON 和清单随代码保存 |
| 从头复算 | 另备匹配的两份只读 SQLite、[T0 基线](../T0Pre/README.md)及项目环境。源表摘录无法替代原库 |

时长和口碑分别使用 2026 年 10 月 20 日确认的[时长补充](../T1Core/inputs/manual_duration_supplements.csv)和[评分补充](../T2Sum/inputs/manual_rating_supplements.csv)。当前结果为 **69 款时长、142 款三评分**。本目录的 `package/` 保留较早版本，不能用它更新当前看板。

## 五个专题的交接重点

任务 1 以 `T1Core/output/` 下的 `cohort.csv`、`game_metrics.csv`、`checkpoints.csv` 和来源清单为基础，图 01 对比 1～5 款游戏的节点覆盖与阶段比。下表文件省略扩展名。

| 专题 | 明细/来源表 | 总结表 | 交互与解释 |
|---|---|---|---|
| 类型与阶段，02～07 | game_metrics、cohort、game_membership | group_summary、sensitivity_summary、case_pairs | 总体图固定183完整三节点；198为另列补充；主类型与多标签不能混算或把各标签游戏数相加 |
| 完整过程，08～09 | checkpoints、adjacent_nodes | game_profiles、case_candidates | 可以按名称/AppID选游戏；按组切分；节点相对位置不是实际时间 |
| 时长，10～15 | duration_eligibility、duration_cohort、reference_cohort | time_correlations、reference_correlations、duration_groups等 | 背景固定69款，高亮所选游戏；不合格选择展示缺失原因，不能补零或改变整体统计 |
| 口碑，16～18 | reputation_eligibility、reputation_cohort、rating_common | reputation_correlations、reputation_quadrants、score_summary及探索表 | 16/17用183款，18固定共同142款；1～5款选择只高亮；综合秩是探索指标，不是质量排名 |
| 同类参照，19～21 | peer_conditions、peer_membership、semantic_caveats | peer_benchmark、peer_coverage、matched_sensitivity等 | 183目标中181满足主口径；不足5个参照显示不足，不计算假零差；全背景保持固定 |

CSV 比例通常为 0～1，`*_pp` 已是百分点，空值表示缺失。读取 JSON 保留 `null` 和布尔值。数据适配与网页核验见 [WEB 说明](../../WEB/README.md)。

## 2026 年 10 月 17 日的历史交接包

[审查记录](AUDIT.md)对应历史包的 65 款时长样本和 140 款共同评分样本。包中有 123 个文件，含一份列出其余 122 个文件指纹的总清单。原分析清单保留当时的代码和路径信息。

| 入口 | 用途 |
|---|---|
| `package/analysis_summary.csv` | 六项任务的输入、明细、汇总、样本数、图号、解释边界总表 |
| `package/source_tables.csv` | 9份源表摘录的字段、行数、范围、路径、SHA256 |
| `package/result_tables.csv` | 109份已有产物的路径、用途、行数、体量、SHA256，其中49张结果CSV、42个PNG/SVG、7份来源manifest、11份上下文文件 |
| `package/delivery_manifest.json` | 整包内容哈希、源数据库版本与指纹、当次审查计数 |
| `package/game_catalog.csv` | 198款可选游戏，含appid/name_en/name_zh；中文缺失保持空值 |
| `package/T1Core/`、`package/T2Sum/` | 保持原相对路径的默认结果、报告和01～21图，不包含重复的自选示例 |
| `package/sources/` | 仅198款相关源记录；LYX表为其中161款AppID交集，未匹配37款不补行 |

## 核验范围

保留 `analysis/delivery/package/` 结构时，在 `result/LYX` 下可只读检查历史包。

```powershell
uv run --frozen --no-sync python -X utf8 -B analysis/delivery/audit_delivery.py verify-package
```

[审计程序](audit_delivery.py) 的 `verify-package` 检查文件是否缺失、多出或内容改变，不需要 SQLite。通过后只能说明该包与其自带清单一致。

- `verify` 还与 `runtime/before.json` 对照，检查受保护的数据库、结果、图片和依赖文件。历史基准只适用于当时版本。
- `snapshot` 创建保护清单，`build` 读取两份数据库、复核已有统计并生成新包。两者都会写入交接目录，已有同名快照或包时拒绝覆盖。
- 当前网页及其来源应使用 [WEB/verify.py](../../WEB/verify.py) 单独检查。该检查与统计复算、历史包校验各有范围。
