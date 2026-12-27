import { WebGLRenderer, MathUtils } from 'three';
import { createBattle } from './battle.js';
import { flightAudio } from './flight-audio.js';
import { createHUD } from './flight-hud.js';

const style = `
  :host { display:block; width:100%; height:100%; color:white; font:14px/1.45 system-ui,"PingFang SC",sans-serif; -webkit-user-select:none; }
  * { box-sizing:border-box; }
  [hidden] { display:none!important; }
  canvas { display:block; position:absolute; inset:0; width:100%; height:100%; outline:none; touch-action:none; }
  #glass { pointer-events:none; }
  #space { cursor:crosshair; }
  .chrome { position:absolute; display:flex; gap:8px; top:max(16px,env(safe-area-inset-top));right:max(16px,env(safe-area-inset-right)); }
  button { min-width:44px; min-height:44px; padding:0 12px; display:inline-flex; align-items:center; justify-content:center; gap:8px; font:inherit; color:#defbff; background:#041121c9; border:1px solid #91dfff91; border-radius:8px; cursor:pointer; touch-action:none; }
  button { box-shadow:0 3px 0 #030813b8,inset 0 1px 0 #fff4; }
  button:hover,button:focus-visible { background:#193556; }
  button:active,button.active { background:#0c577c; box-shadow:0 0 26px #45ceff68; }
  button:focus-visible { outline:2px solid white; outline-offset:3px; }
  button:disabled { opacity:.6; cursor:wait; }
  svg { width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round; }
  #audio[aria-pressed=true] .off, #audio[aria-pressed=false] .on { display:none; }
  .brief { pointer-events:none; position:absolute; inset:0; padding:clamp(48px,9vh,90px) 0 0 12%; background:linear-gradient(100deg,#030916d9 5%,#06132b8c 30%,transparent 65%); }
  .brief p { margin:0; }
  .code { font:700 clamp(10px,1vw,15px) ui-monospace,monospace; letter-spacing:.15em; color:#7cedff; }
  h1 { margin:8px 0 6px; font:950 clamp(40px,5vw,85px)/1.14 system-ui,sans-serif; transform:skewX(-8deg); letter-spacing:.04em; text-shadow:0 4px 0 #12618b,0 0 35px #139ffc77; }
  #details { margin-top:14px; color:#dffaff; line-height:1.7; font-weight:550; font-size:clamp(14px,1.3vw,20px); }
  .actions { position:absolute; bottom:28%; display:flex; gap:12px; pointer-events:auto; }
  #play { border:0; background:linear-gradient(105deg,#b1ffff,#53edff); font-size:18px; font-weight:800; color:#031428; letter-spacing:.08em; min-width:178px; height:54px; box-shadow:0 4px 0 #0087ac,0 5px 24px #00c5ff70,inset 0 2px 0 #fff9; }
  #play:hover { filter:brightness(1.14); }
  .keys { position:absolute; left:12%; bottom:calc(28% + 70px); max-width:73%; color:#e3f4ff; text-shadow:0 1px 4px #000; display:flex; flex-wrap:wrap; gap:8px 18px; }
  .keys span { white-space:nowrap; }
  kbd { font:bold 13px monospace; color:#96f7ff; border:1px solid #a1e3ff54; padding:4px 6px; border-radius:4px; background:#031121c9; }
  .report { position:absolute; top:8%; left:11%; display:flex; align-items:center; gap:18px; pointer-events:none; text-shadow:0 1px 5px #020a16; }
  .report label { display:block; font-size:11px; color:#a0f6ff; }
  .report strong { font:bold 18px ui-monospace,monospace; }
  #help { position:absolute; bottom:24%; margin:0; left:50%; transform:translateX(-50%); white-space:nowrap; font-size:13px; padding:6px 12px; color:#fff; background:#071226bf; border-radius:4px; pointer-events:none; }
  .touch { position:absolute; inset:0; pointer-events:none; }
  .touch button,.stick { pointer-events:auto; touch-action:none; position:absolute; font-weight:750; padding:0; font-size:13px; }
  .touch button { background:#001a32bf; border-radius:50%; width:54px; height:54px; }
  .touch button.active { background:#245981; color:#fff; }
  .stick { left:7%; bottom:21%; width:clamp(85px,23vw,135px); aspect-ratio:1; border:1px solid #7fe6ff91; background:radial-gradient(#05577e55 40%,#00132591 42%); border-radius:50%; }
  #lever { position:absolute; inset:28%; border-radius:50%; background:#a6eeff99; border:2px solid #97f7ff; box-shadow:0 0 18px #14bfff4a; }
  #fire { bottom:20%;right:6%;width:79px;height:79px;background:#9b2b17b0;color:#fff4d4;border:2px solid #ffb274;font-size:17px; }
  #fire.active { background:#ef6927; box-shadow:0 0 26px #ff9b36bd,inset 0 4px 12px #8b1c08; }
  #fire.cooling { background:#2b1e23ce; border-color:#ff9059; color:#ffd9ad; box-shadow:inset 0 0 16px #ff772477; }
  @media (prefers-reduced-motion:no-preference) {
    #boost.active { animation:thrust .5s ease-in-out infinite alternate; }
    @keyframes thrust { to { box-shadow:0 0 32px #69ecffbb,inset 0 0 14px #77fbff9e; } }
  }
  #missile { bottom:calc(20% + 88px);right:6%;background:#532512ba;border-color:#ffa858;color:#ffdc87; }
  #lock { right:calc(6% + 90px);bottom:21%; }
  #boost { left:8%; bottom:calc(21% + clamp(85px,23vw,135px) + 10px); }
  @media(max-width:800px) {
    .chrome { top:max(12px,env(safe-area-inset-top));right:10px; }
    .report { left:7%;top:max(25px,env(safe-area-inset-top)); gap:13px; }
    .report strong { font-size:15px; }
    .report label { font-size:10px; }
    .brief { padding-left:9%; }
    .keys { left:9%; font-size:12px; line-height:1.7; }
    #play { height:46px; min-width:134px; font-size:16px; }
    .actions { gap:8px; }
    #lock { right:calc(6% + 80px); }
    #fire { width:70px; height:70px; }
    #missile { bottom:calc(20% + 78px); }
  }
  @media(orientation:portrait) {
    .brief { text-align:center; padding:12vh 6% 0; background:linear-gradient(#01091c80,#04112322 46%,#01081856 56%,#01081cb3 72%,transparent 84%); }
    .actions,.keys { left:50%;transform:translateX(-50%);width:88%;justify-content:center;bottom:22%; }
    .keys { max-width:88%; bottom:calc(22% + 62px); }
    #details { font-size:14px; }
  }
  @media(max-height:550px) {
    .brief { padding-top:9vh; }
    h1 { font-size:clamp(26px,9vh,43px);margin:3px 0; }
    #details { font-size:12px;margin-top:4px; }
    .keys { bottom:calc(27% + 47px);font-size:11px; }
    .actions { bottom:27%; }
    #play,.actions button { height:39px;min-height:39px; }
    #lever { inset:26%; }
    .stick { width:80px;left:10%;bottom:26%; }
    .touch button { width:46px;height:46px; }
    #boost { bottom:calc(26% + 85px); left:10%; }
    #fire { bottom:26%;right:9%;height:62px;width:62px; }
    #missile {bottom:calc(26% + 66px);right:9%;}
    #lock {bottom:26%;right:calc(9% + 67px);}
    .report { top:12%;left:14%; }
  }
`;

