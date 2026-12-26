import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry, DirectionalLight,
  Float32BufferAttribute, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, Matrix4,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Points, PointsMaterial, Quaternion,
  Scene, Sprite, SpriteMaterial, Vector3, MathUtils
} from 'three';
import { enemyShip } from './ships.js';
import { makeStation, makeCarrier } from './structures.js';
import { createSky } from './orbit-sky.js';

const V = (x,y,z) => new Vector3(x,y,z);
const forward = V(0,0,-1), yawAxis = V(0,1,0), xAxis = V(1,0,0);
const { clamp, damp } = MathUtils;
export const types = {
  scout: { name:'侦察机', hp:3, radius:7, speed:52, reward:150 },
  interceptor: { name:'截击机', hp:4, radius:8, speed:86, reward:250 },
  heavy: { name:'重装机', hp:7, radius:12, speed:34, reward:350 },
  turret: { name:'母舰炮塔', hp:10, radius:11, speed:0, reward:500 },
};
const range = 2600;
const bulletSpeed = 1250;
const radius = 8000;
const steering = new Quaternion();

function glowMap() {
  const c=document.createElement('canvas');
  c.width=c.height=64;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'white');g.addColorStop(.12,'#ffffffdc');g.addColorStop(.35,'#ffffff68');g.addColorStop(1,'#ffffff00');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  return new CanvasTexture(c);
}

// One shared tracer mesh per shot type. The core and additive shell remain visible against daylight.
function tracer(color, length, width) {
  const group=new Group(), geo=new CylinderGeometry(1,1,1,6).rotateX(Math.PI/2);
  for (const size of [1,3]) {
    const mesh=new Mesh(geo,new MeshBasicMaterial({color:size===1?0xfffaff:color,
      transparent:size!==1,opacity:size===1?1:.6,depthWrite:size===1,...(size===1?{}:{blending:AdditiveBlending})}));
    mesh.scale.set(width*size,width*size,length);
    group.add(mesh);
  }
  return group;
}

function turret() {
  const part = new Group();
  const armor = new MeshStandardMaterial({ color:0x414657,metalness:.38,roughness:.42 });
  const base = new Mesh(new CylinderGeometry(6,9,9,8),armor);
  part.add(base);
  const gun = new BoxGeometry(2,2,13);
  for (const x of [-3,3]) {
    const barrel=new Mesh(gun,armor);
    barrel.position.set(x,4,5);part.add(barrel);
  }
  const eye=new Mesh(new CylinderGeometry(6.5,6.5,1.4,12),new MeshBasicMaterial({color:0xff5920}));
  eye.position.y=3;part.add(eye);
  return part;
}

