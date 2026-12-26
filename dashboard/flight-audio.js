// cockpit.mp3 中的起点（秒）、片段长度和相对增益。机炮按一次双管齐射触发。
const cues = {
  gun: [0, .32, .39], blast: [.4, 1.8, .53], lock: [2.3, .33, .36],
  missile: [2.7, 1.15, .65], shield: [4, .37, .4],
};
const preference = 'starfleet-muted';

/** 用一个音频上下文混合当前座舱的事件声与引擎声，退出后释放。 */
export function flightAudio(url, button) {
  let ctx, buffer, engine, muted = false, flying = false, closed = false;
  const sources = new Set();
  const pending = new AbortController();
  try { muted = localStorage.getItem(preference) === '1'; } catch {}
  function label() {
    button.setAttribute('aria-pressed', String(!muted));
    button.title = (muted ? '开启音效' : '静音') + ' (M)';
  }
  function stop() {
    for (const source of sources) source.stop();
    sources.clear();
    engine = null;
  }
  function unavailable() {
    stop();
    button.hidden = true;
  }
  function voice(volume) {
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(gain).connect(ctx.destination);
    sources.add(source);
    source.onended = () => sources.delete(source);
    return source;
  }
  function startEngine() {
    if (!buffer || muted || !flying || closed || engine) return;
    engine = voice(.14);
    engine.loop = true;
    engine.loopStart = 4.5;
    engine.loopEnd = 7.7;
    engine.start(0, engine.loopStart);
  }
  // 只在点击出击、继续或开启音效的手势内创建和唤醒音频上下文。
  function enable() {
    if (button.hidden || muted || closed) return;
    try {
      if (!ctx) {
        ctx = new AudioContext({latencyHint:'interactive'});
        fetch(url, {signal:pending.signal})
          .then(res => {
            if (!res.ok) throw new Error('无法读取音效');
            return res.arrayBuffer();
          })
          .then(data => ctx.decodeAudioData(data))
          .then(decoded => { buffer = decoded; startEngine(); })
          .catch(unavailable);
      }
      if (ctx.state !== 'running') ctx.resume().catch(unavailable);
      startEngine();
    } catch { unavailable(); }
  }
  label();
  button.onclick = () => {
    muted = !muted;
    try { localStorage.setItem(preference, muted ? '1' : '0'); } catch {}
    label();
    if (muted) stop();
    else enable();
  };
  return {
    mode(next) {
      flying = next === 'play';
      if (next === 'won' || next === 'lost') {
        engine?.stop();
        engine = null;
      } else stop();
      if (flying) enable();
    },
    play(key, rate = 1) {
      if (!flying || !buffer || muted || closed) return;
      const [offset, length, volume] = cues[key];
      const source = voice(volume);
      source.playbackRate.value = rate;
      source.start(0, offset, length);
    },
    speed(mps) {
      if (engine) engine.playbackRate.setTargetAtTime(.8 + mps / 360, ctx.currentTime, .15);
    },
    close() {
      closed = true;
      pending.abort();
      stop();
      ctx?.close().catch(() => {});
    },
  };
}