const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
const clamp=MathUtils.clamp;
const recordKey='achievement-arcade:orbital-best';

/** Launch the standalone cockpit with one rendering loop and disposable input listeners. */
export function open(earthURL,soundURL) {
  if(document.getElementById('achievement-arcade'))return;
  const dialog=document.createElement('dialog'),host=document.createElement('div');
  const trigger=document.activeElement;
  dialog.id='achievement-arcade';
  dialog.style.cssText='position:fixed;inset:0;margin:0;padding:0;border:0;background:#030a17;width:100%;height:100%;max-width:none;max-height:none;overflow:hidden;overscroll-behavior:contain;';
  dialog.setAttribute('aria-label','星舰突击 · 地球轨道防卫战');
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`<style>${style}</style>
    <canvas id="space" tabindex="-1" aria-label="第一人称飞行视野"></canvas>
    <canvas id="glass" aria-hidden="true"></canvas>
    <div class="brief">
      <p class="code">ORBITAL DEFENSE · 地球轨道</p>
      <h1 aria-live="polite">星舰突击</h1>
      <p id="details"></p>
      <div class="keys"></div>
      <div class="actions"><button id="play" autofocus></button><button id="retry">重新出击</button></div>
    </div>
    <div class="report">
      <div><label>得分</label><strong id="score">0</strong></div>
      <div><label>敌机</label><strong id="fighters">18</strong></div>
      <div><label>炮塔</label><strong id="towers">6</strong></div>
    </div>
    <p id="help"></p>
    <div class="touch">
      <div class="stick" aria-label="转向摇杆"><span id="lever"></span></div>
      <button id="boost">加力</button>
      <button id="lock">锁定</button>
      <button id="missile">导弹</button>
      <button id="fire">机炮</button>
    </div>
    <div class="chrome">
      <button id="audio" aria-label="游戏音效"><svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3z"/><path class="on" d="M16 8q4 4 0 8M19 5q7 7 0 14"/>
        <path class="off" d="m16 9 6 6m0-6-6 6"/></svg></button>
      <button id="pause" aria-label="暂停" title="暂停 (P)">${icon('M8 5V19M16 5V19')}</button>
      <button id="exit" aria-label="退出游戏" title="退出游戏 (Esc)">${icon('M6 6L18 18M6 18L18 6')}</button>
    </div>`;
  const $=selector=>root.querySelector(selector);
  const sound=flightAudio(soundURL,$('#audio'));
  const space=$('#space'),play=$('#play'),fire=$('#fire');
  dialog.appendChild(host);
  document.body.appendChild(dialog);
  const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const abort=new AbortController();
  const on=(el,name,handler)=>el.addEventListener(name,handler,{signal:abort.signal});
  let mode='intro',frame=0,last=0,age=0,slow=0,quality=1,best=0;
  const keys=new Set(),held=new Set();
  let x=0,y=0,stickId=null,aimId=null,startX=0,startY=0;
  let renderer,battle,hud;
  try{best=Number(localStorage.getItem(recordKey))||0;}catch{}
  function resetInput(){
    keys.clear();held.clear();x=y=0;stickId=aimId=null;
    $('#lever').style.transform='';
    for(const key of ['#fire','#boost'])$(key).classList.remove('active');
  }
  function save(){
    if(battle&&battle.score>best){
      best=battle.score;
      try{localStorage.setItem(recordKey,String(best));}catch{}
    }
  }
  function notify(active){
    window.dispatchEvent(new CustomEvent('achievement:arcade',{detail:active}));
  }
  function close(){
    save();sound.close();abort.abort();cancelAnimationFrame(frame);battle?.dispose();
    renderer?.forceContextLoss();
    dialog.remove();notify(false);trigger?.focus({preventScroll:true});
  }
  on(dialog,'close',close);
  on($('#exit'),'click',()=>dialog.close());
  on(window,'pagehide',()=>dialog.close());
  dialog.showModal();
  notify(true);
  function error(){
    mode='error';sound.mode(mode);$('#audio').hidden=true;cancelAnimationFrame(frame);
    $('.brief').hidden=false;
    for(const selector of ['.actions','.touch','#pause','.report','#help','.keys'])$(selector).hidden=true;
    $('h1').textContent='无法启动座舱';
    $('#details').textContent='请使用支持 WebGL 2 的浏览器并开启硬件加速。';
    $('#exit').focus();
  }
  const context=space.getContext('webgl2',{antialias:true,alpha:false});
  if(!context){error();return;}
  try {
    renderer=new WebGLRenderer({canvas:space,context,antialias:true});
    hud=createHUD($('#glass'));
    battle=createBattle(renderer,earthURL,()=>{
      if(dialog.open&&mode!=='error'&&mode!=='play')paint();
    },(cue,rate)=>{
      sound.play(cue,rate);
      if(touch&&!reduced&&cue==='gun'){
        fire.animate([{translate:'0 4px'},{translate:'0 -1px'},{translate:'0 0'}],{duration:105,easing:'ease-out'});
      }
    });
  } catch(e){console.error(e);error();return;}
  on(space,'webglcontextlost',error);
  function resize(){
    const {clientWidth:w,clientHeight:h}=dialog;
    if(!w||!h||mode==='error')return;
    battle.resize(w,h,Math.min(devicePixelRatio,1.7,Math.sqrt(1550000/(w*h)))*quality);
    hud.resize(w,h);
    if(mode==='intro')battle.reset();
    paint();
  }
  function change(next){
    mode=next;resetInput();last=0;sound.mode(next);
    const playing=next==='play',paused=next==='paused',intro=next==='intro';
    $('.brief').hidden=playing;
    $('.report').hidden=$('#pause').hidden=!playing;
    $('.touch').hidden=!playing||!touch;
    $('#help').hidden=!playing||touch||dialog.clientHeight<520;
    if(playing){space.focus({preventScroll:true});schedule();return;}
    save();
    $('h1').textContent=intro?'星舰突击':paused?'战斗暂停':next==='won'?'轨道已肃清':'护盾耗尽';
    $('#details').innerHTML=intro?'保卫空间站，击落 18 架敌机<br>摧毁母舰上的 6 座炮塔':('击落 '+battle.kills+' 架 · 炮塔 '+battle.towers+'/6<br>得分 '+battle.score+'　最佳 '+best);
    $('.keys').innerHTML=touch?'左手摇杆转向　右手按住机炮<br>轻触锁定，瞄准框变橙后发射导弹':
      '<span><kbd>WASD</kbd> 转向</span><span><kbd>Shift</kbd> 加力</span><span><kbd>Q / E</kbd> 滚转</span><span><kbd>左键</kbd> 机炮</span><span><kbd>右键</kbd> 锁定</span><span><kbd>F</kbd> 导弹</span>';
    play.innerHTML=(paused?'继续战斗':intro?'开始出击':'再来一局')+icon('M4 12H20M14 6L20 12L14 18');
    $('#retry').hidden=!paused;
    play.focus({preventScroll:true});
    if(!intro)paint();
  }
  function start(){battle.reset();change('play');}
  function toggle(){
    if(mode==='play')change('paused');
    else if(mode==='paused')change('play');
    else if(mode!=='error')start();
  }
  function paint(){
    if(touch&&fire.classList.contains('cooling')!==battle.overheat){
      fire.classList.toggle('cooling',battle.overheat);
      fire.textContent=battle.overheat?'冷却':'机炮';
    }
    sound.speed(battle.speed);
    battle.render(age);
    hud.draw(battle,mode);
    for(const [key,n] of [['#score',battle.score],['#fighters',18-battle.kills],['#towers',6-battle.towers]]){
      if($(key).textContent!==String(n))$(key).textContent=n;
    }
    const lock=battle.selected?(battle.lockTime===1?'解锁':'跟踪'):'锁定';
    if($('#lock').textContent!==lock)$('#lock').textContent=lock;
    $('#lock').classList.toggle('active',!!battle.selected);
    $('#missile').classList.toggle('active',battle.lockTime===1&&battle.ammo>0);
    const help=battle.elapsed<9?'鼠标偏离中心转向 · 左键机炮 · 右键锁定 · F 导弹 · C 减速 · P 暂停':
      '空格 机炮　 R 锁定　 F 导弹　 Shift 加力　 P 暂停';
    if($('#help').textContent!==help)$('#help').textContent=help;
  }
  function schedule(){if(!frame&&dialog.open&&!document.hidden)frame=requestAnimationFrame(loop);}
  function loop(now){
    frame=0;
    if(mode!=='play'&&(mode!=='intro'||reduced))return;
    const elapsed=last?(now-last)/1000:.016;
    if(mode==='intro'&&elapsed<.05){schedule();return;}
    last=now;
    age+=Math.min(.1,elapsed);
    if(mode==='play'){
      if(elapsed>.055&&quality===1&&++slow>14){quality=.67;resize();}
      const axis=(positive,negative)=>Number(keys.has(positive))-Number(keys.has(negative));
      const input={
        x:clamp(x+axis('KeyD','KeyA')+axis('ArrowRight','ArrowLeft'),-1,1),
        y:clamp(y+axis('KeyS','KeyW')+axis('ArrowDown','ArrowUp'),-1,1),
        roll:axis('KeyE','KeyQ'),boost:keys.has('ShiftLeft')||keys.has('ShiftRight')||held.has('boost'),
        brake:keys.has('KeyC'),thrust:keys.has('KeyX'),fire:held.has('fire')||keys.has('Space')
      };
      for(let duration=Math.min(.12,elapsed);duration>0&&!battle.finished;duration-=1/60){
        battle.step(Math.min(duration,1/60),input);
      }
      if(battle.finished){change(battle.finished);return;}
    }
    paint();schedule();
  }
  function steer(dx,dy){
    function curve(n){return Math.sign(n)*clamp((Math.abs(n)-.085)/.915,0,1)**1.45;}
    x=curve(dx);y=curve(dy);
  }
  function stick(e){
    const area=$('.stick').getBoundingClientRect();
    const dx=e.clientX-area.left-area.width/2,dy=e.clientY-area.top-area.height/2;
    const norm=Math.max(area.width*.38,Math.hypot(dx,dy));
    steer(dx/norm,dy/norm);
    $('#lever').style.transform='translate('+dx/norm*area.width*.31+'px,'+dy/norm*area.height*.31+'px)';
  }
  on($('.stick'),'pointerdown',e=>{
    stickId=e.pointerId;e.currentTarget.setPointerCapture(stickId);stick(e);
  });
  on($('.stick'),'pointermove',e=>{if(e.pointerId===stickId)stick(e);});
  on($('.stick'),'lostpointercapture',()=>{stickId=null;x=y=0;$('#lever').style.transform='';});
  for(const key of ['fire','boost']){
    const button=$('#'+key);
    on(button,'pointerdown',e=>{button.setPointerCapture(e.pointerId);held.add(key);button.classList.add('active');});
    on(button,'lostpointercapture',()=>{held.delete(key);button.classList.remove('active');});
  }
  on(space,'contextmenu',e=>e.preventDefault());
  on(space,'pointerdown',e=>{
    if(mode!=='play')return;
    if(e.pointerType==='mouse'){
      if(e.button===2){x=y=0;battle.lock();}
      if(e.button===0){held.add('fire');space.setPointerCapture(e.pointerId);}
    }else{
      aimId=e.pointerId;startX=e.clientX;startY=e.clientY;space.setPointerCapture(aimId);
    }
  });
  on(space,'pointermove',e=>{
    if(mode!=='play')return;
    if(e.pointerType==='mouse'){
      if(!battle.selected)steer(e.clientX/dialog.clientWidth*2-1,e.clientY/dialog.clientHeight*2-1);
    }else if(e.pointerId===aimId)steer((e.clientX-startX)/65,(e.clientY-startY)/65);
  });
  on(space,'pointerleave',()=>{if(!held.has('fire'))x=y=0;});
  on(space,'lostpointercapture',e=>{
    if(e.pointerType==='mouse')held.delete('fire');
    if(e.pointerId===aimId){x=y=0;aimId=null;}
  });
  on(dialog,'keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||mode==='error')return;
    if(e.code==='Escape')return;
    if(e.code==='KeyM'){if(!e.repeat)$('#audio').click();return;}
    if(e.code==='KeyP'){if(!e.repeat)toggle();return;}
    if(mode!=='play')return;
    e.stopPropagation();
    if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
    if(e.repeat)return;
    if(e.code==='KeyR'){x=y=0;battle.lock();}
    else if(e.code==='KeyF')battle.launch();
    else keys.add(e.code);
  });
  on(dialog,'keyup',e=>keys.delete(e.code));
  on(play,'click',toggle);
  on($('#retry'),'click',start);
  on($('#pause'),'click',toggle);
  on($('#lock'),'click',()=>battle.lock());
  on($('#missile'),'click',()=>battle.launch());
  on(window,'resize',resize);
  on(window,'blur',()=>{if(mode==='play')change('paused');});
  on(document,'visibilitychange',()=>{
    if(document.hidden&&mode==='play')change('paused');
    if(!document.hidden&&mode==='intro')schedule();
  });
  resize();change('intro');schedule();
}
