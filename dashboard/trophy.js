import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, ShaderMaterial, Vector2, Vector3,
  LatheGeometry, TorusGeometry, SphereGeometry, Shape, ExtrudeGeometry,
  OctahedronGeometry, Points, PointsMaterial, Float32BufferAttribute, BufferGeometry,
  AdditiveBlending, DoubleSide, MeshBasicMaterial, Color, MathUtils
} from 'three';

// 高光随视角移动，球内的星尘和符号固定在模型坐标上。
const vertexShader = `
  varying vec3 n, p, v;
  void main() {
    vec4 pos=modelViewMatrix*vec4(position,1.);
    p=position; v=-pos.xyz; n=normalMatrix*normal;
    gl_Position=projectionMatrix*pos;
  }`;

function platinum(brightness = 1, glass = false) {
  return new ShaderMaterial({
    side:DoubleSide, vertexShader, uniforms:{brightness:{value:brightness},glass:{value:glass}},
    fragmentShader:`
      varying vec3 n, p, v;
      uniform float brightness;
      uniform bool glass;
      float strip(float x,float w){return exp(-abs(x)/w);}
      void main(){
        vec3 N=normalize(n), V=normalize(v), r=reflect(-V,N);
        float edge=1.-abs(dot(V,N));
        float u=r.x+.12*r.y+.26*p.x+.055*p.y;
        float soft=strip(u+.44,.32)+.78*strip(u-.76,.24);
        float glint=strip(u+.62,.05)+strip(u-.36,.03)+strip(r.y-.5,.06);
        float sky=smoothstep(-.13,.12,r.y+.24*r.x);
        vec3 c=mix(vec3(.045,.056,.082),vec3(.59,.66,.75),sky);
        c+=vec3(.78,.86,1.)*(.58*soft+.84*glint+.34*edge*edge);
        c*=1.-.83*strip(u-.05,.085);
        c=mix(c,vec3(.05,.22,.44),.45*strip(r.y+.47,.08));
        if(glass) {
          c=mix(vec3(.012,.22,.51),vec3(.54,1.,1.),.45+.3*r.y+.21*sin(u*12.));
          c+=vec3(.45,.58,.61)*(glint+.8*soft+strip(p.x,.05));
        }
        gl_FragColor=vec4(c*brightness,1.);
        #include <colorspace_fragment>
      }`
  });
}

