/** 演示三台同级采集机的批次流转。时间经过压缩，不读取或改动线上队列。 */
export function showHarvest(icon) {
  const flow=document.getElementById('harvestFlow');
  const lines=document.querySelectorAll('.harvest-copy li');
  const toggle=document.getElementById('flowToggle');
  const caption=document.getElementById('harvestStep');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // 0 等待，1 领批，2 写回，3 到期释放。流光代表批内任务，不计作实际吞吐。
  const stages=[
    ['A、B、C 同时领到不同批次',['#01','#02','#03'],[1,1,1]],
    ['A 率先写回第 1 批',['#01','#02','#03'],[2,0,0]],
    ['A 领第 4 批，C 写回第 3 批',['#04','#02','#03'],[1,0,2]],
    ['B 掉线，第 2 批仍在租约内',['#04','掉线','空闲'],[2,0,0]],
    ['5 分钟租约到期，释放第 2 批',['空闲','掉线','空闲'],[0,3,0]],
    ['A 接手 B 未完成的第 2 批',['#02','掉线','空闲'],[1,0,0]],
    ['A 写回第 2 批，四批完成',['#02','掉线','空闲'],[2,0,0]],
  ];
  const rows=['A','B','C'].map((node,i)=>{
    const y=43+83*i, port=95+22*i;
    const links=[`M114 ${port} C169 ${port} 155 ${y} 217 ${y}`,`M343 ${y} C405 ${y} 391 ${port} 450 ${port}`];
    if(node==='B')links.push(`M217 ${y} C155 ${y} 169 ${port} 114 ${port}`);
    return `<g class="worker worker-${node}">
      ${links.map((link,j)=>`<g fill="none" stroke="currentColor">
        ${j===2?'':`
        <path d="${link}" stroke-width="9" stroke-opacity=".12"/>
        <path d="${link}" stroke-width="1.4" stroke-opacity=".65"/>`}
        <g class="packet">
          <path d="${link}" pathLength="100" stroke-dasharray="1 7 4 6 36 46" stroke-width="14" opacity=".2"/>
          <path d="${link}" pathLength="100" stroke-dasharray="3 9 5 6 30 47" stroke-width="7"/>
          <path d="${link}" pathLength="100" stroke-dasharray="0 28 23 49" stroke="white" stroke-width="2.6"/>
          <path d="${link}" pathLength="100" stroke-dasharray="0 47 4 49" stroke="white" stroke-width="5.2"/>
        </g>
      </g>`).join('')}
      <g transform="translate(280 ${y})">
        <path class="worker-shell" d="M-63 -15 -51 -27H51L63 -15V15L51 27H-51L-63 15Z" stroke="currentColor" stroke-width="1.6"/>
        <path d="M-56 -11 -46 -21H-12V21H-46L-56 11Z" fill="currentColor" opacity=".17"/>
        <path d="M-42 -27h21m42 54h21" stroke="currentColor" stroke-width="3"/>
        <text x="-33" y="8" font-family="monospace" font-size="25" fill="currentColor">${node}</text>
        <text class="batch" x="20" y="4"></text>
        <g stroke="currentColor" stroke-width="3.5">
          <path d="M-4 15h48" stroke-dasharray="4 2" opacity=".28"/>
          <path class="load" d="M-4 15h48" pathLength="100" stroke-dasharray="34 66"/>
        </g>
        <path d="M-64 -6v12M64 -6v12" stroke="currentColor" stroke-width="4"/>
      </g>
      <g class="pulse">
        <circle fill="none" stroke="currentColor" stroke-width="2.4"/>
        <circle r="8" fill="currentColor" opacity=".65"/>
        <circle r="4" fill="white"/>
      </g>
    </g>`;
  });
  flow.innerHTML=`<defs>
    <linearGradient id="disk"><stop stop-color="#0a3158"/><stop offset=".34" stop-color="#427ca5"/><stop offset=".62" stop-color="#20466f"/><stop offset="1" stop-color="#061534"/></linearGradient>
    <linearGradient id="plane" x2=".85" y2="1"><stop stop-color="#40ceff"/><stop offset=".55" stop-color="#2a68c0"/><stop offset="1" stop-color="#443caf"/></linearGradient>
    <g id="taskPlate">
      <path d="M-44 0v9l44 22 44-22V0" fill="url(#disk)" stroke="#549fdf"/>
      <path d="M-44 0 0-22 44 0 0 22Z" fill="url(#plane)" stroke="#9cedff" stroke-width="1.6"/>
    </g>
    <g id="dataDisk">
      <path d="M-40 0v16a40 15 0 0 0 80 0V0" fill="url(#disk)" stroke="#70d4f9" stroke-width="1.5"/>
      <ellipse rx="40" ry="15" fill="#112f56" stroke="#62ecd6" stroke-width="2"/>
      <circle cx="23" cy="19" r="2.3" fill="#9dffe0"/>
    </g>
  </defs>
  <path class="speed-lines" d="M6 29h148M36 40h135M12 52h120M381 29h131M393 40h162M423 52h106M9 222h157M43 232h140M373 222h166M401 232h153" stroke-dasharray="4 9 38 8 12 55" stroke-width="1.7"/>
  <g text-anchor="middle">
    ${rows.join('')}
    <g transform="translate(70 98)">
      <ellipse class="queue-orbit" cy="42" rx="59" ry="32" stroke="#71b8ff" fill="none" stroke-width="2.5" stroke-dasharray="27 3 3 2 2 13" pathLength="100"/>
      <use href="#taskPlate" y="39"/><use href="#taskPlate" y="20"/><use href="#taskPlate"/>
      <path d="m-15 -5 20 10m-26 -6 20 10m-8 -18 20 10" stroke="#d2f5ff" stroke-width="3"/>
      <text y="103">共享队列</text>
    </g>
    <g transform="translate(490 92)">
      <ellipse class="storage-orbit" cy="48" rx="59" ry="32" stroke="#66ffdf" fill="none" stroke-width="2.5" stroke-dasharray="27 3 3 2 2 13" pathLength="100"/>
      <use href="#dataDisk" y="42"/><use href="#dataDisk" y="21"/><use href="#dataDisk"/>
      <ellipse rx="30" ry="10" fill="#236880" stroke="#4e9bb8"/>
      <path d="m-10 0 7 5 14-10" stroke="#89ffe3" stroke-width="3" fill="none"/>
      <text y="109">结果入库</text>
    </g>
  </g>
  <g stroke="var(--ice)" stroke-width="3">
    <path d="M9 248h546" stroke-dasharray="72 6" opacity=".21"/>
    ${stages.map((_,i)=>`<path class="phase" d="M${9+i*78} 248h72" stroke-dasharray="72"/>`).join('')}
  </g>`;
  const channels=[...flow.querySelectorAll('.worker')].map(row=>({
    row, packets:row.querySelectorAll('.packet'), batch:row.querySelector('.batch'),
    pulse:row.querySelector('.pulse'), load:row.querySelector('.load')
  }));
  const phases=flow.querySelectorAll('.phase');
  const streaks=flow.querySelector('.speed-lines');
  const queue=flow.querySelector('.queue-orbit'), storage=flow.querySelector('.storage-orbit');
  let frame=0, previous=0, elapsed=0, last=-1, visible=false, paused=reduced.matches;
  function draw(){
    const progress=elapsed/1000;
    const index=Math.floor(progress)%stages.length;
    const [note,batches,directions]=stages[index];
    if(index!==last){
      last=index;
      caption.textContent=note;
      lines.forEach((line,i)=>line.classList.toggle('current',i===(index===0?0:index<3?1:2)));
      phases.forEach((phase,i)=>phase.style.strokeDashoffset=i<index?0:72);
      channels.forEach(({batch,row,packets,load,pulse},i)=>{
        const dir=directions[i];
        row.classList.toggle('moving',!!dir);
        batch.textContent=batches[i];
        row.classList.toggle('inactive',batches[i]==='掉线');
        row.classList.toggle('idle',batches[i]==='空闲');
        load.style.display=batches[i].startsWith('#')?'':'none';
        packets.forEach((packet,j)=>packet.style.display=dir===j+1?'':'none');
        const x=dir===1?217:dir===2?450:114, y=dir===1?43+83*i:95+22*i;
        pulse.setAttribute('transform',`translate(${x} ${y})`);
        pulse.style.display=dir?'':'none';
      });
    }
    const t=progress%1;
    phases[index].style.strokeDashoffset=72*(1-t);
    streaks.style.strokeDashoffset=-378*t;
    queue.style.strokeDashoffset=-50*t;
    storage.style.strokeDashoffset=50*t;
    channels.forEach(({packets,load,pulse},i)=>{
      const dir=directions[i];
      if(dir){
        packets[dir-1].style.strokeDashoffset=-300*t;
        const hit=(3*t+.5)%1;
        pulse.firstElementChild.setAttribute('r',5+18*hit);
        pulse.style.opacity=(1-hit)**2;
      }
      if(batches[i].startsWith('#'))load.style.strokeDashoffset=-200*t-i*33;
    });
  }
  function run(now){
    // 按可见时长推进，低帧率下也保持每秒一步。暂停和离屏由 sync 重置计时起点。
    if(previous)elapsed+=now-previous;
    previous=now;
    draw();
    frame=requestAnimationFrame(run);
  }
  function sync(){
    cancelAnimationFrame(frame);
    previous=0;
    toggle.innerHTML=icon(paused?'play':'pause');
    toggle.title=paused?'继续演示':'暂停演示';
    toggle.setAttribute('aria-label',toggle.title);
    if(visible&&!paused&&!document.hidden&&!document.querySelector('#achievement-arcade[open]'))frame=requestAnimationFrame(run);
  }
  toggle.onclick=()=>{paused=!paused;sync();};
  document.getElementById('flowReplay').onclick=()=>{elapsed=0;paused=false;draw();sync();};
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(flow);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('achievement:arcade',sync);
  reduced.addEventListener('change',()=>{paused=reduced.matches;sync();});
  draw();sync();
}
