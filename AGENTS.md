## 项目定位

> ⚠️ **任何操作之前，先 `git pull origin main`**——改代码、跑 worker、开面板、查数据、写文档都一样。
> 理由与事故案例见「Git 工作流」一节。

Steam 成就数据分析，**总目标：分析用户和玩家更愿意玩什么样的游戏**。

项目已进入**按方向分工**的阶段：`docs/plan.md` 列出 7 个候选方向，**每人认领一个**，
产物与实验记录放自己的 `result/<缩写>/`。各人方向与进度见 `README.md` 的分工表；
共享的采集管道、已部署面板与数据口径见下文各节。

## 目录约定

```
crawler/    每个数据源一个模块（http.py 共享限速层 · config.py 配置 · registry.py 源注册表
            · store_applist.py 全量 appid · store_search.py 商店枚举
            · steam_api.py · steamspy.py · rawg.py）
cleaning/   抓取编排与入库，**产物是 PostgreSQL 数据仓库**，不是 data/processed
            · schema.sql 数据库唯一真源（表 / 视图 / 源清单）· db.py 连接与 apply_schema
            · writers.py 单源抓取+入库 · seed.py 灌全量游戏 · worker.py gap 驱动回填
            · rawg_keys.py RAWG 密钥池（多 key 协调取用）
            · repair_mapping.py 成就名映射收尾修复（两源顺序不一致时按 percent 重对齐）
dashboard/  内部状态面板，Bun 构建前端，Go 用 //go:embed 将 dist/ 打进二进制。
            后端只读，**没有写接口**。研究原页、图表和报告从只读目录提供。
data/       全部不入 git。processed/ 存建模快照与面板要读的分析报告
docs/       commands.md（命令手册，**日常先看这个**）· sources.md（数据源限额速查）
            · plan.md（选题方向，**每人认领一个**）· experiments.md（面板与整体层面的实验记录）
result/     各人独立交付目录（LYX / WWH / YJH / YMT / ZZY）：产物与实验记录都在这里，
            **不要把个人代码写进公共目录**
learning-logs/  中文日志，每天一个文件
scripts/    独立验收脚本（playwright 浏览器检查面板与汇报页渲染），**不是 pytest 用例**
```

## 数据获取流程（2026-09-17 起：gap 驱动）

**当前数据范围：只取 2026 年以前发售的游戏**（`seed --before-year 2026`，已是默认）。
实测采样估计该范围约 **49,900 款**（占带成就游戏 81,850 款的 61%）；2026 年新作 14.8%、
发售日缺失/未发售 24.2% 都被排除。要改范围用 `--before-year` 或 `--all-years`。

不再靠人工维护的目标清单，改为**全量枚举 + 按缺口回填**：

1. **种子** `uv run python -m cleaning.seed` —— 用 `crawler/store_search.py`
   （免 key）枚举全部**带 Steam 成就的游戏（当前约 81,850 款，数字每日浮动）**，写入 `games`
   + `store_search_games`。成本约 819 次请求，顺利时 1s 间隔约 14 分钟；
   **遇限流会留空洞，需重跑补齐**（重跑会重新发那些页的请求）。
   随后把 (游戏 × 逐款源) 展开物化成 `fetch_tasks` 任务队列。
2. **回填** `uv run python -m cleaning.worker` —— 反复「取缺口 → 抓 → 回填」，
   可随时 Ctrl-C、重跑自动续。进度看 `ingest_progress` 视图，
   「还缺什么」看 `ingest_gaps`。

**规模是运行参数**：`seed --sample N --order random` 先物化一小批跑通验收，
再扩到全量。别一上来就全量——管道有 bug 时不该等几十小时才发现。

要点：

- **数据源清单与限速/配额只在 `sources` 表**（`schema.sql`）与 `crawler/registry.py`
  两处声明，**加源必须同时改两处**（原先有测试断言，2026-10-13 起没有自动兜底了）
- **源分两类**：`bulk`（一次请求覆盖多款：商店搜索 100/次、SteamSpy `all` 1000/次）
  **不进队列**；`per_game`（一次一款）才进 `fetch_tasks`
