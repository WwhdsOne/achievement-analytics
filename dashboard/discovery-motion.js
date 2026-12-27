import { latch, stopEffects } from './ui-audio.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const grid = document.getElementById('discoveryGames');
reduced.addEventListener('change', stopCards);
window.addEventListener('resize', stopCards);

function visible(box) {
  return box.width && box.top < innerHeight && box.bottom > 0;
}

/** 中断上次换牌，避免连点后旧动画压住新排名。 */
export function stopCards() {
  const active = grid.getAnimations({subtree:true}).filter(a => a.id === 'deck');
  if (active.length) stopEffects();
  for (const a of active) a.cancel();
}

function visibleCards() {
  stopCards();
  if (reduced.matches) return [];
  return [...grid.children].filter(card => visible(card.getBoundingClientRect()));
}

/** 新结果到达后再收起旧卡，向点击方向依次翻转。 */
export async function foldCards(direction) {
  const cards = visibleCards();
  if (!cards.length) return;
  const turns = cards.map((card,i) => card.animate([
    {opacity:1},
    {transform:`perspective(800px) translateY(-6px) rotateY(${-direction*64}deg) scale(.82)`, opacity:0}
  ], {id:'deck', duration:145, delay:i*8, easing:'ease-in', fill:'forwards'}));
  await Promise.allSettled(turns.map(turn => turn.finished));
  for (const turn of turns) turn.cancel();
}

/** 按行展开可见的新卡，在与锁扣声对应的时间点回弹。 */
export function dealCards(direction) {
  const cards = visibleCards();
  const step = Math.min(54, 265/Math.max(1, cards.length-1));
  const duration = innerWidth < 680 ? 350 : 410;
  latch(cards.length, duration, step);
  cards.forEach((card,i) => {
    card.animate([
      {transform:`perspective(800px) translate3d(${direction*32}px,22px,0) rotateY(${direction*72}deg) scale(.78)`, opacity:0, easing:'cubic-bezier(.16,.65,.27,1)'},
      {transform:`perspective(800px) translateY(-4px) rotateY(${-direction*5}deg) scale(1.025)`, opacity:1, offset:.7, easing:'ease-out'},
      {opacity:1}
    ], {id:'deck', duration, delay:i*step, fill:'backwards'});
  });
}

/** 本地排序只移动现有节点，保留封面与加载状态。 */
export function rankCards(sorted) {
  const byId = new Map([...grid.children].map(card => [card.dataset.appid, card]));
  const cards = sorted.map(game => byId.get(String(game.appid)));
  const from = cards.map(card => card.getBoundingClientRect());
  stopCards();
  grid.replaceChildren(...cards);
  if (reduced.matches) return;
  const to = cards.map(card => card.getBoundingClientRect());
  let count = 0;
  cards.forEach((card,i) => {
    if (!visible(from[i]) && !visible(to[i])) return;
    const dx = from[i].left - to[i].left, dy = from[i].top - to[i].top;
    const rising = (dy || dx) > 0;
    const lift = rising ? -24 : 14;
    const layer = rising ? cards.length - i + 1 : 1;
    card.animate([
      {transform:`translate3d(${dx}px,${dy}px,0)`, zIndex:layer, easing:'ease-in-out'},
      {transform:`translate3d(${dx*.51}px,${dy*.51+lift}px,0) perspective(800px) rotateX(${rising ? 8 : -9}deg) scale(${rising ? .97 : .84})`,
        boxShadow:rising ? '0 12px 32px #0d24555c, 0 0 0 2px var(--accent)' : 'none',
        zIndex:layer, offset:.45, easing:'cubic-bezier(.2,.75,.25,1)'},
      {transform:'translateY(-3px) scale(1.012)', zIndex:layer, offset:.86},
      {zIndex:layer}
    ], {id:'deck', duration:460, delay:count++*22, fill:'backwards'});
  });
  latch(count,460,22);
}
