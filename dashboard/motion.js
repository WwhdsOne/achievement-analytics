import { latch, stopEffects, sweep } from './ui-audio.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let transition;
const flights = new Set();

/** 仅取消本站的转场，保留按钮反馈、座舱和页面内的持续动画。 */
export function settle() {
  stopEffects();
  transition?.skipTransition();
  transition = null;
  root.classList.remove('opening-game', 'returning-game');
  document.querySelector('[data-moving-cover]')?.removeAttribute('data-moving-cover');
  document.querySelector('.theme-halo')?.remove();
  for (const flight of flights) {
    flight.effect.target.classList.remove('docking');
    flight.cancel();
  }
  flights.clear();
}
reduced.addEventListener('change', settle);
window.addEventListener('achievement:arcade', settle);
window.addEventListener('orientationchange', settle);
window.addEventListener('resize', settle);

/** 从指针落点展开新主题。键盘和辅助技术触发时以开关中心为圆心。 */
export function revealTheme(event, apply) {
  settle();
  if (!event || reduced.matches) {
    apply();
    return;
  }
  const box = event.currentTarget.getBoundingClientRect();
  const x = event.detail ? event.clientX : box.left + box.width/2;
  const y = event.detail ? event.clientY : box.top + box.height/2;
  const radius = Math.ceil(Math.hypot(Math.max(x,innerWidth-x), Math.max(y,innerHeight-y))) + 2;
  root.style.setProperty('--ox', x+'px');
  root.style.setProperty('--oy', y+'px');
  root.style.setProperty('--radius', radius+'px');
  root.style.setProperty('--zoom', radius/160);
  const halo = document.createElement('div');
  halo.className = 'theme-halo';
  halo.ariaHidden = 'true';
  const update = () => {
    apply();
    document.body.append(halo);
  };
  if (!document.startViewTransition) {
    halo.classList.add('solo');
    halo.onanimationend = halo.onanimationcancel = () => halo.remove();
    update();
    sweep();
    return;
  }
  const wave = document.startViewTransition(() => {
    if (transition === wave) update();
    else if (transition === null) apply();
  });
  transition = wave;
  // 横竖屏变化和连续操作都可能让浏览器跳过截图，更新回调仍会执行。
  wave.ready.then(() => { if (transition === wave) sweep(); }, () => {});
  wave.finished.then(() => {
    halo.remove();
    if (transition === wave) transition = null;
  });
}

// 列表与详情共用一个封面标记，浏览器分别测量更新前后的位置。
function moveCover(source, update, returning = false) {
  const box = source?.getBoundingClientRect();
  if (reduced.matches || !box?.width) return update(false);
  const visible = box.bottom > 0 && box.top < innerHeight;
  if (!document.startViewTransition || !visible) {
    const target = update(false);
    if (returning && target) flyBack(target, box);
    return;
  }
  const mode = returning ? 'returning-game' : 'opening-game';
  root.classList.add(mode);
  source.setAttribute('data-moving-cover', '');
  let target;
  const wave = document.startViewTransition(() => {
    source.removeAttribute('data-moving-cover');
    target = update(transition === wave);
    if (transition === wave) target?.setAttribute('data-moving-cover', '');
  });
  transition = wave;
  wave.ready.then(() => {
    if (returning && target && transition === wave) latch(2, 470, 82);
  }, () => {}); // 跳过截图时页面仍会更新。
  wave.finished.then(() => {
    if (transition !== wave) return;
    root.classList.remove(mode);
    target?.removeAttribute('data-moving-cover');
    transition = null;
  });
}

/** 返回时将当前详情封面交给原卡片，兼容不支持视图过渡的浏览器。 */
export function returnGame(source, update) {
  moveCover(source, update, true);
}

// 卡片和网格均有裁切，临时把封面放到视口上层。
function flyBack(target, from) {
  const to = target.getBoundingClientRect();
  if (!to.width || to.bottom <= 0 || to.top >= innerHeight) return;
  // 浏览到详情下方再后退时，从上边缘飞入，避免跨过整篇详情的高度。
  const top = Math.max(-from.height, Math.min(from.top, innerHeight));
  const copy = target.cloneNode(true);
  copy.inert = true;
  copy.removeAttribute('data-game');
  copy.classList.remove('game-card-cover');
  copy.style.cssText = `position:fixed;z-index:19;pointer-events:none;overflow:hidden;padding:0;border:0;
    left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px;transform-origin:0 0`;
  document.getElementById('viewAnalysis').append(copy);
  target.style.opacity = '0';
  copy.style.animation = 'seat-cover 470ms ease-out';
  const flight = copy.animate([
    {transform:`translate(${from.left-to.left}px,${top-to.top}px) scale(${from.width/to.width})`, borderRadius:'9px'},
    {transform:'none', borderRadius:'0'}
  ], {id:'return-cover', duration:470, easing:'cubic-bezier(.42,.04,.18,1)'});
  flights.add(flight);
  flight.onfinish = flight.oncancel = () => {
    flights.delete(flight);
    copy.remove();
    target.style.opacity = '';
  };
  latch(2, 470, 82);
}