- `fetch_tasks`（可变**当前状态**·该抓谁）与 `ingest_log`（不可变**审计历史**·何时抓的）
  分工明确，不要混用
- 循环有**终止条件**：`empty` 是确定性终态不重试，`error` 退避重试到
  `sources.max_attempts` 后转 `exhausted`。因此 `ingest_gaps` 单调收敛
- RAWG 等按量计费的源**不暴露剩余额度**（实测响应头无 x-ratelimit），
  配额靠 `api_usage` 自己记账，余额查 `quota_status`
- appdetails 中英文是**两次独立请求**：队列路径下 `appdetails_en` / `appdetails_zh`
  各自只拉自己要的语言；`crawler/steam_api.py` 的 `fetch_official_names()` 一次拉两个，
  **队列里别用**，否则请求数翻倍
- **枚举会遇到限流**：商店搜索实测连续约 30 次请求后开始失败。取不到的偏移记成「空洞」，
  跑完会报空洞数——**有空洞就说明帧不完整**，重跑同一条命令会重新发那些页的请求、只补空洞

### 多机并行（2026-09-17 起）

用多台机器提高吞吐的做法与前提：

- **没有分工表**：任务不预先分配给机器，所有 worker 对等，各自从共享队列**抢占**。
  每批最多 20 条，谁快谁多做。机器异常下线时，其他运行中的节点可在原租约到期后接手未完成的任务
- **抢占是原子的**：`worker` 的 claim 用一条
  `UPDATE ... WHERE (appid, source) IN (SELECT ... FOR UPDATE SKIP LOCKED) RETURNING`
  同时完成「选任务」与「写租约」，所以在租约有效期内，其他节点不会再领到同一条
- **`SKIP LOCKED` 是不卡的关键**：别人锁着的行直接跳过而不是排队等待——否则机器越多
  排队越长，最后比单机还慢
- **租约（`claimed_by` / `lease_until`，默认 5 分钟）**：到期即自动可被重新抢占，
  所以 **worker 崩溃不会让任务永久卡住**，也不需要额外的僵尸任务清理。
  ⚠️ `claimed_by` 只是「主机名:pid」标签，**不是互斥手段**——真正的互斥靠数据库行锁
  与租约时间戳，字符串本身写错/重复都不影响正确性
- **任务粒度是「游戏 × 数据源」而非游戏**：同一款游戏的 6 条任务可能落在两台机器上
  （批次边界处），这是允许的——每个源独立写入且幂等，最终数据与单机跑完全一致
- **前提：所有机器连同一个 Postgres**（`.env` 里改 `POSTGRES_HOST`）。队列、配额账本、
  密钥池都在那个库里。**无本地缓存**，换机器接着跑即可
- **RAWG 是唯一「加机器无效」的源**：20,000 次/月**绑定 API key**，扩容只能加 key，见下
- **SteamSpy 只有按机器的速率限制**（2026-09-22 取消自设的 1000/天上限）：N 台机器
  对它的聚合速率 = N × 1 req/s，不加协调。与 RAWG 的按 key 配额是两回事
- **无成就的游戏会被自动剔除**：`global_ach` 对无成就 appid 返回 403（已归一成
  「确定性无数据」），worker 确认后立即取消该游戏其余任务——**最贵的 RAWG 放在
  最后一个源**（见 `sources.priority`），被剔除的游戏不花配额

⚠️ **唯一会「卡住所有人」的操作是 DDL**（2026-09-22 实际踩到）：
`db init` 要拿 `DROP VIEW` / `CREATE VIEW` 的排他锁，一旦被别的会话挡住（典型是
`idle in transaction` 的滞留连接），排他锁会**排队**，而排在它后面的所有请求
（包括 worker 抢任务）也一并堵住——整个管道停摆。因此：

- **建表/改表只由一个人执行一次**，不要在别人 worker 正跑时改结构
- **不要中途强杀正在执行的 `db init`**：客户端没了但服务端会话仍在等锁，形成死结
- 怀疑卡住时查 `pg_stat_activity`：`state='idle in transaction'` 且 `xact_start` 很旧的
  会话就是元凶，`SELECT pg_terminate_backend(pid)` 清掉即可（worker 会自动重连）

