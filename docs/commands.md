# 命令手册

> 数据获取侧的日常操作速查。口径细节见 [项目约定](../AGENTS.md)，限额见 [数据源清单](sources.md)。
> 除非另有说明，所有命令在项目根目录执行。

面板完整数据下载的配置、次数限制与部署说明见 [数据下载](data-download.md)。

## 0. 环境准备（每人一次）

```bash
git clone https://github.com/WwhdsOne/achievement-analytics.git
cd achievement-analytics
uv sync                                  # Python 3.13，自动建环境
cp .env.example .env                     # 然后填好数据库与 key
```

`.env` 必填项：

| 变量 | 说明 |
|---|---|
| `POSTGRES_HOST` / `POSTGRES_PORT` / `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | 共享云库（所有人填同一组值，这是多机并行的前提） |
| `STEAM_API_KEY` | 全量 appid 枚举使用；key 保密，不在聊天或日志中传递 |
| `RAWG_API_KEY` | 可不填——key 应注册进密钥池（见 §4）；没有 key 的机器上 RAWG 任务会退避重试，不阻塞其他源 |

⚠ 自建库**不要**设 `POSTGRES_SSLMODE`（服务器不支持 SSL）。

## 1. 数据库初始化（全组只跑一次，已由组长完成）

```bash
uv run python -m cleaning.db init      # 应用 schema.sql，唯一改表结构的入口，幂等
uv run python -m cleaning.db status    # 检查库是否就绪
```

- `worker` / `seed` / `rawg_keys` 启动时**只校验**、不建表——队友不可能意外改共享库结构
- 要改 schema：先在自己本地验证，再走 `db init`，并同步 `cleaning/schema.sql`

## 2. 种子 seed（组长已完成，队友一般不用碰）

```bash
# 全量枚举 + 物化任务队列（约 819 次请求、14 分钟）
uv run python -m cleaning.seed --materialize

# 帧已入库后，只补物化任务（秒级、幂等，日常用这个）
uv run python -m cleaning.seed --no-enumerate --materialize

# 冒烟：只枚举前 N 款看数据形态（非随机，别当分析样本）
uv run python -m cleaning.seed --limit 300 --materialize

