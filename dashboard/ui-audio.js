// 沿用旧版驾驶舱设置，已经静音的访问者首次升级仍保持静音。
const key = 'starfleet-muted';
const button = document.getElementById('muteToggle');
export let muted = false;
try { muted = localStorage.getItem(key) === '1'; } catch {}

let context, bytes, recording, ready, generation = 0;
const sources = new Set();

/** 停止当前转场并撤销仍在等待下载或尚未到点的声音。 */
export function stopEffects() {
  generation++;
  for (const source of sources) source.stop();
  sources.clear();
}

function sync() {
  if (muted) stopEffects();
  button.setAttribute('aria-pressed', String(muted));
  button.title = muted ? '取消全局静音' : '全局静音';
  window.dispatchEvent(new Event('achievement:sound'));
}

/** 面板与驾驶舱都使用这一个开关。 */
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem(key, muted ? '1' : '0'); } catch {}
  sync();
}

// 仅预取这段短音效。真正的音频上下文仍在用户手势中创建。
function loadClip() {
  return bytes ??= fetch(button.dataset.sound)
    .then(response => response.ok ? response.arrayBuffer() : null)
    .catch(() => null);
}
if (!muted && !matchMedia('(prefers-reduced-motion: reduce)').matches) loadClip();

function prepare() {
  if (muted || document.hidden) return;
  try {
    context ??= new AudioContext({latencyHint:'interactive'});
    ready = context.state === 'running' ? null : context.resume().catch(() => {});
    recording ??= loadClip().then(data => {
      if (!data) throw new Error('无法加载界面音效');
      return context.decodeAudioData(data);
    }).catch(() => { recording = bytes = null; });
  } catch { /* 浏览器不支持 Web Audio 时保留静音操作。 */ }
}

// hashchange 和视图过渡回调晚于浏览器认可的触摸手势。
document.addEventListener('click', event => {
  if (event.target.closest('a[href^="#"], #themeToggle')) prepare();
}, true);
window.addEventListener('storage', event => {
  if (event.key !== key && event.key !== null) return;
  muted = event.newValue === '1';
  sync();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopEffects(); });
button.onclick = () => {
  toggleMute();
  if (!muted) {
    prepare();
    play([[0, 0, .076, .23]]);
  }
};
sync();

// console.mp3 各片段的播放延迟、录音起点、长度（秒）和增益。
async function play(cues) {
  if (!recording || muted || document.hidden) return;
  const token = generation, start = performance.now();
  const [buffer] = await Promise.all([recording,ready]);
  if (!buffer || token !== generation || context.state !== 'running') return;
  const elapsed = (performance.now() - start) / 1000;
  for (const [delay, offset, length, volume] of cues) {
    // 跳过已经错过的扣合点，避免慢网下多个锁扣同时播放。
    if (elapsed > delay + (length > .5 ? .38 : .075)) continue;
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(gain).connect(context.destination);
    sources.add(source);
    source.onended = () => sources.delete(source);
    source.start(context.currentTime + Math.max(0, delay - elapsed), offset, length);
  }
}

/** 光圈展开时白天上扬、夜间下沉。 */
export function sweep() {
  play([[0, document.documentElement.dataset.theme === 'light' ? .5 : 1.42, .89, .22]]);
}

/** 以首末部件的落位时刻为准，密集的同排部件共用一次锁扣声。 */
export function latch(count, duration, step) {
  if (!count) return;
  const cues = [];
  let last = -1;
  for (let i = 0; i < count - 1; i++) {
    const delay = (duration*.58 + i*step)/1000;
    if (delay - last < .09) continue;
    cues.push([delay, cues.length % 2 ? .1 : 0, cues.length % 2 ? .12 : .076, .24]);
    last = delay;
  }
  cues.push([(duration*.72 + (count-1)*step)/1000, .25, .21, .29]);
  play(cues);
}