### RAWG 密钥池

**RAWG 任务有评价数阈值（2026-09-18 定，默认 review_count ≥ 100）**：seed 物化任务时
低于阈值的游戏**不建** RAWG 任务（`seed.py` 的 `INSERT_TASKS`，可用
`--rawg-min-reviews` 调整，传 0 关闭）。理由：实测 RAWG 成本 ≈ 6.3 次请求/游戏
（单 key 月配额 20,000 ≈ 只够 3,100 款），而试水证实低评价游戏在 RAWG 上几乎必然
没数据。改阈值 = 改 RAWG 花费预算，帧全量入库后按「达标游戏数 × 6.3 ≈ 所需配额」复核。

RAWG 配额按 key 计，所以 key 放在**共享库**里（不是各机器本地 `.env`），
这样所有机器看到同一份余额并协调取用：

```bash
uv run python -m cleaning.rawg_keys add --key <KEY> --label <谁的>   # 注册
uv run python -m cleaning.rawg_keys list                            # 看各 key 余额
uv run python -m cleaning.rawg_keys disable --key-id 3              # 停用已超额的
```

- 取用接口 `cleaning/rawg_keys.reserve_key`：**原子地**挑一个本月还有余额的 key 并计数 +1；
  `worker` 启动时把它注入 `crawler.rawg.set_key_provider`，每次真实请求消耗一次
- ⚠️ **判断「能不能抓 RAWG」只认 `crawler.rawg.key_available()`**（池子已注入 provider
  **或** 本地 `.env` 有 key）。不要只看本地 `.env`——2026-09-23 曾因此在多机场景下把
  RAWG 任务误判为未配置、烧成终态 `skipped`（该 footgun 函数 `config.rawg_enabled()` 已删除）
- `rawg_key_status` 视图**刻意不暴露 key 明文**（只给尾 4 位），避免查额度时把密钥
  读进终端或日志
- ⚠️ RAWG 条款：免费档限**非商业用途**，且要求使用数据的页面加 RAWG 回链。
  本项目是课程项目符合非商业；**回链要求在最终报告/展示页里必须落实**

## 环境规范

- Python 3.13，统一用 **uv** 原生工作流管理依赖（`pyproject.toml` + `uv.lock`）：`uv sync` 建环境并装依赖
- 依赖变更必须同步 `pyproject.toml` 与 `uv.lock` 并在日志中说明
- 执行脚本统一 `uv run <cmd>`（如 `uv run python -m cleaning.worker`），不必手动 activate
- **数据库跑在腾讯云**（2026-09-17 起不再用本地 Docker；服务器上是 Docker 里的 PostgreSQL）：
  `.env` 里配 `POSTGRES_HOST` / `POSTGRES_PORT`（**本项目当前是 15432**，不是默认 5432）/
  `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD`
- ⚠️ **自建库不支持 SSL**：`POSTGRES_SSLMODE=require` 会直接连不上（2026-09-18 实测），
  留空或注释掉；托管型云库（如阿里云 RDS）才需要
- ⚠️ **云库是共享的**：**建表/改表只走 `uv run python -m cleaning.db init`，且只由一个人执行**
  （worker/seed 启动仅校验、不碰 DDL）。多机同时 init 会争排他锁，排他锁排队会把所有请求
  （含大家抢任务）一起堵住——2026-09-22 实际踩到，详见「多机并行」一节
- DB 连接参数读 `.env`，统一走 `crawler/config.py`
- ⚠️ **删库 = 丢掉 RAWG 配额账本**：`api_usage` 与密钥池用量都在库里，删库会让当月已用
  次数归零、密钥池「看起来」满额。删库前先记下 `quota_status` 与 `rawg_key_status`
- **只用公开数据源**；唯一的例外是 **RAWG**（评分 / 时长 / 弃坑率 / 题材标签），其 key 放项目根目录 `.env`（不入 git），读取统一走 `crawler/config.py`
- IGDB 已于 2026-09-15 放弃，不要复活：它需 Twitch OAuth2，而 Twitch 两步验证在国内手机号上走不通；其时长/评分价值已被 RAWG 覆盖