/** 进详情时分批组装首屏，直接链接或没有来源封面时也能入场。 */
export function revealGame(source, update) {
  settle();
  moveCover(source, shared => {
    const story = update();
    if (!story || reduced.matches) return;
    const parts = '.return-games, .game-story-heading, .game-actions, .game-stat-grid > *, .game-story-section, :scope > p';
    const pieces = [...story.querySelectorAll(parts)].filter(node => node.getBoundingClientRect().top < innerHeight);
    const cover = story.querySelector('.game-story-cover');
    if (cover && !shared) pieces.unshift(cover);
    const lead = shared ? 140 : 40, step = 34, duration = innerWidth < 680 ? 315 : 370;
    pieces.forEach((node, i) => {
      const flight = node.animate([
        {opacity:0, transform:'perspective(800px) translateY(28px) rotateX(-16deg) scale(.96)'},
        {opacity:1, transform:'translateY(-2px)', offset:.8},
        {opacity:1, transform:'none'}
      ], {id:'detail', duration, delay:lead+i*step, easing:'cubic-bezier(.2,.65,.26,1)', fill:'backwards'});
      flights.add(flight);
      flight.onfinish = () => flights.delete(flight);
    });
    if (cover) latch(pieces.length, duration+lead/.65, step);
    return cover;
  });
}

const parts = [
  '.flight-art', '.mission > *', '.game-search', '.stats > a', '.collection', '.harvest',
  '.explore-heading > :not(.research-dashboard-links)', '.research-dashboard-links > a',
  '#researchNav > a', '#researchContent > .research-intro', '#recService', '#researchContent > .card',
  '.overview-stat', '.overview-section', ':scope > .card', ':scope > footer'
].join(',');

/** 每个面板只移动首屏部件，保留原有 DOM、表单、画布及嵌入报告。 */
export function assemble(previous, current) {
  settle();
  previous.classList.remove('arriving');
  if (reduced.matches) return;
  current.classList.add('arriving');
  const delta = previous.offsetLeft - current.offsetLeft;
  const direction = delta < 0 ? 1 : -1;
  current.style.setProperty('--from-tab', delta+'px');
  flyIn(document.getElementById(current.id.replace('tab','view')), parts, direction);
}

/** 研究页内部只组装新专题，已选的导航和原始报告保留在原位。 */
export function assembleTopic(panel, direction) {
  settle();
  if (reduced.matches) return;
  flyIn(panel, '.research-intro > *, #recService, :scope > .card, .ret-intro, .trend-lead, .cluster-lead', direction);
}

function flyIn(panel, selectors, direction) {
  const width = innerWidth, height = innerHeight;
  const fromCenter = box => box.left + box.width/2 - width/2;
  const pieces = Array.from(panel.querySelectorAll(selectors), node => ({node, box:node.getBoundingClientRect()}))
    .filter(({box}) => box.width && box.height && box.bottom > 0 && box.top < height)
    // 同排先装内侧，外侧部件随后进入，不经过已经落位的相邻按钮。
    .sort((a,b) => a.box.top - b.box.top || Math.abs(fromCenter(a.box)) - Math.abs(fromCenter(b.box)));

  const step = Math.min(62, 380 / Math.max(1, pieces.length - 1));
  const duration = width < 680 ? 435 : 510;
  latch(pieces.length, duration, step);
  const pose = (x,y,angle,scale) => `translate3d(${x}px,${y}px,0) perspective(950px) rotateY(${angle}deg) rotateX(${angle*.28}deg) scale(${scale})`;
  pieces.forEach(({node, box}, i) => {
    const sign = (i % 2 ? -1 : 1) * direction;
    const narrow = box.width < width * .48;
    const side = narrow ? Math.sign(fromCenter(box)) || sign : sign;
    const distance = side > 0 ? width-box.left : box.right;
    const rise = narrow ? 0 : (i%3 - 1) * Math.min(68, height*.08);
    const tilt = side * (width < 680 ? 27 : 42);
    const flight = node.animate([
      {transform:pose(side*(distance+24),rise,tilt,.73), opacity:0, easing:'cubic-bezier(.17,.65,.25,1)'},
      {transform:pose(side*19,0,side*5,.975), opacity:1, offset:.62, easing:'ease-out'},
      {transform:pose(-side*4,0,-side*.6,1.007), offset:.81, easing:'ease-in-out'},
      {opacity:1}
    ], {id:'assemble', duration, delay:i*step, fill:'backwards'});
    flights.add(flight);
    flight.onfinish = () => {
      flights.delete(flight);
      node.classList.remove('docking');
    };
    if (node.matches('.card,.collection,.game-search,.overview-stat,.overview-section,.research-intro,.stats > a')) {
      node.style.setProperty('--lock-in', (i*step + duration*.46)+'ms');
      node.classList.add('docking');
    }
  });
}
