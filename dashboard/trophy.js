import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, ShaderMaterial, Vector2, Vector3,
  LatheGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3, Shape, ExtrudeGeometry,
  OctahedronGeometry, Points, PointsMaterial, Float32BufferAttribute, BufferGeometry,
  AdditiveBlending, DoubleSide, MeshBasicMaterial, Color, MathUtils
} from 'three';

// The cup is spun from a profile. A studio reflection shader keeps the curved
// surfaces readable without HDR textures, real-time lights or post-processing.
function metal(gold = 0, depth = 1) {
  return new ShaderMaterial({
    side:DoubleSide, uniforms:{gold:{value:gold},depth:{value:depth}},
    vertexShader:`
      varying vec3 n, p, v;
      void main() {
        vec4 pos=modelViewMatrix*vec4(position,1.);
        p=position; v=-pos.xyz; n=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`
      varying vec3 n, p, v;
      uniform float gold,depth;
      float band(float d,float w){return exp(-abs(d)/w);}
      void main(){
        vec3 N=normalize(n), V=normalize(v), r=reflect(-V,N);
        float edge=pow(1.-abs(dot(V,N)),2.);
        float u=r.x+.14*r.y;
        float t=smoothstep(-.78,.78,u+.19*p.x);
        vec3 neon=mix(vec3(.04,.85,1.),vec3(.55,.14,1.),t);
        vec3 dark=mix(vec3(.004,.026,.16),vec3(.065,.007,.18),t);
        if (gold>.5) {neon=vec3(1.,.49,.038); dark=vec3(.49,.13,.006);}
        float bars=band(u+.65,.065)+band(u-.88,.06)+band(u+.42,.012);
        float reflection=band(r.y-.37,.05)+band(r.y+.58,.035)+band(u-.39,.017)*.32;
        vec3 c=dark+neon*(.055+.28*pow(max(0.,r.y+.07),3.)+.38*bars+.38*reflection+edge);
        c+=neon*.38*band(u+.83,.3)+vec3(.67,.84,1.)*(bars*.48+reflection*.49);
        c+=neon*.21*band(r.y+.04,.08);
        c*=depth;
        c+=vec3(.5,.85,1.)*pow(edge,5.);
        if(gold>.5) c+=vec3(1.,.67,.16)*(.48+.35*p.y+.25*r.x);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
}

export function mount(el) {
  const canvas = el.querySelector('canvas');
  const gl = canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'low-power'});
  if (!gl) throw new Error('WebGL2 unavailable');
  const renderer = new WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  const scene = new Scene(), camera = new PerspectiveCamera(32,1,.1,40);
  camera.position.set(0,1.65,10);
  camera.lookAt(0,0,0);
  const cup=new Group(), orbit=new Group();
  scene.add(cup,orbit);
  const silver=metal(), night=metal(0,.33), bright=metal(0,1.75), gold=metal(1);
  const light = color => new MeshBasicMaterial({color});
  const ice=light(0x9cfaff), violet=light(0xb190ff);
  function mesh(shape,material,y,group=cup) {
    const m=new Mesh(shape,material);
    group.add(m);
    m.position.y=y;
    return m;
  }
  const spin=(profile,material)=>mesh(new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),80),material,0);
  function ring(r,tube,y,material,group) {
    const m=mesh(new TorusGeometry(r,tube,10,96),material,y,group);
    m.rotation.x=Math.PI/2;
    return m;
  }

  // Base, neck, deep chalice, double lip and inlaid trim.
  spin([[0,-1.94],[.91,-1.94],[1.03,-1.85],[1.03,-1.77],[.9,-1.72],[.79,-1.47],[0,-1.47]],night);
  ring(1.01,.036,-1.82,bright);
  ring(.98,.012,-1.74,ice);
  ring(.79,.055,-1.47,silver);
  spin([[.8,-1.47],[.56,-1.37],[.4,-1.32],[.26,-1.19],[.18,-.86],[.23,-.66],[.43,-.5],[.5,-.42]],silver);
  ring(.24,.04,-.71,bright);
  ring(.51,.034,-.47,violet);
  spin([[.01,-.51],[.38,-.5],[.61,-.41],[.86,-.25],[1.03,-.035],[1.14,.21],[1.22,.54],[1.31,1.21],[1.4,1.54],[1.38,1.65],[1.31,1.65],[1.23,1.22],[1.09,.4],[0,-.4]],silver);
  ring(1.39,.071,1.61,bright);
  ring(1.378,.015,1.478,ice);
  ring(1.34,.018,1.38,bright);
  ring(.62,.032,-.39,bright);
  for(const side of [-1,1]) {
    const spline=new CatmullRomCurve3([[1.26,1.29],[1.65,1.35],[2.0,1.43],[2.025,1.10],[1.82,.54],[1.4,.17],[1.04,.02]].map(([x,y])=>new Vector3(x*side,y,0)));
    mesh(new TubeGeometry(spline,48,.108,12,false),silver,0);
    const line=mesh(new TubeGeometry(spline,48,.015,6,false),side<0?ice:violet,0);
    line.position.z=.109;
  }
  const star=new Shape();
  for(let i=0;i<10;i++) {
    const r=i%2?.29:.595, a=i*Math.PI/5;
    star[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
  }
  star.closePath();
  const emblem=mesh(new ExtrudeGeometry(star,{depth:.065,bevelEnabled:true,bevelThickness:.04,bevelSize:.042,bevelSegments:3}),gold,.64);
  emblem.position.z=1.25;
  emblem.rotation.x=-.188;
  const inset=emblem.clone();
  inset.position.z=1.16;
  inset.scale.setScalar(1.16);
  inset.material=night;
  cup.add(inset);

  // Tilted particle orbits. Each dot is one vertex in a shared draw call.
  let seed=42;
  const rand=()=> (seed=(1664525*seed+1013904223)>>>0)/4294967296;
  const dust=new Group(); scene.add(dust);
  const spark=new OctahedronGeometry(.105);
  for (let i=0;i<3;i++) {
    const band=new Group(); orbit.add(band);
    band.rotation.z=[.29,-.3,.04][i];
    band.rotation.x=[.14,-.48,.36][i];
    const radius=[3.65,3.17,4.3][i];
    const m=ring(radius,.008,0,new MeshBasicMaterial({color:[0x72ccff,0xa892ff,0x718aff][i],transparent:true,opacity:[.62,.36,.19][i],depthWrite:false,blending:AdditiveBlending}),band);
    m.scale.y=.78;
    const dots=[],colors=[];
    for(let j=0;j<500;j++) {
      const a=rand()*Math.PI*2, r=radius+(rand()-.5)*(.03+rand()*.4);
      dots.push(Math.cos(a)*r,(rand()-.5)*.24,Math.sin(a)*r*.78);
      colors.push(...new Color(rand()>.4?0x6485ed:0x85efff).multiplyScalar(rand()).toArray());
    }
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(dots,3));
    geo.setAttribute('color',new Float32BufferAttribute(colors,3));
    band.add(new Points(geo,new PointsMaterial({size:.019,vertexColors:true,transparent:true,depthWrite:false,blending:AdditiveBlending})));
  }
  for(let i=0;i<36;i++) {
    const a=rand()*Math.PI*2, r=2.4+rand()*2.4;
    const m=mesh(spark,i%6===0?gold:(i%3?bright:violet),Math.sin(a)*r*.6,dust);
    m.position.x=Math.cos(a)*r; m.position.z=rand()*2-1;
    m.rotation.set(rand()*2,rand()*4,rand());
    m.scale.setScalar(.24+Math.pow(rand(),3)*1.1);
    m.scale.y*=1.55;
  }
  for(let i=0;i<4;i++){
    const mat=new MeshBasicMaterial({color:i%2?0x9055ff:0x45ccff,transparent:true,opacity:.85-i*.175,blending:AdditiveBlending,depthWrite:false});
    ring(1.25+i*.3,i===1?.018:.009,-2.2,mat,scene);
  }

  let running=false,frame,time=0,last=0,tilt=0,target=0,dx=0,pointer=null,spinY=0;
  let quality=1, sample=0,slow=0;
  function size() {
    const {clientWidth:w,clientHeight:h}=el;
    if(!w || !h) return;
    const scale=Math.min(devicePixelRatio,2,Math.sqrt(1250000/(w*h)))*quality;
    renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
    camera.aspect=w/h;
    camera.fov=camera.aspect<1.12?37:32;
    camera.updateProjectionMatrix();
  }
  function draw() {
    cup.position.y=.1+.095*Math.sin(time*1.43);
    cup.rotation.set(.03,spinY+.20*Math.sin(time*.75)-.12,-.115+.043*Math.sin(time*.85)+tilt*.08);
    dust.rotation.z=time*.045;
    for (const [i,m] of orbit.children.entries()) m.rotation.y=Math.sin(time*.45+i)*.14;
    orbit.rotation.z=.06*Math.sin(time*.4);
    scene.rotation.y=tilt*.15;
    renderer.render(scene,camera);
  }
  function loop(now) {
    frame=requestAnimationFrame(loop);
    if(now-last < (el.clientWidth<560?32:21))return;
    const dt=now-last;
    last=now;
    time+=Math.min(dt,.075*1000)*.001;
    tilt=MathUtils.lerp(tilt,target,.1);
    if(pointer===null)spinY*=.88;
    if(quality===1 && ++sample<=35 && dt>64 && ++slow>=14){quality=.7;size();}
    draw();
  }
  el.addEventListener('pointerdown',e=>{
    if(!running || !e.isPrimary)return;
    el.setPointerCapture(e.pointerId);pointer=e.pointerId;dx=e.clientX;
  });
  el.addEventListener('pointermove',e=>{
    if(e.pointerId===pointer){spinY+=(e.clientX-dx)*.014;dx=e.clientX;}
    target=e.offsetX/el.clientWidth-.5;
  });
  el.addEventListener('lostpointercapture',()=>{pointer=null;spinY%=Math.PI*2;if(Math.abs(spinY)>Math.PI)spinY-=Math.sign(spinY)*Math.PI*2;});
  el.addEventListener('pointerleave',()=>{target=0;});
  new ResizeObserver(()=>{size();draw();}).observe(el);
  size();draw();
  const state={setRunning(on) {
    if (running===on)return;
    running=on;
    if(on){last=performance.now();frame=requestAnimationFrame(loop);}
    else cancelAnimationFrame(frame);
  }};
  canvas.addEventListener('webglcontextlost',()=>{state.setRunning(false);el.classList.remove('rendered');});
  canvas.addEventListener('webglcontextrestored',()=>{draw();el.classList.add('rendered');document.dispatchEvent(new Event('visibilitychange'));});
  return state;
}
