import { Vector3, Quaternion, MathUtils } from 'three';
import { types } from './battle.js';
import { drawCanopy } from './canopy.js';

const cyan='#78faff', amber='#ffb549', red='#ff5a46', white='#e3fcff';
const clamp=MathUtils.clamp, tau=2*Math.PI;
const round=Math.round;

/** Draw the projected sight, avionics and tactical radar in CSS pixels. */
export function createHUD(canvas) {
  const g=canvas.getContext('2d');
  const shell=document.createElement('canvas');
  const inv=new Quaternion(), local=new Vector3(), ndc=new Vector3();
  let w,h,mx,my,small,unit,panels;
  function resize(width,height) {
    w=width;h=height;mx=w/2;my=h/2;small=w<650||h<490;
    unit=clamp(Math.min(w,h)/780,.75,1.26);
    const s=Math.min(devicePixelRatio,2,Math.sqrt(2300000/(w*h)));
    shell.width=canvas.width=round(w*s);
    shell.height=canvas.height=round(h*s);
    g.setTransform(s,0,0,s,0,0);
    const c=shell.getContext('2d');
    c.setTransform(s,0,0,s,0,0);
    panels=drawCanopy(c,w,h);
  }
  function line(color,lw,...points){
    g.beginPath();g.strokeStyle=color;g.lineWidth=lw;
    for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.stroke();
  }
  function arc(x,y,r,color,lw=1,a=0,z=tau) {
    g.beginPath();g.arc(x,y,r,a,z);g.lineWidth=lw;g.strokeStyle=color;g.stroke();
  }
  function text(str,x,y,size,color=cyan,align='center'){
    g.font='bold '+round(size)+'px ui-monospace,Menlo,monospace';
    g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.fillText(str,x,y);
  }
  function rect(x,y,a,b,c){g.fillStyle=c;g.fillRect(x,y,a,b);}
  function screen(panel,readings) {
    const {x,y,w:width,h:height}=panel;
    const size=clamp(Math.min(width/10,height/5.9),8,15);
    for(const [i,[key,value,level,color]] of readings.entries()){
      const top=y+height*(i+.08)/2;
      text(key,x+width*.04,top+height*.13,size*.88,color,'left');
      text(value,x+width*.96,top+height*.13,size*1.12,white,'right');
      for(let j=0;j<16;j++){
        const l=width*.92/16;
        rect(x+width*.04+j*l,top+height*.284,l*.77,Math.max(2,height*.065),j<level*16?color:'#1d3540');
      }
    }
  }
  function radar(b) {
    const p=panels.center,x=p.x+p.w*.5,y=p.y+p.h*.5,r=Math.min(p.w,p.h)*.46;
    g.save();g.translate(x,y);
    arc(0,0,r,'#438c99');arc(0,0,r*.51,'#21475e');
    line('#2c6171',1,-r*.71,-r*.71,0,0,r*.71,-r*.71);
    line('#24505d',1,0,-r,0,r);line('#24505d',1,-r,0,r,0);
    const a=b.elapsed*1.65;
    line('#67efe478',1,0,0,Math.cos(a)*r,Math.sin(a)*r);
    for(const t of b.targets){
      if(!t.alive)continue;
      local.subVectors(t.pos,b.player.position).applyQuaternion(inv);
      const f=Math.min(r*.94/Math.max(1,Math.hypot(local.x,local.z)),r/820);
      const dx=local.x*f,dz=local.z*f;
      if(t===b.selected)arc(dx,dz,4,amber,1.5);
      rect(dx-1.6,dz-1.6,3.2,3.2,t.type==='turret'?amber:red);
    }
    line(cyan,1.8,-3,3,0,-3,3,3);
    if(p.w>r*2+58){
      text('RDR',-p.w*.4,-r*.67,10);
      text('0.8',p.w*.4,r*.74,10);
    }
    g.restore();
  }
  function glass(b) {
    const size=small?10:12*unit;
    const right=small?w*.81:w*.74, left=w-right;
    const heading=(Math.atan2(b.player.dir.x,-b.player.dir.z)*180/Math.PI+360)%360;
    const scale=clamp(w/890,.5,1.6);
    const top=small?Math.min(82,h*.18):h*.124;
    g.shadowBlur=3;g.shadowColor='#031328';
    g.globalAlpha=.79;
    for(let i=Math.ceil(heading-40);i<heading+40;i++){
      if(i%5!==0)continue;
      const x=mx+(i-heading)*scale*6.5;
      if(x<w*.2||x>w*.8)continue;
      const major=i%15===0;
      line(cyan,1,x,top,x,top+(major?10:5));
      if(major&&Math.abs(x-mx)>23)text(String((i+360)%360).padStart(3,'0'),x,top+20,size*.85);
    }
    g.globalAlpha=1;
    rect(mx-22,top+1,44,19,'#061626ba');
    text(String(round(heading)%360).padStart(3,'0')+'°',mx,top+11,size,white);
    line(cyan,2,mx-5,top-4,mx,top,mx+5,top-4);
    if(!small&&w>720){
      const pitch=Math.asin(clamp(b.player.dir.y,-1,1))*180/Math.PI;
      for(let i=-4;i<=4;i++){
        const y=my+i*22*unit;
        if(i===0)continue;
        for(const sign of [-1,1]){
          const x=sign===1?right:left;
          line('#81e3fdbd',1.2,x,y,x+sign*(i%2===0?12:6),y);
        }
      }
      for(const [x,v,l] of [[left,round(b.speed),'M/S'],[right,round(pitch)+'°','PITCH']]) {
        rect(x-26,my-11,52,22,'#021426b5');
        text(v,x,my,14,white);text(l,x,my+37,10,cyan);
        line(cyan,1.5,x-26,my+12,x+26,my+12);
      }
    }
    const r=26*unit;
    for(let i=0;i<4;i++)arc(mx,my,r,b.hit?amber:cyan,1.5,i*Math.PI*.5+.24,i*Math.PI*.5+1.33);
    for(const sign of [-1,1]){
      line(white,1.6,mx+sign*r*.65,my,mx+sign*r*1.52,my);
      if(b.hit)for(const d of [-1,1])line(amber,3,mx+sign*7,my+d*7,mx+sign*15,my+d*15);
    }
    arc(mx,my,2,white,2);
    if(b.heat)arc(mx,my,r+6,b.overheat?red:amber,3,Math.PI*.5,Math.PI*(.5+2*b.heat/100));
    if(b.muzzle>0) {
      g.globalAlpha=.8*b.muzzle/.09;
      for(const s of [-1,1]){
        const x=mx+s*w*.235,y=h*.754;
        const streak=g.createLinearGradient(x,y,mx,my);
        streak.addColorStop(0,'#20e3ff00');streak.addColorStop(.34,'#36edff');
        streak.addColorStop(.88,white);streak.addColorStop(.96,'#a0ffff00');
        g.shadowColor=cyan;g.shadowBlur=6;
        line(streak,2.5*unit,x,y,mx,my);
        const flare=g.createRadialGradient(x,y,0,x,y,h*.12);
        flare.addColorStop(0,white);flare.addColorStop(.2,'#74ebff96');flare.addColorStop(1,'#1aaeff00');
        rect(x-h*.12,y-h*.12,h*.24,h*.24,flare);
      }
      g.globalAlpha=1;g.shadowBlur=0;
    }
  }
  function contact(b,t,selected) {
    const cam=b.camera;
    local.subVectors(t.pos,cam.position).applyQuaternion(inv);
    const d=local.length();
    ndc.copy(t.pos).project(cam);
    let x=mx+mx*ndc.x,y=my-my*ndc.y;
    const isTower=t.type==='turret';
    const screen=local.z<-1&&x>w*.09&&x<w*.91&&y>h*.12&&y<h*.77;
    if(!screen){
      if(selected) {
        const a=Math.atan2(-local.y,local.x);
        g.save();g.translate(mx+Math.cos(a)*w*.32,my+Math.sin(a)*h*.23);g.rotate(a);
        line(amber,3,-10,-9,0,0,-10,9);g.restore();
      }
      return;
    }
    if(!selected&&d>1750)return;
    if(!selected){
      const size=clamp(800/d,2.8,6);
      y-=clamp(t.radius*h/d,5,80);
      const c=isTower?amber:'#ff7661';
      line(c,1.6,x-size,y-size,x,y,x+size,y-size);
      return;
    }
    const r=clamp(t.radius*h/Math.max(d,1)*1.2,29*unit,Math.min(w,h)*.18);
    const color=b.lockTime===1?amber:cyan;
    for(const i of [-1,1])for(const j of [-1,1])
      line(color,2.4,x+i*r*.55,y+j*r,x+i*r,y+j*r,x+i*r,y+j*r*.56);
    const label=clamp(x,77,w-77);
    rect(label-69,y-r-26,138,21,'#051427d9');
    const state=d>b.range?'接近中':b.lockTime===1?'已锁定':'跟踪中';
    text(state+'  '+t.name+'  '+round(d)+'m',label,y-r-15,11,color);
    rect(x-r,y+r+6,2*r,3,'#2f1428');
    rect(x-r,y+r+6,2*r*t.hp/types[t.type].hp,3,red);
    if(b.lockTime<1)arc(x,y,r*.88,color,2,-Math.PI/2,-Math.PI/2+tau*b.lockTime);
  }
  function draw(b,mode) {
    g.clearRect(0,0,w,h);
    inv.copy(b.camera.quaternion).invert();
    const playing=mode==='play';
    if(b.damage>0){
      const gradient=g.createRadialGradient(mx,my,h*.12,mx,my,Math.max(w,h)*.54);
      gradient.addColorStop(0,'#f000');gradient.addColorStop(1,'#ff3200bb');
      g.globalAlpha=b.damage*1.9;rect(0,0,w,h,gradient);g.globalAlpha=1;
    }
    g.save();
    if(playing){
      glass(b);
      for(const t of b.targets) if(t.alive&&t!==b.selected)contact(b,t,false);
      if(b.selected)contact(b,b.selected,true);
      const msg=b.nearEdge?'靠近战区边界 · 自动回航':b.overheat?'机炮过热 · 冷却中':b.messageTime>0?b.notice:'';
      if(msg){
        const y=h*(h<500?.65:.625);
        rect(mx-90,y-13,180,26,'#031728d9');
        text(msg,mx,y,small?12:14,amber);
      }
    }
    g.restore();
    g.drawImage(shell,0,0,w,h);
    screen(panels.left,[
      ['护盾',round(b.player.hp)+'%',b.player.hp/100,b.player.hp<30?red:cyan],
      ['推进',round(b.speed)+' m/s',b.boost/100,cyan],
    ]);
    radar(b);
    screen(panels.right,[
      ['机炮',b.overheat?'冷却':round(b.heat)+'°',b.heat/100,b.overheat?red:amber],
      ['导弹',b.ammo+' / 6',b.ammo/6,amber],
    ]);
  }
  return {resize,draw};
}
