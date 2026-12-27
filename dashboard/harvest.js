/** 演示三台同级采集机的批次流转。时间经过压缩，不读取或改动线上队列。 */
export function showHarvest(icon) {
  const flow=document.getElementById('harvestFlow');
  const lines=document.querySelectorAll('.harvest-copy li');
  const toggle=document.getElementById('flowToggle');
  const caption=document.getElementById('harvestStep');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const rows=['A','B','C'].map((node,i)=>{
    const y=43+83*i, port=95+22*i;
    const link=`M114 ${port} C169 ${port} 155 ${y} 219 ${y} M341 ${y} C405 ${y} 391 ${port} 446 ${port}`;
    return `<g class="worker-${node}">
      <path d="${link}" fill="none" stroke="currentColor" stroke-width="5" opacity=".13"/>
      <path class="wire" d="${link}" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".76"/>
      <g transform="translate(280 ${y})">
        <path class="worker-shell" d="M-63 -15 -51 -27H51L63 -15V15L51 27H-51L-63 15Z" stroke="currentColor" stroke-width="1.6"/>
        <path d="M-56 -11 -46 -21H-12V21H-46L-56 11Z" fill="currentColor" opacity=".17"/>
        <path d="M-42 -27h21m42 54h21" stroke="currentColor" stroke-width="3"/>
        <text x="-33" y="8" font-family="monospace" font-size="25" fill="currentColor">${node}</text>
        <text class="batch" x="20" y="7">#0${i+1}</text>
        <circle class="trail" cx="-63" r="3" fill="currentColor"/>
        <circle cx="63" r="3" fill="currentColor"/>
      </g>
      <g class="trail packet"><circle r="9" fill="currentColor" opacity=".32"/><circle r="5" fill="currentColor"/><circle r="2.8" fill="white"/></g>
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
  <g text-anchor="middle">
    ${rows.join('')}
    <g transform="translate(70 98)">
      <ellipse class="queue-orbit" cy="42" rx="59" ry="32" stroke="#71b8ff" fill="none" opacity=".3"/>
      <use href="#taskPlate" y="39"/><use href="#taskPlate" y="20"/><use href="#taskPlate"/>
      <path d="m-15 -5 20 10m-26 -6 20 10m-8 -18 20 10" stroke="#d2f5ff" stroke-width="3"/>
      <text y="103">共享队列</text>
    </g>
    <g transform="translate(490 92)">
      <ellipse class="storage-orbit" cy="48" rx="59" ry="32" stroke="#66ffdf" fill="none" opacity=".3"/>
      <use href="#dataDisk" y="42"/><use href="#dataDisk" y="21"/><use href="#dataDisk"/>
      <ellipse rx="30" ry="10" fill="#236880" stroke="#4e9bb8"/>
      <path d="m-10 0 7 5 14-10" stroke="#89ffe3" stroke-width="3" fill="none"/>
      <text y="109">结果入库</text>
    </g>
  </g>`;
  const channels=[...flow.querySelectorAll('.wire')].map(wire=>{
    const row=wire.parentNode;
    return {wire,row,packet:row.querySelector('.packet'),batch:row.querySelector('.batch'),length:wire.getTotalLength()/2};
  });
  // 依次为解说、各节点批次和传输方向。-1 表示到期后重新开放领取。
  const stages=[
    ['A、B、C 分别领取不同批次',['#01','#02','#03'],[1,1,1]],
    ['A 先完成，写回第 1 批结果',['#01','#02','#03'],[2,0,0]],
    ['A 继续领第 4 批，C 写回结果',['#04','#02','#03'],[1,0,2]],
    ['B 掉线，第 2 批仍在租约内',['#04','掉线','空闲'],[2,0,0]],
    ['5 分钟租约到期，第 2 批可重领',['空闲','掉线','空闲'],[0,-1,0]],
    ['A 接手 B 未完成的第 2 批',['#02','掉线','空闲'],[1,0,0]],
    ['A 写回结果，四批全部完成',['#02','掉线','空闲'],[2,0,0]],
  ];
  let frame=0, previous=0, elapsed=0, last=-1, visible=false, paused=reduced.matches;
  function draw(){
    const progress=elapsed/2200;
    const index=Math.floor(progress)%stages.length;
    const [note,batches,directions]=stages[index];
    if(index!==last){
      last=index;
      caption.textContent=note;
      lines.forEach((line,i)=>line.classList.toggle('current',i===(index===0?0:index<3?1:2)));
      channels.forEach(({batch,row},i)=>{
        batch.textContent=batches[i];
        row.classList.toggle('inactive',batches[i]==='掉线');
      });
    }
    const t=Math.min(1,(progress%1)*1.18);
    channels.forEach(({packet,wire,length},i)=>{
      const dir=directions[i];
      packet.style.display=dir?'':'none';
      if(!dir)return;
      const u=dir<0?1-t:dir===2?1+t:t;
      const point=wire.getPointAtLength(u*length);
      packet.setAttribute('transform',`translate(${point.x} ${point.y})`);
    });
  }
  function run(now){
    elapsed+=previous?Math.min(now-previous,100):0;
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