# 从完整帧随机抽 N 款先跑（无偏）
uv run python -m cleaning.seed --no-enumerate --materialize --sample 1000
```

| 参数 | 默认 | 说明 |
|---|---|---|
| `--before-year N` | 2026 | 只枚举该年份以前发售的游戏；`--all-years` 关闭 |
| `--sort` | `Released_DESC` | 枚举排序；**只有它能保证低漂移与提前停止的完整性**，别改 |
| `--materialize` | 关 | 物化 `fetch_tasks` 任务队列 |
| `--sample N` / `--order` | — | 只给 N 款建任务；`random`（帧完整时无偏）/ `review_count`（热门优先）/ `appid` |
| `--rawg-min-reviews N` | 100 | RAWG 任务的评价数阈值，0 = 不设限（改阈值 = 改 RAWG 预算） |

要点：
- 枚举**每次都会真实重发**那 819 页请求（无缓存层），帧完整后一律加 `--no-enumerate`
- 物化只**增**不**删**：已存在的任务不会被重置或撤回；调 RAWG 阈值口径需先删对应行再物化
- 结束时报告「空洞」数——**空洞 > 0 说明帧不完整**，重跑同命令只补洞

## 3. 回填 worker（日常，随便开）

```bash
uv run python -m cleaning.worker              # 跑到抢不到任务为止，可随时 Ctrl-C
uv run python -m cleaning.worker --progress   # 只看各源进度，不干活
uv run python -m cleaning.worker --dry-run    # 看接下来会抓什么，不发请求
uv run python -m cleaning.worker --limit 10000   # 只处理 10000 个任务（试跑）
uv run python -m cleaning.worker --source rawg              # 只跑某个源
uv run python -m cleaning.worker --exclude steamspy         # 挂起某源跑其余（源临时不可用）
uv run python -m cleaning.worker --appid 367520             # 单游戏全流程（调试）
uv run python -m cleaning.worker --prune      # 批量剔除「无成就」游戏的剩余任务后退出
```

- 所有节点从同一张 `fetch_tasks` 表领取任务，每批最多 20 条。每条任务是一个游戏和一个逐款数据源的组合。一个短事务使用 `FOR UPDATE SKIP LOCKED` 跳过已锁行，同时写入租约。有效租约内其他节点不能再领取该任务。
- 每条完成后写回并清掉租约。整批处理完即领下一批。节点异常退出时，未完成任务在原有 5 分钟租约到期后才可重新领取。如果所有节点都已退出，需启动 worker 继续处理。
- 「还缺什么」看 `ingest_gaps` 视图，「进度」看 `ingest_progress`

## 4. RAWG 密钥池

```bash
uv run python -m cleaning.rawg_keys add --key <KEY> --label 张三   # 注册（可重复注册更新）
uv run python -m cleaning.rawg_keys list                           # 各 key 余额（只显示尾 4 位）
uv run python -m cleaning.rawg_keys disable --key-id 3             # 停用超额 key
uv run python -m cleaning.rawg_keys enable  --key-id 3             # 重新启用
```

- key 存**共享库**，所有机器看到同一份余额；worker 每次请求原子取一个有余量的 key
- 余额速查 SQL：`SELECT * FROM rawg_key_status;`（本月用量 / 剩余 / 今日用量）
- 配额按 key 计（20,000 次/月/key），**加机器无效，扩容只能加 key**
- 条款义务：非商业（课程项目符合）+ 使用页加 RAWG 回链（最终报告必须落实）

## 5. 配额与进度速查（只读 SQL）

```sql
SELECT * FROM ingest_progress;   -- 各源任务分布（ok/empty/skipped/err/待抓/可执行）
SELECT * FROM ingest_gaps;       -- 还缺什么（error / exhausted 的任务清单）
SELECT * FROM quota_status;      -- 各源今日/本月配额余量
SELECT * FROM rawg_key_status;   -- 逐 key 余额（不含明文）
```

## 6. 采集结果验收

先用 `uv run python -m cleaning.worker --progress` 查看各源进度，再按第 5 节查询剩余缺口。
需要排查单款游戏时，可按 AppID 查看最近的采集记录。

```sql
SELECT source, status, fetched_at
FROM ingest_log
WHERE appid = 440
ORDER BY fetched_at DESC
LIMIT 10;
```

## 7. 场景速查

| 场景 | 命令 |
|---|---|
| 新队友第一天 | `uv sync` → 配 `.env` → `worker --progress` 看一眼 → 直接 `worker` 开抢 |
| 全量开跑（只做一次） | 组长跑 `seed --materialize` 物化全部任务，之后大家只跑 `worker` |
| 中途断了 | 直接重跑同一条 `worker`，自动续 |
| **某源临时不可用**（如 Cloudflare challenge / 整站 403） | 现在会**自动处理**：worker 识别挑战后把任务放回队列、本轮挂起该源，日志会打印「遭到反爬挑战，本轮挂起」。想手动挂起用 `worker --exclude steamspy`；探测恢复：`curl -s -o /dev/null -w "%{http_code}" "https://steamspy.com/api.php?request=appdetails&appid=440"` 返回 200 即恢复 |
| **全量跑完后的收尾（必做）** | `uv run python -m cleaning.repair_mapping --from-issues` —— 把台账里「成就两源顺序不一致」的游戏按 percent 重对齐修复（两源免费，不花 RAWG 配额）。跑完 `mapping_issues` 里 `resolved=false` 应为 0；建模时用 `WHERE appid NOT IN (SELECT appid FROM mapping_issues WHERE NOT resolved)` 过滤兜底 |
| 怀疑某游戏数据有问题 | `worker --appid <id> --limit 6` 单款重抓（先 `DELETE` 该款任务行可强制重跑） |
| RAWG 快没额度了 | `rawg_keys list` 看谁还有余量；都耗尽就等下月或加 key |
| 改了代码想提交 | **项目不维护测试用例**（`tests/` 已于 2026-10-13 删除）：把受影响的命令真跑一遍确认没问题；commit message 用 `<scope>: <中文>` |

## 8. 状态面板

本机预览需要 Bun 和 Go。从仓库根目录进入 `dashboard/`，按 `bun.lock` 安装依赖并构建前端，
再启动只读面板。Go 会读取同目录的 `.env`，自动查找 `../data/processed/` 中的历史报告。

```bash
cd dashboard
bun install --frozen-lockfile --ignore-scripts && bun run build
# 临时覆盖 .env 中供容器使用的 127.0.0.1。端口已占用时换另一个。
POSTGRES_HOST=82.157.208.173 go run . --port 8601
```

打开 `http://127.0.0.1:8601/`。本机默认不限速，在启动命令末尾加 `--rate-limit 60`
可启用与线上一致的限速，循环地址仍豁免。