## 面板部署（2026-10-13 起：Go 单文件 + scratch 镜像）

面板（`dashboard/`）后端是 **Go、只读**。Bun 生成 `dist/index.html` 和带内容哈希的 JS、CSS，
Go 编译时通过 `//go:embed dist favicon.png` 内嵌界面。`dist/` 会在构建时重建，请改源文件。
**`dashboard/` 是自包含的**，`package.json`、`bun.lock`、`go.mod`、`.env`、`Dockerfile`、
`docker-compose.yml` 和 `deploy.sh` 都放在这个目录里，仓库根目录不放任何面板相关文件。

跑在腾讯云那台机器的 Docker 里，公网 `http://82.157.208.173:8600`。部署 = 在本机跑一条命令：

```bash
bash dashboard/deploy.sh
```

部署脚本在本机自动用 Bun 按锁文件安装依赖并构建前端，再用 `go build` 交叉编译 linux/amd64。
加 `--prepare-only` 可在本机完成校验和打包后退出。正式部署会上传到
`/opt/achievement-dashboard/`，同步独立持久化的研究内容，执行 `docker compose up -d --build`，
再从服务器和本机探活并确认写接口返回 404。服务器无需安装 Bun、Go、Git 或 Python。

凭据全在 `dashboard/.env`（**不入 git**），脚本只读同目录这一份，**不读仓库根的 `.env`**。
`.env` 里两段**各自独立填写、原样使用**，脚本不做任何改写：

- `DEPLOY_HOST` = 服务器地址，只给 `deploy.sh` 登录用
- `POSTGRES_HOST` = 数据库地址，原样传给容器连库。面板与库同机、容器走 host 网络，
  所以填 `127.0.0.1`

本机预览先在 `dashboard/` 构建前端，再用环境变量临时覆盖数据库地址（优先于 `.env`）。

```bash
cd dashboard
bun install --frozen-lockfile --ignore-scripts && bun run build
POSTGRES_HOST=82.157.208.173 go run . --port 8601
```

修改前端后重跑 `bun run build`，再重启 `go run` 或重新编译并运行二进制，刷新浏览器即可看到变更。

部署脚本只把 `POSTGRES_*`、推荐服务连接配置 `RECOMMENDATION_HOST/PORT` 与 OSS 下载凭据传上去，
**SSH 账号密码不出本机**。面板启动时会把实际连的库打进日志（`数据库：host:port/db`），
一眼能确认 `.env` 填对没有。

登录用账号密码（sshpass 在 macOS 上没有，脚本用 `expect` 应答）。

**第二个部署：可解释推荐服务**（ZZY 方向，`result/ZZY/`）是独立部署包——自己的脚本、Compose 项目与
数据卷，默认装在 `/opt/achievement-recommendation/`，容器只监听 `127.0.0.1:8605`，**不需要对公网开放**：

```bash
bash result/ZZY/deploy.sh                   # 部署推荐服务并等待数据/图谱就绪
bash result/ZZY/deploy.sh --refresh-data    # 仅需要更新数据时显式从共享库刷新
bash result/ZZY/deploy.sh --prepare-only    # 只在本机打包检查，不连服务器
```

两份脚本**共用同一份 `dashboard/.env`**（都只读、不改写）。`RECOMMENDATION_HOST/PORT` 是面板**去找**
推荐服务的客户端目标，`RECOMMENDATION_BIND_HOST` 是推荐容器**自己监听**的地址——名字相近、方向相反。
完整用法（参数、环境变量、数据卷语义、跨机部署、排障）见 `docs/commands.md` §10。

为什么从 Python 改成 Go（2026-10-13）：原版为了拿 `REPORT_PATH` 一个常量导入了
`modeling.regression.dataset`，那个模块顶层 `import numpy/pandas`，于是把 pandas、scipy、
scikit-learn、shap、numba、llvmlite、matplotlib、seaborn、plotly 整套科学计算栈拖进了运行
镜像——实测 wheel 下载约 600MB、2 核服务器上构建超过 11 分钟。换 Go 后镜像 16MB、
容器内存约 6MB、构建秒级。**别再往面板里引 Python 依赖**，这条收益就是这么来的。

