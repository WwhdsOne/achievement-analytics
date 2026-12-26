import {
  AdditiveBlending, BufferGeometry, Data3DTexture,
  Float32BufferAttribute, LinearFilter, Matrix4, Mesh, Points, RedFormat, RepeatWrapping,
  ShaderMaterial, TextureLoader, Vector3,
} from 'three';

const planet = new Vector3(-.16, -.706, -.69).normalize();
const limb = .68;
const galacticPole = new Vector3(-.46, .92, .055).normalize();

/** 相机中心的地球、恒星和银河。@returns {((camera: import('three').Camera, seconds: number) => void) & {dispose: () => void}} */
export function createSky(scene, earthURL, onReady) {
  let seed = 42;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  // 周期噪声按三维方向取样，转过立方体接缝时星云仍连续。
  const noise = new Data3DTexture(Uint8Array.from({length:32**3}, () => random()*256), 32, 32, 32);
  noise.format = RedFormat;
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.wrapR = noise.wrapT = noise.wrapS = RepeatWrapping;
  noise.needsUpdate = true;
  const earth = new TextureLoader().load(earthURL,onReady);
  earth.wrapS = RepeatWrapping;
  const clock = {value:0};
  // 单片覆盖全屏，在远裁剪面还原每个像素的视线。大角度转向也没有盒面接缝。
  const screen = new BufferGeometry();
  screen.setAttribute('position',new Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const inverseProjection = new Matrix4();
  const sun = new Vector3();
  const sky = new Mesh(screen, new ShaderMaterial({
    depthWrite:false,
    uniforms: {
      earth:{value:earth}, mist:{value:noise}, t:clock, center:{value:planet},
      horizon:{value:limb}, pole:{value:galacticPole}, sun:{value:sun}, inverseProjection:{value:inverseProjection},
    },
    vertexShader:`
      varying vec3 dir;
      uniform mat4 inverseProjection;
      void main() {
        gl_Position=vec4(position.xy,1.,1.);
        dir=(inverseProjection*gl_Position).xyz*mat3(viewMatrix);
      }
    `,
    fragmentShader:`
      varying vec3 dir;
      uniform sampler2D earth;
      uniform highp sampler3D mist;
      uniform vec3 center, pole, sun;
      uniform float t, horizon;

      vec3 nebula(vec3 d) {
        vec3 q=d*vec3(.49,.72,.51);
        float a=texture(mist,q).r;
        float b=texture(mist,q*2.7+a*.048).r;
        float c=texture(mist,q*7.8+b*.016).r;
        float n=.4*a+.31*b+.18*c+.11*texture(mist,q*18.).r;
        float band=abs(dot(d,pole)+.066*(b-.5));
        float dust=exp(-band*4.2);
        vec3 col=mix(vec3(.13,.25,.6),vec3(.43,.2,.61),smoothstep(-.8,.6,d.x+a-.5));
        vec3 sky=vec3(.009,.018,.054)+col*(.088+dust*.88)*n*n;
        sky+=vec3(.39,.54,.8)*exp(-band*19.)*smoothstep(.33,.92,n);
        sky*=1.-.71*exp(-abs(band-.02)*54.)*(1.-a);
        return sky;
      }

      vec3 daylight(vec3 d) {
        float r=length(d-sun);
        float disk=1.-smoothstep(.021,.023,r);
        float glow=exp(-r*6.)*.27+exp(-r*26.)*.75+exp(-r*44.)*.67;
        float ray=exp(-abs(dot(d,normalize(cross(sun,vec3(0,1,0)))))*55.);
        float streak=exp(-abs(dot(d,normalize(cross(sun,vec3(1,0,0)))))*500.);
        return vec3(1.,.77,.52)*(glow+streak*exp(-r*6.)*.47+ray*exp(-r*21.)*.28)+disk;
      }

      vec3 surface(vec3 d, float alignment) {
        // 相交的最近点给出法向，球体越靠近地平线，云层和陆地越压缩。
        float distanceToGround=alignment-sqrt(max(0.,alignment*alignment-horizon*horizon));
        vec3 normal=normalize(distanceToGround*d-center);
        vec3 mapN=vec3(normal.x, dot(normal.yz,vec2(.82,-.57236)), dot(normal.yz,vec2(.57236,.82)));
        vec2 uv=vec2(.776+atan(mapN.x,mapN.z)*.15915494+t*.00023,
                      .5+asin(clamp(mapN.y,-1.,1.))*.31830989);
        // 经度跨过 ±π 时仍按相邻纹素的尺度选取 mip 层。
        vec2 dx=dFdx(uv), dy=dFdy(uv);
        dx.x-=round(dx.x);
        dy.x-=round(dy.x);
        vec3 ground=textureGrad(earth,uv,dx,dy).rgb;
        float day=smoothstep(-.13,.56,dot(normal,normalize(vec3(-.83,.91,-.57))));
        float light=mix(.05,.81,day);
        float water=smoothstep(.015,.21,ground.b-ground.r);
        vec3 color=ground*vec3(.86,.97,1.)*light;
        color+=vec3(.018,.11,.24)*water*light+vec3(.006,.018,.055);
        color+=vec3(.014,.091,.23)*(1.-day)*day;
        return color;
      }

      void main() {
        vec3 d=normalize(dir);
        float alignment=dot(d,center);
        float alt=horizon-alignment;
        float w=max(.0003,fwidth(alt));
        vec3 rgb;
        if (alt>0.) rgb=nebula(d)+daylight(d);
        else rgb=surface(d,alignment);
        float exposure=1.-smoothstep(.23,.85,d.x);
        float width=alt>0.?35.:15.;
        rgb+=vec3(.025,.24,.59)*exp(-abs(alt)*width)*(.33+.67*exposure);
        rgb+=vec3(.21,.46,.65)*exp(-abs(alt)*150.)*(.44+.56*exposure);
        rgb+=vec3(.75,.97,1.)*(1.-smoothstep(.0005,.0014+w,abs(alt)));
        gl_FragColor=vec4(rgb,1.);
      }
    `,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 500;

  const positions = [], colors = [], sizes = [];
  const dir = new Vector3();
  for (let i = 0; i < 17500; i++) {
    dir.setFromSphericalCoords(1, Math.acos(random()*2-1), random()*Math.PI*2);
    if (dir.dot(planet) >= limb || random() > .32+.68*Math.exp(-Math.abs(dir.dot(galacticPole))*12)) continue;
    const magnitude = random() ** 6, temp = random();
    positions.push(dir.x, dir.y, dir.z);
    colors.push(.58+.42*temp, .8+.1*temp, 1.-.2*temp);
    sizes.push(.65+random()*.55+2.4*magnitude);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions,3));
  geometry.setAttribute('hue', new Float32BufferAttribute(colors,3));
  geometry.setAttribute('diameter', new Float32BufferAttribute(sizes,1));
  const stars = new Points(geometry,new ShaderMaterial({
    transparent:true, blending:AdditiveBlending, depthWrite:false, uniforms:{t:clock},
    vertexShader:`
      uniform float t;
      attribute vec3 hue;
      attribute float diameter;
      varying vec3 color;
      void main() {
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
        gl_PointSize=diameter*1.2;
        color=hue*(.77+.13*sin(t*1.7+position.x*84.));
      }
    `,
    fragmentShader:`
      varying vec3 color;
      void main() {
        vec2 p=gl_PointCoord-.5;
        gl_FragColor=vec4(color,exp(-dot(p,p)*16.));
      }
    `,
  }));
  stars.frustumCulled = false;
  stars.renderOrder = -500;
  scene.add(sky, stars);
  const updateSky = (camera, elapsedSeconds) => {
    inverseProjection.copy(camera.projectionMatrixInverse);
    // 竖屏收拢太阳的初始方位角，转向后仍然锚定在天球上。
    sun.set(-.47*Math.min(camera.aspect,1),.31,-1).normalize();
    clock.value = elapsedSeconds;
  };
  updateSky.dispose = () => { earth.dispose(); noise.dispose(); };
  return updateSky;
}