`bun run build` 用 `build.ts` 重建 `dist/`，将入口模板 `index.html` 中的脚本和样式地址替换为
`/assets/<名称>-<哈希>.<扩展名>`。Go 编译时通过 `//go:embed dist favicon.png` 内嵌界面。
修改前端源码后，先重跑 `bun run build`，再重启 `go run` 或重新编译并启动二进制。
依赖发生变化时先重跑安装命令。首页每次复用前校验 ETag，带哈希的构建资源可缓存一年。

```bash
# 在另一个终端从仓库根目录做浏览器验收，需安装 Google Chrome
uv run --with playwright python scripts/check_dashboard_browser.py --url http://127.0.0.1:8601
```

展示入口：`http://127.0.0.1:8601/#explore`。游戏数据故事与 AppID 查询已合并为「游戏探索」，直接只读查询云库，不依赖分析报告。搜索框常驻首页，支持游戏名、AppID 和 Steam 商店链接。发现入口展示热门、成就数量较多、免费游戏，当前展示集合可按评价数/好评率/成就数重新排序。详情含常见/稀有成就、三平台评分、玩家标签票数、同开发商作品与同名成就趣味对照，「更多游戏信息」默认展开（完整成就清单与数据详情折叠）。旧 `#analysis/*` 和 `#game` 地址自动转到新入口。队列总览保留。

首次打开首页时会显示给鲍鹏老师的欢迎弹窗。点击「进入成就星图」、右上角关闭按钮或按 Esc 即可进入首页。同一标签页关闭弹窗后刷新不会重复显示。演示时可在新标签页直接输入首页地址，直接访问研究页或游戏详情的链接会跳过弹窗。

「数据全景」右侧的白金奖杯可用鼠标或手指横向拖动旋转。点击旁边的按钮可以暂停或继续。开启系统「减少动态效果」后默认显示静态奖杯，可手动开启动画。不支持 WebGL 2 时保留静态图。首页欢迎弹窗使用原有星形奖杯。

**首页 11 项统计**与「数据全景」共用 `/api/overview`。一次只读查询汇总当前库，结果缓存五分钟。下表字段均在响应的 `counts` 中。

| 首页位置 | 统计口径 | 字段 |
|---|---|---|
| 收录总量 | 游戏款数、成就记录条数、所有来源的游戏与标签关联条数 | `games`、`achievements`、`game_tags` |
| 数据采集规模 | 逐款采集任务数、采集日志条数。一个任务可产生多条日志 | `fetch_tasks`、`ingest_log` |
| 数据采集规模 | Steam 商店索引、Steam 商店详情、SteamSpy 和 RAWG 各表行数。同一游戏可出现在多个来源中，各表不能相加计算游戏数 | `store_search_games`、`steam_appdetails`、`steamspy_games`、`rawg_games` |
| 统计口径与标签明细 | 仅统计 SteamSpy 的标签关联条数和去重后的标签种数 | `tag_relations`、`distinct_tags` |

「数据全景」（`#overview`）展示玩家标签词云、评价分布与前 1% 游戏的评价份额、成就数量中位数与千成就游戏数量、解锁率低于 1% 的成就占比和免费/付费分布。各项列明分母与缺失量。旧 `#cloud` 地址自动跳转。

开发口径：`随机探索` 在服务端按评价数量前500款均匀抽取一款，页面不展示筛选范围。评价数优先使用 SteamSpy 的好评+差评，任一字段缺失时回退商店搜索记录，同分按 appid 排序；好评率使用同源的计数，零评价时不显示比例；发现列表缓存五分钟。价格字段未保存货币，现有数据混有不同地区金额，因此只展示免费/付费并提供商店链接；在线数标明采集时口径，SteamSpy 已失效的时长字段不展示，成就名称映射有疑义时不展示具名故事。页面保留 RAWG 回链。研究专题通过独立的「研究成果」标签进入。

