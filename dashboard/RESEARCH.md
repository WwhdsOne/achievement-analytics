# 研究成果接入

从 `/#research/recommendation` 进入研究成果。顶部标签切换五个方向，窄屏下分行显示，正文标注完整题目和负责人。

页面顶部保留「游戏探索」「数据全景」「队列总览」直达链接。推荐与搜索结果使用 Steam 游戏封面，封面可点击进入原 dashboard 的单款详情；推荐卡片另有 Steam 商店链接。封面不可用时保留游戏名占位。

「成果图示」展示 ZZY 原交付的图谱、路径来源截图和两张 AI 辅助评价图，可新标签页打开原图。图示基于2026-10-14历史冻结成果，独立标注日期、评价分母与局限，不随交互推荐刷新。图片复制自 `result/ZZY/figures/` 到 `dashboard/figures/zzy/`，独立同步到服务器持久化目录，部署不依赖个人目录或运行中的推荐服务。仅游戏封面需要联网访问 Steam CDN。

| 方向 | 负责人 | 当前页面 |
|---|---|---|
| 发售年份与潮流类型演变 | 杨金辉 | 发售日期交互趋势、类型趋势、官方分类对照、题材与玩家模式变化 |
| 游戏画像聚类 | 耶美田 | 五类占比、解锁率分布、类型关联、热门作品与 PCA 原图 |
| 可解释推荐 | 朱政宇 | 搜索、组合推荐、年份筛选、贡献与事实来源 |
| 实际完成曲线与游戏用户粘性分析 | 王文海、刘宇翔 | 原始交互简报整页嵌入，六项分析与 1–5 款游戏联动选择 |
| 游戏口碑预测与关联因素 | 王文海 | 五种模型的留出误差、三组高相似标签游戏的好评率对照 |

## 发售年份与潮流类型演变（YJH）

入口：`/#research/trends`。采用 `result/YJH/第二版/` 的四张原图和 `tag-trends.json`，输入指纹 `72834076e47b`，提取时间 2026-10-16，语义分类版本 `2026-10-16.1`。不混用第一版图表，不刷新云库、不重跑研究。

第三版交互页 `result/YJH/第三版/游戏类型年度分布.html` 放在同一方向的顶部 iframe，保留原页全部标签、精选类型、日期播放、排序和图内说明；下方第二版四张图照旧展示。`scripts/sync_yjh_trend.py` 将原 HTML 和两份 CSV 逐字节复制到 `dashboard/yjh/` 的 ASCII 文件名，部署前校验副本与原件一致；Go 静态路由保留原页的中文 CSV 下载 URL。三份文件进入独立持久化内容清单，不打进二进制。交互页是另一份快照，以它自身标注的样本和日期为准，不能与下方第二版图的分母混用。

整体快照为 50,925 款 2026 年以前发售的 `game`，不是全 Steam 总量。按用户要求，页面不再单独展示“标签齐不齐”覆盖率图，仅保留四张原图。类型、题材、玩家模式的标签占比以当年有玩家标签的游戏为分母。折线图 2014–2024，增长榜为 2014→2020，不混用窗口。第一张图下注明：2025 年在 2026-10-16 旧快照中有 10,112 款样本，仅 3,476 款有标签（34.4%），原趋势图未纳入；这不是当前云库覆盖情况的重新核查。多标签可重复计入，占比不要求相加为 100%。

四张 PNG 原字节复制并重命名：`游戏类型占比趋势.png` → `figures/yjh/genre-share.png`、`官方类型占比对照.png` → `official-genre.png`、`题材设定标签增长榜.png` → `theme-growth.png`、`玩家模式标签增长榜.png` → `player-growth.png`。每图可点击放大，图下保留“详情说明”和英文标签中文对照，按用户要求移除横轴、纵轴、统计分母的分块说明；官方对照仅保留一句统计范围差别提示。`Comedy` 在原翻译 CSV 中缺失，仅为展示补译为“喜剧”，记录在汇总的 `label_overrides`，不改原统计。

**官方对照的口径差别**：核对原 `tag_trends.py` 的 `official_query` 与 `build_tables`，官方类型计数包含当年全部样本，分母却为当年有玩家标签的游戏数；并未将官方计数限到有标签子样本。因此本页保留原图、明确公式和范围差别，只把它作为方向上的粗略对照，不把它的百分比解释成有标签样本中的官方类型比例，也不直接比较两张折线的比例高低。未用当前库重算旧版本结果。

`trend-data.json` 为从原交付提取的小型冻结汇总，保留覆盖率、所需增长记录、中文翻译、端点、文件摘要和元数据；原 JSON 没有完整细分类型年度折线序列，页面直接使用 PNG，不补造数据点。Bun 将 `trends.js` 和 `trends.css` 打包进面板前端。JSON 与 PNG 独立持久化，运行不依赖个人目录、Python 服务或额外数据库连接。页面明确标签是 2026 年抓取时的属性，不能将发行结构变动解释成发售当年的热度、销量或玩家偏好变化。

