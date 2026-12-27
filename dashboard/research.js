import { escapeHtml } from './core.js';
import { assembleTopic } from './motion.js';
/* 五个方向的成果目录；推荐结果直接使用 ZZY 原服务的排名与解释。 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = escapeHtml;
  const fields = {tags: '玩家标签', genres: '游戏类型', developers: '开发商', publishers: '发行商'};
  const topics = [
    {id: 'trends', tab: '类型潮流', title: '发售年份与潮流类型演变', kind: '主线', owner: '杨金辉', scope: '按发售日期播放标签与类型的累计变化，并比较各年份游戏类型、题材和玩家模式的构成。'},
    {id: 'clusters', tab: '画像聚类', title: '游戏画像聚类', kind: '扩展', owner: '耶美田', scope: '把成就解锁情况相近的游戏分成五类，看看各类的分布、常见标签和热门作品。'},
    {id: 'recommendation', tab: '可解释推荐', title: '可解释推荐', kind: '主线', owner: '朱政宇', scope: '选几款你喜欢的游戏，从共同的标签、类型与创作者关系中，发现下一款。'},
    {id: 'retention', tab: '实际完成曲线', title: '实际完成曲线与游戏用户粘性分析', kind: '主线', owner: '王文海、刘宇翔', scope: '自选 1–5 款游戏，联动查看阶段推进、时长投入、口碑与同类参照。'},
    {id: 'reputation', tab: '口碑预测', title: '标签相似，好评率能差多少？', kind: '扩展', owner: '王文海', scope: '先看两款游戏的实际好评率，再用留出的游戏检验模型能预测到什么程度。'},
  ];
  const BADGES = {
    recommendation: '交互成果',
    clusters: '图解报告 · 2026-10-17',
    trends: '交互趋势 · 图解报告 · 2026-10-16',
    retention: '原始交付页 · 2026-10-20',
    reputation: '对照实验 · 2026-10-22',
  };
  let active = '', selected = [], meta = null, metaPromise = null;
  let searchData = null, searchTerm = '', searchOffset = 0;
  let searchToken = 0, recommendToken = 0, searchAbort = null, recommendAbort = null;
  const title = (game, names = {}) => names[String(game.appid)]?.display_name || game.display_name || game.name_zh || game.name || game.name_en || `游戏 ${game.appid}`;
  const score = n => typeof n === 'number' && Number.isFinite(n) ? n.toFixed(6) : '—';
  const number = n => Number(n || 0).toLocaleString('zh-CN');

  /** 封面沿用 ZZY 的 Steam 图片来源，加载失败时保留游戏名占位。 */
  function cover(game, names = {}, compact = false) {
    const id = Number(game.appid);
    if (!Number.isSafeInteger(id) || id <= 0) return '';
    const name = esc(title(game, names));
    return `<a class="rec-cover${compact ? ' rec-cover-compact' : ''}" href="#explore/game/${id}" aria-label="查看《${name}》游戏数据"><span aria-hidden="true">${name}</span><img src="https://cdn.akamai.steamstatic.com/steam/apps/${id}/header.jpg" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="460" height="215"></a>`;
  }

  /** 方法说明：推荐流程图与打分公式，与 Rust 服务 scoring.rs 的实现逐条对应。 */
  function methodSection() {
    const frac = (top, bottom) => `<span class="frac"><span>${top}</span><span>${bottom}</span></span>`;
    const steps = [
      ['搜索并选定种子（1–3 款）', '<p>在冻结快照内按中文名、英文名、常见别名或 AppID 检索；每款种子先过推荐资格校验——缺 SteamSpy 标签、成就摘要缺失、成就名映射未解决等会逐条给出原因。</p>', '任一种子不合格 → 整个查询返回 seed_ineligible，不对其余种子偷偷继续。'],
      ['年份过滤（先筛再算）', '<p>候选必须：通过资格校验、发售年落在起始–结束年份内（含端点）、且不是已选种子。筛后剩余 N 款构成这一次的 IDF 参考集。</p>', 'N = 0 → 返回 no_candidates 空结果，不自动放宽条件。'],
      ['倒排查候选', '<p>在参考集内，与任一种子在「玩家标签 / 官方类型 / 开发商」三类正权重关系上共享至少一个实体的游戏才成为候选；发行商权重为 0，不参与召回，只作为证据展示。</p>', ''],
      ['逐候选 × 逐种子打分（公式 ①–③）', '<p>四类关系分别算 IDF 加权 Jaccard 相似度（②），再按权重线性合成单种子相似度分（③）。所有求和用精确累加（fsum），避免浮点误差。</p>', ''],
      ['等权平均合成总分（公式 ④）', '<p>M 款种子等权合并：total = 相似度分之和 ÷ M。total ≤ 0 的候选直接剔除。</p>', '剔除后为空 → no_shared_relation，不生成任何兜底结果。'],
      ['排序取 Top-K 并回查解释（公式 ⑤）', '<p>按 total 降序、同分取 appid 更小者，保留前 K 款。对每款展开逐条路径贡献（⑤），全部路径贡献相加必须精确重建总分（误差 ≤ 10⁻¹²，否则拒绝展示），每条路径附双端事实编号供回查原始来源。</p>', ''],
    ];
    const formulas = [
      ['①', `idf(e) = ln ${frac('N + 1', 'df(e) + 1')} + 1`, '实体稀有度。e 是一个具体实体（某个标签 / 类型 / 开发商），df(e) 是参考集中同样拥有它的游戏数，N 是参考集游戏总数；+1 为平滑项。越冷门的关系 idf 越大——人人都有的大众标签几乎不贡献分数。'],
      ['②', `sim<sub>f</sub>(s, c) = ${frac('Σ<sub>e ∈ S(f)</sub> idf(e)', 'Σ<sub>e ∈ U(f)</sub> idf(e)')}`, '每类关系的 IDF 加权 Jaccard。s 为种子、c 为候选；S(f) 是双方在该关系上的共享实体集合，U(f) 是并集。分子只数共享，分母含双方独有实体——种子有而候选没有的关系同样拉低相似度；分母为 0（双方该类都空）时记 0。'],
      ['③', `score(s, c) = Σ<sub>f</sub> w<sub>f</sub> · sim<sub>f</sub>(s, c)`, '单种子相似度总分：四类关系的加权线性组合，权重见下表。'],
      ['④', `total(c) = ${frac('1', 'M')} · Σ<sub>s</sub> score(s, c)`, '多种子合并：M 款种子等权平均（零分种子也保留份额，允许部分匹配）；只选一款时 M = 1，即自身分数。'],
      ['⑤', `contrib(e) = w<sub>f</sub> · ${frac('idf(e)', 'Σ<sub>e′ ∈ U(f)</sub> idf(e′)')} · ${frac('1', 'M')}`, '结果页每条「《种子》→ 关系 ← 《候选》」路径旁的贡献值：该关系在这个候选上的原始贡献再乘种子权重。同一候选的全部路径贡献相加恰好等于它的总分（服务端逐款校验）。'],
    ];
    return `<details class="card rec-method"><summary>这些推荐是怎么来的？—— 搜索流程与打分公式</summary>
      <h4>推荐搜索流程</h4>
      <ol class="rec-flow-steps">${steps.map(([title, body, branch], i) => `
        <li>${i ? '<div class="rec-flow-arrow" aria-hidden="true"></div>' : ''}<div class="rec-flow-node"><span class="rec-flow-no">${i + 1}</span><div><strong>${title}</strong>${body}</div></div>${branch ? `<p class="rec-flow-branch">✕ ${branch}</p>` : ''}</li>`).join('')}
      </ol>
      <p class="research-note">服务端固定的执行顺序：年份过滤 → IDF → 排序 → 取 Top-K（filter_order），与上图一致。</p>
      <h4>打分公式</h4>
      <p class="research-note">符号：f 遍历四类关系（tags / genres / developers / publishers）；w<sub>f</sub> 为该类权重；s 为种子游戏，c 为候选游戏，M 为种子数量。</p>
      <div class="rec-formula-list">${formulas.map(([tag, math, note]) => `
        <div class="rec-formula"><span class="rec-formula-tag">${tag}</span><div class="rec-formula-body"><span class="math">${math}</span><p>${note}</p></div></div>`).join('')}
      </div>
      <div class="rec-table-wrap"><table class="rec-table"><caption class="sr-only">四类关系的权重配置</caption><thead><tr><th>关系 f</th><th>数据来源</th><th>权重 w<sub>f</sub></th><th>说明</th></tr></thead><tbody>
        <tr><td>玩家标签 tags</td><td>SteamSpy 主题标签</td><td>0.75</td><td>主要信号：玩家自发打的题材 / 玩法标签</td></tr>
        <tr><td>官方类型 genres</td><td>Steam 官方分类</td><td>0.15</td><td>商店登记的类型</td></tr>
        <tr><td>开发商 developers</td><td>Steam 开发商字段</td><td>0.10</td><td>同一工作室</td></tr>
        <tr><td>发行商 publishers</td><td>Steam 发行商字段</td><td>0.00</td><td>不计分，只展示共同事实</td></tr>
      </tbody></table></div>
      <p class="research-note">朱政宇的知识图谱连接游戏与玩家标签、官方类型、开发商和发行商。推荐沿用原服务的权重与相似度评分，多款游戏按原算法合并贡献，年份先筛选再排名；展开每款结果可回查关系贡献及双端事实编号。</p>
      <p class="research-note">简单对照组为标签相似度基线，本页展示知识图谱推荐。关系相似度不是喜欢概率，当前权重为人为配置、未经独立人工效果验证。共同开发商或发行商也不直接证明玩法相似。</p>
      <p class="research-note">只搜索本次加载的数据快照；可搜索到不代表符合推荐资格。缺少标签、成就摘要或映射未解决的游戏会说明原因。没有符合条件的候选时保留空结果。</p></details>`;
  }
  /** 原交付图示与实时推荐分开标注，避免把历史辅助评价当作当前效果。 */
  function figures() {
    const images = [
      ['current-knowledge-graph.png', '一份推荐，经过哪些关系', '以艾尔登法环与 DARK SOULS II: Scholar of the First Sin 为例，展示开发商、类型和标签路径及其贡献。'],
      ['current-path-explanation.png', '从路径回查原始事实', '展开同开发商路径，查看贡献计算及双端来源；这是一张历史解释界面的截图。'],
      ['ai-method-comparison.png', '标签基线与图谱方法对照', '14 个共同完整查询，Top-5 的 AI 辅助相关性评价；不是独立真人评价或总体准确率。'],
      ['ai-unknown-bounds.png', '资料不足时，结果有多不确定', '全部 24 个查询的 unknown 上下界；图中区间不是置信区间。'],
    ];
    return `<section id="recFigures" class="rec-figures"><div class="rec-result-heading"><h3>成果图示</h3><span>朱政宇 · 原交付图</span></div><p class="research-note">以下为 2026-10-14 冻结成果的图示，不随当前推荐条件更新。点击图片可在新标签页查看原图。</p><div class="rec-figure-grid">${images.map(([file, heading, caption]) => `<figure class="rec-figure"><a href="/assets/research/zzy/${file}" target="_blank" rel="noopener noreferrer" aria-label="查看原图：${heading}"><img src="/assets/research/zzy/${file}" alt="${heading}" loading="lazy" decoding="async"></a><figcaption><strong>${heading} ↗</strong><p>${caption}</p></figcaption></figure>`).join('')}</div><p class="research-note">评价标签由外部 AI 生成，来源未逐条独立核实。方法间差异不足以证明稳定提升，不能解释为玩家满意度或真实游玩效果。</p></section>`;
  }

  async function request(endpoint, params = {}, signal) {
    const query = new URLSearchParams(params).toString();
    const response = await fetch('/api/research/recommendation/' + endpoint + (query ? '?' + query : ''), {signal});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '暂时无法读取推荐成果，请重试。');
    return data;
  }

  function open(wasResearch) {
    const id = location.hash.split('/')[1];
    const topic = topics.find(t => t.id === id);
    if (!topic) { location.hash = '#research/recommendation'; return; }
    if (active === topic.id) return;
    const previous = topics.findIndex(t => t.id === active);
    active = topic.id;
    ++searchToken; ++recommendToken;
    searchAbort?.abort(); recommendAbort?.abort();
    // 顶部标签条：只放序号与短名，全名和负责人在 title 与正文标题里
    $('researchNav').innerHTML = topics.map((t, i) => `<a href="#research/${t.id}" title="${esc(t.title)} · ${esc(t.owner)}" ${t.id === active ? 'aria-current="page"' : ''}><span>0${i+1}</span><strong>${esc(t.tab)}</strong></a>`).join('');
    $('researchContent').innerHTML = `<header class="research-intro"><span class="research-kicker">RESEARCH / 0${topics.indexOf(topic)+1}</span><h2>${topic.title}</h2><p>${topic.scope}</p><div class="research-byline"><span>研究者 · ${topic.owner}</span><span class="research-badge">${topic.kind}</span><span class="research-badge">${BADGES[active]}</span></div></header>`;
    if (active === 'recommendation') {
      mountRecommendation();
    } else if (active === 'clusters') {
      window.ClusterResearch.mount($('researchContent'));
    } else if (active === 'trends') {
      window.TrendResearch.mount($('researchContent'));
    } else if (active === 'retention') {
      window.RetentionResearch.mount($('researchContent'));
    } else if (active === 'reputation') {
      mountReputation();
    }
    if (wasResearch && previous >= 0) assembleTopic($('researchContent'), topics.indexOf(topic) > previous ? 1 : -1);
  }

  /** 2026-10-22 的两次独立分析。差距按未舍入的比率计算，沿用原报告数值。 */
  function mountReputation() {
    // result/WWH/reputation-counterexamples/report.md
    const pairs = [
      {label:'交通模拟', common:10, gap:'32.67', games:[['Transport Fever 2',90.35,27627],['Cities in Motion 2',57.67,2483]]},
      {label:'科幻叙事', common:10, gap:'30.86', games:[['底特律：化身为人',95.77,169199],['The Uncertain: Light At The End',64.92,1123]]},
      {label:'同系列续作', common:9, gap:'40.33', games:[['Cities: Skylines',92.96,275770],['Cities: Skylines II',52.63,73524]]},
    ];
    // result/WWH/6/experiments.md，固定版本 reputation-20261022-44cf2a8877ca
    $('researchContent').insertAdjacentHTML('beforeend', `
      <section class="card" id="reputationReport">
        <h3><span class="rec-step">01 /</span>对比两款游戏的好评率</h3>
        <div class="rep-switch" role="group" aria-label="选择游戏对">
          ${pairs.map(p => `<button type="button" class="ghost" aria-controls="repPair">${p.label}</button>`).join('')}
        </div>
        <div id="repPair" aria-live="polite"></div>
        <p class="research-note">从 5,055 款评价数至少 1,000 的游戏中，找到 2,631 对前十标签至少重合八个的游戏。其中 199 对的好评率相差至少 25 个百分点，占 7.56%。这个比例按游戏对统计，不能当作预测错误率。</p>
        <details class="rep-source"><summary>好评率与标签重合度怎么算？</summary>
          <p class="research-note">好评率为 SteamSpy 正面评价数除以正负评价总数。案例评价采集于 2026 年 9 月 22–25 日，差距按未舍入的好评率计算。每款取票数最高的十个有效主题标签，只比较集合，忽略顺序和票数差异。</p>
        </details>
      </section>
      <section class="card" id="repModels">
        <h3><span class="rec-step">02 /</span>模型能把误差降到多少？</h3>
        <p class="research-note">另取 14,989 款至少有 100 条评价的游戏。以平均绝对误差（MAE）衡量预测值与实际好评率的偏差，单位为百分点，越小越好。</p>
        <table class="rec-table" aria-label="不同划分下的平均绝对误差">
          <thead><tr><th scope="col">模型</th><th scope="col">随机留出</th><th scope="col">按年代留出</th></tr></thead>
          <tbody>
            <tr><th scope="row">均值基线</th><td>10.374</td><td>10.601</td></tr>
            <tr><th scope="row">中位数基线</th><td>10.139</td><td>9.720</td></tr>
            <tr><th scope="row">仅标签 Ridge</th><td>9.259</td><td>9.480</td></tr>
            <tr><th scope="row">标签与属性 Ridge</th><td>8.705</td><td><strong>8.526</strong></td></tr>
            <tr><th scope="row">标签与属性 ExtraTrees</th><td><strong>8.645</strong></td><td>8.896</td></tr>
          </tbody>
        </table>
        <p class="research-note">随机留出时，树模型误差最低。用 2023–2025 年发售的游戏检验时，加入属性的岭回归表现最好。两次实验的最低误差都超过 8 个百分点，判断单款游戏口碑仍需谨慎。</p>
        <details class="rep-source"><summary>样本与模型输入</summary>
          <p class="research-note">固定快照取自 2026 年 10 月 22 日。随机划分按规范化标题分组，留出 2,998 款。按发售年代划分时，用 2022 年及以前的游戏训练，留出 3,812 款。模型最多用 20 个标签，额外属性包括发售年份、免费状态、官方类型与功能、开发商和发行商。标签与属性采集于发售后，实验不能验证上市前的预测能力。</p>
        </details>
      </section>`);
    const buttons = $('reputationReport').querySelectorAll('button');
    function selectPair(index) {
      const pair = pairs[index];
      buttons.forEach((button,i) => button.setAttribute('aria-pressed', String(i === index)));
      $('repPair').innerHTML = `
        <div class="rep-bars">${pair.games.map(([name,rate,reviews]) => `
          <div class="rep-game"><span>${esc(name)}<small>${number(reviews)} 条评价</small></span>
            <strong>${rate.toFixed(2)}%</strong>
            <div aria-hidden="true"><i style="width:${rate}%"></i></div>
          </div>`).join('')}</div>
        <div class="rep-delta"><span>前十标签重合 ${pair.common}/10</span><strong>${pair.gap}</strong> 个百分点的差距</div>`;
    }
    buttons.forEach((button,i) => button.addEventListener('click', () => selectPair(i)));
    selectPair(0);
  }

  function mountRecommendation() {
    $('researchContent').insertAdjacentHTML('beforeend', `<div id="recService" class="rec-service" role="status">正在连接推荐成果…</div>
      <section class="card"><h3><span class="rec-step">01 /</span>从你喜欢的游戏开始</h3><p class="research-note">选择 1–3 款游戏，组合你的偏好。支持中文名、英文名、常见别名和 AppID。</p>
      <form id="recSearch" class="rec-search"><label class="sr-only" for="recInput">搜索喜欢的游戏</label><input id="recInput" placeholder="例如：空洞骑士 / Elden Ring" maxlength="200" autocomplete="off" required><button type="submit">搜索 ↗</button></form>
      <div class="rec-examples"><span>试着搜索</span><button class="ghost" data-example="空洞骑士">空洞骑士</button><button class="ghost" data-example="艾尔登法环">艾尔登法环</button><button class="ghost" data-example="星露谷物语">星露谷物语</button></div>
      <div id="recSearchResults" aria-live="polite"></div><div id="recSelected" class="rec-selected" aria-label="已选游戏"></div>
      <form id="recForm"><h3><span class="rec-step">02 /</span>找哪一年的新选择？</h3><p class="research-note">年份筛选推荐对象；留空表示不限。已选游戏不会出现在推荐结果中。</p>
      <div class="rec-filters"><label>起始年份<input id="recYearMin" type="number" min="1" max="9999" placeholder="不限"></label><label>结束年份<input id="recYearMax" type="number" min="1" max="9999" placeholder="不限"></label><label>推荐数量<select id="recCount"><option>3</option><option selected>5</option><option>1</option></select></label><button id="recSubmit" type="submit" disabled>发现相似游戏 ↗</button></div></form>
      <p id="recMessage" class="rec-message" role="status"></p></section>
      <section id="recResults" aria-live="polite"></section>
      ${figures()}
      ${methodSection()}`);
    $('recSearch').addEventListener('submit', event => { event.preventDefault(); search($('recInput').value.trim(), 0); });
    $('recForm').addEventListener('submit', recommend);
    for (const id of ['recYearMin', 'recYearMax', 'recCount']) $(id).addEventListener('input', invalidateResults);
    renderSelected();
    loadMeta();
  }

  async function loadMeta() {
    if (active !== 'recommendation') return;
    $('recService').textContent = '正在连接推荐成果…';
    try {
      if (!metaPromise) metaPromise = request('meta').finally(() => { metaPromise = null; });
      meta = await metaPromise;
      if (active !== 'recommendation') return;
      const loading = meta.data_loading || {};
      const version = loading.snapshot_version || meta.view_binding?.query_binding?.snapshot_version || '见算法版本';
      const dataSource = loading.source === 'persistent_cache' ? '来自服务端持久化快照，重启复用；数据通过显式刷新更新。' : loading.source === 'group_database' ? '来自共享数据库的只读提取，快照与图谱已保存到持久化缓存。' : '使用推荐服务提供的固定快照。';
      $('recService').innerHTML = `已连接 · 可搜索 ${number(meta.snapshot_games)} 款 · 推荐候选 ${number(meta.candidate_games)} 款 <button type="button" class="ghost" data-retry-meta>重新连接</button><details><summary>数据版本与范围</summary><p>${dataSource}${loading.finished_at ? ' 原数据加载完成：' + esc(loading.finished_at) : ''}</p><code>快照：${esc(version)}</code><code>算法：${esc(meta.algorithm_version || '未提供')}</code><p>${esc(meta.limits || '')}</p></details>`;
    } catch (error) {
      if (active === 'recommendation') $('recService').innerHTML = `${esc(error.message)} <button type="button" class="ghost" data-retry-meta>重新连接</button>`;
    }
  }

  function invalidateResults() {
    ++recommendToken; recommendAbort?.abort();
    $('recResults').replaceChildren();
    $('recMessage').textContent = '';
    $('recSubmit').disabled = selected.length === 0;
    $('recSubmit').textContent = '发现相似游戏 ↗';
  }

  function renderSelected() {
    $('recSelected').innerHTML = selected.map(g => `<button type="button" data-remove="${g.appid}" aria-label="移除 ${esc(title(g))}">${esc(title(g))}<span aria-hidden="true">×</span></button>`).join('');
    $('recSubmit').disabled = selected.length === 0;
    if (searchData) renderSearch();
  }

  function renderSearch() {
    const data = searchData;
    const total = data.total_matches;
    $('recSearchResults').innerHTML = `<p class="research-note">${total ? `找到 ${number(total)} 款，显示 ${searchOffset+1}–${searchOffset+data.results.length}` : '没有找到匹配的游戏，试试其他名称或 AppID。'}</p>` + data.results.map(g => {
      const exists = selected.some(s => s.appid === g.appid);
      const disabled = exists || selected.length >= 3 || !g.recommendation_eligible;
      return `<div class="rec-search-result">${cover(g, {}, true)}<div class="rec-search-info"><strong>${esc(title(g))}</strong><p>${esc(g.display_name_en || g.name_en || '')} · ${g.release_year || '年份未知'} · ${Number(g.appid)}</p>${!g.recommendation_eligible ? `<p>${(g.ineligible_reasons || []).map(r => esc(r.message)).join(' ')}</p>` : ''}</div><button type="button" class="ghost" data-add="${g.appid}" ${disabled ? 'disabled' : ''}>${exists ? '已选择' : !g.recommendation_eligible ? '暂不可选' : selected.length >= 3 ? '已选满' : '加入 +'}</button></div>`;
    }).join('') + (total > 10 ? `<div class="rec-search-pages"><button type="button" class="ghost" data-search-page="${searchOffset-10}" ${searchOffset === 0 ? 'disabled' : ''}>上一页</button><span>${Math.floor(searchOffset/10)+1} / ${Math.ceil(total/10)}</span><button type="button" class="ghost" data-search-page="${searchOffset+10}" ${searchOffset+10 >= total ? 'disabled' : ''}>下一页</button></div>` : '');
  }

  async function search(term, offset) {
    if (!term) { $('recSearchResults').textContent = '请输入游戏名称或 AppID。'; return; }
    searchAbort?.abort(); searchAbort = new AbortController();
    const token = ++searchToken;
    searchTerm = term; searchOffset = offset;
    searchData = null;
    $('recSearchResults').innerHTML = '<p class="research-note">正在搜索…</p>';
    try {
      const data = await request('search', {q: term, limit: 10, offset}, searchAbort.signal);
      if (token !== searchToken) return;
      searchData = data; renderSearch();
    } catch (error) {
      if (token === searchToken && error.name !== 'AbortError') $('recSearchResults').innerHTML = `<p class="rec-message">${esc(error.message)} <button class="ghost" type="button" data-retry-search>重试搜索</button></p>`;
    }
  }

  async function recommend(event) {
    event.preventDefault();
    if (!selected.length) return;
    invalidateResults();
    const min = $('recYearMin').value, max = $('recYearMax').value;
    if (min && max && Number(min) > Number(max)) { $('recMessage').textContent = '起始年份不能晚于结束年份。'; return; }
    const token = ++recommendToken;
    recommendAbort = new AbortController();
    const params = {appids: selected.map(g => g.appid).join(','), top_k: $('recCount').value, path_limit: '8'};
    if (min) params.year_min = min;
    if (max) params.year_max = max;
    $('recSubmit').disabled = true; $('recSubmit').textContent = '正在寻找…';
    $('recMessage').textContent = '正在计算相似关系与推荐依据…';
    try {
      const data = await request('recommend', params, recommendAbort.signal);
      if (token !== recommendToken) return;
      renderRecommendations(data);
      $('recMessage').textContent = '';
    } catch (error) {
      if (token === recommendToken && error.name !== 'AbortError') $('recMessage').textContent = error.message + ' 可再次点击「发现相似游戏」重试。';
    } finally {
      if (token === recommendToken) { $('recSubmit').disabled = false; $('recSubmit').textContent = '发现相似游戏 ↗'; }
    }
  }

  function renderRecommendations(data) {
    const ranking = data.ranking, names = data.display_names || {};
    const seedName = id => title((data.query_games || []).find(g => g.appid === id) || {appid: id}, names);
    const results = ranking.results || [];
    $('recResults').innerHTML = `<div class="rec-result-heading"><h3>你的下一款游戏</h3><span>${results.length} 个推荐</span></div><p class="research-note">根据${(data.query_games || []).map(g => '《' + esc(title(g, names)) + '》').join('、')} · 年份 ${ranking.filters?.year_min ?? '不限'}–${ranking.filters?.year_max ?? '不限'} · 筛后候选 ${number(ranking.filtered_candidate_games)} 款</p>`;
    if (!results.length) { $('recResults').insertAdjacentHTML('beforeend', '<section class="card"><h3>这个范围内，暂时没有合适的推荐。</h3><p class="research-note">试着放宽年份范围，或换几款喜欢的游戏。</p></section>'); return; }
    $('recResults').insertAdjacentHTML('beforeend', results.map((g, index) => {
      const explanation = (data.explanations || []).find(e => e.appid === g.appid);
      const paths = explanation?.path_catalog || [];
      const positive = paths.filter(p => p.contribution > 0);
      const tags = [...new Set(positive.map(p => `${fields[p.field] || p.field} · ${p.name}`))].slice(0, 4);
      const maxScore = Math.max(...results.map(r => r.score), 0.000001);
      const english = names[String(g.appid)]?.display_name_en || g.name_en || g.name;
      const subtitle = english && english !== title(g, names) ? esc(english) + ' · ' : '';
      const contributions = g.seed_contributions || [];
      const pathHTML = p => `<div class="rec-evidence"><p>《${esc(seedName(p.seed_appid))}》 → ${esc(fields[p.field] || p.field)}「${esc(p.name)}」 ← 《${esc(title(g, names))}》</p><small>贡献 ${score(p.contribution)}${p.contribution === 0 ? ' · 共同事实，未计分' : ''}</small><details class="rec-source"><summary>核查事实来源</summary><small>已选游戏：${esc(p.left_fact_id)}<br>推荐游戏：${esc(p.right_fact_id)}</small></details></div>`;
      return `<article class="rec-candidate" data-recommendation="${g.appid}"><div class="rec-candidate-overview">${cover(g, names)}<div class="rec-candidate-head"><span class="rec-rank">${String(index+1).padStart(2, '0')}</span><div><h4>${esc(title(g, names))}</h4><p>${subtitle}${g.release_year || '发售年份未知'}</p></div><div class="rec-score"><strong>${score(g.score)}</strong><small>关系相似度</small><div class="rec-score-bar"><i style="width:${Math.max(0, Math.min(100, g.score/maxScore*100))}%"></i></div></div></div></div>
      <div class="rec-reasons">${tags.map(t => `<span>${esc(t)}</span>`).join('') || '<p class="research-note">暂无正向共同关系，查看依据了解数据情况。</p>'}</div>
      <p class="research-note">${positive.length ? positive.slice(0, 2).map(p => `与《${esc(seedName(p.seed_appid))}》共享${fields[p.field] || '关系'}「${esc(p.name)}」`).join('；') + '。' : '当前关系没有正向计分依据。'}</p>
      <div class="rec-game-links"><a href="#explore/game/${Number(g.appid)}">查看成就与口碑 ↗</a><a href="https://store.steampowered.com/app/${Number(g.appid)}/" target="_blank" rel="noopener noreferrer">Steam 商店 ↗</a></div>
      <details><summary>为什么推荐 · 查看贡献与来源</summary>
      <p class="research-note">${esc(g.evidence_note || '')}</p>
      ${contributions.map(s => `<p class="research-note">《${esc(seedName(s.appid))}》：相似度 ${score(s.score)} × 权重 ${s.weight} = 贡献 ${score(s.contribution)}</p>`).join('')}
      <div class="rec-table-wrap"><table class="rec-table"><thead><tr><th>已选游戏 / 关系</th><th>联合贡献</th><th>证据情况</th></tr></thead><tbody>${(explanation?.relations || []).map(r => `<tr><td>${esc(seedName(r.seed_appid))}<br>${esc(fields[r.field] || r.label)}</td><td>${score(r.score)}</td><td>${esc(r.status_note)}</td></tr>`).join('')}</tbody></table></div>
      <p class="research-note">共同关系路径 · ${number(paths.length)} 条；正向贡献 ${number(positive.length)} 条。事实编号对应推荐服务的固定图谱。</p>
      ${paths.slice(0, 8).map(pathHTML).join('')}
      ${paths.length > 8 ? `<details><summary>展开其余 ${paths.length-8} 条路径</summary>${paths.slice(8).map(pathHTML).join('')}</details>` : ''}
      </details></article>`;
    }).join(''));
    $('recResults').insertAdjacentHTML('beforeend', '<p class="research-note">条长相对于本次最高分；分数不是喜欢概率。结果保持原推荐顺序。</p>');
  }

  $('researchContent').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-retry-meta')) loadMeta();
    if (button.hasAttribute('data-retry-search')) search(searchTerm, searchOffset);
    if (button.dataset.example) { $('recInput').value = button.dataset.example; search(button.dataset.example, 0); }
    if (button.hasAttribute('data-search-page')) search(searchTerm, Number(button.dataset.searchPage));
    if (button.dataset.add) {
      const game = searchData?.results.find(g => g.appid === Number(button.dataset.add));
      if (game?.recommendation_eligible && selected.length < 3 && !selected.some(g => g.appid === game.appid)) { selected.push(game); invalidateResults(); renderSelected(); }
    }
    if (button.dataset.remove) { selected = selected.filter(g => g.appid !== Number(button.dataset.remove)); invalidateResults(); renderSelected(); }
  });
  $('researchContent').addEventListener('error', event => {
    const img = event.target;
    if (img.tagName !== 'IMG' || !img.closest('.rec-cover')) return;
    img.hidden = true;
    img.closest('.rec-cover').classList.add('cover-missing');
  }, true);
  window.Research = {open};
})();