打开 `/#research/recommendation`，使用标签切换类型潮流、画像聚类、可解释推荐、实际完成曲线和口碑预测。Go 通过 `dashboard/.env` 的 `RECOMMENDATION_HOST` 与 `RECOMMENDATION_PORT` 选择上游，也可以用 `--recommendation-url` 临时覆盖。线上使用 Rust 服务，监听 `127.0.0.1:8606`。本地仍可运行 `uv run python result/ZZY/dashboard_service.py` 使用 Python 版本，默认端口 8605。详见 [研究面板](../dashboard/RESEARCH.md) 和 [Rust 推荐服务](../result/ZZY/rust-recommendation/README.md)。

「发现游戏」切换热门、成就丰富或免费游戏时，旧卡片在新结果到达后翻转退场。右侧按评价数量、好评率或成就数量排序只调整现有卡片的位置。加载期间也可以修改排序，手机端会显示当前排序指标。

点击发现列表或搜索结果里的游戏，数据就绪后封面移到详情页，标题、指标和成就依次出现。点击「返回游戏探索」或用浏览器后退回到列表时，封面会飞回原卡片，落位时响起两段机械扣合声。若已向下滚动到看不见封面，封面从屏幕上方飞入。顶部「游戏探索」仍回到首页。全局静音关闭音效，系统「减少动态效果」跳过转场和归位音效。

首页「多节点并行抢任务」用三个示例节点演示分批领取、写回与到期接手。七个阶段每秒推进一步，发光数据包表示传输方向，橙色逆向流表示租约到期后释放任务。动画可暂停和重播。开启系统的减少动态效果后，点播放按钮才开始。实际进度见「队列总览」。

**主题切换**。首次打开面板默认白天模式，点导航栏的日月按钮切换。偏好保存在当前浏览器的 `atlas-theme`，同一站点的其他标签页会同步。禁用站点存储时只对当前页面生效。战斗座舱保持深色，研究页嵌入的原始报告保留各自配色。

切换主题时，圆形光波从鼠标或触摸位置向外扩散。键盘操作时从按钮中心展开。不支持视图过渡的浏览器直接换色并显示光圈。主导航切换时，首屏标题、指标与卡片分批飞入。系统开启「减少动态效果」可关闭这两类转场。

**星舰突击**需要支持 WebGL 2 的浏览器。点首页「进入驾驶舱」或顶部「星舰突击」，再点「开始出击」。在护盾耗尽前击落 18 架敌机、摧毁母舰上的 6 座炮塔即可获胜。

- 鼠标偏离画面中心、WASD 或方向键转向。Q / E 滚转，X 加速，Shift 加力，C 减速。
- 按住鼠标左键或空格发射机炮。右键或 R 跟踪目标，瞄准框变橙后按 F 发射导弹。
- 触屏用左侧摇杆转向，按住「加力」或「机炮」，轻点「锁定」，瞄准框变橙后点「导弹」。
- 导航栏和驾驶舱的扬声器控制同一套全局静音，驾驶舱中也可按 M。设置在当前浏览器内保存，并在同站点标签页间同步。以前关闭过游戏声音的用户会沿用静音设置。
- 开启声音时预取约 24 KB 的界面音效，首次操作后播放。普通按钮和链接有机械按键声，搜索、随机探索等操作使用更重的锁扣声。滑动页面不会触发按键声。日夜切换有上扬和下沉两种声音，主导航与研究专题在部件落位时播放机械扣合声。开启「减少动态效果」后跳过转场及其声音。游戏音频只在开启声音并出击时加载，暂停或退出会停止播放。
- P 暂停或继续，Esc 退出。也可用右上角按钮。窗口失焦会自动暂停，最高分保存在本机浏览器。