```bash
uv run --with playwright python scripts/check_trend_browser.py --url http://127.0.0.1:8601
```

验收核对原交付 SHA256、输入指纹、原图逐字节一致、增长端点与各年分母、逐图说明与翻译、1440/768/390/320px、图片放大、五方向导航、刷新、失败重试、API 不可达时展示及请求未完成时切换路由。截图写 `/tmp/achievement-trends/`，不入 Git。原研究浏览器脚本已改为检查趋势实页；聚类验收也检查切换到新趋势页。

## 游戏画像聚类（YMT）

入口：`/#research/clusters`。展示五类占比、五张解锁率直方图、三个指标对照、十个标签的富集与覆盖率，以及每类两款热门游戏。图注采用“详情说明”，已按用户要求移除原“怎么看”段落、将“看图说话”改名。原稳健性与方法局限两个折叠区块已移除，页面共 10 张图。手机表格可内部横滑，左侧标签固定；直方图各自标注纵轴刻度，不能直接跨图比较柱高。

标签倍数从 `1.00×` 解释：它表示该标签在本类与全部分析样本中占比相同；高于 1 更常见，低于 1 更少见。采用假设“整体占比 10%”的例子，对照本类 10% / 20% / 5% 分别为 1.00× / 2.00× / 0.50×，避免把倍数误读为玩家比例或实际带标签比例。

正文只改展示名，不改原模型与归属：0=分布较分散、1=中段较集中、2=极低解锁型、3=两头集中型、4=高解锁集中型。原交付的“好玩”“劝退”等体验判断不用于正文类名；PCA 原图保留原标签，并在图下提供与正文类名的对应关系，不把解锁率解释为难度、流程、玩家偏好或弃坑率。

“从点图看分组”一节展示用户指定的 `tier-pca.png` 与 `shape-pca.png`，按原字节复制至 `dashboard/figures/ymt/` 并独立持久化。每图独立解释点、颜色、坐标、分布特点与局限，点击在新标签页打开完整 PNG；手机按宽度缩放。每图抽样 1.2 万款，图例标的是完整类别数量。两图特征空间与颜色分类不同，不能横向按坐标或颜色一一对应；前两轴分别保留约 71% / 49% 的变化信息，不是准确率或玩家偏好分数。

两张图下分别增加“这张图画的是什么 / 横轴 / 纵轴 / 方差百分比”四项说明：坐标是多个指标的综合结果，没有某个原始指标的单位；把全部特征差异视为 100 份，第一张横轴约 57 份、纵轴约 14 份，第二张约 29 份和约 21 份，后者合计约一半（原图分别取整）。未在这两条轴中展开的差异仍存在，不把二维图解释为全部信息。

其后按用户要求补充“主成分 1、2 分别由什么组成”，每图现为五项说明。依据 `result/YMT/cluster.py` 的 `build_full` / `build_shape`：第一图为成就数 log1p、5 项解锁率统计及 4 项占比，共 10 项；第二图为成就数 log1p、3 项形状及 4 项占比，共 8 项，7 项分布指标先扣除对平均解锁率的一元线性拟合值。两者均标准化后进入 PCA，同图两轴使用相同输入、不同权重。原交付只保存解释方差比例、没有保存 PCA 各指标权重，因此页面列输入与处理方式，不猜测具体权重或将某轴等同于单个指标。方差解释补为“数值离平均值有多分散”，再说明百分比为保留差异的比例。

冻结数据在 `cluster-data.json`：从 `result/YMT/cluster-report.json` 提取画像、数量、热门游戏与结构型稳健性，从 `visual.html` 的内嵌 DATA 提取原始直方图数组和标签交叉汇总。两份交付的输入指纹均为 `923685f71ea2`，数据抽取时间 2026-10-17；原 `report.md` 与 `experiments.md` 仍标旧指纹 `6fd8e8990c2a`，本页不采用旧指纹。文件保留输入完整指纹及原交付文件 SHA256，浏览器验收会核对来源摘要和关键数字。

主帧 40,357 款、1,909,971 条成就，每款至少 10 个成就；分布图使用原交付抽样，按游戏等权，五类样本数 1,050 / 1,181 / 169 / 646 / 59，共 3,105 款（数量依据 `figures/shape-density.png` 的标注）。数量、占比与画像使用完整主帧，不能与曲线抽样分母混用。

