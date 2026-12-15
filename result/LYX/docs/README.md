# 主线推进与玩家投入 · 刘宇翔（LYX）

[课程报告（Word）](COURSE_REPORT.docx) · [课程报告（Markdown）](COURSE_REPORT.md) · [在线交互看板](https://www.soyorinlove.cn/#research/retention) · [返回个人目录](../README.md)

## 课程成果

[课程报告](COURSE_REPORT.md)从《战神》和《艾尔登法环》出发，结合看板预设的五款游戏，解释主线推进与游玩投入的关系。分享时可以直接使用[内嵌插图的 Word 版](COURSE_REPORT.docx)。阅读 Markdown 版需保留[插图目录](course_report_figures/online-five/)的相对位置。

[打开交互简报](../WEB/index.html)可按 AppID 或中英文名选择 1～5 款游戏，切换阶段、玩法分组、参考耗时和同类参照条件。

## 研究与分析

- [技术分析与研究设计](ANALYSIS.md)说明样本选择、指标计算和五个专题的结果。核对具体数字可直接跳到[证据索引](ANALYSIS.md#十复现与证据索引)。
- [操作与读图指南](INSTRUCT.md)按任务列出命令、参数和读图示例。查看原图见[图 01～15](../analysis/T1Core/figures/README.md)和[图 16～21](../analysis/T2Sum/figures/README.md)。
- [分析代码导航](../analysis/README.md)连接[基线复现](../analysis/T0Pre/README.md)、[主线指标与任务 2～4](../analysis/T1Core/README.md)、[口碑](../analysis/T2Sum/README.md)和[同类参照](../analysis/T2Sum/BENCHMARK.md)。

## 数据与实现

- [数据来源与数据库](DATA_SOURCES.md)对照 WWH 与 LYX 两份快照，说明字段、匹配方式、补充数据和只读核验。正式分析使用 2026 年 10 月 13 日的主线快照。10 月 20 日补充后，时长分析使用 69 款，三评分比较使用 142 款。详见[样本范围](DATA_SOURCES.md#人工补充与样本范围)。
- [DeepSeek 成就分类](DEEPSEEK_CLASSIFICATION.md)介绍前期分类程序、八类标签、证据校验和逐款写入。复核正式分析无需调用模型。

## 交付与记录

- [看板交接与维护](DASHBOARD_HANDOFF.md)说明个人简报如何接入共享看板。另见[网页构建](../WEB/README.md)、[浏览器验收](../WEB/ACCEPTANCE.md)和[交付包说明](../analysis/delivery/README.md)。
- [实验记录](experiments.md)按日期追溯实现、补充数据和核验过程。[10 月 17 日交接审查](../analysis/delivery/AUDIT.md)保留当时的样本和验证范围。