地球贴图来自 NASA Goddard Space Flight Center 的 [Blue Marble（2002）](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/)，由 Reto Stöckli 和 Robert Simmon 制作，取自 [three.js r180 镜像](https://raw.githubusercontent.com/mrdoob/three.js/r180/examples/textures/land_ocean_ice_cloud_2048.jpg)。

「游戏探索」的发现列表、搜索结果、同开发商作品和详情页均显示 Steam 封面，地址沿用 ZZY 推荐页的 `https://cdn.akamai.steamstatic.com/steam/apps/<appid>/header.jpg`。由浏览器直接联网加载，不入库；列表封面可点击进入原游戏详情，详情封面链接商店，图片失败保留游戏名占位。

⚠️ **原 Q2 建模代码（`modeling/`）已于 2026-10-14 删除**——项目改为按 `docs/plan.md` 的方向
分工，各人产物放 `result/<缩写>/`，实验记录也迁到各自目录（面板相关的在
[experiments.md](experiments.md)）。当时生成的 `data/processed/analysis-report.json`
（不入Git）仍在，但**再也不能重新生成**。

## 9. 面板部署（腾讯云，Go 与持久化静态内容）

本机需安装 Bun、Go 和 Python 3，正式上传还需 `expect`。两种打包模式都会自动执行
§8 的依赖安装和前端构建，再交叉编译包含前端的 Go 二进制。`dashboard/` 下保存面板的构建、
配置和部署文件。研究原页、原图与报告独立持久化，镜像 `FROM scratch`。面板跑在腾讯云
（`network_mode: host`，容器内 `127.0.0.1:15432` 即宿主上的 PostgreSQL），公网入口
`http://82.157.208.173:8600`。

```bash
# 一条命令搞定（也可 cd dashboard && bash deploy.sh）
bash dashboard/deploy.sh

# 只在本机编译、校验、打包，不读部署凭据、不连接服务器
bash dashboard/deploy.sh --prepare-only

# 临时目录模拟首次、重复、单文件变更、损坏与缺失文件同步；不读云库
uv run python scripts/check_dashboard_content.py
```

正式部署会将 linux/amd64 二进制、容器配置和内容清单打成 tar 上传至
`/opt/achievement-dashboard/`，按清单同步冻结内容，再执行 `docker compose up -d --build`。
最后从服务器和本机探活并确认补抓接口返回 404。服务器无需安装 Bun、Go、Git 或 Python。

冻结内容独立保存于 `/opt/achievement-dashboard/content/`：`objects/` 按 SHA256 去重，
`releases/` 保存完整版本，`current` 原子指向已校验版本。容器以只读方式挂载父目录，
因此版本切换不需要重建镜像。每次部署验证服务器实际文件字节，缺失、变化或损坏才上传，
未变化时传输的数据文件为零；普通代码 tar 不包含 LYX、研究原图和历史报告。
旧版本保留且不自动清理，服务器备份应覆盖此目录。研究汇总 JSON 同样独立持久化。
首次迁移会复用旧部署目录内摘要一致的历史报告；对象缺失时也可从完整的当前版本
复制修复，均不重新上传。复制后再校验 SHA256，旧目录与冻结对象不共用 inode。
本机默认从 `dashboard/` 读取，`--content-dir /路径/current` 可验证持久化版本，
使用其报告时另传 `--report /路径/current/data/processed/analysis-report.json`。

配置全在 **`dashboard/.env`**（不入 git，也**不读仓库根的 `.env`**）。两段各自独立填写、
原样使用：

| 键 | 用途 |
|---|---|
| `DEPLOY_HOST` / `DEPLOY_USER` | 服务器地址与登录账号，只给 `deploy.sh` 用 |
| `DEPLOY_PASSWORD` | SSH 密码，脚本用 `expect` 免交互应答（macOS 没有 sshpass） |
| `DEPLOY_PATH` / `DEPLOY_PORT` | 部署目录（默认 `/opt/achievement-dashboard`）与端口（默认 8600） |
| `POSTGRES_HOST` / `PORT` / `DB` / `USER` / `PASSWORD` | 数据库地址与凭据，原样传给容器。面板与库同机、容器走 host 网络，所以 `HOST` 填 `127.0.0.1` |
| `RECOMMENDATION_HOST` / `RECOMMENDATION_PORT` | Go面板访问推荐服务的主机与端口，默认127.0.0.1/8605；不用填写http协议 |
| `OSS_ACCESS_KEY_ID` / `OSS_ACCESS_KEY_SECRET` | 正式部署时供面板下载数据使用，仅传入容器运行环境，不写入前端或镜像 |

本机预览见 §8，环境变量优先于 `.env`。面板启动时会打印实际连的库（`数据库：host:port/db`）。

**首次在一台新机器上部署前的准备**：服务器装好 Docker 与 compose 插件；在**腾讯云控制台
放行入站 TCP 8600**。就这两步——部署目录、容器 `.env`、报告文件都由脚本自动铺好。
每次部署都会重新上传容器 `.env`，它只含数据库配置、推荐连接配置与 OSS 下载凭据，
**SSH 账号密码不会离开本机**。

推荐服务（可解释推荐）是**独立部署包**，有自己的脚本、Compose 项目与数据卷，
默认部署到同一台服务器的 `/opt/achievement-recommendation/` —— 完整用法见 **§10**。

服务器上的排障命令（都在 `/opt/achievement-dashboard` 下）：

```bash
docker compose ps                       # 容器在不在、健康状态
docker compose logs --tail 50 dashboard # 面板日志（只有 stderr，不落文件）
docker compose restart dashboard        # 只重启
docker compose down                     # 停掉（公网随即不可访问）

curl -s localhost:8600/api/progress | head -c 200   # 数据接口
curl -s -o /dev/null -w '%{http_code}\n' localhost:8600/   # 静态页
ls -lh /opt/achievement-dashboard/achievement-dashboard  # 面板二进制
ls -lh /opt/achievement-dashboard/content/current/data/processed/analysis-report.json  # 持久化报告
```

排障要点：

- **公网打不开但服务器本机 curl 127.0.0.1:8600 正常** → 十有八九是安全组没放行。
  踩过的坑：没放行时 `curl` 会报「Connected 然后 Empty reply」，很像服务端故障，
  其实包根本没到主机（`tcpdump -i eth0 port 8600` 一个包都抓不到），是前置网关代答了握手
- 面板 500 且日志是 `FATAL: sorry, too many clients already` → 共享云库连接数被占满，
  先去查是不是有机器在并发跑 `worker`。面板自身连接池上限是 4，且全程共用一个池
- 限速与端口写在 compose 的 `command` 里，改完要**重新部署**（`bash dashboard/deploy.sh`）才生效。
  验收脚本（`scripts/check_dashboard_browser.py`）会连发几十个 `/api/*`，**从自己机器打公网
  地址时会被限速**（60 次/分钟）；要跑就先临时把 `--rate-limit 60` 去掉再部署
- **同一 IP 累计被拒 2 次即封禁 8 小时**：封禁期间 `/api/*` 一律 429（`Retry-After` 为剩余
  秒数），错误信息里写明原因与剩余时长。被封大多是一轮爆发超额——第 61 个请求被拒后，
  只要再来 1 个被拒请求就封。谁被封看容器日志（`docker compose logs dashboard | grep 已封禁`）
- 面板是课程内部工具，`net/http` 直接对公网服务，没做请求体大小/超时那类加固。
  已知限度：限速是进程级的，重启容器即清零、多出口 IP 也能绕过——挡手滑和爬虫，不挡 DDoS


## 10. 推荐服务部署（腾讯云，Python 独立包）

可解释推荐（ZZY 方向）是**独立部署包**：有自己的脚本、Compose 项目与数据卷，和面板互不干扰。
默认部署到同一台服务器的 `/opt/achievement-recommendation/`，容器只监听 `127.0.0.1:8605`，
由同机的面板经 host 网络访问，**不需要对公网开放 8605**。

```bash
bash result/ZZY/deploy.sh                        # 部署并等待数据/图谱就绪（默认最多 900 秒）
bash result/ZZY/deploy.sh --prepare-only         # 只在本机生成部署包，不连服务器、不连数据库
bash result/ZZY/deploy.sh --refresh-data         # 仅需要更新数据时，显式从共享库重抽快照与图谱
bash result/ZZY/deploy.sh --health-timeout 1800  # 首次数据准备慢时延长等待（1–3600 秒）
bash result/ZZY/deploy.sh --env-file <路径>      # 用另一份配置（两机所需配置不同时）
```

配置复用 **`dashboard/.env`**（同一个文件，两份脚本都只读不改写）：

| 键 | 用途 |
|---|---|
| `DEPLOY_HOST` / `DEPLOY_USER` / `DEPLOY_PASSWORD` | SSH 登录，只在本机 `expect` 用、**不上传**；可用 `RECOMMENDATION_DEPLOY_HOST/USER/PASSWORD` 单独覆盖 |
| `POSTGRES_HOST` / `PORT` / `DB` / `USER` / `PASSWORD` | 原样传入推荐容器的 `runtime.env`（白名单：只传库、推荐参数、DeepSeek；STEAM/RAWG 密钥不传） |
| `RECOMMENDATION_HOST` / `RECOMMENDATION_PORT` | **面板侧**要访问的推荐服务地址与端口（默认 127.0.0.1:8605），改后重启面板生效 |
| `RECOMMENDATION_BIND_HOST` | **推荐容器自己**的监听地址（默认 127.0.0.1）；跨机时填推荐机器的私网 IPv4 |
| `RECOMMENDATION_DEPLOY_PATH` | 服务器上的推荐目录（默认 `/opt/achievement-recommendation`），禁止与面板目录相同 |
| `RECOMMENDATION_DEEPSEEK_ENV_FILE` | DeepSeek 的 key / model / base_url 从哪个文件读，默认 `result/WWH/5/.env`；也可直接把这三个键写进 `dashboard/.env` |

⚠️ `RECOMMENDATION_HOST` 与 `RECOMMENDATION_BIND_HOST` 名字相近但**方向相反**：前者是面板**去找**谁，
后者是推荐服务**监听**在哪。

脚本会生成两个文件（权限 600、都不进镜像）：`.env` 只含监听地址与端口，供 compose 插值；
`runtime.env` 用 raw 格式承载数据库密码与 DeepSeek 配置，避免 `$`、引号、反斜杠被二次解析。
产物在 `result/ZZY/build/deploy/`（已 gitignore）——**内含数据库凭据与 DeepSeek key，不要分享或提交**。

**前提**：本机需要 `uv`、`ssh`/`scp`、`expect`；服务器需要 Docker 与 **Compose ≥ 2.30**（支持 raw 环境文件），
能拉基础镜像与 Python 依赖。服务器上不需要仓库、Git、Python，也不需要 uv。
推荐服务的依赖是独立最小锁文件（`result/ZZY/deploy/pyproject.toml` / `uv.lock`：httpx、numpy、psycopg、
python-dotenv、SQLAlchemy），不会引入面板那套 Go 镜像，也不改仓库根依赖。

**数据卷**：`/opt/achievement-recommendation/runtime` 绑定到容器 `/runtime`。首次部署若该目录为空，
会只读抽取共享库并生成快照与图谱；之后部署、重建容器、重启都**复用它**，只做完整性核验与内存索引，
不重新读库。缓存损坏时明确失败，不会静默换数据版本；查询期间不连库。

**服务器侧运维**（都在 `/opt/achievement-recommendation` 下）：

```bash
docker compose ps                             # 容器与健康状态
docker compose logs --tail 50 recommendation  # 日志
docker compose restart recommendation         # 只重启（复用现有数据卷）
docker compose down                           # 停掉
```

**排障要点**：

- 部署输出的“成功”以容器内 `/api/meta` 健康检查为准——它只在输入与图谱准备完成后才通过。
  等待失败先看上面的日志，**不需要重新采集数据**；数据准备慢就用 `--health-timeout` 延长
- 改了推荐服务的**端口**：要同时重部署推荐服务（监听端口在容器命令里）**和**重启面板（客户端目标变了）
- **跨机部署**：把 `RECOMMENDATION_HOST`（面板去找的目标）、`RECOMMENDATION_BIND_HOST`（监听地址）、
  `RECOMMENDATION_DEPLOY_HOST`（SSH 地址）都指向推荐机器；此时 `POSTGRES_HOST` 必须是**该机器可访问**的
  库地址。两机所需配置不同就用 `--env-file` 指一份独立配置。推荐服务没有用户登录认证，跨机只走私网转发
- 脚本**不执行** `db init`、`worker` 或训练，也**不会重启面板**；面板与推荐服务各自部署、各自回滚