形态要点：

- **没有写接口**。数据已抓完，原先的「立即抓取」整个删掉了（路由、前端按钮、Python 写路径）。
  面板只读，补数据走 CLI：`uv run python -m cleaning.worker --appid <id>`。因此也不存在
  「只读开关」——`POST /api/game/crawl` 落到兜底路由直接返回 404
- `--rate-limit 60`：每个 IP 每分钟对 `/api/*` 的请求上限，由 compose 传入。**循环地址豁免**，
  因为容器健康检查（每 30 秒一次）和服务器本机的浏览器验收都会连发 `/api/*` 请求。只限
  `/api/*` 而不限静态资源——限了会让限流期间的页面渲染残缺。这只是挡手滑与爬虫的量级：
  状态在进程内存里、重启即清零、多出口 IP 也能绕过，**不是 DDoS 防护**
- **反复触发限速会被封禁**：同一 IP 累计被拒（429）2 次即封禁 8 小时，期间 `/api/*` 一律
  429（`Retry-After` 为剩余秒数）。被拒计数不随窗口滑动清零，所以一轮爆发超额很多次也会
  立刻被封。封禁同样只在进程内存里，重启容器即清零；封禁事件会打进容器日志（`已封禁 <ip>`）
- **镜像 `FROM scratch`**：没有 shell、没有包管理器、没有第三方基础镜像。代价是容器内的
  健康检查只能由二进制自己做（`/dashboard -health`），compose 的 `healthcheck.test` 就是这么写的
- 容器 `network_mode: host`：容器内 `127.0.0.1:15432` 就是宿主上 Docker 里的 PostgreSQL，
  所以 `dashboard/.env` 里的 `POSTGRES_HOST` 填 `127.0.0.1`，原样传给容器
- 容器以 root 运行：`data/` 是 bind mount，避免容器 uid 与宿主属主两层权限打架
- 连接池上限 4（`dashboard/db.go`）：云库连接数是**全组共享预算**，面板只是只读展示。
  实测连接被占满时面板直接 500（`FATAL: sorry, too many clients already`），所以刻意压小并
  **全程共用一个池**，不要改成每请求新建

⚠️ **公网可达还需要在腾讯云控制台放行入站 TCP 8600**——这一步只能在控制台做。踩过一次的坑：
没放行时表现为「curl 说 Connected，然后 Empty reply」，很像服务端故障，其实包根本没到主机
（`tcpdump -i eth0` 一个包都没抓到；主机私网 IP 是 10.2.0.2，前面有网关做 NAT 与安全组），
是前置网关代答了握手。遇到这个症状先查控制台，别去改代码。

**部署脚本绝不碰的三件事**（既有铁律在部署场景下的延续）：

1. **不跑 `cleaning.db init`**：DDL 只能由一个人手工执行一次，并发的 DDL 会把所有 worker
   堵在锁队列上（见「环境规范」）
2. **不把部署凭据传上服务器**。SSH 账号密码留在本机 `dashboard/.env`，仅传递容器运行所需的
   数据库、推荐连接和 OSS 下载配置。`.dockerignore` 将 `.env` 排除在镜像构建上下文之外
3. **不在那台机器上起 `worker`**：它只有 2 核，面板和 PostgreSQL 已经在抢资源

`data/processed/analysis-report.json` 是面板 `/api/analysis` 的数据源，**不入 git**，由部署脚本
按内容摘要独立同步到 `content/`。⚠️ 它是 2026-10-01 固定快照的历史产物——生成它的 `modeling/` 已于
2026-10-14 删除，**再也不能重新生成**；「游戏探索」入口直接只读查云库，不依赖它。
Q2 的实验记录迁在 `docs/experiments.md`。

## 数据规范

- **PostgreSQL 是唯一事实源**（2026-09-17 起废除本地文件缓存）：抓到的数据只进云库，
  各源表（`games` / `store_search_games` / `achievements` …）就是原始记录。
  **因此云库必须开自动备份**（按天快照）——废缓存后「删库」等于全部重抓 + 重花 RAWG 配额