Bun 将 `clusters.js` 和 `clusters.css` 打包进面板前端。汇总 JSON 与两张 PCA PNG 独立持久化，由 Go 从只读目录提供。生成图表无需运行 Python、调用研究服务或查库。热门游戏链接复用游戏探索页，详情页查询的是当前库，所以可能与冻结快照略有差异。替换研究成果时必须先确认两份源产物指纹一致、重新对照原图抽样量并同步汇总与来源摘要，运行以下验收；不要只改文案中的数字。

```bash
uv run --with playwright python scripts/check_cluster_browser.py --url http://127.0.0.1:8601
```

验收覆盖来源摘要、指纹、关键统计、每张图的读法与结论、1440/768/390/320px、表格横滑、类名定位、游戏详情跳转、导航与刷新、加载失败重试，以及 `/api/*` 不可达时报告仍可展示。截图写 `/tmp/achievement-clusters/`，不入 Git。

## 实际完成曲线与游戏用户粘性（LYX）

入口：`/#research/retention`。**直接 iframe 嵌入刘宇翔的原始交付页**，不做重绘、不改写原页的选择与口径说明。原页是 5.33MB 的自包含单文件（CSS / JS / 数据 / SVG 全内联，无外部 fetch、无 hash 路由、无 `window.parent` 依赖），放进 iframe 即可完整运行；面板只提供容器和「新标签页 / 全屏」两个出口。

原页不是单文件应用：它用相对路径引用 `../docs/` 与 `../analysis/`，所以面板发布的是**整棵目录树**，不是只搬 `index.html`。`scripts/sync_lyx_bundle.py` 从 `result/LYX` 同步 60 个文件、共 17.1MB 到 `dashboard/lyx/`：

| 类别 | 数量 | 路径 |
|---|---|---|
| 入口页 | 1 | `WEB/index.html` |
| 文档 | 3 | `docs/ANALYSIS.md`、`INSTRUCT.md`、`experiments.md` |
| 正式图 01–21 | 21 | `analysis/T1Core/figures/*.png`（01–15）、`analysis/T2Sum/figures/*.png`（16–21） |
| 来源明细 | 35 | `analysis/**/output/**` 的 CSV / JSON |

只同步「页面真的会点到」的文件，不搬整个 `result/LYX`（那里还有 40MB 的 selections 快照和 trajectory 图，原页没有引用）。脚本会逐个核对显式链接、21 张原图与 35 份来源文件在面板目录里都存在，缺一个就报错。

服务端用 `staticTree()` 保留以 `/index.html` 结尾的路径，避免 `http.FileServerFS` 重定向到目录。目录一律返回 404。入口 `GET /assets/research/lyx/WEB/index.html` 由 `frozenPage()` 提供，支持 gzip 协商，解压后与源文件逐字节一致。其他附件通过 `http.ServeContent` 提供。

2026-10-20 起，完整原页与附件保留原字节，独立放在服务器 `/opt/achievement-dashboard/content/`。研究图、聚类与趋势汇总 JSON、历史 `analysis-report.json` 也放在这里。容器只读挂载整个 `content/`，使用 `current` 指向的完整版本。本机从 `dashboard/` 启动默认读取本目录的研究内容，或用 `--content-dir` 指定版本目录，URL 与页内相对链接不变。

部署按文件 SHA256 校验服务器对象的实际字节，只有服务器找不到摘要一致的文件时才上传。`objects/` 保存内容，`releases/` 用硬链接组成完整版本，全部文件验证通过后原子切换 `current`。当前路径缺文件或恢复旧版本时直接复用已有对象，零数据上传。普通代码包不含这些数据；旧版本与对象保留，不自动删除。全新空目录首次部署会上传全部内容。只读挂载不等于备份，服务器备份应覆盖此目录。

首次迁移也检查部署目录里已有的 `data/processed/analysis-report.json`，摘要一致则直接在服务器复制，不重传历史报告；对象缺失但当前版本文件完整时也直接本机修复。只检查清单中同名路径，且拒绝越出显式目录的符号链接；复制后再次校验，历史可变文件不会与新对象共用 inode。本机模拟可加 `--legacy-root /旧部署目录`。

本机验收与仅打包命令均不连接服务器、不读云库：

```bash
bash dashboard/deploy.sh --prepare-only
uv run python scripts/check_dashboard_content.py
```

后者在临时目录中验证首次全传、再次零数据、单文件变化、同大小损坏、缺失文件补回和历史版本保留。若部署进程被强杀后遗留 `content/.install-lock`，确认没有安装进程再手动删除该空目录后重试。

改 `result/LYX` 里的页面或附件之后必须重跑 `python3 scripts/sync_lyx_bundle.py`，否则面板里仍是旧副本；验收脚本会逐字节比对并拦下过期副本。

```bash
uv run --with playwright python scripts/check_retention_browser.py --url http://127.0.0.1:8601
```

