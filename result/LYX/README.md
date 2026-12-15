# Steam 游戏的主线推进与玩家投入

**刘宇翔（LYX） · 数据科学课程项目**

[在线比较游戏](https://www.soyorinlove.cn/#research/retention) · [课程报告（Word）](docs/COURSE_REPORT.docx) · [课程报告（Markdown）](docs/COURSE_REPORT.md) · [技术分析与证据](docs/ANALYSIS.md)

《战神》平均游玩 15 小时，《艾尔登法环》为 62 小时。两款游戏的代表结局解锁率却都约为首个主线节点的 54%。为什么时长差了四倍，推进比仍然接近？

我用 Steam 全球成就解锁率描述玩家群体沿主线推进的情况，再结合玩法、参考耗时和评价，比较游戏之间的差异。分析单位是游戏，无法据此计算个人留存率或全体购买者的通关率。

## 从五款游戏开始

打开[小组看板的主线页面](https://www.soyorinlove.cn/#research/retention)，或直接用浏览器打开下载后的 [WEB/index.html](WEB/index.html)。页面已内嵌数据，无需连接数据库、启动 Python 服务或调用模型。

1. 保留默认五款，先看《战神》和《艾尔登法环》的首末节点，再切到全程推进比。两款分别为 **53.91% 和 54.00%**。
2. 在游玩投入部分切换主线、主线＋额外内容、全收集三种参考耗时，观察同一游戏在横轴上的位置如何变化。
3. 在同类参照中查看《空洞骑士》，再加上长度限制。它的全程比保持 34.22%，但参照中位数从 42.95% 降到 21.03%，相对位置发生反转。

可以用 AppID 或已有中英文名选择 1～5 款游戏。选择会改变高亮、对比和明细。切换统计口径时，页面读取对应的预计算结果。

## 分析结果

在 2026 年 10 月 13 日的 1,000 款热门游戏快照中，198 款有可用主线曲线，183 款有完整的首、中、末节点。下表各行采用不同的筛选条件。

| 研究问题 | 主要观察 | 复核入口 |
|---|---|---|
| 从哪一段开始出现落差？ | 183 款的前段、后段和全程推进比中位数分别为 56.95%、67.12%、32.62%。 | [主线指标](analysis/T1Core/output/report.md) |
| 玩法分组有多大影响？ | 只看主类型时，冒险组有 21 款。计入全部玩法标签后有 146 款，组内成员随之改变。 | [类型比较](analysis/T1Core/output/type_analysis/report.md) |
| 终点接近，过程也相似吗？ | 《细胞分裂：黑名单》和《死亡细胞》的全程比均接近 44%，最大相对降幅分别出现在首个和末个区间。 | [完整过程](analysis/T1Core/output/trajectory_analysis/report.md) |
| 玩得久就推进得深吗？ | 同一批 69 款中，平均时长与全程比的秩相关为 0.289。平均时长除以主线参考耗时后，该比值与全程比的秩相关为 0.652。 | [时长与投入](analysis/T1Core/output/duration_analysis/report.md) |
| 好评与推进是否一致？ | 183 款中有 92 款好评率达到或超过中位数，其中 42 款全程比低于中位数。比较三种评分时固定为共同的 142 款。 | [口碑分析](analysis/T2Sum/output/reputation/report.md) |
| 与相似游戏相比怎样？ | 在 183 款目标中，181 款满足至少 5 款参照的要求。加入长度限制后，46 款仍有足够参照。 | [同类参照](analysis/T2Sum/output/benchmark/report.md) |

## 数据来源与分工

我先整理个人 SQLite 数据并编写 [DeepSeek 多标签分类程序](docs/DEEPSEEK_CLASSIFICATION.md)。正式分析复用王文海（WWH）提供的[冻结快照](docs/DATA_SOURCES.md#wwh-冻结快照)、成就分类、主线阶段、节点数组顺序和玩法标签。王文海审核了重点案例的主线节点。

我在复现小组基线后，改用首个主线节点作分母，编写指标计算和五个专题的分析程序，整理 21 组图表并制作交互简报。王文海将页面和附件接入共享看板。原始采集管道由小组共用。

时长分析采用 [RAWG](https://rawg.io/) 的平均游玩时长和 [HowLongToBeat](https://howlongtobeat.com/) 的参考耗时。10 月 20 日确认的[时长](analysis/T1Core/inputs/manual_duration_supplements.csv)和[评分](analysis/T2Sum/inputs/manual_rating_supplements.csv)分别用于任务 4 和任务 5，原库保持不变。

## 查阅与复现

| 目的 | 入口 |
|---|---|
| 确认研究设计、样本和指标 | [研究设计](docs/ANALYSIS.md#一研究设计与分工) · [文档导航](docs/README.md) |
| 查图表和命令 | [使用指南](docs/INSTRUCT.md) · [图 01～15](analysis/T1Core/figures/README.md) · [图 16～21](analysis/T2Sum/figures/README.md) |
| 阅读代码或复算 | [分析目录](analysis/README.md) · [数据与交接](analysis/delivery/README.md) |
| 预览、构建或接入看板 | [网页使用说明](WEB/README.md) · [看板交接](docs/DASHBOARD_HANDOFF.md) |
| 追溯历史变更 | [实验记录](docs/experiments.md) · [网页验收](WEB/ACCEPTANCE.md) |

Git 包含网页和 T1/T2 正式结果。完整复算还需要匹配的两份 SQLite 及基线文件。已按项目配置好 Python 3.13 和 uv 环境时，可从仓库根目录只读检查网页与结果是否一致。

```powershell
uv run --frozen --no-sync python -X utf8 -B result/LYX/WEB/verify.py
```

当前构建使用 35 份来源，保留 4 条历史父清单指纹警告。详见[来源清单](WEB/source_manifest.json)。
