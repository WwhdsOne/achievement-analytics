import './overview.js';
import './research.js';
import './clusters.js';
import './trends.js';
import './retention.js';
import './explore.js';
import { showHarvest } from './harvest.js';
import { enableImpact } from './impact.js';
import { redrawTags } from './core.js';
import { revealTheme } from './motion.js';

const root = document.documentElement;
const themeToggle = document.getElementById('themeToggle');
function applyTheme(theme) {
  const dark = theme === 'dark';
  // 仅在切换时用已加载的封面垫底，慢网下新图解码前也能看到战机。
  if (root.dataset.theme !== theme && document.body.dataset.view === 'analysis') {
    document.querySelector('.flight-art').style.setProperty('--previous-art', dark ? 'var(--day-art)' : 'var(--night-art)');
  }
  root.dataset.theme = dark ? 'dark' : 'light';
  themeToggle.setAttribute('aria-checked', String(dark));
  themeToggle.title = dark ? '切换到白天模式' : '切换到夜间模式';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#070b18' : '#f3f6fb';
  redrawTags();
}
let theme = root.dataset.theme;
applyTheme(theme);
themeToggle.onclick = event => {
  theme = theme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('atlas-theme', theme); } catch {}
  revealTheme(event, () => applyTheme(theme));
};
window.addEventListener('storage', event => {
  if (event.key !== 'atlas-theme' && event.key !== null) return;
  theme = event.newValue === 'dark' ? 'dark' : 'light';
  revealTheme(null, () => applyTheme(theme));
});

enableImpact(document);
document.addEventListener('load', ({target}) => {
  if (target.matches?.('#retFrame,.trend-race-frame') && target.contentDocument) {
    enableImpact(target.contentDocument);
  }
}, true);

const paths = {
  database:'M3 6a9 3.5 0 0 0 18 0a9 3.5 0 0 0-18 0ZM3 6v12a9 3.5 0 0 0 18 0V6M3 12a9 3.5 0 0 0 18 0',
  search:'M17 17l5 5 M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0',
  arrow:'M4 12h16m-7-7 7 7-7 7',
  launch:'M6 18 18 6M7 6h11v11',
  cup:'M6 3h12v5c0 9-12 9-12 0ZM6 5H2q0 6 5 6m11-6h4q0 6-5 6m-5 4v5m-5 1h10',
  pad:'M8 5h8c4 0 5 3 6 10s-3 6-6 2l-1-1H9l-1 1c-3 4-7 5-6-2S4 5 8 5ZM6 11h4m-2-2v4m7-1h.1m2.9-2h.1',
  tag:'M3 3h8l10 10-8 8L3 11ZM8 7.5a.5.5 0 1 0 0 1 .5.5 0 1 0 0-1',
  compass:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM7 17l3-7 7-3-3 7Z',
  orbit:'M6 6C-9 13 21 20 21 11c0-2-2-4-4-5m-2 6 6-1-1 5M12 3v6m0 8v4',
  pause:'M9 6v12m6-12v12',
  play:'M7 5v14l11-7Z',
  fire:'M9 3q1 4-3 8a7 7 0 1 0 13 4q1-4-3-8 0 3-2 4 1-5-5-8ZM12 15q-4 5 0 6 4-1 0-6Z',
  gift:'M3 8h18v4H3ZM5 12v9h14v-9M12 8v13M12 8q-8 0-6-4t6 4q8 0 6-4t-6 4',
  shuffle:'M3 6h2c6 0 7 12 13 12h3l-3 3m0-6 3 3M3 18h2c2 0 3-1 5-3m4-6c2-2 3-3 5-3h2l-3 3m0-6 3 3',
  sort:'M4 6h16M4 12h11M4 18h6', down:'M6 9l6 6 6-6',
};
function icon(key) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
}
for (const node of document.querySelectorAll('[data-icon]')) node.outerHTML = icon(node.dataset.icon);

const welcome = document.getElementById('welcome');
if (location.hash === '#explore' && welcome.showModal) {
  let dismissed = false;
  try { dismissed = sessionStorage.getItem('atlas-welcome') === '1'; } catch {}
  if (!dismissed) {
    welcome.onclose = () => {
      try { sessionStorage.setItem('atlas-welcome', '1'); } catch {}
    };
    welcome.showModal();
    window.addEventListener('hashchange', () => welcome.close(), {once:true});
  }
}

const arcade = document.querySelector('#arcadeBtn');
const launch = document.querySelector('#launchGame');
// The entire flight artwork shares the keyboard-accessible launch button.
arcade.onclick = launch.closest('.sortie').onclick = async () => {
  if (arcade.hasAttribute('aria-busy')) return;
  const alert = document.querySelector('#notice');
  arcade.setAttribute('aria-busy','true');
  launch.setAttribute('aria-busy','true');
  const label = launch.querySelector('span');
  label.textContent = '正在启动…';
  try {
    const earth = new Image();
    earth.src = arcade.dataset.earth;
    const { open } = await import('./arcade.js');
    alert.hidden = true;
    open(earth.src, arcade.dataset.sound);
  } catch {
    alert.textContent = '小游戏载入失败，请刷新页面后重试。';
    alert.hidden = false;
  } finally {
    arcade.removeAttribute('aria-busy');
    label.textContent = '进入驾驶舱';
    launch.removeAttribute('aria-busy');
  }
};

showHarvest(icon);

const orbit = document.getElementById('orbit');
const pause = document.getElementById('pauseScene');
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
let scene, loading, visible = false;
function sync() {
  scene?.setRunning(!paused && visible && !document.hidden && !document.querySelector('#achievement-arcade[open]'));
  pause.innerHTML = icon(paused ? 'play' : 'pause');
  pause.title = paused ? '开启动画' : '暂停动画';
  pause.setAttribute('aria-label', pause.title);
}
async function activate() {
  if (!loading && !paused && visible) {
    loading = true;
    try {
      const { mount } = await import('./trophy.js');
      scene = mount(orbit);
      orbit.classList.add('rendered');
    } catch {
      document.getElementById('motionTools').hidden = true;
      return;
    }
  }
  sync();
}
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (visible && !loading) document.getElementById('motionTools').hidden = false;
  activate();
}, {threshold:0.02}).observe(orbit);
pause.onclick = () => { paused = !paused; activate(); };
document.addEventListener('visibilitychange',sync);
window.addEventListener('achievement:arcade',sync);