- 抓取时间由 HTTP 层记录（`crawler.http.last_fetched_at`，成功拿到响应的时刻），
  落在 `ingest_log.fetched_at`。它是「数据何时获取」，不是「何时写库」
- `data/` 分层：`interim/` → `processed/`。管道的原始产物全部在 PostgreSQL；
  `processed/` 里只有建模快照与面板要读的分析报告（均不入 git）
- **原始数据不进 git**，git 只跟踪代码与 schema
- schema 变更必须同步更新 `cleaning/schema.sql`（**唯一真源**）；**建表/改表只能通过
  `uv run python -m cleaning.db init`**（幂等），worker/seed 启动时不碰 DDL、只校验就绪
- **成就名称映射是硬性要求**：全局完成率接口给的是 API 内部名（如 `ACH41`）+ percent，
  展示名从 Steam 社区成就页取；两源**顺序一致**，按位对齐即完成映射（2026-09-15 实测）。
  映射结果落在 `achievements.api_name` → `achievements.display_name`；
  建模与报告**只允许用 `display_name`**，禁止内部名出现在正式分析与报告中。
  ⚠️ 顺序一致用**逐位容差**判定（≤0.5 个百分点视为一致，两源有 ≤0.1 的舍入/缓存差，
  精确比较会误报）；判定不通过的记进 `mapping_issues` 台账。
  **全量跑完后必须收尾**：`uv run python -m cleaning.repair_mapping --from-issues`
  （按 percent 重对齐，两源免费不花 RAWG 配额），建模时过滤 `resolved=false` 的 appid
- 全局完成率 percent 随抓取批次漂移，建模必须绑定固定数据版本：在 `dataset_versions`
  登记版本号；追溯真实抓取时间看各源表的 `fetched_at` 与 `ingest_log.fetched_at`

## 爬虫规范（硬性）

- **限速按源配置，不是一刀切 1s**。权威清单在 `sources` 表（`schema.sql`）与
  `crawler/registry.py`：多数源 ≥1s，**SteamSpy `request=all` 是 60s**（官方文档）。
  计时**按 host 分桶**，不同站点互不排队。限额速查见 `docs/sources.md`
- **反爬挑战 / 限流自动挂起源，不烧任务**（2026-09-24 挑战，2026-09-27 补限流）：
  站点返回 Cloudflare 挑战（403/503 + `cf-mitigated: challenge` 或挑战页特征串）或
  限流 429（按 `Retry-After` 等待重试后仍 429）时，HTTP 层抛
  `crawler.http.SourceUnavailable`（子类 `SourceChallenge` / `SourceThrottled`），
  worker 把任务**放回 pending（attempts 不变）**并本轮挂起该源。后者不做快速重试：
  挑战窗口是分钟级，429 退避 2s/4s 也是白烧。
  ⚠️ **绝不能**让这类失败被上层当成「这个源没有数据」——那会落成终态
  `empty`/`skipped` 永久丢数据（2026-09-27 实测：429 被吞成 empty，
  7,402 条 appdetails 任务被判「无数据」，事后重抓 93% 其实有数据）
  ⚠️ 判据必须区分**业务 403**（如全局成就率接口对「无成就」返回 403，是确定性无数据）
  与挑战 403，混淆会把游戏误判成无成就并连带剔除其余任务
- **请求失败 ≠ 没有数据**：抓取层要么拿到数据、要么抛异常（走 error 重试），
  **不允许**「失败 → 返回空 → 上层记 empty」的路径——empty 是终态，判错就永久丢。
  终态可复核：`uv run python -m cleaning.requeue_empty --status empty,exhausted --apply`
- **没有缓存层**（已废除）：防重复靠 `fetch_tasks` 的任务状态——已完成的任务不会被
  重跑；多机共享队列，不需要本地缓存
- 失败重试 ≤ 3 次，且**重试之间必须有指数退避**（2s / 4s，封顶 30s）。没有退避时几次尝试会
  挤在同一个限流窗口里全部撞墙——实测把一次 819 页的枚举在第 32 页整轮打断（2026-09-17）