/** Build the orbital battlefield. Distance is in metres, velocity in metres per second. */
export function createBattle(renderer, earthURL, onSkyReady, sound = () => {}) {
  const scene = new Scene(), camera = new PerspectiveCamera(61,1,.5,60000);
  const sky = createSky(scene,earthURL,onSkyReady);
  const sun=new DirectionalLight(0xfff4ea,2.25), edge=new DirectionalLight(0x739aff,2.25);
  sun.position.set(-4,7,3);edge.position.set(3,2,-6);
  scene.add(new HemisphereLight(0xe1edff,0x7199ea,1.32),sun,edge);
  const station = makeStation(), carrier = makeCarrier();
  scene.add(station,carrier);
  const map=glowMap(), effects=new Group();
  scene.add(effects);
  const glows = new Map();
  function glow(color,size) {
    if(!glows.has(color)) glows.set(color,new SpriteMaterial({map,color,blending:AdditiveBlending,depthWrite:false}));
    const sprite=new Sprite(glows.get(color));
    sprite.scale.setScalar(size);return sprite;
  }
  const shipGlow=glow(0xff6e36,34);
  for (const port of carrier.userData.engines) {
    const sprite=shipGlow.clone();sprite.position.set(...port);carrier.add(sprite);
  }
  const templates = {
    gun:tracer(0x17e8ff,11,.13), missile:tracer(0xffb02d,7,.34), enemy:tracer(0xff2612,12,.29),
  };
  templates.missile.add(glow(0xffae37,9));
  templates.enemy.add(glow(0xff3c24,6));
  const targets=[], shots=[], particles=[], heading=new Quaternion();
  const position=camera.position;
  const player={position,dir:V(0,0,-1),velocity:V(),hp:100};
  const b={scene,camera,player,targets,station,carrier,range,reset,resize,step,render,dispose,lock,launch};
  let seed=42, time=0, roll=0, lastHit=-20, gunDelay=0, enemyDelay=0, lockedTime=0, shake=0;
  let speed=56, distance=0;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const rocks=new InstancedMesh(new IcosahedronGeometry(1,0),
    new MeshStandardMaterial({color:0x525571,roughness:.89,flatShading:true}),240);
  const matrix=new Matrix4();
  for(let i=0;i<rocks.count;i++){
    const a=rand()*Math.PI*2,r=1500+rand()*3900,s=2+rand()**3*53;
    matrix.makeRotationY(a*5).scale(V(s,s*(.3+rand()),s*(.4+rand())));
    matrix.setPosition(Math.cos(a)*r, -650-rand()*750,Math.sin(a)*r);
    rocks.setMatrixAt(i,matrix);
  }
  scene.add(rocks);

  // Forward flight is apparent even when the horizon is far away.
  const dustData=Float32Array.from({length:1250*3},()=>rand()*300-150);
  const dustGeo=new BufferGeometry();
  dustGeo.setAttribute('position',new Float32BufferAttribute(dustData,3));
  const dust=new Points(dustGeo,new PointsMaterial({color:0xa6e3ff,size:.16,transparent:true,opacity:.56,depthWrite:false}));
  dust.frustumCulled=false;
  scene.add(dust);

  const tower=turret();
  function addUnit(type,mesh) {
    const info = types[type];
    const unit = {type,mesh,...info,id:targets.length+1,alive:true,pos:V(),velocity:V(),cooldown:0,phase:0};
    targets.push(unit);
    return unit;
  }
  for (const port of carrier.userData.turrets) {
    const part=tower.clone();part.position.set(...port);part.position.y+=4;
    part.add(glow(0xff5216,22));
    carrier.add(part);addUnit('turret',part);
  }
  const turretCount=targets.length;
  for(let i=0;i<18;i++){
    const type=['scout','interceptor','heavy','scout','interceptor','scout'][i%6],mesh=enemyShip(type);
    mesh.scale.setScalar(types[type].radius*.86);
    for(const port of mesh.userData.engines){
      const flare=glow(type==='interceptor'?0xffbb4e:0xff3824,.92);
      flare.position.set(...port);mesh.add(flare);
    }
    scene.add(mesh);addUnit(type,mesh);
  }
  const fragment=new Mesh(new IcosahedronGeometry(1,0),new MeshBasicMaterial({color:0xffa637}));
  const burst=glow(0xff8624,1);
  function explode(pos,size=1) {
    const light=burst.clone();light.position.copy(pos);effects.add(light);
    particles.push({mesh:light,life:.54,velocity:V(),size:90*size});
    for(let i=0;i<12;i++){
      const m=fragment.clone();
      m.position.copy(pos);effects.add(m);
      particles.push({mesh:m,life:.2+rand()*.65,size:size*1.8,velocity:V(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(85)});
    }
  }
  function reset() {
    seed=42;time=roll=distance=collisionDelay=lockedTime=gunDelay=enemyDelay=shake=0;
    lastHit=-20;speed=55;
    position.set(0,0,0);heading.identity();camera.quaternion.identity();
    player.hp=100;player.dir.copy(forward);player.velocity.set(0,0,-speed);
    Object.assign(b,{elapsed:0,score:0,kills:0,towers:0,remaining:targets.length,ammo:6,reload:0,
      heat:0,overheat:false,boost:100,speed,travel:0,hit:0,damage:0,muzzle:0,lockTime:0,selected:null,
      missileWait:0,notice:'',messageTime:0,finished:'',nearEdge:false});
    effects.clear();shots.length=particles.length=0;
    const narrow=camera.aspect<.85;
    station.position.set(narrow?-220:-385,62,-660);
    station.rotation.set(.52,-.4,-.31);
    carrier.position.set(narrow?200:300,-74,-600);
    carrier.rotation.set(-.09,1.02,-.12);
    carrier.updateMatrixWorld();
    const formation=[
      [2,2,-188],[-68,-14,-225],[92,36,-315],[-106,62,-345],[125,-48,-273],
      [-222,15,-440],[220,118,-453],[-54,-90,-510],[64,141,-647],
    ];
    for(const target of targets){
      const i=target.id-turretCount-1;
      target.alive=target.mesh.visible=true;
      target.hp=types[target.type].hp;
      target.phase=rand()*Math.PI*2;
      target.cooldown=2+rand()*6;
      if(i<0) target.mesh.getWorldPosition(target.pos);
      else {
        if(i<formation.length) {
          target.pos.set(...formation[i]);
          if(narrow) target.pos.x*=.6;
        } else target.pos.set((rand()-.5)*1720,(rand()-.5)*660,-900-rand()*610);
        target.mesh.position.copy(target.pos);
        target.mesh.rotation.set(.04,0,(rand()-.5)*.62);
        target.velocity.set(0,0,0);
      }
    }
    updateCamera(0);
  }
  function resize(w,h,ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.fov=camera.aspect<.85?76:61;
    camera.updateProjectionMatrix();
  }
  function updateCamera(dt) {
    camera.quaternion.copy(heading);
    camera.rotateZ(roll);
    player.dir.copy(forward).applyQuaternion(heading);
    if(shake>.001) {
      camera.rotateX(shake*Math.sin(time*157));
      camera.rotateY(shake*Math.sin(time*111));
      shake*=Math.exp(-11*dt);
    }
    camera.updateMatrixWorld();
  }
  function message(text,life=1.35) { b.notice=text;b.messageTime=life; }
  const diff=V(),aim=V(),predict=V(),turn=V(),shipForward=V();
  function bestTarget(limit,cone=-1) {
    let best=null,high=-Infinity;
    for(const t of targets) {
      if(!t.alive)continue;
      diff.subVectors(t.pos,position);
      const d=diff.length(),cos=diff.dot(player.dir)/d;
      if(d>limit||cos<cone)continue;
      const value=cos-Math.min(d/limit,.9)*.13;
      if(value>high){best=t;high=value;}
    }
    return best;
  }
  function focus(unit) {
    b.selected=unit;
    lockedTime=b.lockTime=0;
  }
  function lock() {
    if(b.selected){focus(null);message('自由瞄准',.65);return;}
    const target=bestTarget(range)||bestTarget(radius*2);
    if(!target)return;
    focus(target);message('正在跟踪 · '+target.name,.72);
  }
  function fire(kind,start,direction,speed,life,target=null) {
    const m=templates[kind].clone();
    m.position.copy(start);
    effects.add(m);
    shots.push({kind,mesh:m,velocity:direction.clone().normalize().multiplyScalar(speed),life,target});
  }
  function launch() {
    if(!b.selected){lock();return;}
    if(position.distanceTo(b.selected.pos)>range){message('超出射程 · 加力接近');return;}
    if(b.lockTime<1){message('等待锁定完成',.5);return;}
    if(b.ammo<1||b.missileWait>0){message('导弹装填中',.5);return;}
    b.ammo--;b.missileWait=.85;
    shake=.009;
    const side=b.ammo%2===0?1:-1;
    const port=V(side*3,-1.7,-2.2).applyQuaternion(camera.quaternion).add(position);
    fire('missile',port,V(side*.24,-.16,-1).applyQuaternion(camera.quaternion),385,7.5,b.selected);
    sound('missile');
    message('导弹发射',.48);
  }
  function fly(dt,input) {
    if(b.selected&&!b.selected.alive)focus(null);
    if(b.selected){
      const goal=diff.subVectors(b.selected.pos,position).normalize();
      const dir=shipForward.copy(forward).applyQuaternion(heading);
      steering.setFromUnitVectors(dir,goal);
      steering.multiply(heading);
      heading.rotateTowards(steering,dt*2.45);
      const aligned=goal.dot(player.dir)>.96 && position.distanceTo(b.selected.pos)<range;
      lockedTime=aligned?Math.min(.6,lockedTime+dt):0;
      if(lockedTime===.6&&b.lockTime<1)sound('lock');
      b.lockTime=lockedTime/.6;
    }
    heading.multiply(steering.setFromAxisAngle(yawAxis,-input.x*dt*1.65));
    heading.multiply(steering.setFromAxisAngle(xAxis,-input.y*dt*1.54));
    heading.multiply(steering.setFromAxisAngle(forward,input.roll*dt*1.75)).normalize();
    roll=damp(roll,-input.x*.36,4.6,dt);
    const boosting=input.boost&&b.boost>1&&!input.brake;
    b.boost=clamp(b.boost+(boosting?-28:14)*dt,0,100);
    let wanted=input.brake?8:boosting?345:input.thrust?154:b.selected?42:66;
    if(b.selected&&!boosting&&!input.thrust&&!input.brake){
      const distance=position.distanceTo(b.selected.pos);
      if(distance<130)wanted=10;
      if(distance>1500)wanted=154;
    }
    if(position.length()>radius-600){
      b.nearEdge=true;
      steering.setFromUnitVectors(player.dir,turn.copy(position).normalize().negate()).multiply(heading);
      heading.rotateTowards(steering,dt*2.9);
      wanted=85;
    } else b.nearEdge=false;
    speed=damp(speed,wanted,3.1,dt);
    b.speed=speed;distance+=speed*dt;b.travel=distance;
    updateCamera(dt);
    player.velocity.copy(player.dir).multiplyScalar(speed);
    position.addScaledVector(player.velocity,dt);
    if(position.length()>radius)position.setLength(radius);
    checkCollision(dt);
    camera.updateMatrixWorld();
  }
  const local=V(),normal=V(),boxDelta=V();
  let collisionDelay=0;
  function box(x,y,z,w,h,d) {
    boxDelta.copy(local).sub(diff.set(x,y,z));
    const dx=w-Math.abs(boxDelta.x),dy=h-Math.abs(boxDelta.y),dz=d-Math.abs(boxDelta.z);
    if(Math.min(dx,dy,dz)<=0)return 0;
    if(dx<=dy&&dx<=dz)normal.set(Math.sign(boxDelta.x)||1,0,0);
    else if(dy<=dz)normal.set(0,Math.sign(boxDelta.y)||1,0);
    else normal.set(0,0,Math.sign(boxDelta.z)||1);
    return Math.min(dx,dy,dz);
  }
  function checkCollision(dt) {
    collisionDelay-=dt;
    for(const model of [carrier,station]){
      model.worldToLocal(local.copy(position));
      let depth=0;
      if(model===station){
        const r=Math.hypot(local.x,local.z);
        const cross=Math.hypot(r-115,local.y);
        if(cross<14) {
          depth=14-cross;
          normal.set(local.x*(1-115/r),local.y,local.z*(1-115/r)).normalize();
        } else depth=box(0,0,0,20,52,20)||box(0,0,0,6,5,116)||box(0,0,0,116,5,6);
      } else depth=box(0,0,0,42,25,178)||box(48,0,52,19,19,104)||box(-48,0,52,19,19,104)||box(0,24,64,21,14,27);
      if(depth>0) {
        normal.applyQuaternion(model.quaternion);
        position.addScaledVector(normal,depth+3);
        if(collisionDelay<0){
          collisionDelay=1.1;
          damage(8);message('碰撞警告 · 已修正航向');
          focus(null);
          steering.setFromUnitVectors(player.dir,normal).multiply(heading);
          heading.copy(steering);speed=18;
        }
      }
    }
  }
  function damage(value){
    if(time-lastHit<.5)return;
    lastHit=time;
    sound('shield');
    b.damage=.5;shake=.034;player.hp=Math.max(0,player.hp-value);
  }
  function cannon(){
    const assist=b.selected||bestTarget(1600,.996);
    aim.copy(player.dir).multiplyScalar(450).add(position);
    if(assist){
      const d=diff.subVectors(assist.pos,position).length();
      if(diff.dot(player.dir)/d>(b.selected ? .97 : .996)) {
        aim.copy(assist.pos).addScaledVector(assist.velocity,d/bulletSpeed);
      }
    }
    for(const side of [-1,1]){
      const port=V(1.65*side,-1.1,-2).applyQuaternion(camera.quaternion).add(position);
      fire('gun',port,diff.subVectors(aim,port),bulletSpeed,1.45);
    }
    gunDelay=.112;
    sound('gun',1+b.heat*.001);
    b.muzzle=.09;
    b.heat=clamp(b.heat+6.2,0,100);
    if(b.heat>=100)b.overheat=true;
  }

  function enemies(dt) {
    station.rotation.y+=dt*.048;
    enemyDelay-=dt;
    for(const t of targets) {
      if(!t.alive)continue;
      const isTower=t.type==='turret';
      const toPilot=diff.subVectors(position,t.pos);
      const d=toPilot.length(),phase=t.phase+time*.58;
      if(!isTower){
        if(d>470) {
          turn.copy(toPilot).normalize();
          turn.x+=.24*Math.sin(phase);
          turn.y+=.2*Math.cos(phase);
        } else {
          turn.crossVectors(toPilot,yawAxis).normalize().multiplyScalar(t.id%2?1:-1);
          turn.addScaledVector(toPilot.normalize(),(d-225)/170);
          turn.y+=Math.sin(phase)*.39;
        }
        turn.normalize().multiplyScalar(t.speed);
        t.velocity.lerp(turn,1-Math.exp(-dt*1.6));
        t.pos.addScaledVector(t.velocity,dt);
        t.mesh.position.copy(t.pos);
        t.mesh.lookAt(predict.copy(t.pos).add(t.velocity));
        t.mesh.rotateZ(.47*Math.sin(phase));
      } else {
        const delta=carrier.worldToLocal(predict.copy(position)).sub(t.mesh.position);
        t.mesh.rotation.y=Math.atan2(delta.x,delta.z);
      }
      t.cooldown-=dt;
      if(t.cooldown<=0&&d<(isTower?1450:850)&&d>28&&enemyDelay<=0) {
        const pace=isTower?235:198;
        // Solve |offset + velocity * t| = pace * t. Afterburn can outrun a shot.
        const offset=diff.subVectors(position,t.pos);
        const closing=offset.dot(player.velocity);
        const speedGap=pace*pace-player.velocity.lengthSq();
        const lead=speedGap>0?offset.lengthSq()/(Math.sqrt(closing*closing+speedGap*offset.lengthSq())-closing):0;
        predict.copy(position).addScaledVector(player.velocity,Math.min(lead,4));
        const spread=isTower?15:20;
        predict.x+=(rand()-.5)*spread;predict.y+=(rand()-.5)*spread;predict.z+=(rand()-.5)*spread;
        fire('enemy',t.pos,turn.subVectors(predict,t.pos),pace,7);
        t.cooldown=3.4+rand()*3;
        enemyDelay=.3+rand()*.28;
      }
    }
  }

  function strike(target,amount) {
    b.hit=.17;target.hp-=amount;
    if(target.hp>0)return;
    target.alive=target.mesh.visible=false;
    b.score+=target.reward;
    b.remaining--;
    if(target.type==='turret')b.towers++;
    else b.kills++;
    sound('blast',target.type==='turret'?.78:1);
    explode(target.pos,target.radius/8);
    message(target.name+'  +'+target.reward,.85);
    if(b.selected===target)focus(null);
  }
  // Sweep the whole projectile segment; thin targets cannot be skipped between frames.
  const segment=V(),toTarget=V(),closest=V();
  function contact(start,end,point,r){
    segment.subVectors(end,start);
    toTarget.subVectors(point,start);
    const f=clamp(toTarget.dot(segment)/Math.max(1e-6,segment.lengthSq()),0,1);
    closest.copy(start).addScaledVector(segment,f);
    return closest.distanceToSquared(point)<r*r;
  }
  function advance(dt) {
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i],m=s.mesh,p=m.position;
      s.life-=dt;
      if(s.target?.alive) {
        predict.copy(s.target.pos).addScaledVector(s.target.velocity,Math.min(.4,p.distanceTo(s.target.pos)/385));
        s.velocity.lerp(turn.subVectors(predict,p).setLength(385),Math.min(dt*8,1)).setLength(385);
      }
      const next=aim.copy(p).addScaledVector(s.velocity,dt);
      if(s.kind==='enemy'){
        if(contact(p,next,position,4.5)){damage(8);s.life=0;}
      } else for(const target of targets){
        if(!target.alive)continue;
        if(contact(p,next,target.pos,target.radius+(s.kind==='gun'?1:4))) {
          strike(target,s.kind==='missile'?10:1);
          s.life=0;break;
        }
      }
      if(s.life<=0){
        effects.remove(m);shots.splice(i,1);
      } else {
        m.position.copy(next);
        m.quaternion.setFromUnitVectors(forward,turn.copy(s.velocity).normalize());
      }
    }
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];p.life-=dt;
      p.mesh.position.addScaledVector(p.velocity,dt);
      p.mesh.scale.setScalar(Math.max(.001,p.size*p.life));
      if(p.life<=0){effects.remove(p.mesh);particles.splice(i,1);}
    }
  }
  function step(dt,input) {
    time+=dt;b.elapsed=time;
    for(const key of ['hit','damage','muzzle','messageTime','missileWait'])b[key]=Math.max(0,b[key]-dt);
    fly(dt,input);enemies(dt);
    if(time-lastHit>5)player.hp=Math.min(100,player.hp+dt*2.8);
    gunDelay-=dt;
    if(!input.fire||b.overheat)b.heat=Math.max(0,b.heat-dt*37);
    if(b.overheat&&b.heat<25)b.overheat=false;
    if(input.fire&&!b.overheat&&gunDelay<=0)cannon();
    if(b.ammo<6){
      b.reload+=dt;
      if(b.reload>=3.8){b.ammo++;b.reload=0;}
    }
    advance(dt);
    if(player.hp<=0)b.finished='lost';
    else if(b.remaining===0)b.finished='won';
  }
  function render(elapsed) {
    sky(camera,elapsed);
    const array=dust.geometry.attributes.position;
    if(time>0) {
      for(let i=0;i<array.count;i++){
        for(let axis=0;axis<3;axis++){
          const n=i*3+axis;
          const delta=array.array[n]-position.getComponent(axis);
          if(Math.abs(delta)>150) array.array[n]-=Math.round(delta/300)*300;
        }
      }
      array.needsUpdate=true;
    }
    renderer.render(scene,camera);
  }
  function dispose() {
    const resources=new Set([map]);
    for(const root of [scene,...Object.values(templates),fragment,burst]){
      root.traverse(node=>{
        if(node.geometry)resources.add(node.geometry);
        if(node.material)resources.add(node.material);
      });
    }
    for(const item of resources)item.dispose();
    sky.dispose();
    renderer.dispose();
  }
  return b;
}
