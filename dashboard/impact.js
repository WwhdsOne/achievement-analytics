import { pressSound } from './ui-audio.js';

function control(event) {
  const target = event.composedPath()[0];
  const button = target.closest?.('button,a[href],summary,select,[role="button"],input:is([type=button],[type=submit])')
    || target.closest?.('.sortie')?.querySelector('#launchGame');
  if (button && !button.matches(':disabled,[aria-disabled=true],[aria-busy=true]')) return button;
}

const heavy = '#launchGame,#arcadeBtn,#play,#fire,#boost,#missile,#lock,.data-download-link,#exploreSearchBtn,#randomGame';

// 顶层光圈独立于按钮，避免被卡片和圆角按钮的 overflow 裁掉。
function shockwave(layer, x, y, diameter, color, strong) {
  const pulse = layer.ownerDocument.createElement('span');
  pulse.className = 'impact-wave';
  pulse.setAttribute('aria-hidden', 'true');
  pulse.style.cssText = `position:fixed;z-index:100;pointer-events:none;user-select:none;
    left:${x}px;top:${y}px;width:${diameter}px;height:${diameter}px;color:${color};
    transform:translate(-50%,-50%) perspective(450px) rotateX(${strong ? 52 : 37}deg);
    transform-style:preserve-3d;`;
  layer.append(pulse);
  const duration = strong ? 550 : 390;
  for (const depth of [0, 1]) {
    const ring = pulse.ownerDocument.createElement('span');
    ring.style.cssText = `position:absolute;inset:0;border-radius:50%;box-sizing:border-box;
      border:${depth ? 2 : 3}px solid currentColor;border-top-color:white;
      box-shadow:0 0 2px white,0 0 12px,inset 0 0 9px;
      background:radial-gradient(closest-side,transparent 62%,${color}44 92%,transparent 100%);`;
    pulse.append(ring);
    const wave = ring.animate([
      {transform:'translateZ(0) scale(.09)', opacity:.95},
      {opacity:.82, offset:.58},
      {transform:`translateZ(${depth ? 22 : -6}px) scale(${depth ? .72 : 1})`, opacity:0}
    ], {duration:duration - depth * 70, delay:depth * 70, easing:'cubic-bezier(.22,.55,.35,1)', fill:'both'});
    if (!depth) wave.onfinish = () => pulse.remove();
  }
  if (strong) {
    const sparks = pulse.ownerDocument.createElement('span');
    sparks.style.cssText = `position:absolute;inset:0;border-radius:50%;
      background:repeating-conic-gradient(white 0deg,currentColor 1deg,transparent 1.6deg 22.5deg);
      mask-image:radial-gradient(closest-side,transparent 72%,black 93%,transparent 99%);`;
    pulse.append(sparks);
    sparks.animate([{transform:'scale(.16)',opacity:1},{transform:'scale(1.22)',opacity:0}],
      {duration:320,easing:'ease-out',fill:'forwards'});
  }
  return pulse;
}

/** 在文档捕获阶段接收动态按钮和座舱按钮的操作，不接管原有点击、滚动或指针捕获。 */
export function enableImpact(doc) {
  const view = doc.defaultView;
  const reduced = view.matchMedia('(prefers-reduced-motion: reduce)');
  const holds = new Map();
  const springs = new WeakMap();
  // 快速点击进入驾驶舱时，将尚未消散的光圈移入浏览器的弹窗层。
  view.addEventListener('achievement:arcade', ({detail}) => {
    const dialog = doc.getElementById('achievement-arcade');
    if (detail && dialog) dialog.append(...doc.querySelectorAll('body > .impact-wave'));
  });
  function release(key, cancelled = false) {
    const held = holds.get(key);
    if (!held) return;
    holds.delete(key);
    const {button, press, down, wave} = held;
    press.cancel();
    if (cancelled) wave?.remove();
    if (cancelled || reduced.matches || !button.isConnected) return;
    const spring = button.animate([
      down,
      {transform:'translateY(-1px) scale(1.045)',filter:'brightness(1.26)',offset:.38},
      {transform:'scale(.987)',filter:'brightness(1.05)',offset:.67},
      {transform:'none',filter:'brightness(1)'}
    ], {duration:265, easing:'ease-out'});
    springs.set(button, spring);
  }
  function push(event, key) {
    const button = control(event);
    if (!button) return;
    const rect = button.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    release(key, true);
    springs.get(button)?.cancel();
    const strong = button.matches(heavy);
    const light = doc.documentElement.dataset.theme === 'light' && button.getRootNode() === doc;
    const color = button.matches('#launchGame,#arcadeBtn,#fire,#missile')
      ? (light ? '#ed781a' : '#ffab42') : (light ? '#1778fa' : '#58eaff');
    const x = event.clientX ?? rect.left + rect.width/2;
    const y = event.clientY ?? rect.top + rect.height/2;
    const u = (x-rect.left)/rect.width, v = (y-rect.top)/rect.height;
    const direct = u>=0 && u<=1 && v>=0 && v<=1;
    const tilt = direct ? (u-.5)*Math.min(15,1500/rect.width) : 0;
    const pitch = direct ? (v-.5)*-13 : 0;
    const strength = strong ? .89 : rect.width>220 ? .97 : .93;
    const down = {filter:'brightness(1.22) saturate(1.25)'};
    let wave;
    if (!reduced.matches) {
      // 以触点为支点，按在边缘时缩放也不会把按钮移出指针下方。
      down.transformOrigin = direct ? `${u*100}% ${v*100}%` : 'center';
      down.transform = `perspective(520px) rotateX(${pitch}deg) rotateY(${tilt}deg) scale(${strength})`;
      const diameter = strong ? Math.min(320,rect.width+132) : Math.min(160,rect.width+70);
      wave = shockwave(doc.querySelector('dialog[open]') || doc.body, x,y,diameter,color,strong);
    }
    const press = button.animate([down], {duration:60, easing:'ease-out', fill:'forwards'});
    holds.set(key, {button, press, down, wave});
    // 原生下拉菜单可能截走 pointerup。
    if (button.localName === 'select') release(key);
  }
  const capture = {capture:true, passive:true};
  // 触屏滑动也会按下按钮，等浏览器确认点击再发声。原生选择器在选定时反馈。
  doc.addEventListener('click', event => {
    const button = control(event);
    if (!button || button.matches('select,#muteToggle,#audio,#themeToggle,#fire,#missile')) return;
    pressSound(button.matches(heavy));
  }, capture);
  doc.addEventListener('change', event => {
    if (control(event)?.matches('select')) pressSound(false);
  }, capture);
  doc.addEventListener('pointerdown', e => { if (e.button===0) push(e,e.pointerId); }, capture);
  doc.addEventListener('pointerup', e => {
    if (!holds.has(e.pointerId)) return;
    release(e.pointerId);
    if (e.pointerType==='touch' && !reduced.matches && view.navigator.userActivation?.hasBeenActive) {
      view.navigator.vibrate?.(12);
    }
  }, capture);
  doc.addEventListener('pointercancel', e => release(e.pointerId,true), capture);
  doc.addEventListener('keydown', e => {
    if (!e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && (e.key==='Enter'||e.key===' ')) push(e,e.key);
  }, capture);
  doc.addEventListener('keyup', e => release(e.key), capture);
  view.addEventListener('blur', () => { for (const key of holds.keys()) release(key,true); });
}
