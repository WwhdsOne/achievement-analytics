# 数据来源与数据库说明

正式分析以王文海（WWH）提供的主线快照为准。刘宇翔（LYX）的个人库保留前期成就分类成果，并为正式分析提供 HowLongToBeat（HLTB）参考耗时。**两库各有 1,000 款游戏，入选名单不同。** 比较游戏时按 AppID 关联，分别保留每个字段的来源。

[WWH 快照](#wwh-冻结快照) · [LYX 个人库](#lyx-个人数据库) · [两库关联](#两库如何关联) · [人工补充](#人工补充与样本范围) · [只读核验](#数据版本与只读核验)

## 数据来源总览

| 对照项 | WWH 冻结快照 | LYX 个人数据库 |
|---|---|---|
| 相对 `result/LYX` 的路径 | `NewDB/wwh5.sqlite3` | `database/achievements.sqlite` |
| 选取依据 | 2026 年前发售，按 SteamSpy 正负评价总数排序 | 按 Steam 商店评价数排序，导入时未额外限制年份 |
| 成就身份 | `appid` 与 `local_id` | `appid` 与 `api_name` |
| 分类与顺序 | 成就主类别、剧情阶段、`checkpoints` 数组和玩法标签 | DeepSeek 八类多标签、处理状态和旧排序 |
| 正式分析用途 | 确定主线、玩法、评价、[RAWG](https://rawg.io/) 时长和评分 | 提供三类 HLTB 参考耗时，核对名称及 RAWG 时长副本 |
| SQLite 结构 | 8 张必需表，`user_version=0` | 6 张表，`user_version=4` |

## WWH 冻结快照

2026 年 10 月 13 日的快照限定 `steam_appdetails.type='game' AND release_date<'2026-01-01'`。SteamSpy 正负评价数均须非空且非负，按 `positive+negative` 降序、`appid` 升序取前 1,000 款。`metadata` 保存原 SQL、只读 `REPEATABLE READ` 事务信息及导出时间。各来源采集时间另存。

### 表与连接字段

| 表 | 行数 | 字段/连接 | 分析用途 |
|---|---:|---|---|
| metadata | 12 | key TEXT主键、value TEXT(JSON) | 数据版本、SQL、范围、输入指纹、active_annotation |
| games | 1000 | appid INTEGER主键、frame_rank INTEGER、review_count INTEGER、blocked_reason TEXT、payload TEXT(JSON) | 游戏与源数据快照、名称、评价、RAWG |
| achievements | 72616 | appid INTEGER、local_id TEXT、display_name TEXT、description TEXT、percent REAL | appid/local_id连接成就。percent为0～100 |
| achievement_labels | 69834 | appid、local_id、call_id INTEGER、payload TEXT(JSON) | 单成就分类，call_id→model_calls.id |
| game_labels | 988 | appid、call_id、payload TEXT(JSON) | 玩法/主题/表现/玩家模式等多维标签 |
| story_labels | 982 | appid、call_id、payload TEXT(JSON) | 剧情节点数组与统一结局判断 |
| model_calls | 3317 | id INTEGER主键、appid、kind、model、prompt_version、input_hash、request_messages、response_body、usage、status、attempt、error、started_at、finished_at | 标签关联与成功状态核验，原请求/响应审计。不是网页展示必需内容 |
| analysis_runs | 14 | id INTEGER、analyzed_at TEXT、metadata TEXT、metrics TEXT | 原有历史分析留痕。当前LYX另存CSV/JSON与manifest |

### 分析读取的 JSON 字段

原表的 `payload` 保存 JSON。读取时分别校验数字、布尔值和空值。主线顺序取自剧情数组，玩法分组取自游戏标签。

| 路径 | 含义 | 用到的分析 |
|---|---|---|
| games.payload.name_en/name_zh | 已有中英文名。中文缺失不造译名 | 全部，名称查询目录 |
| games.payload.achievements | local_id、原文和percent的源快照 | T0及任务1逐项核对独立achievements表 |
| games.payload.positive/negative/review_count | SteamSpy评价计数。好评率=positive/(positive+negative) | 任务5，任务6好评相近条件 |
| games.payload.rawg.playtime | [RAWG](https://rawg.io/) 平均游玩时长，单位为小时 | 任务 4，与 LYX 副本核对 |
| games.payload.rawg.metacritic/rating/ratings_count | 媒体 0～100 分、用户 0～5 分、RAWG 评分人数 | 任务 5，RAWG 零分不参与相关 |
| games.payload.tags | 原始多源标签 | 游戏标签来源追溯。不替换gameplay闭集 |
| games.payload.steamspy_fetched_at/rawg.fetched_at/source_success_times | 源抓取时间 | 核对各平台的实际采集时间 |
| achievement_labels.payload.primary_category | main/side/collection/challenge/other/uncertain | T0分类与候选判定。同时核对调用success |
| achievement_labels.payload.scope/requires_multiplayer | base/dlc/uncertain及多人要求（true/false/null） | 与主类别分开记录 |
| game_labels.payload.gameplay | 玩法数组，第一项为主类型，其余同属有效多标签 | 任务2分组、任务6Jaccard匹配 |
| game_labels.payload.theme/presentation/player_mode | 自由文本维度 | 任务5探索共性，保留原英文标签与不确定性 |
| story_labels.payload.checkpoints | 剧情节点数组，元素id/stage/route/confidence/requires_start | 任务1和3主线节点身份与顺序 |
| story_labels.payload.unified_ending/confidence | 结局结构及故事级置信度 | T0筛选、后续结局代理及分组边界 |

### 主线序列

[T0Pre](../analysis/T0Pre/README.md) 复现 `highest` 基线。982 款有剧情标签的游戏经路线、置信度和曲线质量筛选后，198 款有可用曲线。保留共同路线的有效节点及原数组下标，从多个结局中取解锁率最高的一项，同率取原数组中最早的一项。

[候选节点](../analysis/T1Core/output/checkpoints.csv)共 1,824 行，选入序列的节点有 1,741 个，形成 1,543 个相邻区间。数组下标从 0 开始，展示序号从 1 开始。多结局、缺少唯一首位起点、缺描述和特定模式限制等标记随结果保留。选点和计算方法见[主线指标](ANALYSIS.md#三任务-1把主线推进拆成可解释指标)。

## LYX 个人数据库

2026 年 10 月 14 日从 `store_search_games` 排除评价数为空的记录，按 `review_count DESC, appid ASC` 取前 1,000 款，评价数范围为 7,326～634,194。导入时未额外要求发售年份、类型、成就数或 RAWG 覆盖。详见 [AppID 清单](../database/data/top1000_appids.json)与[筛选记录](../database/data/top1000_selection.json)。

导入分 20 批，每批 50 款，分别使用只读 `REPEATABLE READ` 事务。不同批次和数据源的时间可能不同。源表包括 games、steam_appdetails、store_search_games、rawg_games 和 achievements。布尔值转为 0/1，日期转为文本，完成率保留两位小数，缺失不补零。

### 分类覆盖核验

2026 年 10 月 17 日共核验到 51,872 条标签。其中 DeepSeek 生成 51,854 条，覆盖 803 款游戏的 48,390 项成就，另有 18 条受保护的历史规则标签。一项成就可有多个标签。上述计数只说明处理范围，不能衡量分类准确率。 具体校验、置信度门槛和写入保护见 [DeepSeek 分类说明](DEEPSEEK_CLASSIFICATION.md)。

| 表 | 行数 | 主键 |
|---|---:|---|
| games | 1000 | appid |
| games_details | 1000 | appid，外键games |
| games_rate | 1000 | appid，外键games |
| games_time | 1000 | appid，外键games |
| achievements | 71465 | appid/api_name。另有appid/position唯一约束 |
| achievement_types | 51872 | appid/api_name/type，外键achievements |

### 字段与来源

数据库定义见 `database/schema.sql`，包括字段约束、外键、名称同步和 unknown 互斥触发器。[数据库访问程序](../process/local_database.py)按现有结构校验，NULL 保留为空。

| 表 | 字段与类型 | 来源与用途 |
|---|---|---|
| games | appid INTEGER，name_en TEXT NOT NULL，name_zh TEXT | 远端games，AppID主连接键，中文名允许缺失 |
| games_details | appid INTEGER，is_free INTEGER，price_cents INTEGER，release_date TEXT，valve_genres TEXT | steam_appdetails，布尔0/1、日期YYYY-MM-DD、价格分。价格保留历史数据，当前分析不用 |
| games_rate | appid INTEGER，review_label TEXT，review_percent INTEGER，review_count INTEGER，metacritic INTEGER，rating NUMERIC(3,2) | store_search_games前3项评价信息 + rawg_games媒体/用户评分。当前评分专题改读WWH源，不混用此表 |
| games_time | appid INTEGER，playtime INTEGER，main_hours REAL，extra_hours REAL，completionist_hours REAL，guide_difficulty REAL | RAWG小时、HLTB三类小时、game_difficulty.hard_ratio |
| achievements | appid INTEGER，position INTEGER，api_name TEXT，display_name TEXT，description TEXT，percent NUMERIC(5,2)，status TEXT，mainline_index INTEGER | 远端原文/完成率 + 本地分类处理状态/旧排序，percent为0～100，position从1开始 |
| achievement_types | appid INTEGER，api_name TEXT，display_name TEXT，type TEXT，method TEXT，confidence REAL | 本地多标签结果，每个成就可多行，不在achievements重复保存标签 |

- `valve_genres` 来自 PostgreSQL 的 `TEXT[]`，以 CSV 转义规则和竖线分隔。NULL 表示缺失，空文本表示空数组。含竖线、引号或换行的值由 [decode_genres](../process/local_database.py) 解析。
- `api_name` 用于库内关联。正式图表显示 `display_name`，触发器同步成就表与分类表中的名称。
- `method` 支持 `deepseek/jev/rule/manual`，分类程序只写 `deepseek`。`status` 可取 `pending/suggested/uncertain/approved`，自动分类通过后标为 `suggested`，未知类标为 `uncertain`。`mainline_index` 保留旧人工顺序，DeepSeek 不填写此列。

### 时长与难度字段

| 字段 | 含义 | 个人库 1,000 款中的覆盖情况 |
|---|---|---|
| playtime | 按项目约定使用 [RAWG](https://rawg.io/) 平均游玩时长，单位为小时 | 正值 938，零值 37，NULL 25。只用正值计算时长比 |
| main_hours | HLTB主线参考耗时，小时 | 非NULL347。0值17，正值330 |
| extra_hours | HLTB 主线＋额外内容参考耗时，小时 | 非NULL347。0值24，正值323 |
| completionist_hours | HLTB全收集参考耗时，小时 | 非NULL347。0值26，正值321 |
| guide_difficulty | 远端视图game_difficulty.hard_ratio，0～1 | 非NULL996，NULL4。Decimal ROUND_HALF_UP保留两位小数 |

2026 年 10 月 15 日按 AppID 从 `hltb_games` 导入三类参考耗时，每列各有 653 款为 NULL。未匹配和零值分开保存，计算时长比只用正值。早期曾核对 Gamer Guides，结构版本 4 已移除 `guide_time_hours_min/max`。分类程序不重新采集这些数据。

`guide_difficulty` 保存 `hard_ratio`，即解锁率低于 10% 的成就占比。该指标与成就覆盖同源，五个专题均未将它作为独立难度变量。

## 两库如何关联

1. **按游戏匹配。** WWH 的 198 款游戏中有 161 款能按 AppID 对应到个人库，另 37 款超出个人库的覆盖范围。未匹配不能证明 HLTB 网站没有该游戏。核对名称和 RAWG 副本时保留原值，不按相似名称猜测版本。
2. **分类和顺序分别保留。** 两套成就标识符仅在各自库内使用。WWH 分开记录主类别、DLC 范围和多人要求，LYX 采用八类多标签。正式分析沿用 WWH 分类、剧情顺序及 `gameplay`，没有把两套分类合并，也没有用 Steam 官方类型替换玩法标签。
3. **保留历史匹配例外。** 个人库迁移时按成就身份保护既有分类、状态及排序。两款 FF7 游戏存在原文或映射差异，当时保留了 124 项成就和 127 条分类。FF7 重制版曾被 RAWG 误配为原版，相关时长和评分未纳入。其他游戏有值也不能推定版本均已人工核验。

## 人工补充与样本范围

198 款中有 183 款首、中、末节点完整，15 款只有首末节点。下表各专题分别从 183 款中筛选。两份人工补充表于 **2026 年 10 月 20 日** 确认，按字段叠加，未写回任一数据库。确认日不能代替原平台采集时间。

| 专题 | 快照中的范围 | 分析使用的范围 |
|---|---|---|
| 任务 4 时长 | 68 款有正值主线耗时，其中 65 款的 RAWG 时长也为正 | [补入 10 个值](../analysis/T1Core/inputs/manual_duration_supplements.csv)，三款各补三类 HLTB 耗时，《战神》补 RAWG 15 小时。71 款有正值主线耗时，69 款可比较三种时长比 |
| 任务 5 口碑 | Steam 有效 183 款，三评分交集 140 款 | [补充两款评分](../analysis/T2Sum/inputs/manual_rating_supplements.csv)后，三评分交集为 142 款。Steam 总体仍为 183 款，长度配对仍从原 68 款筛选 |
| 任务 6 同类参照 | 主条件不要求时长，长度条件沿用原 68 款 | 每个目标至少有 5 款参照才报告统计。主条件下 181 款有效，增加长度限制后 46 款有效 |

## 数据版本与只读核验

| 核验对象 | 版本或 SHA-256 |
|---|---|
| WWH 数据版本 | `wwh5-2026-10-13T10:26:09.722887+00:00` |
| WWH 输入 | `17a0c8e213e73d38ebf20939d5a26413dd49b858d3b315b4c6afa12722d0ebb0` |
| WWH 数据库文件 | `4c6ad6553b408efbecdd209c669f7ef9250da0f38c4f60e0e631660aaa35fae9` |
| LYX 数据库文件 | `9690c8ca6bf9e727760992a99f57fca595d3561e15f5ff5e7f4abd846bfe2585` |
| 198 款 AppID 有序清单 | `26b6a452b72e9466bced793868e7af8bd01c15980cf9bb4e27ab0799316f477b` |

10 月 17 日两库的完整性和外键检查均通过。使用 PyCharm 时，在 Database → New Data Source → SQLite 中选择对应文件并启用只读。[基线连接程序](../analysis/T0Pre/wwh_replay/storage.py)使用 `mode=ro`、`query_only` 和一致读事务，核对八张必需表。个人库分析连接同样使用只读 URI 和 `PRAGMA query_only=ON`。

以下查询验证版本、完整性和外键。最后两条仅适用于 LYX 个人库，用于统计标签覆盖和核对展示名。

```sql
PRAGMA user_version;
PRAGMA integrity_check;
PRAGMA foreign_key_check;

-- 仅在 LYX 个人库执行
SELECT method,COUNT(*) AS labels,COUNT(DISTINCT appid) AS games
FROM achievement_types GROUP BY method;
SELECT COUNT(*) AS mismatched_names
FROM achievement_types t JOIN achievements a USING(appid,api_name)
WHERE t.display_name IS NOT a.display_name;
```

10 月 17 日已移除一次性导入和迁移程序。`database/backups` 中的早期备份可能采用旧结构，继续写入分类也会改变文件指纹。[复算](../analysis/README.md)前应核对所用版本。浏览或[重建网页](../WEB/README.md)均无需读取 SQLite。有关历史版本的变更见[实验记录](experiments.md)。