验收核对 60 个文件的副本与源逐字节一致、入口页字节与 SHA-256、样本化的相对链接（文档 / T1 图 / T2 图 / 两份 CSV）内容一致、目录不列文件、iframe 内页真的渲染出六段导航、全屏切换与 Esc 退出、路由往返、1440/768/390/320px 外层无横向溢出。截图写 `/tmp/achievement-retention/`，不入 Git。

⚠️ 原页在 390px 宽度下自身有约 14px 横向溢出（`scrollWidth` 374 / `innerWidth` 360），滚动条出现在 iframe 内部，不是面板的布局问题。

## 本机运行

线上使用 [Rust 推荐服务](../result/ZZY/rust-recommendation/README.md)，默认只监听 `127.0.0.1:8606`。本机如已有相同的只读快照和摘要文件，可在仓库根目录运行

```bash
cd result/ZZY/rust-recommendation
cargo run --release --locked -- serve --db build/deploy/recommendation.sqlite --host 127.0.0.1 --port 8606
```

也可从仓库根目录启动 Python 推荐服务，默认端口 8605。

```bash
uv run python result/ZZY/dashboard_service.py
```

缓存保存在已忽略的 `result/ZZY/runtime/dashboard/`。首次为空时使用仓库根 `.env` 在只读一致性事务中加载共享 PostgreSQL，生成快照与图谱并释放数据库连接；后续启动直接核验和加载持久化版本，不重复读库或生成。需要更新数据时显式加 `--refresh-data`，可用 `--env-file` 指定已有数据库配置。查询期间不访问数据库。

另一个终端从仓库根目录构建并启动面板。Bun 生成 `dist/index.html` 和带哈希的 JS、CSS，Go 编译时用 `//go:embed` 内嵌 `dist/` 和 `favicon.png`。修改面板源码后重跑 `bun run build`，再重启 `go run`。

```bash
cd dashboard
bun install --frozen-lockfile --ignore-scripts && bun run build
POSTGRES_HOST=82.157.208.173 go run . --port 8601
```

打开 `http://127.0.0.1:8601/#research/recommendation`。Go 使用 `dashboard/.env` 中的 `RECOMMENDATION_HOST` 和 `RECOMMENDATION_PORT`，按运行的服务选用 8606 或 8605。环境变量优先于文件，显式 `--recommendation-url http://内网地址:端口` 优先于两者；缺失时默认同机8605。推荐服务默认只绑定循环地址，跨机器时配置其 `--host` 或部署配置中的 `RECOMMENDATION_BIND_HOST` 为可达私网IPv4。

## 运行边界

Go 只代理三个 GET 接口：`/api/research/recommendation/meta`、`search`、`recommend`。响应保留原算法排名、解释、数据与算法版本。点评 POST 不在本次接入范围；原补抓 POST 仍返回 404。服务未启动或失联时，成果页显示提示并支持重试，其他面板功能照常工作。

集成入口 `dashboard_service.py` 使用当前源码生成的图谱绑定与完整校验；原 `run.py` 还会检查交付包 `reports/source-map.json` 的文件字节摘要。交付文件格式变化会使原入口拒绝运行，不能把旧交付摘要视为当前集成版本的校验结果。本次没有改写交付包摘要或推荐算法。

面板通过 `bash dashboard/deploy.sh` 独立部署，脚本会在本机自动安装 Bun 依赖、构建前端并交叉编译 Go，`--prepare-only` 也执行相同构建。生产环境仍使用 Go / scratch 面板镜像，服务器无需安装 Bun。推荐容器通过 `bash result/ZZY/deploy.sh` 单独部署。两者读取 `dashboard/.env`，面板接收数据库配置、推荐连接配置和 OSS 下载凭据。推荐容器另从本机 `result/WWH/5/.env` 接收 DeepSeek 配置，SSH 凭据留在本机。服务器 `/opt/achievement-recommendation/runtime` 绑定到容器 `/runtime`，普通部署与重启直接复用。仅 `bash result/ZZY/deploy.sh --refresh-data` 显式更新数据。详细配置与仅打包模式见 [推荐部署说明](../result/ZZY/deploy/README.md)。

## 验收

2026-10-16 已部署到 `http://82.157.208.173:8600/#research/recommendation`。服务器受控重启确认缓存指针不变且不重新读库，推荐与面板健康检查通过；公网桌面/手机的导航、图示、封面与真实推荐验收通过。推荐上游仅监听服务器127.0.0.1:8605。

```bash
uv run --with playwright python scripts/check_research_browser.py --url http://127.0.0.1:8601
```

使用真实推荐数据，检查五方向、桌面/手机、单款原排名、组合和年份筛选、路径来源、空结果、错误重试与路由恢复。截图默认写 `/tmp/achievement-research/`，不入仓库。
