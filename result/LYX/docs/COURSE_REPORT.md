# 从第一项主线成就到结局：Steam 游戏的主线推进与玩家投入

**数据科学课程项目报告 · 个人部分初稿**  
刘宇翔（LYX）　｜　报告日期 2026 年 12 月 12 日

## 一、从“愿意玩”到“玩到哪里”

《战神》和《艾尔登法环》平均游玩时长分别为 15 和 62 小时，代表结局解锁率却都约为首节点的 54%。为什么时长相差这么多，推进比却如此接近？

小组从类型趋势、聚类、推荐、口碑和主线过程研究“玩家更愿意玩什么样的游戏”。我用 Steam 全球成就解锁率考察主线推进与投入、口碑的关系。

我整理本地数据，编写 DeepSeek 分类程序，随后复现并适配组长王文海（WWH）的基线，完成指标计算、五个专题的分析程序、图表和交互简报。采集管道由小组共用，聚类、推荐和预测模型由其他成员负责。

下文沿用[线上看板](https://www.soyorinlove.cn/#research/retention)的五款预设，统计仍用各专题全部合格样本。

[![线上交互简报同时选中的五款游戏](course_report_figures/online-five/selection.jpg)](course_report_figures/online-five/selection.jpg)

*图 1　看板预设顺序为 ①《空洞骑士》、②《刺客信条：奥德赛》、③《光与影：33号远征队》、④《战神》、⑤《艾尔登法环》。下文沿用该编号。*

## 二、数据准备与成就分类

### 1. 如何从成就文本中识别主线

高解锁率的成就也可能来自支线。我按 AppID 关联游戏与成就，在本地 SQLite 中分别保存原文、解锁率和标签。

我将整款游戏的成就一起交给 DeepSeek，允许从主线、支线、收集、挑战、联机、DLC、其他和未知八类中多选。[程序](DEEPSEEK_CLASSIFICATION.md)校验结构、成就身份、标签规则及原文引用。校验失败时整款不写入，通过后仅保留自报置信度达到 0.6 的标签。

我用缓存、请求预算和总时限控制消耗，逐款提交事务以隔离失败，累计 CSV 保留低分候选供复查。

[2026 年 10 月 17 日核验](DATA_SOURCES.md#分类覆盖核验)的 **51,854 条 DeepSeek 标签覆盖 803 款游戏、48,390 项成就**。置信度不能当作准确率，引用正确也可能误判语义。

### 2. 正式分析为什么采用团队快照

为确定剧情路线和顺序，我复用 [WWH 的 2026 年 10 月 13 日快照](DATA_SOURCES.md#wwh-冻结快照)中的成就分类、主线阶段、`checkpoints` 数组顺序和玩法标签。两套分类对 DLC、联机的处理不同，未合并。个人库仅补充 HowLongToBeat（HLTB）参考耗时。

据 [10 月 17 日记录](experiments.md)，WWH 已人工审核重点案例节点，未见全样本审核清单。各平台采集时间不同。10 月 20 日我另行确认[四款时长](../analysis/T1Core/inputs/manual_duration_supplements.csv)及[《33号远征队》和《战神》的评分](../analysis/T2Sum/inputs/manual_rating_supplements.csv)，仅用于相应专题。

## 三、主线指标构建与统计分析方法

### 1. 样本筛选与节点选择

快照取 2026 年前发售、SteamSpy 总评价数居前的 1,000 款。我[复现 WWH 基线](../analysis/T0Pre/report.md)，核对成就映射、标注置信度及阶段顺序，只用本体中无需联机的共同路线节点。802 款被排除，其中 348 款剧情置信度低于 0.6，184 款共同节点不足两个。反向上升的曲线也被排除，曲线向下与筛选有关。

[保留的 198 款](../analysis/T1Core/output/report.md)中，120 款标为统一结局，78 款有多个结局。为避免重复计入同一玩家，我沿用解锁率最高的合格结局，并列时取数组靠前者。1,824 个共同节点由此精简为 1,741 个。15 款只有首末节点，仅计算全程比，其余 **183 款**可比较前后段。

### 2. 节点覆盖率与阶段推进比

节点覆盖率取成就的全球解锁率。WWH 基线用末节点覆盖率除以全游戏最高成就解锁率。为衡量从主线起点到结局的推进，我改用首节点作分母。198 款中有 45 款的分母不同。《空洞骑士》以 24.4% 分别除以 76.8% 和 71.3%，结果为 31.77% 和 34.22%。

首末节点取有效序列两端，中节点按位置取中位项，偶数取靠前项，不能据此推算时间中点。分母缺失或非正时留空。

| 指标 | 每款游戏的计算方法 | 183 款的中位数 |
|---|---|---:|
| 前段推进比 | 中节点覆盖率 ÷ 首节点覆盖率 | 56.95% |
| 后段推进比 | 末节点覆盖率 ÷ 中节点覆盖率 | 67.12% |
| 全程推进比 | 末节点覆盖率 ÷ 首节点覆盖率 | 32.62% |

同一款游戏的前段比乘以后段比等于全程比。三列中位数可能来自不同游戏，不能直接相乘。

[![五款游戏的首、中、末节点覆盖率](course_report_figures/online-five/01-coverage.jpg)](course_report_figures/online-five/01-coverage.jpg)

*图 2　由浅至深为首、中、末节点覆盖率。*

[![五款游戏的前段、后段和全程推进比](course_report_figures/online-five/02-progress.jpg)](course_report_figures/online-five/02-progress.jpg)

*图 3　五款游戏的前段、后段和全程推进比。[逐款指标](../analysis/T1Core/output/game_metrics.csv)*

《战神》的末节点覆盖率为 46.9%，高于《艾尔登法环》的 40.5%。分别除以首节点的 87.0% 和 75.0%，全程比为 53.91% 和 54.00%，只差 0.09 个百分点。首节点未必代表首次启动，结局也可能只覆盖一条路线，全程比不能当作全体购买者的通关率。

### 3. 怎样概括一组游戏

每款游戏等权。中位数取排序后的中间值，偶数款取中间两项的均值，较少受极端值影响。第 25 和第 75 百分位数（Q1、Q3）界定中间一半游戏的范围。

### 4. Spearman 秩相关系数 ρ

Spearman ρ 比较两列数据的排名是否同向变化，无需假定两者呈直线关系。

对同一批 $n$ 款游戏，两列指标分别按升序排名，并列取平均名次。[69 款时长样本](../analysis/T1Core/output/duration_analysis/duration_cohort.csv)中，《空洞骑士》等 8 款均为 7 小时，占第 41～48 位，都记作 44.5。设第 $i$ 款的名次为 $R_i$ 和 $S_i$，各列平均名次为 $\bar R$ 和 $\bar S$，则

$$
\rho=\frac{\sum_{i=1}^{n}(R_i-\bar R)(S_i-\bar S)}
{\sqrt{\sum_{i=1}^{n}(R_i-\bar R)^2\sum_{i=1}^{n}(S_i-\bar S)^2}}
$$

两项名次同在均值一侧时乘积项为正，分居两侧时为负。ρ 越接近 1，排名越一致，越接近 −1 越相反。接近 0 表示单调趋势弱，仍可能有其他关系。

### 5. Bootstrap 重抽样与区间估计

以时长分析为例，我从 69 款中有放回地抽取 69 款，保留每款游戏成对的指标，重新排名并计算 ρ。固定随机种子 42，重复 2,000 次，取所得系数的第 2.5 和第 97.5 百分位数作为 95% 重抽样区间。

$$
CI_{95\%}=[Q_{0.025}(\rho^*),\,Q_{0.975}(\rho^*)]
$$

$\rho^*$ 表示各轮系数，Q 表示分位数。比较玩法时，每轮改算组内中位数。比较两种评分时，每轮用同一批游戏计算两项 ρ 再相减。区间反映估计值的波动，无法消除热门游戏的选择偏差。

## 四、五个专题的分析结果

### 1. 按玩法分组，哪些差异值得关注？

按首个玩法标签互斥分组，21 款冒险游戏的前、后段比中位数为 69.3% 和 86.5%，16 款模拟游戏为 48.9% 和 32.7%。要看同一款游戏前后段相差多少，我先逐款计算后段比减前段比，再取组内中位数。冒险组为 +16.1 个百分点，模拟组为 −12.6 个百分点。

[![主类型互斥分组，冒险组21款，五款预设游戏均未入组](course_report_figures/online-five/03-primary.jpg)](course_report_figures/online-five/03-primary.jpg)

*图 4a　主类型分组。描边行是冒险组，前三列为覆盖率，后三列为推进比。*

[![完整标签分组，冒险组146款，五款预设游戏全部入组](course_report_figures/online-five/04-multilabel.jpg)](course_report_figures/online-five/04-multilabel.jpg)

*图 4b　完整标签分组。每格是游戏级中位数，只显示至少有 5 款游戏的组。各组成员可以重叠。*

五款预设游戏的主类型均非冒险，却都有冒险标签。切换到完整标签后，[冒险组](../analysis/T1Core/output/type_analysis/group_summary.csv)从 21 款扩至 146 款，全程比中位数从 58.8% 降到 35.9%。模拟组的阶段差中位数变为 +4.0 个百分点，但两种分组下的差值区间均跨零，方向并不稳定。组内分布及起点、结局对照见附表 E。

### 2. 全程比相近，沿途的落差也相近吗？

198 款游戏共有 [1,741 个节点和 1,543 个相邻区间](../analysis/T1Core/output/trajectory_analysis/report.md)。设一款游戏有 $N$ 个节点，第 $i$ 个节点的覆盖率为 $p_i$（取值 0～1）。横轴取节点相对位置，纵轴取相对首节点的覆盖率。

$$
x_i=\frac{i-1}{N-1},\qquad y_i=\frac{p_i}{p_1}
$$

相邻推进比 $r_i=p_{i+1}/p_i$，相对降幅为 $1-r_i$，覆盖差为 $100(p_i-p_{i+1})$ 个百分点。连乘时中间项抵消，$\prod_{i=1}^{N-1}r_i=p_N/p_1$。198 款的[连乘结果](../analysis/T1Core/output/trajectory_analysis/game_profiles.csv)均与全程比一致。

[![每组五款的完整主线过程，五条曲线共享节点相对位置坐标](course_report_figures/online-five/trajectory.jpg)](course_report_figures/online-five/trajectory.jpg)

*图 5　五款游戏各自从 100% 出发，横轴代表节点位置，粗线标出最大相对降幅。*

《空洞骑士》和《奥德赛》全程比为 34.2% 和 35.3%。《奥德赛》最大相对降幅在第 1→2 节点（22.9%），《空洞骑士》在最后一段（26.7%）。但《空洞骑士》最大的[覆盖差](../analysis/T1Core/output/trajectory_analysis/adjacent_nodes.csv)在第 2→3 节点，从 62.7% 降至 47.0%。这 15.7 个百分点占首末总落差的 33.48%，即最大单段落差的集中度。节点疏密会影响这一比例。

按[逐款摘要](../analysis/T1Core/output/trajectory_analysis/game_profiles.csv)汇总，**有内部节点的 183 款中，64 款的两种最大落差位于不同区间**。《艾尔登法环》最大覆盖差在第 2→3 节点，最大相对降幅在第 10→11 节点（附表 E）。落差能提示回看哪些成就，无法判断玩家是否因难度放弃。

### 3. 玩得久，还是相对流程投入得多？

按 AppID 匹配后，183 款中有 71 款具备正值主线参考耗时，其中 2 款缺少有效 RAWG 时长，最终比较[同一批 69 款](../analysis/T1Core/output/duration_analysis/duration_eligibility.csv)。

按项目约定，**相对投入＝[RAWG 平均游玩时长](https://rawg.io/) ÷ HLTB 参考耗时**。两者都以小时计，比值无单位。

《奥德赛》平均游玩 31 小时，《战神》为 15 小时。除以[主线参考耗时](../analysis/T1Core/output/duration_references/preferred_games.csv) 45.5 和 20.55 小时后，分别为 0.68 倍和 0.73 倍，排序反转。

| 同一批 69 款游戏 | 前段 ρ | 后段 ρ | 全程 ρ | 全程 95% 重抽样区间 |
|---|---:|---:|---:|---:|
| HLTB 主线参考耗时 | −0.421 | −0.299 | −0.364 | −0.587～−0.101 |
| RAWG 平均游玩时长 | 0.117 | 0.268 | 0.289 | 0.041～0.511 |
| 平均游玩时长 ÷ 主线参考耗时 | 0.606 | 0.590 | 0.652 | 0.462～0.794 |

[![69款游戏中高亮五款，平均游玩时长除以主线参考耗时与全程比的关系](course_report_figures/online-five/time-plot.jpg)](course_report_figures/online-five/time-plot.jpg)

*图 6　横线为 69 款的全程比中位数 35.59%，竖线表示平均游玩时长等于主线参考耗时。五款中仅⑤位于竖线右侧。*

《战神》和《艾尔登法环》的时长比分别为 0.73 和 1.03，全程比却都接近 54%。

[主线越长](../analysis/T1Core/output/duration_analysis/time_correlations.csv)，平均游玩时长往往越长（ρ＝0.442），全程比却往往越低。相对投入与推进的排名更一致，但比值包含主线长度，无法据此排除长度本身的影响。0.652 表示秩相关，不能解读为通关率或预测准确率。RAWG 与 Steam 没有联合追踪同一批玩家。其他参考耗时与分组见附图 A。

### 4. 评价高的游戏，主线推进也高吗？

**Steam 好评率＝好评数 ÷（好评数＋差评数）**，数据来自 SteamSpy。按好评率和全程比中位数 91.06%、32.62% 划分[四象限](../analysis/T2Sum/output/reputation/reputation_quadrants.csv)。183 款中，92 款好评率达到中位数，其中 42 款全程比低于中位数。

[![Steam好评率与全程比四象限，五款预设游戏均高于推进中位数](course_report_figures/online-five/rating-plot.jpg)](course_report_figures/online-five/rating-plot.jpg)

*图 7　以 183 款游戏的两项中位数划分象限。①③④⑤位于右上方，②位于左上方。*

五款中，《空洞骑士》[好评率最高](../analysis/T2Sum/output/reputation/reputation_cohort.csv)（97.04%），全程比最低（34.22%）。《奥德赛》好评率达 88.91%，仍低于样本中位数。

**哪些玩法更常见？** 我用[象限内标签占比除以全体占比](../analysis/T2Sum/output/reputation/exploration_multilabel.csv)计算提升倍数。高好评、高推进组中，解谜占 24/50，是总体 38/183 的 2.31 倍。高好评、低推进组中，模拟占 20/42，是总体的 1.56 倍。标签可以重叠，不能单独归因于某种玩法。

**换个阶段呢？** Steam 好评率与前段、后段和全程比的 ρ 分别为 0.255、0.108、0.164。后段区间跨零（−0.042～0.251）。但在好评率至少 90%、后段比至少 80% 的 28 款中，有 19 款带解谜标签，占比是总体的 3.27 倍。这个区域是看图后选定的，附图 B 检查了九种边界。

**换个评分来源呢？** 固定[三种评分齐全的 142 款](../analysis/T2Sum/output/reputation/reputation_correlations.csv)，Steam 好评率、Metacritic 媒体评分、RAWG 玩家评分与全程比的 ρ 分别为 **0.140、0.239、0.295**。Steam 减 RAWG 的 ρ 差为 −0.155，95% 成对区间为 −0.286～−0.033。本样本中 RAWG 的关联较强，不能据此判定平台更准确。其余对照见附图 C。

### 5. 换成同类游戏作参照，判断会改变吗？

#### （1）如何确定同类游戏

全程比相近的游戏在同类中也同样突出吗？我从 183 款中逐款挑选参照，排除自身，要求结局口径相同，不按推进比筛选。

去掉“其他”和“不确定”后，设两款游戏的玩法标签集合为 A 和 B，Jaccard 相似度为 $J(A,B)=\frac{|A\cap B|}{|A\cup B|}$。《空洞骑士》和《艾尔登法环》共有动作、冒险两个标签，另分别有平台跳跃和角色扮演。相似度 2/4＝0.5，刚好达标。两者同属多结局代理口径，因而[互为参照](../analysis/T2Sum/output/benchmark/peer_membership.csv)。

主条件为相似度至少 0.5。另四个视图分别改用 0.4、0.6，或在主条件上单独增加好评率、长度限制。

**好评接近。** 两款游戏的 Steam 好评率 $s_i$、$s_j$ 取 0～1，允许相差 10 个百分点以内。

$$
D_{ij}=|s_i-s_j|\leq 0.10
$$

《空洞骑士》和《艾尔登法环》的好评率分别为 97.04% 和 92.89%，相差约 4.15 个百分点，仍可互为参照。

**长度接近。** 这里比较两款游戏的 HLTB 主线耗时 $T_i$ 和 $T_j$。两者都有效时，用较长者除以较短者，交换顺序结果不变。

$$
R_{ij}=\frac{\max(T_i,T_j)}{\min(T_i,T_j)}\leq 2
$$

《空洞骑士》主线耗时 26.94 小时，参照须在 13.47～53.88 小时之间。原 34 款中 20 款缺少耗时，6 款低于下限，剩 8 款。

#### （2）如何衡量相对表现

主条件下 **181 款**各有至少 5 款参照。参照不足时只保留数量。三个阶段共用名单，各款等权，分阶段求中位数。

**阶段差值**表示目标推进比 $P_i$ 高于或低于参照组 $C_i$ 中位数多少个百分点。比值取 0～1。

$$
\Delta_i=100\left(P_i-\operatorname{median}_{j\in C_i}P_j\right)
$$

各阶段中位数可能来自不同游戏，前后段差值不能相加推算全程差值。

**参照内百分位**回答“在这组游戏中排在哪里”。设参照总数为 $n$，其中推进比低于目标的有 $L$ 款，与目标相同的有 $E$ 款。并列的每款计半，所得比例按百分数显示。

$$
\frac{L+0.5E}{n}\times 100\%
$$

《空洞骑士》全程比为 34.22%，略低于[参照组](../analysis/T2Sum/output/benchmark/peer_benchmark.csv)的第一四分位数。中间一半的参照落在 34.59%～51.15%。34 款中 8 款低于它，无并列，故百分位为 23.53%。

#### （3）五款游戏相对各自同类表现如何

[![五款游戏与各自同类中位数对照，183款中181款参照有效](course_report_figures/online-five/peer-main.jpg)](course_report_figures/online-five/peer-main.jpg)

*图 8　横轴为各自同类的中位数，纵轴为目标游戏的全程比。①②低于对角线，③④⑤高于对角线。*

《战神》和《艾尔登法环》的[同类中位数](../analysis/T2Sum/output/benchmark/peer_benchmark.csv)为 28.33% 和 38.79%。两款全程比接近，却分别高出同类 25.58 和 15.21 个百分点。《33号远征队》全程比为 45.18%，高出同类 19.23 个百分点。

[![五款游戏前段、后段及全程与各自同类中位数之差](course_report_figures/online-five/gap-main.jpg)](course_report_figures/online-five/gap-main.jpg)

*图 9　同色从浅到深分别表示前段、后段和全程，零线左侧表示低于同类中位数，单位为百分点。*

《空洞骑士》前段比同类低 0.55 个百分点，后段低 15.20 个百分点。《奥德赛》前段偏低，后段偏高，值得回看的阶段不同。

#### （4）改变参照条件后，判断是否稳定

对主条件与新条件下都有效的目标集合 $I_c$，逐款比较全程差值 $\Delta_i^{(0)}$ 和 $\Delta_i^{(c)}$。

**方向一致率**为两次差值同号的款数除以两次差值均非零的款数。

**变化幅度**取逐款差值变化绝对值的中位数，单位为百分点。

$$
M_c=\operatorname{median}_{i\in I_c}\left|\Delta_i^{(c)}-\Delta_i^{(0)}\right|
$$

[配对结果](../analysis/T2Sum/output/benchmark/matched_sensitivity.csv)显示，增加好评限制后 161/165 款同向，变化中位数为 1.14 个百分点。增加长度限制后 42/46 款同向，变化中位数为 4.80 个百分点。样本不同，不能据此判断哪个因素影响更大。

[相似度门槛](../analysis/T2Sum/output/benchmark/peer_conditions.csv)改为 0.4 或 0.6 时，五款全程差值均未变号。限制长度后，《空洞骑士》的参照中位数从 42.95% 降至 21.03%，差值从 −8.72 变为 +13.19 个百分点，百分位升至 62.50%。此时参照仅 8 款，解读反转要结合成员变化（附图 D）。

## 五、可视化与交互展示

我将 21 组图表整理为[交互简报](https://www.soyorinlove.cn/assets/research/lyx/WEB/index.html)。按 AppID 或中英文名选择 1～5 款只改变高亮、对比与明细。切换参照条件则读取相应的预计算结果。点“五款一起看”，在“完整节点过程”设每组 5 款即可复查图 5。

[![五款游戏的阶段推进比、节点数及结局口径详情卡片](course_report_figures/online-five/stage-cards.jpg)](course_report_figures/online-five/stage-cards.jpg)

*图 10　卡片可展开首、中、末节点。《33号远征队》和《战神》采用统一结局，其余三款取代表结局。*

## 六、总结与个人收获

全程比相近的游戏，主要落差可能出现在不同阶段。考虑内容长度后，投入与推进的排名更一致，高好评率则未必伴随高推进比。

游戏级数据无法区分仍在玩、转向支线或停止游玩的个人，不能测算次日留存、七日留存或个人弃坑率，也不能证明某种玩法导致投入增加。

《空洞骑士》的数据没变，换一组参照，判断就可能反转。这让我学会追问比较对象，保留分阶段指标，避免合成“粘性总分”。后续可补齐审核记录，区分普通结局、特定路线及附加挑战。

---

## 附录　看板视图与补充对照

所有插图于 2026 年 12 月 12 日截自[小组看板](https://www.soyorinlove.cn/#research/retention)内嵌的个人简报。截图保留五款预设选择，点击可查看原图。散点图用编号标记所选游戏，其余点为同一视图的其他有效样本。

### 附图 A　更换参考耗时

[![线上主线参考耗时面板，右侧五款游戏的时长与推进值](course_report_figures/online-five/time-main.jpg)](course_report_figures/online-five/time-main.jpg)

[![同一批69款游戏的绝对时长与相对投入相关对照](course_report_figures/online-five/time-comparison.jpg)](course_report_figures/online-five/time-comparison.jpg)

| 主线加额外内容 | 全收集 |
|:---:|:---:|
| [![主线加额外内容](course_report_figures/online-five/time-extra.jpg)](course_report_figures/online-five/time-extra.jpg) | [![全收集](course_report_figures/online-five/time-complete.jpg)](course_report_figures/online-five/time-complete.jpg) |

固定 69 款的全程比，切换[参考耗时](../analysis/T1Core/output/duration_references/reference_correlations.csv)。看板将“主线＋额外内容”简称为“主线＋支线”。全收集参考耗时也不能等同于 Steam 全成就耗时。

| 分母 | 投入比 < 1 | 投入比 ≥ 1 | 全程 ρ | 95% 重抽样区间 |
|---|---:|---:|---:|---:|
| 主线 | 53 | 16 | 0.652 | 0.462～0.794 |
| 主线＋额外内容 | 64 | 5 | 0.652 | 0.457～0.805 |
| 全收集 | 67 | 2 | 0.630 | 0.442～0.779 |

按[主线参考耗时分组](../analysis/T1Core/output/duration_analysis/duration_groups.csv)，全程中位数先下降，在最长组略回升。该组仅 9 款，不宜据此寻找时长拐点。

| 主线耗时（小时） | 款数 | 前段中位数 | 后段中位数 | 全程中位数 |
|---|---:|---:|---:|---:|
| ≤5 | 10 | 70.7% | 80.0% | 54.9% |
| >5 且 ≤15 | 30 | 59.4% | 67.1% | 42.1% |
| >15 且 ≤30 | 20 | 45.9% | 63.6% | 27.3% |
| >30 | 9 | 48.2% | 66.1% | 30.1% |

[自动选例](../analysis/T1Core/output/duration_analysis/duration_cases.csv)沿图 6 两条线分象限，每象限优先取 $|\log_2 R|$ 最大者。投入比 $R$ 为 0.5 或 2 时离基准等远。这些极端案例与看板预设五款分开使用。

### 附图 B　固定 Steam 好评率，切换推进阶段

[![四象限及五款游戏的评分详情，下方为象限分布](course_report_figures/online-five/rating-quadrants.jpg)](course_report_figures/online-five/rating-quadrants.jpg)

| 前段推进 | 后段推进 |
|:---:|:---:|
| [![前段推进](course_report_figures/online-five/rating-early.jpg)](course_report_figures/online-five/rating-early.jpg) | [![后段推进](course_report_figures/online-five/rating-late.jpg)](course_report_figures/online-five/rating-late.jpg) |

[![183款游戏的Steam好评率与全程推进](course_report_figures/online-five/rating-overall.jpg)](course_report_figures/online-five/rating-overall.jpg)

四图均用 183 款。四象限以中位数为界，等于分界归高组。好评率高组中推进比高、低各有 50、42 款，低组中分别为 42、49 款。[标签共现表](../analysis/T2Sum/output/reputation/exploration_tag_pairs.csv)显示，高好评、高推进组的 24 款解谜游戏均带冒险标签，两者共现比例为总体的 2.44 倍。

后段图淡紫区域另设好评率 ≥90%、后段比 ≥80%。[好评率同样达到 90%](../analysis/T2Sum/output/reputation/exploration_group_summary.csv)的游戏中，区域内 28 款与区域外 74 款的全程比中位数分别为 61.0% 和 27.4%。分组本身用到了后段比，而全程比也包含后段比，不能把这项对照当成独立验证。

下表列出[九种边界](../analysis/T2Sum/output/reputation/exploration_region_boundaries.csv)内的解谜标签占比，括号为区域总款数。各区域互有重叠，占比均高于全体的 20.8%，最小区域仅 6 款。

| 好评率下限 | 后段 ≥70% | 后段 ≥80% | 后段 ≥90% |
|---|---:|---:|---:|
| 85% | 40.7%（59） | 55.6%（36） | 70.0%（10） |
| 90% | 53.5%（43） | 67.9%（28） | 77.8%（9） |
| 95% | 70.8%（24） | 77.8%（18） | 83.3%（6） |

[分组计算](../analysis/T2Sum/output/reputation/exploration_descriptive_correlations.csv)好评率与后段比的 ρ，带解谜标签的 38 款为 0.479，其余 145 款为 −0.097。此为看图后的探索，未排除系列、其他标签或节点差异。

### 附图 C　固定 142 款游戏，切换评分来源

[![共同142款游戏的Steam好评率和全程推进](course_report_figures/online-five/rating-steam.jpg)](course_report_figures/online-five/rating-steam.jpg)

| Metacritic 媒体评分 | RAWG 玩家评分 |
|:---:|:---:|
| [![Metacritic 媒体评分](course_report_figures/online-five/rating-media.jpg)](course_report_figures/online-five/rating-media.jpg) | [![RAWG 玩家评分](course_report_figures/online-five/rating-rawg.jpg)](course_report_figures/online-five/rating-rawg.jpg) |

[有效评分](../analysis/T2Sum/output/reputation/score_coverage.csv)分别覆盖 Steam 183 款、Metacritic 142 款、RAWG 174 款。RAWG 的 4 个缺失值和 5 个零值均不作低分处理。取交集后 Steam 与全程比的 ρ 从 0.164 变为 0.140（区间 −0.030～0.303）。

三种评分量纲不同，我比较[同一轮重抽样中的秩相关差](../analysis/T2Sum/output/reputation/correlation_differences.csv)。只有 Steam 与 RAWG 的全程差值区间未跨零。

| 来源 A − 来源 B | 全程 ρ 差 | 95% 成对区间 |
|---|---:|---:|
| Steam − Metacritic | −0.099 | −0.269～0.068 |
| Steam − RAWG | −0.155 | −0.286～−0.033 |
| Metacritic − RAWG | −0.056 | −0.200～0.088 |

另从 183 款检查[起点与结局](../analysis/T2Sum/output/reputation/sensitivity_correlations.csv)。限制为单一起点的 170 款后，Steam 与全程比的 ρ 为 0.179。按结局拆分，统一结局 107 款为 0.249，多结局代理 76 款为 −0.008。成员不同，无法将差异归因于结局设计。

[匹配案例](../analysis/T2Sum/output/reputation/matched_cases.csv)沿用有主线耗时的 68 款，要求主类型、结局口径相同且长短比 ≤1.25。从 [99 对候选](../analysis/T2Sum/output/reputation/matched_candidates.csv)中保留好评率与全程比排序相反的组合，按两项差值乘积的绝对值降序取 3 对，游戏不重复。《战地 1》和《POSTAL 2》主线耗时为 6.74、7.03 小时，前者好评率低 10.37 个百分点，全程比却高 46.53 个百分点。

[探索排序](../analysis/T2Sum/output/reputation/exploration_rank_weights.csv)仅用于检查选例对权重的敏感性。将好评率和全程比换成百分位秩（平均名次减 0.5 后除以 183），再加权平均乘 100。好评权重从 50% 改为 25% 或 75% 时，前五均保留 4 款，后五分别保留 3、2 款。该排序不用于评价游戏质量或玩家粘性。

### 附图 D　改变同类参照的筛选条件

#### 五种条件能覆盖多少游戏

[参照有效数](../analysis/T2Sum/output/benchmark/peer_coverage.csv)只计至少有 5 款参照的目标。参照数中位数则在具备筛选数据的全部目标中计算，包含参照不足者。

| 参照条件 | 具备筛选数据（款） | 参照有效（款） | 参照不足（款） | 参照数中位数（款） |
|---|---:|---:|---:|---:|
| 主条件，相似度 ≥ 0.5 | 183 | 181 | 2 | 33 |
| 相似度 ≥ 0.4 | 183 | 182 | 1 | 48 |
| 相似度 ≥ 0.6 | 183 | 157 | 26 | 14 |
| 主条件＋好评率差 ≤ 10 个百分点 | 183 | 165 | 18 | 19 |
| 主条件＋主线耗时比 ≤ 2 | 68 | 46 | 22 | 9 |

把相似度门槛从 0.4 提到 0.6，典型的参照规模从 48 款降至 14 款。门槛越高，保留下来的游戏标签重合度越高，但有更多目标达不到 5 款参照的要求。

#### 与主条件相比，全程差值如何变化

下表按 AppID [逐款配对](../analysis/T2Sum/output/benchmark/benchmark_sensitivity.csv)。例如，相似度门槛为 0.4 时有 182 款有效，其中 181 款在主条件下也有效，故只用这 181 款判断变化。四组配对中均无零差值。

| 对照条件 | 共同有效（款） | 方向一致（款） | 方向一致率 | 差值绝对变化的中位数（百分点） |
|---|---:|---:|---:|---:|
| 相似度 ≥ 0.4 | 181 | 170 | 93.92% | 1.14 |
| 相似度 ≥ 0.6 | 157 | 150 | 95.54% | 1.49 |
| 主条件＋好评接近 | 165 | 161 | 97.58% | 1.14 |
| 主条件＋长度接近 | 46 | 42 | 91.30% | 4.80 |

#### 跟踪同一款游戏的位置

在下方各组左图中找到①《空洞骑士》。它的纵坐标始终为 34.22%，横坐标随参照名单改变。下表列出[五种条件下的结果](../analysis/T2Sum/output/benchmark/peer_conditions.csv)，差值使用未舍入的原值计算，最后统一保留两位小数。

| 参照条件 | 参照数（款） | 同类全程比中位数 | 全程差值（百分点） | 参照内百分位 |
|---|---:|---:|---:|---:|
| 主条件 | 34 | 42.95% | −8.72 | 23.53% |
| 相似度 ≥ 0.4 | 47 | 40.41% | −6.18 | 29.79% |
| 相似度 ≥ 0.6 | 11 | 39.13% | −4.90 | 27.27% |
| 主条件＋好评接近 | 25 | 40.41% | −6.18 | 28.00% |
| 主条件＋长度接近 | 8 | 21.03% | +13.19 | 62.50% |

放宽相似度和增加好评限制时，《空洞骑士》与同类中位数都相差约 −6.18 个百分点，但参照内百分位分别为 29.79% 和 28.00%。两组中位数相同，低于目标的游戏占比仍可不同。

#### 四组条件切换视图

左图展示全程比与各自同类中位数，右图展示阶段差。与图 8、9 的主条件相比，每次只改变一项条件。

**相似度至少 0.4（182 款有效）**

| 全程比与参照中位数 | 与同类的阶段差距 |
|:---:|:---:|
| [![全程比与参照中位数](course_report_figures/online-five/peer-jaccard04.jpg)](course_report_figures/online-five/peer-jaccard04.jpg) | [![与同类的阶段差距](course_report_figures/online-five/gap-jaccard04.jpg)](course_report_figures/online-five/gap-jaccard04.jpg) |

**相似度至少 0.6（157 款有效）**

| 全程比与参照中位数 | 与同类的阶段差距 |
|:---:|:---:|
| [![全程比与参照中位数](course_report_figures/online-five/peer-jaccard06.jpg)](course_report_figures/online-five/peer-jaccard06.jpg) | [![与同类的阶段差距](course_report_figures/online-five/gap-jaccard06.jpg)](course_report_figures/online-five/gap-jaccard06.jpg) |

**主条件加好评率差不超过 10 个百分点（165 款有效）**

| 全程比与参照中位数 | 与同类的阶段差距 |
|:---:|:---:|
| [![全程比与参照中位数](course_report_figures/online-five/peer-score_close.jpg)](course_report_figures/online-five/peer-score_close.jpg) | [![与同类的阶段差距](course_report_figures/online-five/gap-score_close.jpg)](course_report_figures/online-five/gap-score_close.jpg) |

**主条件加主线参考耗时之比不超过 2（46 款有效）**

| 全程比与参照中位数 | 与同类的阶段差距 |
|:---:|:---:|
| [![全程比与参照中位数](course_report_figures/online-five/peer-length_close.jpg)](course_report_figures/online-five/peer-length_close.jpg) | [![与同类的阶段差距](course_report_figures/online-five/gap-length_close.jpg)](course_report_figures/online-five/gap-length_close.jpg) |

最后一组仍选中五款，但只显示①《空洞骑士》和④《战神》。[长度参照](../analysis/T2Sum/output/benchmark/peer_coverage.csv)沿用人工补充前有主线参考耗时的 68 款，其中 46 款参照充足。②③⑤在该版本缺少目标时长，未绘点，也没有按零值处理。这与时长专题补充后的 69 款共同样本口径不同。

### 附表 E　从节点筛选到过程对照

**起点与结局。** [基线排除记录](../analysis/T0Pre/report.md)中，除正文两项外，96 款出现反向跳跃，77 款节点未通过本体主线等要求，35 款缺结局，31 款结局覆盖高于前一节点，另有 31 款因其他原因排除。[保留样本](../analysis/T1Core/output/report.md)中，9 款无起点标记，7 款有多个，6 款最高结局解锁率并列。未发现推进比越界。

| [比较分母](../analysis/T1Core/output/game_metrics.csv) | 198 款全程中位数 | 183 款全程中位数 |
|---|---:|---:|
| 最高成就解锁率（WWH 基线） | 31.97% | 31.24% |
| 首个有效主线节点覆盖率 | 33.98% | 32.62% |

**类型差异。** [主类型统计](../analysis/T1Core/output/type_analysis/group_summary.csv)按组内全程比中位数减去 183 款总体中位数（32.62%），用未舍入值计算百分点差。Q1～Q3 描述游戏间差异，95% 区间描述中位数的重抽样波动。至少 5 款入图，至少 10 款报告区间。

| 主类型（款） | 中位数 | 相对总体（百分点） | Q1～Q3 | 95% 重抽样区间 |
|---|---:|---:|---:|---:|
| 动作（90） | 35.43% | +2.81 | 22.21%～46.28% | 30.27%～40.41% |
| 冒险（21） | 58.77% | +26.15 | 45.83%～74.01% | 46.58%～70.13% |
| 模拟（16） | 12.58% | −20.04 | 5.61%～21.54% | 6.71%～20.83% |
| 解谜（7） | 73.28% | +40.66 | 70.21%～75.18% | 样本不足 |

[改变筛选条件](../analysis/T1Core/output/type_analysis/sensitivity_summary.csv)后，冒险组仅保留唯一且排首位的起点时有 18 款，全程中位数为 55.49%。将原 21 款按结局拆分，统一结局 13 款为 56.71%，多结局代理 8 款为 65.59%。

**图 5 的两种最大落差。** 括号内为节点区间。集中度等于最大覆盖差除以首末覆盖差，首末覆盖相同时留空。

| 游戏 | 节点数 | 最大覆盖差（百分点） | 最大相对降幅 | 集中度 |
|---|---:|---:|---:|---:|
| 空洞骑士 | 11 | 15.7（2→3） | 26.7%（10→11） | 33.48% |
| 奥德赛 | 12 | 21.0（1→2） | 22.9%（1→2） | 35.41% |
| 33号远征队 | 18 | 8.1（17→18） | 16.9%（17→18） | 16.77% |
| 战神 | 11 | 12.3（2→3） | 16.3%（2→3） | 30.67% |
| 艾尔登法环 | 15 | 5.9（2→3） | 9.3%（10→11） | 17.10% |

**怎样挑选对照案例？** 以下两次筛选都限定同主类型、全程比相差不超过 3 个百分点，各取 3 对不重复游戏。它们刻意突出差异，无法代表常见程度。

- [阶段比较](../analysis/T1Core/output/type_analysis/case_pairs.csv)按两款游戏前段、后段差的绝对值之和降序选例。《Persona 4 Golden》和《Loop Hero》全程比只差 0.14 个百分点，前段比分别为 4.8% 和 97.9%，后段为 83.8% 和 4.2%。
- [过程比较](../analysis/T1Core/output/trajectory_analysis/case_candidates.csv)另要求结局口径相同、各至少 6 个节点、节点数差不超过 2。133 款达到节点数要求，形成 63 对候选。优先选最大相对降幅所在区间中点相距最远的游戏，再比较落差集中度差。《细胞分裂：黑名单》和《死亡细胞》均有 11 个节点，全程比为 43.75% 和 43.80%，最大相对降幅却分别在首段和末段。
