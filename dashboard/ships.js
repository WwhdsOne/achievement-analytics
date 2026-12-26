import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial,
} from 'three';

const prototypes = new Map();
const steel = 0x7188aa, gunmetal = 0x293953, carbon = 0x0b1529;
const gold = 0xffc356, bronze = 0xd77325, flame = 0xff4912, umber = 0x753122;
const ruby = 0xeb233f, red = 0x9e1b36, wine = 0x48162f, orange = 0xff692d;
const amber = 0xffaf38, spark = 0xfff0ab;

// 每个零件由八边形截面拼成。参数依次为 Z、中心 X/Y、半宽、半高和上沿横向偏移。
// 从 +Z 看为逆时针。镜像零件只改变截面中心与倾角，保持法线朝外。
const profile = [[-.52,1],[-1,.32],[-1,-.44],[-.56,-1],[.56,-1],[1,-.44],[1,.32],[.52,1]];

function build(type) {
  const interceptor = type === 'interceptor';
  // 截击机原型机头指向 -Z。把绕 Y 轴半周的变换烘焙进顶点和挂点，实例无需旋转。
  const orient = (x,y,z) => interceptor ? [-x,y,-z] : [x,y,z];
  const group = new Group();
  group.name = type;
  group.userData = { engines:[], guns:[] };
  const hull = { vertices:[], colors:[] }, lamps = { vertices:[], colors:[] };
  const tint = new Color();
  function part(paint, sections, batch = hull) {
    function triangle(color, a, b, c) {
      tint.setHex(color);
      batch.vertices.push(...a,...b,...c);
      for (let i=0;i<3;i++) batch.colors.push(tint.r,tint.g,tint.b);
    }
    const rings = sections.map(([z,x,y,w,h,lean=0]) =>
      profile.map(([u,v]) => orient(x+w*u+lean*v, y+h*v, z)));
    const [top, shoulder=top, side=shoulder, bottom=side] = paint;
    const colors = [shoulder,side,bottom,bottom,bottom,side,shoulder,top];
    for (let j=1;j<rings.length;j++) {
      const a = rings[j-1], b = rings[j];
      for (let i=0;i<8;i++) {
        const k = (i+1)%8;
        triangle(colors[i], a[i],a[k],b[k]);
        triangle(colors[i], a[i],b[k],b[i]);
      }
    }
    const front = rings[0], back = rings.at(-1);
    for (let i=1;i<7;i++) {
      triangle(side, front[0],front[i+1],front[i]);
      triangle(side, back[0],back[i],back[i+1]);
    }
  }
  function light(color, ...sections) {
    part([color],sections,lamps);
  }
  // 用暗色隔圈区分内焰和喷口边缘。
  function nozzle(x,y,z,r) {
    function collar(start,end,scale,color,batch=hull) {
      const slice = d => [interceptor ? z-d : z+d,x,y,r*scale,r*scale*.87];
      part([color],interceptor ? [slice(start),slice(end)] : [slice(end),slice(start)],batch);
    }
    collar(.18,.038,1.27,gunmetal);
    collar(.045,.025,1,orange,lamps);
    collar(.033,.012,.82,carbon);
    collar(.017,0,.62,amber,lamps);
    group.userData.engines.push(orient(x,y,z));
  }

  if (interceptor) {
    // 橙金色装甲与琥珀舱盖。
    part([steel,gunmetal,umber,carbon],[
      [-1.28,0,0,.035,.05],[-.26,0,-.04,.32,.20],[.62,0,-.05,.38,.19],[1.1,0,-.055,.17,.10],
    ]);
    part([gold,bronze,flame,gunmetal],[
      [-1.34,0,.02,.016,.027],[-.45,0,.074,.215,.13],[.22,0,.08,.31,.16],[.92,0,.037,.16,.10],
    ]);
    part([flame,umber],[
      [-1.29,0,.055,.015,.015],[-.58,0,.174,.046,.028],[-.4,0,.18,.061,.035],
    ]);
    part([0xffefa2,0xd35614,0x701b13,carbon],[
      [-.59,0,.175,.039,.036],[-.12,0,.217,.154,.109],[.17,0,.235,.138,.096],[.41,0,.18,.106,.047],
    ]);
    part([gold,steel,flame],[[.24,0,.238,.15,.075],[.62,0,.158,.106,.064],[.94,0,.115,.042,.04]]);
    light(amber,[.34,0,.295,.035,.009],[.81,0,.18,.018,.01]);
    light(amber,[1.086,0,-.027,.087,.01],[1.111,0,-.03,.08,.012]);
    for (const s of [-1,1]) {
      // 后掠翼与翼炮。
      part([gold,bronze,flame,umber],[
        [-.57,s*.29,-.05,.068,.027],[.27,s*.59,-.056,.399,.066],
        [.77,s*.85,-.018,.36,.051],[.92,s*1.13,.02,.068,.048],
      ]);
      part([flame,umber],[
        [-.28,s*.42,-.008,.023,.012],[.44,s*.862,.012,.11,.015],[.864,s*1.131,.064,.055,.012],
      ]);
      light(amber,[.28,s*.86,.032,.015,.006],[.82,s*1.16,.077,.017,.008]);
      part([steel,flame,umber],[
        [-.43,s*.80,-.055,.036,.034],[.18,s*.80,-.049,.081,.091],[.67,s*.808,-.027,.042,.051],
      ]);
      light(spark,[-.48,s*.80,-.055,.022,.022],[-.41,s*.80,-.055,.03,.029]);
      group.userData.guns.push(orient(s*.80,-.055,-.48));

      part([bronze,steel,umber,carbon],[
        [-.83,s*.279,.004,.042,.062],[-.04,s*.39,0,.196,.166],[.67,s*.424,0,.20,.193],[1.19,s*.43,0,.178,.152],
      ]);
      part([gold,bronze,flame],[
        [-.71,s*.287,.054,.04,.03],[.10,s*.39,.109,.16,.117],[.68,s*.427,.104,.181,.107],[1.096,s*.43,.092,.132,.071],
      ]);
      part([umber,flame,0xbd4710],[
        [.23,s*.461,.193,.044,.036],[.81,s*.537,.279,.046,.178,s*.063],[1.04,s*.53,.22,.031,.136,s*.06],
      ]);
      light(amber,[.32,s*.49,.247,.018,.009],[.81,s*.599,.458,.025,.009],[1.043,s*.591,.358,.019,.01]);
      for (let j=0;j<3;j++) {
        const z=.68+j*.11, y=.214-j*.012;
        part([gunmetal],[[z,s*.363,y,.045,.01],[z+.052,s*.363,y-.005,.044,.01]]);
      }
      nozzle(s*.43,0,1.29,.134);
    }
  } else {
    const heavy = type === 'heavy';
    // 从正面看，发光目镜位于装甲和下颚之间。
    part([gunmetal,steel,wine,carbon],[
      [-1.18,0,.016,.09,.08],[-.33,0,.028,.48,.216],[.32,0,0,.46,.25],[.80,0,-.067,.24,.16],
    ]);
    part([ruby,red,wine],[
      [-.88,0,.115,.115,.049],[-.1,0,.19,.346,.141],[.53,0,.161,.341,.11],[.84,0,.078,.184,.05],
    ]);
    part([carbon,gunmetal,carbon],[
      [.53,0,.013,.322,.122],[.75,0,-.008,.273,.107],[.885,0,-.046,.184,.087],
    ]);
    light(orange,[.8,0,-.018,.263,.041],[.899,0,-.047,.18,.041]);
    light(spark,[.879,0,-.04,.15,.024],[.913,0,-.047,.10,.022]);
    if (heavy) {
      part([steel,gunmetal,carbon],[
        [-.68,0,.242,.128,.068],[-.12,0,.295,.235,.097],[.476,0,.227,.21,.091],[.697,0,.158,.12,.047],
      ]);
      light(orange,[-.48,0,.343,.018,.009],[-.12,0,.397,.049,.008],[.446,0,.329,.029,.007]);
    }
    for (const s of [-1,1]) {
      nozzle(s*.222,.014,-1.074,.093);
      part([gunmetal,steel,wine,carbon],[
        [-.96,s*.23,.028,.112,.109],[-.32,s*.42,.032,.281,.14],
        [.29,s*.632,.012,.408,.114],[.475,s*.83,-.009,.216,.077],
      ]);
      // 侦察机向前延伸的双翼，重型在其上加装盾甲与主炮。
      part([red,wine,gunmetal,carbon],[
        [-.61,s*.59,.106,.123,.064],[-.073,s*.772,.063,.31,.179],
        [.402,s*.897,.001,.297,.17],[.98,s*.975,-.058,.149,.108],[1.267,s*.914,-.13,.042,.044],
      ]);
      part([ruby,red,wine],[
        [-.428,s*.698,.127,.072,.088],[.248,s*1.005,.139,.201,.103],
        [.862,s*1.021,.02,.113,.068],[1.265,s*.919,-.096,.034,.036],
      ]);
      light(orange,[.20,s*.973,.251,.018,.01],[.727,s*1.027,.132,.044,.012],[1.239,s*.924,-.049,.017,.008]);
      if (heavy) {
        part([steel,gunmetal,carbon],[
          [-1.215,s*.724,.149,.076,.064],[-.526,s*.74,.13,.37,.24],
          [.088,s*.747,.09,.4,.266],[.566,s*.779,.012,.255,.207],
        ]);
        part([ruby,red,wine],[
          [-.98,s*.718,.253,.122,.042],[-.18,s*.723,.303,.307,.116],[.533,s*.769,.195,.21,.118],
        ]);
        for (let j=0;j<3;j++) {
          const z=.08+j*.132, y=.383-j*.019;
          light(amber,[z,s*.738,y,.088,.011],[z+.049,s*.738,y-.006,.088,.011]);
        }
        part([steel,gunmetal,carbon],[[.243,s*.706,-.065,.215,.214],[1.161,s*.735,-.119,.121,.123]]);
        part([red,wine,carbon],[[.831,s*.722,-.104,.175,.166],[1.107,s*.733,-.117,.163,.153]]);
        light(orange,[1.154,s*.735,-.119,.088,.09],[1.18,s*.735,-.119,.088,.09]);
        light(0xffed95,[1.17,s*.735,-.119,.05,.052],[1.187,s*.735,-.119,.05,.052]);
        group.userData.guns.push(orient(s*.735,-.119,1.187));
      } else {
        part([red,ruby,wine],[
          [-1.233,s*1.084,.344,.043,.091],[-.339,s*.762,.115,.147,.194,s*.121],[.191,s*.727,.066,.125,.103],
        ]);
        light(orange,[-1.236,s*1.084,.432,.014,.01],[-.352,s*.883,.315,.037,.013],[.115,s*.747,.198,.024,.012]);
        light(amber,[1.239,s*.917,-.116,.052,.059],[1.299,s*.914,-.129,.032,.035]);
        group.userData.guns.push(orient(s*.914,-.129,1.299));
      }
    }
  }

  // 每种机型共用两个网格。金属机身和自发光细节各绘制一次。
  for (const batch of [hull,lamps]) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(batch.vertices,3));
    geometry.setAttribute('color',new Float32BufferAttribute(batch.colors,3));
    const material = batch === hull
      ? new MeshStandardMaterial({vertexColors:true, metalness:.33, roughness:.34})
      : new MeshBasicMaterial({vertexColors:true, toneMapped:false});
    if (batch === hull) geometry.computeVertexNormals();
    group.add(new Mesh(geometry,material));
  }
  return group;
}

/** 敌机朝 +Z，尾焰和炮口局部坐标见 userData.engines 和 userData.guns。 */
export function enemyShip(type) {
  if (type !== 'heavy' && type !== 'interceptor') type = 'scout';
  if (!prototypes.has(type)) prototypes.set(type, build(type));
  return prototypes.get(type).clone();
}
