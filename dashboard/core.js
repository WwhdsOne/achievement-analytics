import { assemble } from './motion.js';

const $ = id => document.getElementById(id);
const fmt = n => (n ?? 0).toLocaleString('en-US');
let WordCloud;
async function ensureWordCloud() {
  try { WordCloud = (await import('wordcloud')).default; }
  catch { /* 词云不可用时，保留总览和提示。 */ }
}

/* ── 视图切换 ── */
function switchView(v) {
  const wasOverview = !$('viewCloud').classList.contains('hidden');
  const wasResearch = !$('viewResearch').classList.contains('hidden');
  if (v === 'game') v = 'analysis';
  if (v === 'cloud') v = 'overview';
  const previous = document.body.dataset.view && document.querySelector('.mast .tab.active');
  if (document.body.dataset.view !== v) window.scrollTo(0,0);
  document.body.dataset.view = v;
  $('viewAnalysis').classList.toggle('hidden', v !== 'analysis');
  $('tabAnalysis').classList.toggle('active', v === 'analysis');
  document.querySelector('.wrap').classList.toggle('research-wide', v === 'analysis' || v === 'overview' || v === 'research');
  $('viewResearch').classList.toggle('hidden', v !== 'research');
  $('tabResearch').classList.toggle('active', v === 'research');
  $('viewDownload').classList.toggle('hidden', v !== 'download');
  $('tabDownload').classList.toggle('active', v === 'download');
  $('viewQueue').classList.toggle('hidden', v !== 'queue');
  $('viewCloud').classList.toggle('hidden', v !== 'overview');
  $('tabQueue').classList.toggle('active', v === 'queue');
  $('tabCloud').classList.toggle('active', v === 'overview');
  for (const tab of document.querySelectorAll('.mast .tab')) {
    if (tab.classList.contains('active')) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  const current = document.querySelector('.mast .active');
  const title = location.hash === '#explore' ? '星舰突击' : current.textContent;
  document.title = title + ' · 成就星图';
  if (v === 'overview') {
    if (!wasOverview) window.scrollTo(0, 0);
    if (window.Overview) window.Overview.open();
    if (!wasOverview) ensureWordCloud().then(() => {
      if (!$('viewCloud').classList.contains('hidden')) loadTags().catch(() => cloudNote('tagCloud', '标签数据暂时无法读取，重新进入此页可重试。'));
    });
  }
  refreshProgress();
  if (v === 'analysis' && window.Explore) window.Explore.open();
  if (v === 'research') {
    if (!wasResearch) window.scrollTo(0, 0);
    if (!location.hash.startsWith('#research/')) location.hash = '#research/recommendation';
    if (window.Research) window.Research.open(wasResearch);
  } else if (v !== 'analysis' && location.hash !== '#' + v) location.hash = v;
  if (previous && previous !== current) assemble(previous, current);
}

function cloudNote(boxId, msg) {
  const box = $(boxId);
  let n = box.querySelector('.empty-note');
  if (!n) {
    n = document.createElement('div');
    n.className = 'empty-note';
    box.appendChild(n);
  }
  n.textContent = msg;
}

/** 通用词云绘制。items = [{text, weight, tip}]，weight 需已做 sqrt（面积 ∝ 数量） */
function drawWordCloud({ canvasId, boxId, tipId, items }) {
  const box = $(boxId), canvas = $(canvasId), tip = $(tipId);
  tip.style.display = 'none';
  const note = box.querySelector('.empty-note');
  if (note) note.remove();
  if (typeof WordCloud !== 'function') {
    cloudNote(boxId, '词云组件加载失败，请刷新后重试。');
    return;
  }
  if (!items.length) {
    cloudNote(boxId, '还没有数据，等 worker 跑一会儿再来看');
    return;
  }

  const dpr = Math.min(2,window.devicePixelRatio || 1);
  const W = box.clientWidth || 860, H = 500;
  canvas.width = W * dpr;
  canvas.height = H * dpr;

  const maxW = Math.max(...items.map(i => i.weight));
  const byText = new Map(items.map(i => [i.text, i.tip]));

  const palette = document.documentElement.dataset.theme === 'light'
    ? ['#085cac', '#423bad', '#85459b', '#007165', '#984603', '#244770']
    : ['#73dcff', '#a4a6ff', '#d9b4ff', '#8ef1df', '#ffcd87', '#d0e3ff'];
  let index = 0;
  WordCloud(canvas, {
    list: items.map(i => [i.text, i.weight]),
    // weightFactor 把最大词放大到 ~64 CSS px；minSize 保底让长尾词不被静默丢弃
    weightFactor: (64 / (maxW || 1)) * dpr,
    minSize: 9 * dpr,
    gridSize: 6 * dpr,
    fontFamily: 'Inter, sans-serif',
    fontWeight: 700,
    color: () => palette[index++ % palette.length],
    backgroundColor: 'rgba(240, 239, 235, 0)',   // 透出卡片纸灰底
    shuffle: false,                               // 布局确定：大词居中向外螺旋
    rotateRatio: 0,                               // 全部水平，可读性优先
    clearCanvas: true,
    hover: (item, _defaultStyle, e) => {
      if (!item) { tip.style.display = 'none'; return; }
      tip.style.display = 'block';
      tip.textContent = byText.get(item[0]) || item[0];
      const rect = box.getBoundingClientRect();
      tip.style.left = Math.min(e.clientX - rect.left + 14, rect.width - 190) + 'px';
      tip.style.top = (e.clientY - rect.top + 14) + 'px';
    },
  });
}

/* SteamSpy 玩家标签词云 */
let tagItems;

/** 用最近一次成功读取的标签重绘可见词云，切换主题不再请求接口。 */
export function redrawTags() {
  if (tagItems && !$('viewCloud').classList.contains('hidden')) {
    drawWordCloud({canvasId:'tagCanvas', boxId:'tagCloud', tipId:'tagTip', items:tagItems});
  }
}

async function loadTags() {
  const response = await fetch('/api/tags');
  if (!response.ok) throw new Error('标签读取失败');
  const d = await response.json();
  $('tagGames').textContent = fmt(d.games_with_tags);
  const total = d.games_with_tags || 0;
  tagItems = (d.tags || []).map(t => ({
    text: t.tag,
    weight: Math.sqrt(t.games),
    tip: `${fmt(t.games)} 款 · ${fmt(t.votes)} 票 · 占已抓 ${total ? (t.games / total * 100).toFixed(1) : 0}%`,
  }));
  redrawTags();
}

/* ── 队列总览（失败自动重试：库抖动/重启时不至于永远停在「–」）── */
let progressTimer, progressPending = false;

/* 各源的字段说明（鼠标悬停源名时展示） */
const SOURCE_TIPS = {
  appdetails_en: '官方英文名 name_en · 游戏类型 type · 是否免费 · 定价（分）· 发售日 · 开发商 · 发行商 · 官方 genres / categories · 评价总数 recommendations',
  appdetails_zh: '官方中文名 name_zh 等本地化信息（同一张表，与英文版各拉一次，互不覆盖成就与统计字段）',
  global_ach: '每个成就的<b>全局解锁率</b> percent（内部名 + 完成率）。Q1 难度建模与游戏难度特征的数据来源',
  community_ach: '成就的<b>展示名</b> display_name + 描述（玩家可读）。与 global_ach 按位对齐完成内部名 → 展示名映射',
  steamspy: '拥有量区间 owners · 同时在线 ccu · 好评/差评数 positive / negative · 平均与中位游玩时长 average / median_forever',
  rawg: 'metacritic 媒体评分 · 社区评分 rating / ratings_count · 题材 genres · 平均时长 playtime · 关注数 added_count · 玩家状态分布（拥有 / 通关 / 弃坑 / 想玩 / 在玩）',
};

async function loadProgress() {
  const response = await fetch('/api/progress');
  if (!response.ok) throw new Error('无法读取队列');
  const d = await response.json();
  const b = d.by_status || {};
  const t = d.tables || {};
  const doneAll = d.total - (b.pending || 0);

  $('kpiGames').textContent    = fmt(d.games);
  $('kpiDoneRate').textContent = d.total ? (doneAll / d.total * 100).toFixed(1) + '%' : '–';
  $('kpiPending').textContent  = fmt(b.pending || 0);
  $('kpiAch').textContent      = fmt(t.achievements);
  $('kpiAchNamed').textContent = fmt(t.achievements_named);
  $('kpiTotal').textContent    = fmt(d.total);

  const gaps = [];
  if (b.empty)     gaps.push(`empty ${fmt(b.empty)}`);
  if (b.skipped)   gaps.push(`skip ${fmt(b.skipped)}`);
  if (b.error || b.exhausted) gaps.push(`exh ${fmt((b.error||0)+(b.exhausted||0))}`);
  if (b.pending)   gaps.push(`待抓 ${fmt(b.pending)}`);
  $('ovSub').textContent = d.finished
    ? '全部任务已到终态 · 数据获取已完成'
    : '仍在抓取中 · 每 5s 自动刷新';
  $('ovNote').innerHTML = d.finished
    ? `非 ok 共 <b>${fmt(gaps.length ? (d.total - (b.ok||0)) : 0)}</b> 条（${gaps.join(' · ')}）` +
      (d.mapping_unresolved ? ` · 映射待处理 <b>${d.mapping_unresolved}</b> 条` : ' · 映射台账已清')
    : `剩余未完成 <b>${fmt(d.remaining)}</b> 条`;

  // 逐源：完成率 + 缺口分类
  const box = $('sources');
  box.innerHTML = '';
  for (const s of d.sources) {
    // 不满 100% 时保留一位小数：99.6% 被四舍五入成 100% 会把缺口藏起来
    const rate = s.total ? s.ok / s.total * 100 : 0;
    const pct = Math.round(rate * 10) / 10;
    const barW = Math.min(rate, 100);
    const parts = [];
    if (s.empty)   parts.push(`<span title="该源确实没有这份数据">empty ${fmt(s.empty)}</span>`);
    if (s.skipped) parts.push(`<span title="游戏无成就，被整体剔除">skip ${fmt(s.skipped)}</span>`);
    const ex = (s.error || 0) + (s.exhausted || 0);
    if (ex)        parts.push(`<span title="重试耗尽（终态，可复核）">exh ${fmt(ex)}</span>`);
    if (s.pending) parts.push(`<span style="color:var(--INK);font-weight:700">待抓 ${fmt(s.pending)}</span>`);
    const gap = parts.length ? parts.join(' · ') : '<span style="color:var(--L4)">无缺口</span>';
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML =
      `<div class="name" tabindex="0">${escapeHtml(s.source)}` +
      `<div class="tip"><b>${escapeHtml(s.source)}</b>${SOURCE_TIPS[s.source] || ''}</div></div>` +
      `<div class="track"><div class="fill" style="width:${barW}%"></div></div>` +
      `<div class="counts"><b>${fmt(s.ok)}</b>/${fmt(s.total)} = <b>${pct}%</b> ｜ ${gap}</div>`;
    box.appendChild(row);
  }

  // 落库数据量
  if ($('tableCounts')) {
    const rows = [
      ['games（游戏帧）', fmt(d.games)],
      ['achievements（成就完成率）', fmt(t.achievements)],
      ['　└ 已有展示名（映射完成）', fmt(t.achievements_named)],
      ['　└ 覆盖游戏数', fmt(t.games_with_ach)],
      ['steam_appdetails（商店详情）', fmt(t.steam_appdetails)],
      ['steamspy_games（拥有量/时长）', fmt(t.steamspy_games)],
      ['rawg_games（评分/弃坑分布）', fmt(t.rawg_games)],
      ['game_tags（玩家标签）', fmt(t.game_tags)],
      ['　└ 覆盖游戏数（steamspy）', fmt(t.games_with_tags)],
    ];
    $('tableCounts').innerHTML = rows.map(
      ([k, v]) => `<tr><td style="color:var(--MUTED)">${k}</td><td class="num" style="font-weight:700">${v}</td></tr>`
    ).join('');
  }
  return d.finished;
}

// 只在可见且有待处理任务时轮询，重新进入页面再确认一次。
async function refreshProgress() {
  clearTimeout(progressTimer);
  if (document.hidden || $('viewQueue').classList.contains('hidden') || progressPending) return;
  progressPending = true;
  try {
    if (await loadProgress()) return;
  } catch {
    $('ovSub').textContent = '查询失败，稍后自动重试';
  } finally {
    progressPending = false;
  }
  progressTimer = setTimeout(refreshProgress, 5000);
}

/* ── 单款查询 ── */
let currentAch = [];
let currentSort = 'pct';
let achievementPage = 0;
const achievementPageSize = 50;

async function lookup(appid, data) {
  const d = data || await (await fetch('/api/game?appid=' + appid)).json();
  $('resultCard').classList.remove('hidden');
  if (d.error) {
    $('gname').textContent = `未收录 · appid ${appid}`;
    $('missingBox').innerHTML = '';
    $('taskChips').innerHTML = '';
    $('gmeta').innerHTML = `${d.error || '不在库中'}。面板只读，不提供补录入口。`;
    $('achCard').classList.add('hidden');
    $('infoCard').classList.add('hidden');
    return { notFound: true };
  }

  currentAch = d.achievements_list || [];
  currentSort = 'pct';
  achievementPage = 0;
  $('achievementSearch').value = '';
  for (const key of ['resultCard', 'infoCard', 'achCard']) $(key).open = false;
  $('sortPct').classList.add('active');
  $('sortPos').classList.remove('active');

  $('gname').innerHTML =
    `${escapeHtml(d.name_zh || d.name || '（未命名）')} <span style="color:var(--MUTED);font-weight:500">· ${d.appid}</span>`;

  // 逐源判定分三类：拿到 / 该源确实没有 / 缺口（未抓或不确定）
  const srcs = d.sources || [];
  const gapList = srcs.filter(s => s.verdict === 'gap').map(s => s.source);
  const noData  = srcs.filter(s => s.verdict === 'no_data').map(s => s.source);
  let mHtml = '';
  if (gapList.length) {
    mHtml += `<span class="missing-label">缺数据 · ${gapList.length}/6</span>` +
             gapList.map(s => `<span class="chip miss">${s}</span>`).join('');
  }
  if (noData.length) {
    mHtml += `<span class="missing-label" style="margin-left:8px">该源无数据 · ${noData.length}/6</span>` +
             noData.map(s => `<span class="chip" title="终态判定：该源确实没有这份数据（empty/skipped）">${s}</span>`).join('');
  }
  if (!gapList.length && !noData.length) {
    mHtml = `<span class="allgood">六个源数据齐全，无缺失</span>`;
  }
  $('missingBox').innerHTML = mHtml;

  // 任务状态芯片
  $('taskChips').innerHTML = (d.tasks.length
    ? d.tasks
    : [{source:'—', status:'none', attempts:0}]
  ).map(t =>
    `<span class="chip st-${t.status}">${t.source} · ${t.status}${t.attempts ? ` <small>×${t.attempts}</small>` : ''}</span>`
  ).join('');

  const c = d.counts || {};
  $('gmeta').innerHTML =
    `数据落地：<b>${fmt(c.achievements)}</b> 条成就 · <b>${fmt(c.appdetails)}</b> 份 appdetails · ` +
    `<b>${fmt(c.steamspy)}</b> 条 SteamSpy · <b>${fmt(c.rawg)}</b> 条 RAWG · <b>${fmt(c.tags)}</b> 条标签<br>` +
    `最近抓取：${d.last_fetched_at ? new Date(d.last_fetched_at).toLocaleString('zh-CN') : '从未'}`;

  renderInfo(d);
  const hasInfo = !!(d.appdetails || d.steamspy || d.rawg);
  $('infoCard').classList.toggle('hidden', !hasInfo);
  if (hasInfo) $('infoCard').open = true; // 返回探索页的复位会把它关掉，详情每次都默认展开

  // 成就表
  $('achCard').classList.toggle('hidden', !currentAch.length);
  $('achSub').textContent = currentAch.length
    ? `共 ${currentAch.length} 个成就 · 解锁率取自全局完成率接口 · 名称来自社区页按位映射`
    : '';
  renderAchievements(currentSort);
  return d;
}

function renderAchievements(sort, reset = true) {
  if (reset) achievementPage = 0;
  currentSort = sort;
  $('sortPct').classList.toggle('active', sort === 'pct');
  $('sortPos').classList.toggle('active', sort === 'pos');
  const query = $('achievementSearch').value.trim().toLocaleLowerCase();
  const matches = currentAch.filter(a => !query || (a.display_name || '').toLocaleLowerCase().includes(query)).sort((a, b) =>
    sort === 'pct' ? b.percent - a.percent : a.position - b.position);
  const totalPages = Math.max(1, Math.ceil(matches.length / achievementPageSize));
  achievementPage = Math.max(0, Math.min(achievementPage, totalPages - 1));
  const rows = matches.slice(achievementPage * achievementPageSize, (achievementPage + 1) * achievementPageSize);
  $('achPrevious').disabled = achievementPage === 0;
  $('achNext').disabled = achievementPage >= totalPages - 1;
  $('achievementPageNote').textContent = `第 ${achievementPage + 1} / ${totalPages} 页 · ${matches.length} 个成就`;
  $('achBody').innerHTML = rows.map(a =>
    `<tr>` +
    `<td class="pos">${a.position}</td>` +
    `<td class="disp">${escapeHtml(a.display_name || '名称待核对')}</td>` +
    `<td class="barc"><div class="track"><div class="fill" style="width:${a.percent}%"></div></div></td>` +
    `<td class="pct">${a.percent.toFixed(1)}%</td>` +
    `</tr>`).join('');
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g,
    c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

/* ── 游戏信息全览：三个源的字段全量展示 ── */
function renderInfo(d) {
  const NA = '<span class="faint">–</span>';
  const kv = (k, v) => `<div class="kvrow"><span class="k">${k}</span><span class="v">${v ?? NA}</span></div>`;
  const arr = a => (a && a.length) ? a.map(escapeHtml).join(' / ') : NA;

  /* Steam 商店 */
  const app = d.appdetails;
  $('infoSteam').innerHTML = !app ? kv('说明', '') :
    kv('类型', app.type ? escapeHtml(app.type) : NA) +
    kv('付费方式', app.is_free === true ? '免费' : app.is_free === false ? '付费 · 当前售价请查看 Steam 商店' : NA) +
    kv('发售日', app.release_date ? app.release_date : NA) +
    kv('开发商', arr(app.developers)) +
    kv('发行商', arr(app.publishers)) +
    kv('官方类型', arr(app.valve_genres)) +
    kv('标签类别', arr(app.valve_categories)) +
    kv('评价总数', app.recommendations != null ? fmt(app.recommendations) : NA);

  /* SteamSpy */
  const spy = d.steamspy;
  let spyHtml;
  if (!spy) spyHtml = '';
  else {
    const totalRev = (spy.positive || 0) + (spy.negative || 0);
    const rate = totalRev ? Math.round(spy.positive / totalRev * 100) + '%' : NA;
    spyHtml =
      kv('拥有量区间', spy.owners ? escapeHtml(spy.owners) : NA) +
      kv('采集时在线', spy.ccu != null ? fmt(spy.ccu) : NA) +
      kv('好评 / 差评', `${fmt(spy.positive)} / ${fmt(spy.negative)}`) +
      kv('好评率', rate);
  }
  $('infoSpy').innerHTML = spyHtml;

  /* RAWG */
  const rawg = d.rawg;
  let rawgHtml;
  if (!rawg) rawgHtml = '';
  else {
    rawgHtml =
      kv('Metacritic', rawg.metacritic != null ? escapeHtml(rawg.metacritic) : NA) +
      kv('社区评分', rawg.rating != null ? `${rawg.rating} / 5` : NA) +
      kv('评分数', rawg.ratings_count != null ? fmt(rawg.ratings_count) : NA) +
      kv('题材', arr(rawg.genres)) +
      kv('记录时长', rawg.playtime > 0 ? rawg.playtime + ' 小时' : NA) +
      kv('被收录次数', rawg.added_count != null ? fmt(rawg.added_count) : NA);
  }
  $('infoRawg').innerHTML = rawgHtml;
}

$('sortPct').onclick = () => renderAchievements('pct');
$('sortPos').onclick = () => renderAchievements('pos');
$('achievementSearch').oninput = () => renderAchievements(currentSort);
$('achPrevious').onclick = () => { --achievementPage; renderAchievements(currentSort, false); };
$('achNext').onclick = () => { ++achievementPage; renderAchievements(currentSort, false); };

document.addEventListener('visibilitychange', refreshProgress);
export {escapeHtml, switchView, lookup};