function crystal() {
  return new ShaderMaterial({
    vertexShader, fragmentShader:`
      varying vec3 n, p, v;
      float stars(vec2 uv) {
        vec3 a=fract(vec3(floor(uv).xyx)*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        vec3 h=fract((a.xxy+a.yzz)*a.zyx);
        return smoothstep(.74,1.,h.z)*exp(-55.*dot(fract(uv)-h.xy,fract(uv)-h.xy));
      }
      float marks(vec2 uv) {
        vec2 q=abs(uv)-.255;
        if(uv.y>0.){
          if(uv.x<0.) return abs(max(abs(q.x),abs(q.y))-.175);
          return abs(max(abs(q.x)*.866+.5*(q.y+.05),-q.y-.05)-.127);
        }
        if(uv.x>0.) return abs(length(q)-.183);
        return length(q-vec2(1.,sign(q.x*q.y))*clamp((q.x+sign(q.x*q.y)*q.y)*.5,-.153,.153));
      }
      void main() {
        vec3 P=normalize(p), N=normalize(n), V=normalize(v);
        float rim=1.-max(0.,dot(N,V));
        float y=P.y+.1*P.x;
        vec3 c=mix(vec3(.015,.032,.29),vec3(.025,.26,1.),smoothstep(.2,1.,abs(y)));
        c+=vec3(.06,.54,.88)*smoothstep(.04,.85,-y);
        c+=vec3(.04,.23,.64)*exp(-8.*abs(P.y-.48*P.x+.22+.16*sin(6.*P.x)));
        c+=vec3(.64,.92,1.)*(.90*stars(P.xy*26.)+.36*stars(P.xy*42.));
        c+=vec3(.05,.72,1.)*pow(rim,2.)*2.25;
        c+=vec3(.6,1.,1.)*pow(rim,6.)*3.;
        float flare=distance(N,normalize(vec3(-.44,.52,.77)));
        c+=vec3(.62,.96,1.)*(.67*exp(-14.*flare*flare)+2.*exp(-185.*flare*flare));
        c+=vec3(.35,.72,1.)*.52*exp(-68.*abs(dot(N,V)-.66));
        float d=marks(vec2(P.x*sign(P.z),P.y));
        float aa=max(fwidth(d)*.56,.002);
        c=mix(c,vec3(.91,.99,1.),(1.-smoothstep(.034-aa,.034+aa,d))*smoothstep(.48,.64,abs(P.z)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
}

/** 挂载可拖动的白金奖杯，静态封面取自该模型的首帧。 */
export function mount(el) {
  const canvas = el.querySelector('canvas');
  const gl = canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'low-power'});
  if (!gl) throw new Error('WebGL2 unavailable');
  const renderer = new WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  const scene = new Scene(), camera = new PerspectiveCamera(32,1,.1,40);
  camera.position.set(0,1.18,10);
  camera.lookAt(0,0,0);
  const cup=new Group(), orbit=new Group();
  scene.add(cup,orbit);
  const silver=platinum(), night=platinum(.18), bright=platinum(1.6);
  const light = color => new MeshBasicMaterial({color});
  const ice=light(0x9eefff), blue=light(0x448ffc);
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

  // 同轴车削底座，抛光台阶之间留一道深色接缝。
  spin([[0,-2.12],[.90,-2.12],[.96,-2.08],[.94,-1.94],[.89,-1.92],[0,-1.92]],silver);
  ring(.94,.017,-2.07,bright);
  ring(.884,.021,-1.916,night);
  spin([[0,-1.9],[.86,-1.91],[.76,-1.75],[.69,-1.47],[.6,-1.44],[0,-1.44]],silver);
  ring(.69,.023,-1.49,bright);
  spin([[.62,-1.52],[.43,-1.12],[.36,-.48],[.54,.07],[.64,.27],[0,.35]],platinum(1,true));
  mesh(new SphereGeometry(1.05,64,44),crystal(),1.16);

  // 成对的弧形托翼包住晶球，较短的外翼从下方分叉。
  const wing=new Shape();
  wing.moveTo(0,-1.88);
  wing.bezierCurveTo(.14,-1.37,-.12,-.44,.34,-.10);
  wing.bezierCurveTo(.85,.28,1.25,.51,1.14,1.55);
  wing.bezierCurveTo(1.54,.85,1.42,.12,.92,-.34);
  wing.bezierCurveTo(.42,-.8,.37,-1.01,.48,-1.58);
  wing.lineTo(0,-1.88);
  const spur=new Shape();
  spur.moveTo(.51,-1.55);
  spur.bezierCurveTo(.35,-.92,.65,-.46,1.40,-.16);
  spur.bezierCurveTo(.90,-.67,.68,-.95,.69,-1.42);
  spur.lineTo(.51,-1.55);
  for(const [profile,depth,bevel] of [[wing,.89,.034],[spur,.64,.024]]) {
    const geometry=new ExtrudeGeometry(profile,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:20});
    geometry.translate(0,0,-depth/2);
    const pos=geometry.getAttribute('position');
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i),y=pos.getY(i);
      pos.setZ(i,pos.getZ(i)*(1.37-.61*x-.12*y));
    }
    geometry.computeVertexNormals();
    for(const side of [-1,1]) mesh(geometry,silver,0).scale.x=side;
  }

  // Tilted particle orbits. Each dot is one vertex in a shared draw call.
  let seed=42;
  const rand=()=> (seed=(1664525*seed+1013904223)>>>0)/4294967296;
  const dust=new Group(); scene.add(dust);
  const spark=new OctahedronGeometry(.105);
  for (let i=0;i<3;i++) {
    const band=new Group(); orbit.add(band);
    band.rotation.z=[.29,-.3,.04][i];
    band.rotation.x=[.14,-.36,.36][i];
    band.position.y=-.28;
    const radius=[3.65,3.17,4.3][i];
    const m=ring(radius,.008,0,new MeshBasicMaterial({color:[0x72ccff,0x5294ff,0x718aff][i],transparent:true,opacity:[.62,.36,.19][i],depthWrite:false,blending:AdditiveBlending}),band);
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
    const m=mesh(spark,i%6===0?ice:(i%3?bright:blue),Math.sin(a)*r*.6,dust);
    m.position.x=Math.cos(a)*r; m.position.z=rand()*2-1;
    m.rotation.set(rand()*2,rand()*4,rand());
    m.scale.setScalar(.24+Math.pow(rand(),3)*1.1);
    m.scale.y*=1.55;
  }
  for(let i=0;i<4;i++){
    const mat=new MeshBasicMaterial({color:i%2?0x388cff:0x45ccff,transparent:true,opacity:.85-i*.175,blending:AdditiveBlending,depthWrite:false});
    ring(1.22+i*.26,i===1?.018:.009,-2.18,mat,scene);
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
    cup.position.y=.015+.075*Math.sin(time*1.43);
    cup.rotation.set(.03,spinY+.17*Math.sin(time*.75)-.035,-.012+.026*Math.sin(time*.85)+tilt*.08);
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
