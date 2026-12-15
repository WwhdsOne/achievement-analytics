# DeepSeek 成就语义分类

我将同一款游戏的全部成就一起交给模型，利用名称、描述和共同背景识别主线、支线等目标。一个成就可以同时满足多个条件，例如主线结局也可能附带难度挑战。

程序读取 [LYX 个人库](DATA_SOURCES.md#lyx-个人数据库)，逐款校验并保存结果。2026 年 10 月 17 日记录的[分类覆盖量](DATA_SOURCES.md#分类覆盖核验)反映已处理范围。模型自报置信度和原文引用都不能直接衡量语义准确率。

[正式分析](ANALYSIS.md#一研究设计与分工)沿用 [WWH 快照](DATA_SOURCES.md#wwh-冻结快照)的分类与剧情顺序，复算或浏览网页无需调用 DeepSeek。

## 五个程序模块

| 文件 | 职责 |
|---|---|
| [DataAgent.py](../process/DataAgent.py) | 游戏选择、整款预检、客户端、缓存、预算、分类校验、协调CSV与SQLite |
| [game_intro.py](../process/game_intro.py) | 独立游戏背景摘要prompt、校验与缓存调用 |
| [deepseek_transport.py](../process/deepseek_transport.py) | 可取消HTTP、总时限、接收状态与部分响应；业务仍逐款串行 |
| [local_database.py](../process/local_database.py) | 只连接现有本地库、校验schema4、读取genres、筛选和原子写入 |
| [datacache.py](../process/datacache.py) | 每轮CSV与全量累计CSV、去重锁、原子替换、低分failure_data派生 |

分类提示词 `CLASSIFICATION_PROMPT` 使用 `lyx-deepseek-whole-game-v7`，简介提示词 `GAME_INTRO_PROMPT` 使用 `lyx-game-intro-v2`。缓存按当前请求匹配并重新校验，旧版提示词回放入口已移除。

## 从整款输入到逐标签写入

1. **读取游戏。** `selected_appids` 或 `resolve_game_name` 确定游戏，`load_games` 读取名称、官方类型和成就原文，区分待处理、已分类与受保护的记录。
2. **离线预检。** `game_plan` 检查整款输入、输出预算和缓存。无成就、已完成或超出预算的游戏跳过，不自动拆分成就列表。
3. **生成简介。** `get_intro` 优先读取当前版本的合格缓存，缺失时仅发送游戏名称、别名和官方类型。简介与分类来自同一模型，简介只提供背景。
4. **整款分类。** `classification_messages` 组合规则、`game_context` 和 `achievement_batch`，用临时短 ID 关联成就原文。部分成就已分类时仍保留完整上下文，不发送已有答案、解锁率、时长、价格、好评率或排名。
5. **校验响应。** `DeepSeekClient` 先保存请求记录，再检查 JSON 结构、成就身份、标签和逐字证据。简介与分类分别缓存，共享请求预算。任一成就校验失败时，整款输出不写库，记录失败后继续处理下一款。
6. **提交结果。** `classification_rows` 将短 ID 映射回原始身份，合规候选先存入报告和累计 CSV。`store_classifications` 再检查原文和身份，按游戏提交事务。默认仅保存单项 `confidence >= 0.6` 的标签，较低分候选保留在 CSV 和 JSON 中。提交后更新逐标签写入结果和低分表。

同一成就的多个标签可分别通过或未达到分数门槛。响应格式或证据校验失败则影响整款，不能用 `unknown` 代替失败。

## 八类标签与输出校验

| 类别 | 语义边界 |
|---|---|
| mainline | 主线推进或结局；不能仅凭该标签证明必经性或排序 |
| side | 可选支线任务或剧情 |
| collection | 收集、探索或集合完成 |
| challenge | 明确特殊难度、技术、成绩或限制条件；普通等级/数值成长通常不算 |
| multiplayer | 该成就条件必须多人、在线或合作；游戏支持多人不代表全成就都需要 |
| dlc | 条件依赖扩展内容 |
| other | 含义明确但不属于上述类别，包括普通操作、成长、全成就汇总 |
| unknown | 证据不足；必须独占，不能与明确类别并存 |

每项必须有 `id`、`types`、`evidence`、`reason`、`uncertainty` 和 `knowledge_used` 六个字段。每个输入短 ID 恰好出现一次。`types` 非空且类别不重复，允许 `mainline + challenge` 或 `collection + dlc` 等组合。每个标签的 `confidence` 须为 0～1 的有限数。

- **证据**　`evidence` 包含 1～2 段连续原文，每段 1～499 字符。仅从该成就的名称或描述逐字引用，保留大小写，仅将不换行空格（NBSP）与普通空格视作等价。描述为空可引用名称，原文不足以判断时标为 `unknown`。
- **判定理由**　`reason` 为非空中文理由，最多 40 字符。`uncertainty` 最多 40 字符。若 `knowledge_used=true`，必须说明待核验事项。
- **简介**　`recognized=true` 时 `summary` 为 40～80 字符，目标 55～65 字符。无法识别作品或版本时返回 `recognized=false`，摘要留空并说明原因。`uncertainty` 最多 80 字符。简介标为 `model_generated`，不能充当成就证据。

## 命令和参数

先在仓库根目录执行 `git pull origin main`，再进入 `result/LYX`。下面的 `plan` 示例只做离线预检。

```powershell
uv --cache-dir analysis/delivery/runtime/uv-cache run --frozen --no-sync python -X utf8 -B process/DataAgent.py plan --game-name "FINAL FANTASY VII REBIRTH"
```

| 子命令 | 行为 |
|---|---|
| plan，或不写子命令 | 离线读取输入/当前版本缓存并打印预检；无API调用、无库/CSV写入、无新运行目录 |
| classify | 实际分类、按门槛写本地SQLite，创建运行报告与写前备份；可能发生付费请求 |
| check-connection | 极小JSON响应检查，最多1次新请求，可命中本地缓存；不分类成就、不写库 |

四种游戏选择方式互斥，不指定则按database/data/top1000_appids.json冻结顺序；仅有游戏原始记录不等于已分类。

| 参数示例 | 含义 |
|---|---|
| --game-name "FINAL FANTASY VII REBIRTH" | 唯一的已有完整中文或英文名称；不一次传多名字；规范化后歧义则给候选，不猜选 |
| --appids 1462040 2909400 | 一个或多个正整数AppID，不重复 |
| --appids-file database/data/top1000_appids.json | LYX内JSON正整数数组，非空且唯一 |
| --all-games | 本地games全部游戏，AppID升序；与冻结清单处理顺序可能不同 |

| 运行参数 | 默认 | 说明 |
|---|---|---|
| --max-requests | 2 | 本轮真实API尝试总次数，简介/分类/重试都算，缓存不算；0禁止新请求，不等于无限 |
| --reclassify | 关闭 | 允许更新机器结果；仍保护人工/批准/非空mainline_index；仍优先缓存，不是强制重新请求 |
| --min-confidence | 0.6 | 逐标签>=，等于0.6可入库；自报分数不是准确率 |
| --max-output-tokens，别名--max-tokens | 65536 | 上限32～384000；分类实际请求上限按1024+160×完整成就数估计，超限跳过 |
| --max-input-chars | 300000 | 正数，字符预算不是token或费用 |
| --timeout-seconds | 300 | HTTP读超时；连接超时仍15秒 |
| --intro-total-timeout-seconds | 90 | 简介完整请求总时限，包含重试与退避 |
| --classification-total-timeout-seconds | 300 | 整款分类完整请求总时限，包含重试与退避，保活空行不续期 |
| --database | database/achievements.sqlite | 已存在的LYX内schema4库，拼错不创建空库，不自动DDL |
| --runtime | process/runtime/deepseek | 新请求缓存、报告、备份和锁；实际运行时创建，可指定LYX内其他目录 |
| --datacache | process/datacache.csv | 累计22列CSV，同目录派生failure_data.csv |

路径默认按程序位置确定；显式相对路径按终端当前目录。简介单独max_tokens=512，连接检查32。默认不按成就数分批，没有--batch-size或--sample-size。

以下示例会进入分类写入流程，可能产生付费请求。

```powershell
uv run --frozen --no-sync python -X utf8 -B process/DataAgent.py classify --game-name "FINAL FANTASY VII REBIRTH" --max-requests 2
uv run --frozen --no-sync python -X utf8 -B process/DataAgent.py classify --max-requests 100
```

一款游戏通常需要简介和分类两次请求，重试也计入预算。`--max-requests 0` 只允许复用合格响应，累计 CSV 不能代替缓存。

## 已有结果保护与 SQLite 写入

人工记录、`approved` 和已有 `mainline_index` 的成就受保护。整款仍有缺项时会读取全部原文作为上下文，默认跳过已有 DeepSeek 结果。只有 `--reclassify` 可替换机器标签，相同结果不重复写入。写入前核对 AppID、成就身份和原文，有冲突则不覆盖。

每款以BEGIN IMMEDIATE事务处理，异常回滚该款，前面已提交的游戏不回滚。原始名称、描述、percent和剧情排序不被分类覆盖；achievement_types含display_name。自动标签为suggested，unknown为uncertain，不自动approved。通过标签数、写入成就数、already_classified/unchanged/protected/below_threshold分别统计；database_writes=false表示本轮没实际新增/更新，不表示历史库无数据。

## 请求缓存、运行记录与累计表

| 层次 | 保存位置 | 内容 |
|---|---|---|
| 请求审计 | process/runtime/deepseek/cache/请求哈希/receipt-*.json | 请求payload、完整或部分响应、时限/错误/usage等；只有完整200且通过当前校验才可复用 |
| 每轮执行 | process/runtime/deepseek/runs/时间戳/ | report.json、progress.json、classifications.csv、before_classify.sqlite |
| 全量累计 | process/datacache.csv | 所有通过结构校验的标签，含达标、低分、已有、受保护及写入结果 |
| 低分派生 | process/failure_data.csv | 逐行confidence<该行min_confidence的标签，不等于全体待处理成就 |
| 当前结果 | SQLite achievement_types | 合格且实际已提交标签；不保存reason/evidence长文本 |

每轮CSV17列：appid/name_en/api_name/display_name/description/type/method/confidence/status/sqlite_outcome/confidence_passed/label_sqlite_outcome/knowledge_used/evidence/reason/uncertainty/request_hash。累计CSV另加min_confidence/confidence_comparison/source_csv/first_seen_at/last_seen_at，共22列；键为appid/api_name/type/request_hash，更新时保留首次出现时间。CSV有表格公式转义，不能把转义前缀当作游戏原文；程序处理后原文仍由SQLite核对。

累计表和低分表由同一把文件锁保护并原子替换；整款多标签某条低分，即使另一个标签写入成功，该低分条也保留在failure_data。同一成就不同请求版本可有多条候选，不能用CSV行数代替待处理数。缓存命中仅表示节省请求，结构和evidence仍重新校验，低分重复回放不会自动升分。

2026 年 10 月 17 日核验时，累计表有 54,869 行，低分表有 2,996 行。历史运行目录和旧响应已清理，`source_csv` 仅保留当时出处。已提交的 SQLite 结果和两张累计表保留，新请求另建缓存。旧批次的原始响应无法依靠累计表恢复。

## 请求预算、等待与故障

**请求与计费**　复用合格的本地响应不会发出新请求。服务端前缀缓存仍属于真实请求，`usage` 记录命中与未命中的 token 数，空值不能当作零费用。`DEEPSEEK_API_KEY`、`DEEPSEEK_BASE_URL`、`DEEPSEEK_MODEL` 优先读取环境变量，再读根目录 `.env`。默认使用官方 HTTPS 地址和 `deepseek-flash`。程序不输出密钥，也不连接云库。

**超时与停止**　每 15 秒报告游戏、阶段、耗时、剩余时间和接收状态。简介与分类的总时限分别为 90 秒和 300 秒，空白保活不延长时限。可重试错误按既有限次和退避处理。超时后不立即重发，同类任务连续 3 次超时暂停整轮。`budget_reached` 表示预算用尽，`completed_with_errors` 表明有失败记录。

**中断与恢复**　Ctrl+C 会记录 `interrupted` 并释放锁。强制终止后，SQLite 回滚尚未提交的事务，已提交结果保留，报告与 CSV 可能滞后。恢复前先运行离线 `plan` 并核对数据库。

分析结果见[技术分析](ANALYSIS.md)，分类批次和历史核验见[实验记录](experiments.md)。