- 失败记录到日志，**不中断整体任务**；批量枚举再包一层页级重试，取不到的偏移记「空洞」并继续翻页
- 按量计费的源（RAWG）**不暴露剩余额度**（实测响应头无 x-ratelimit 字段），
  每次真实请求都要在 `api_usage` 记账，否则无从判断还能抓多少
- 不爬任何需要登录态才能访问的页面
- appdetails 实测**不支持批量**（多 appid 返回 400，2026-09-15 验证），单 appid 请求

## 代码规范

- 模块化优先：函数单一职责，方便后期替换
- **不写测试用例**（2026-10-13 起）：项目不维护 `tests/`，**也不要新增 pytest 用例**
  （已删除全部历史用例）。要验证改动就真实跑一遍，或用 `scripts/` 下的浏览器验收脚本
- 公共函数必须有类型注解与 docstring
- 统一用 `rg` 替代 grep 检索代码
- 可视化配色遵循中国股市惯例之外的通用色板；涨跌类图表才用红涨绿跌
- 随机过程必须设 `random_state=42`，保证实验可复现

## 实验规范

- 每次实验记录：日期、数据版本、口径、参数、指标与结论，写在自己的
  `result/<缩写>/experiments.md`；与面板相关的记在 `docs/experiments.md`
- **baseline 先行**：任何高级模型上线前，必须先有简单对照组
- 结论措辞不得越界：观察性聚合数据只能讲相关与模型归因（如 SHAP），不能当因果结论

## Git 工作流（全组统一）

远程仓库：`origin` → https://github.com/WwhdsOne/achievement-analytics.git

> ⚠️ **任何操作之前，先 `git pull origin main`**（2026-10-13 起）。
> 不管你要做的是改代码、跑 `worker`、开面板、查数据还是写文档，**动手前第一件事就是拉最新代码**。
> 理由：全组共用同一个云库、同一份数据，且只有 `main` 一个分支——本地落后时你跑的可能是
> 已被修掉的旧版本。代价很实在：429 限流被吞成终态 `empty` 那次，落后一台机器就多烧一批任务；
> RAWG 凭据判据那次也是修复只在别的分支上、跑 main 的机器拿不到。

1. **只用 `main` 一个分支**（2026-10-13 起）：直接在 `main` 上提交推送，
   **不要再建 `feat/xxx` 之类的功能分支**；本地/远程若残留其他分支，合并进 `main` 后删掉
   （`git branch -d <名>` + `git push origin --delete <名>`，删前先确认它没有独有提交）。
   理由：全组共用同一个云库、同一份数据，代码分支只会让各机器跑的版本不一致——
   之前就有过「修复只在功能分支上、队友跑 main 拿不到」的情况（429 限流修复差点漏推）
2. commit message：`<scope>: <做了什么>`，中文描述，如 `crawler: 增加成就时间戳字段`
3. 每日流程：**code/debug → commit → 写中文日志 `learning-logs/YYYY-MM-DD.md` → push**
4. 日志格式：今天做了什么 / 遇到什么坑 / 明天计划，坑与解法必须写清，供队友检索
5. **不要擅自提交**：改动做完先停下汇报，等明确说"提交"再 commit。`commit` / `amend` / `push` 都必须等明确指示，不要顺手做

## 禁止事项

- 禁止把爬取到的原始数据提交进仓库（`data/` 全部不进 git）
- 禁止把 `.env` 提交进仓库（内含 RAWG key；`.gitignore` 已挡，但新增密钥文件时务必确认）
- 禁止跳过 baseline 直接上深度模型
- **云库必须开自动备份**（按天快照）：数据只存在库里，没有本地缓存兜底
- 禁止用未映射的 API 内部名称（如 `NEW_ACHIEVEMENT_1_1`）出现在正式分析与报告中
- 禁止让部署脚本跑 `cleaning.db init`、写 `.env`、或在服务器上起 `worker`（见「面板部署」）
- 不确定的设计决策先确认，不要自行拍板改 schema
