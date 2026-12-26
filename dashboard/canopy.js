/**
 * 绘制静态座舱，不清除舷窗内的场景。调用方已按 DPR 缩放画布。
 * @returns {{left: Object, center: Object, right: Object}} 三块屏幕可绘制区域，单位为 CSS 像素。
 */
export function drawCanopy(ctx, w, h) {
  ctx.save();
  const portrait = h > w;
  const top = Math.min(portrait ? 21 : 43, h * .064, w * .048);
  const rail = Math.min(w * (portrait ? .061 : .087), h * .145);
  const deck = h * (portrait ? .164 : .224);
  const base = h - deck, mid = w / 2;
  const centerW = portrait ? w*.272 : Math.min(w*.238, Math.max(w*.167,deck*1.38));
  const sideW = w * (portrait ? .293 : .215);
  const gap = w * (portrait ? .017 : .046);
  const start = mid - centerW/2 - gap - sideW;
  const unit = Math.min(sideW*.043, deck*.092);
  const glass = '#03101a', seam = '#02060c', cyan = '#79eeff', warning = '#fbae42';
  const pixelRatio=Math.abs(ctx.getTransform().a);

  function gradient(x1,y1,x2,y2,...colors) {
    const fill = ctx.createLinearGradient(x1,y1,x2,y2);
    colors.forEach((c,i) => fill.addColorStop(i/(colors.length-1),c));
    return fill;
  }
  const horizontal = (x,width,...colors) => gradient(x,0,x+width,0,...colors);
  const vertical = (y,height,...colors) => gradient(0,y,0,y+height,...colors);
  function path(coords) {
    ctx.beginPath();
    ctx.moveTo(coords[0],coords[1]);
    for (let i=2;i<coords.length;i+=2) ctx.lineTo(coords[i],coords[i+1]);
  }
  function plate(color,...coords) {
    path(coords);
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
  }
  function line(color,size,...coords) {
    path(coords);
    ctx.lineWidth=size;
    ctx.strokeStyle=color;
    ctx.stroke();
  }
  function rect(color,x,y,width,height) {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,width,height);
  }
  function chamfer(x,y,width,height,c) {
    return [x+c,y,x+width-c,y,x+width,y+c,x+width,y+height-c,
      x+width-c,y+height,x+c,y+height,x,y+height-c,x,y+c];
  }
  function bolt(x,y,r) {
    ctx.fillStyle=vertical(y-r,2*r,'#03050c','#141b29','#98adc0');
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
    ctx.fillStyle=vertical(y-r,2*r,'#b7cfdf','#52647b','#17202b');
    ctx.beginPath();
    ctx.arc(x,y,r*.67,0,Math.PI*2);
    ctx.fill();
    if (r>1.4) line('#091323',r*.38,x-r*.37,y+r*.23,x+r*.37,y-r*.23);
  }
  function lamp(x,y,width,height,color=cyan) {
    const pad = Math.min(width,height)*.44;
    rect(seam,x-pad,y-pad,width+2*pad,height+2*pad);
    ctx.shadowColor=color;
    ctx.shadowBlur=pad*6*pixelRatio;
    rect(color,x,y,width,height);
    ctx.shadowBlur=0;
    rect('#ffffffaa',x,y,width,height*.3);
  }

  // 舷窗内侧的防反射镀层与顶部横梁。
  rect(vertical(0,top*2.6,'#020b1cba','#4a83b118','#75ceff00'),0,0,w,top*2.6);
  rect(vertical(base-deck*.28,deck*.65,'#0e80fe00','#07162766','#010816c9'),0,base-deck*.28,w,deck*.65);
  const rim = [0,1.01, .108,.65, .18,.57, .204,.29, .40,.25, .423,.50, .577,.50,
    .60,.25, .796,.29, .82,.57, .892,.65, 1,1.01];
  const edge = dy => rim.map((v,i) => i%2 ? (v+dy)*top : v*w);
  plate(vertical(0,top,'#283852','#070b14','#445767'),0,-1,...edge(0),w,-1);
  line('#93cbefab',Math.max(.8,top*.035),...edge(0));
  line('#030a10',top*.086,...edge(-.09));
  line('#6094c585',top*.038,...edge(.09));
  for (const side of [1,-1]) {
    ctx.save();
    if (side===-1) { ctx.translate(w,0); ctx.scale(-1,1); }
    const r=rail;
    const turn=h*.56;
    // 四层斜向龙骨。各截面的偏移沿内框走，保持中央视野开放。
    const strut = d => [r*(1.05+d),0,r*(.80+d),h*.115,r*(.37+d),turn,
      r*(.39+d),h*.62,r*(1+d),base+deck*.4];
    rect(horizontal(0,r*1.4,'#000319b0','#599cef17','#00457700'),0,0,r*1.4,h);
    plate(horizontal(0,r,'#090e1d','#263452','#475a73','#0a131f'),0,0,...strut(0),0,h);
    line('#98bdd233',r*.068,...strut(.108));
    line('#91d0ff55',1,...strut(.18));
    line('#b8dfef',Math.max(.65,r*.019),...strut(0));
    line(seam,r*.075,...strut(-.05));
    line('#7185a3',r*.046,...strut(-.12));
    line('#141f31',r*.103,...strut(-.202));
    line('#080f1c',r*.115,...strut(-.31));
    line('#405362',r*.034,...strut(-.283));
    line('#223148',r*.042,...strut(-.33));
    // 转接铰链与警示切口。
    const bracket = vertical(turn-h*.045,h*.112,'#59748e','#172134','#090f1c','#35495b');
    plate(bracket,0,turn-h*.045,r*.436,turn-h*.039,r*.545,turn-h*.022,
      r*.55,turn+h*.057,r*.425,turn+h*.067,0,turn+h*.066);
    line('#9cbcd1',1,0,turn-h*.045,r*.436,turn-h*.039,r*.545,turn-h*.022);
    bolt(r*.27,turn-h*.017,r*.081);
    for (let i=0;i<3;i++) {
      const y=turn+h*(.01+.013*i);
      line(i===2 ? '#b06123':warning,Math.min(.006*h,r*.056),r*.075,y+h*.006,r*.416,y);
    }
    const tabX=r*.65, tabY=h*.153;
    plate(gradient(tabX,tabY,tabX+r*.33,tabY,'#0a1120','#415671','#132236'),
      tabX-r*.32,tabY-r*.26,tabX+r*.14,tabY-r*.24,
      tabX+r*.14,tabY,tabX-r*.003,tabY+r*.18,tabX-r*.368,tabY+r*.181);
    bolt(tabX-r*.072,tabY-r*.048,r*.073);
    line('#7af4ff',Math.max(1,r*.026),r*.607,h*.26,r*.54,h*.331);
    const lower = [r*.077,h*.646,r*.21,h*.697,r*.55,base+deck*.12];
    line('#050912',r*.13,...lower);
    line('#3a516c',r*.078,...lower);
    line('#162133',r*.051,...lower);
    for (let i=0;i<5;i++) {
      const x=r*(.091+i*.019),y=h*(.654+i*.007);
      line('#202737',r*.06,x-r*.069,y+r*.018,x+r*.069,y-r*.018);
      line('#647789',r*.016,x-r*.069,y,x+r*.069,y-r*.036);
    }
    const capW=Math.min(w*.139,r*2.32);
    plate(vertical(0,top,'#5c7391','#1a293b','#070d19'),0,0,capW,0,capW*.75,top*.85,r*.82,top*1.24,r*.6,top*2.12,0,top*2.47);
    line('#93aabe',1,r*.57,top*2.15,r*.82,top*1.24,capW*.75,top*.85);
    bolt(r*.39,top*.63,top*.119);
    bolt(r*.39,top*1.62,top*.119);
    for(let j=0;j<4;j++) {
      const x=capW*(.485+j*.062);
      line('#526584',top*.096,x,top*.24,x-top*.206,top*.638);
      line('#0a0e1f',top*.092,x,top*.20,x-top*.206,top*.598);
    }
    for (let j=0;j<3;j++) lamp(capW*.825+top*.2*j,top*.19,top*.125,top*.081,j===0 ? warning:cyan);
    // 玻璃上沿的低透明度内反光。
    plate(vertical(top,top*2.7,'#cbeaff18','#73adff00'),capW*.76,top*.98,w*.19,top*.76,
      w*.295,top*.55,w*.181,top*1.075,r*.74,top*3.6);
    ctx.restore();
  }

  // 基座的遮光罩在仪表正上方突出，侧板向驾驶员收拢。
  const crown=mid-centerW*.50;
  const sideY=base+deck*.175, centerY=base+deck*.056;
  for (const side of [1,-1]) {
    ctx.save();
    if (side===-1) { ctx.translate(w,0); ctx.scale(-1,1); }
    const e = unit;
    const lip = [0,base+deck*.044,start*.39,base+deck*.177,start,sideY-e*.32,
      start+e,sideY-e*.83,start+sideW-e*.4,sideY-e*.83,crown-e*.61,centerY+e*.39,
      crown+e*.93,base,mid+.5,base];
    plate(vertical(base,deck,'#71839b','#152238','#090f1a','#172036'),...lip,mid+.5,h,0,h);
    line('#b1cbe1',1.2,...lip);
    line('#080e18',e*.41,...lip.map((v,i)=>i%2 ? v+e*.45:v));
    line('#437091',.9,...lip.map((v,i)=>i%2 ? v+e*.703:v));

    const keyX = start*.73;
    if (!portrait) {
      // 侧控板的排风槽、铜色拨片和带有边缘高光的按键。
      ctx.save();
      ctx.transform(1,-.035,-.14,1,e*.27,sideY+e*.52);
      plate(horizontal(0,keyX,'#0b1220','#304053','#111c29'),...chamfer(-e,0,keyX+e,deck*.774,e*.57));
      line('#8198ae',1,0,0,keyX-e*.57,0,keyX,e*.57);
      for (let j=0;j<4;j++) {
        const y=e*(.51+j*.43);
        line('#516071',e*.29,e*.49,y,keyX-e*.41,y);
        line(seam,e*.227,e*.49,y-e*.057,keyX-e*.41,y-e*.057);
      }
      for (let j=0;j<3;j++) {
        const x=(keyX-e*.51)*j/3+e*.44, width=(keyX-e*.66)/3-e*.205;
        rect(seam,x,e*2.26,width,e*1.25);
        rect(vertical(e*2.34,e*.94,'#758ca3','#455068','#131e31'),x+e*.065,e*2.34,width-e*.13,e*.94);
        lamp(x+width*.22,e*2.51,width*.56,e*.124,j===0?warning:cyan);
      }
      for (let j=0;j<2;j++) {
        const y=e*(4.17+j*1.13);
        rect('#506077',e*.51,y,keyX-e*.84,e*.86);
        rect(seam,e*.51,y,keyX-e*.84,e*.753);
        for(let i=0;i<6;i++) {
          const x=e*.622+(keyX-e)*i/6;
          rect(i<4 ? (j===0?warning:'#48cfe8'):'#263543',x,y+e*.137,(keyX-e)/7,e*.476);
        }
      }
      const rowY=e*6.56, rowHeight=deck*.714-rowY;
      if (rowHeight>e*.55) {
        for (let i=0;i<4;i++) {
          const x=e*.48+(keyX-e)*i/4, buttonW=(keyX-e)*.228;
          rect(seam,x,rowY,buttonW,rowHeight);
          rect(vertical(rowY,rowHeight,'#768498','#26354c','#162132','#0d1927'),
            x+e*.08,rowY+e*.093,buttonW-e*.16,rowHeight-e*.3);
          rect('#91a2b077',x+buttonW*.22,rowY+rowHeight*.39,buttonW*.56,e*.084);
        }
      }
      ctx.restore();
      // 航电接头和从主线槽伸出的两根绝缘线。
      for (const offset of [.805,.906]) {
        const x=start*offset, y=sideY+e*.56;
        const lead=[x-start*.103,h,x-start*.065,sideY+deck*.55,x,sideY+deck*.32,x,y+e*.64];
        line(seam,e*.992,...lead);
        line('#415168',e*.67,...lead);
        line('#151e2c',e*.481,...lead);
        for (let j=0;j<3;j++) {
          const r=e*(1.113-j*.126);
          rect(horizontal(x-r*.5,r,'#1c2637','#8292a9','#1c2838'),x-r*.5,y+j*e*.371,r,e*.284);
        }
        rect(offset<.9 ? '#c57538':'#487c9f',x-e*.36,y+e*1.244,e*.72,e*.366);
      }
    }
    const trench = start+sideW+gap*.5;
    const cable = [trench-gap*.16,h,trench-gap*.08,sideY+deck*.55,trench+gap*.02,sideY+deck*.29,trench+gap*.06,sideY];
    line(seam,gap*.86,...cable);
    line('#354358',gap*.62,...cable);
    line('#19243a',gap*.50,...cable);
    line('#061226',gap*.30,...cable);
    if (!portrait) {
      for (let j=0;j<7;j++) {
        const x=trench+gap*(.051-.014*j),y=sideY+e*(.46+j*.47);
        line('#030a16',e*.28,x-gap*.34,y,x+gap*.34,y);
        line('#596679',e*.081,x-gap*.34,y-e*.134,x+gap*.34,y-e*.134);
      }
      bolt(trench-gap*.1,sideY+deck*.58,e*.47);
      for (let j=0;j<3;j++) lamp(trench-gap*.30+j*gap*.16,sideY+deck*.686,gap*.097,e*.38,j===0?warning:cyan);
    }
    ctx.restore();
  }

  function monitor(x,y,width,radar) {
    const height=h-y-deck*.056;
    const e=Math.min(unit,width*.085);
    const inset=(a,c) => chamfer(x+a*e,y+a*e,width-2*a*e,height-2*a*e,c*e);
    plate(seam,...inset(-.20,1.12));
    plate(vertical(y,height,'#98adc4','#314158','#1e2b3b','#0a111f','#35445b'),...inset(0,1));
    plate(vertical(y,height,'#354762','#111c2c','#0a101b','#27364c'),...inset(.165,.90));
    plate(vertical(y,height,'#040815','#142136','#6d8196'),...inset(.667,.67));
    plate(glass,...inset(.83,.53));
    for(const dx of [x+e*.53,x+width-e*.53]) {
      for(const dy of [y+e*1.33,y+height-e*1.33]) bolt(dx,dy,e*.216);
    }
    const count=radar ? 3:5;
    for(let i=0;i<count;i++) {
      lamp(x+width/2+e*((i-(count-1)*.5)*.83-.294),y+e*.334,e*.588,e*.114,
        !radar && i>=4 ? warning:cyan);
    }
    for (let i=0;i<5;i++) {
      const keyX=x+width*.5+e*(i-2.4)*1.36;
      const keyY=y+height-e*.685;
      rect(seam,keyX,keyY,e*1.09,e*.56);
      rect(vertical(keyY,e*.46,'#62748d','#2b394b','#182435'),keyX+e*.05,keyY,e*.99,e*.46);
    }
    return {x:x+e*1.14,y:y+e*1.14,w:width-e*2.28,h:height-e*2.28};
  }
  const left = monitor(start,sideY,sideW,false);
  const right = monitor(w-start-sideW,sideY,sideW,false);
  const center = monitor(crown,centerY,centerW,true);
  ctx.restore();
  return {left,center,right};
}
