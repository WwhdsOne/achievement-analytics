import {
  BoxGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const tau = Math.PI * 2;
const hull = 0x414f69, armour = 0x657693, seam = 0x10192a, steel = 0x9aaec1;
const pearl = 0xe4edee, cobalt = 0x2678ad, copper = 0xd66a22, wine = 0x9e2d32;
const cyan = 0x56f4ff, frost = 0xd5faff, amber = 0xffb550, red = 0xff3928;

// Merge fixed parts once so hundreds of hull plates and windows cost two draws.
function assembly(name) {
  const shell = [], lights = [];
  function add(color, shape) {
    const tint = new Color(color);
    const colors = new Float32Array(shape.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    shape.deleteAttribute('uv');
    shape.setAttribute('color', new Float32BufferAttribute(colors, 3));
    (color === cyan || color === frost || color === amber || color === red ? lights : shell).push(shape);
  }
  function box(color, x, y, z, w, h, d, yaw = 0, roll = 0) {
    add(color, new BoxGeometry(w, h, d).rotateZ(roll).rotateY(yaw).translate(x, y, z));
  }
  function drum(color, y, top, bottom, height, x = 0, z = 0) {
    add(color, new CylinderGeometry(top, bottom, height, 16).translate(x, y, z));
  }
  function finish() {
    const group = new Group();
    group.name = name;
    group.add(
      new Mesh(mergeGeometries(shell), new MeshStandardMaterial({
        vertexColors: true, flatShading: true, metalness: .31, roughness: .53,
      })),
      new Mesh(mergeGeometries(lights), new MeshBasicMaterial({vertexColors: true})),
    );
    return group;
  }
  return {add, box, drum, finish};
}

/** 四辐轨道港，水平主环半径 115。@returns {Group} */
export function makeStation() {
  const {add, box, drum, finish} = assembly('orbital-port');
  function ring(color, radius, thickness, y) {
    add(color, new TorusGeometry(radius, thickness, 8, 80).rotateX(Math.PI / 2).translate(0, y, 0));
  }
  ring(seam, 115, 9.5, 0);
  for (const side of [-1, 1]) {
    ring(cyan, 115 + side * 9.6, .8, 0);
    ring(armour, 115 + side * 6, 1, 7.8);
    ring(armour, 115 + side * 6, 1, -7.8);
    ring(cyan, 16, .65, side * 18);
  }
  for (let i = 0; i < 40; i++) {
    const angle = tau * i / 40, c = Math.cos(angle), s = Math.sin(angle);
    function radial(color, r, y, w, h, d, offset = 0, roll = 0) {
      box(color, r*c - offset*s, y, r*s + offset*c, w, h, d, -angle, roll);
    }
    // Two rows of habitation blocks leave a recessed, illuminated equator.
    for (const side of [-1, 1]) {
      radial(i % 5 ? pearl : cobalt, 115, side*6, 17, 8, 16.6);
      radial(i % 2 ? steel : hull, 115, side*10, 8, 1.3, 13);
      radial(armour, 124, side*5, 2, 5, 15);
    }
    for (const offset of [-5, 0, 5]) radial(i % 5 ? frost : amber, 125.1, 4.5, .5, 1.1, 3, offset);
    if (i % 5) continue;
    radial(hull, 115, 0, 23, 17, 10);
    radial(copper, 115, 0, 24, 18, 4);
    radial(cyan, 127.1, 0, .7, 11, 2);
    if (i % 10) continue;
    radial(hull, 61, 0, 93, 4, 8);
    radial(cyan, 62, 2.15, 89, .45, 1.4);
    for (const side of [-1, 1]) {
      radial(steel, 62, 0, 92, 6, 1.6, side*4);
      for (let n = 0; n < 8; n++) {
        radial(pearl, 23 + n*11, 0, 12.8, 1.2, 1.2, side*5, n % 2 ? .53 : -.53);
      }
    }
    radial(cobalt, 44, 0, 12, 9, 13);
    radial(steel, 89, 0, 10, 11, 13);
    radial(frost, 89, 0, 3, 11.5, 13.5);
  }
  drum(seam, 0, 13, 13, 78);
  drum(steel, 0, 20, 20, 15);
  drum(cyan, 0, 20.2, 20.2, 2);
  for (const side of [-1, 1]) {
    drum(pearl, side*12, 17, 17, 8);
    drum(armour, side*23, 15, 15, 7);
    drum(cobalt, side*28, 16, 16, 3);
    drum(frost, side*31, 14, 14, 1.2);
    drum(pearl, side*36, 13, 13, 7);
    drum(steel, side*42, side > 0 ? 7 : 12, side > 0 ? 12 : 7, 6);
    drum(cyan, side*46, 5, 5, 2);
  }
  for (let i = 0; i < 8; i++) {
    const a = i*tau/8, x = Math.cos(a), z = Math.sin(a);
    box(steel, x*16, 0, z*16, 2.5, 64, 2, -a);
    box(cobalt, x*15, 33, z*15, 1.3, 16, 1.3);
    box(amber, x*15, 42, z*15, 1.5, 2, 1.5);
  }
  drum(hull, 48, 3, 4, 3);
  drum(cyan, 50, 1, 2, 1);
  return finish();
}

/** 双侧机库的装甲母舰，机头朝向 -Z。炮位和喷口使用舰体局部坐标。@returns {Group} */
export function makeCarrier() {
  const {add, box, drum, finish} = assembly('siege-carrier');
  // Chamfered armour sections, specified by half-width and half-height at each end.
  function deck(color, x, y, front, back, w1, h1, w2 = w1, h2 = h1) {
    const geo = new CylinderGeometry(1, 1, back-front, 8, 1, false, Math.PI/8).rotateX(Math.PI/2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const aft = p.getZ(i) > 0;
      p.setX(i, p.getX(i) * (aft ? w2 : w1) / Math.cos(Math.PI/8));
      p.setY(i, p.getY(i) * (aft ? h2 : h1) / Math.cos(Math.PI/8));
    }
    geo.computeVertexNormals();
    add(color, geo.translate(x, y, (front+back)/2));
  }
  deck(hull, 0, 0, -198, -94, 12, 10, 40, 20);
  deck(hull, 0, 0, -94, 161, 40, 20);
  deck(seam, 0, 0, 161, 184, 40, 20, 32, 15);
  deck(seam, 0, -17, -138, 150, 10, 5, 20, 10);
  deck(armour, 0, 15, -164, -108, 9, 3, 18, 4);
  deck(seam, 0, 14, -104, 150, 22, 7);
  for (let i = 0; i < 10; i++) {
    const z = -95 + i * 25;
    box(i % 3 ? armour : hull, 0, 21, z, 20, 1.3, 23);
    for (const side of [-1, 1]) box(red, side*12, 21, z, .9, .9, 18);
    box(armour, 0, -25, z, 13, 5, 19);
    box(seam, 0, -27.5, z, 9, .8, 14);
    for (const dz of [-4, 0, 4]) box(i % 3 ? red : amber, 0, -28, z+dz, 8, .5, 1.5);
  }
  for (const side of [-1, 1]) {
    // Prow lances, long side plating, cut-outs for illuminated hangar mouths.
    deck(armour, side*11, 0, -200, -98, 5, 11, 21, 17);
    box(red, side*11, 0, -200, 6, 4, .9);
    box(wine, side*11, 14, -128, 6, 5, 35);
    for (let i = 0; i < 6; i++) {
      const z = -188 + i*14, x = side * (16.9 + i*3.8);
      box(hull, x, 0, z, 4, 13, 13, side*.265);
      box(i%3 ? red : amber, x + side*2, 1, z, .9, 1.6, 10, side*.265);
      box(steel, side*11, 11.5+i*.85, z, 7, 2.5, 9);
    }
    box(amber, side*3, -11, -172, 1, 4, 35);
    deck(seam, side*44, 0, -55, 150, 8, 6, 19, 15);
    deck(hull, side*47, 0, -30, 156, 15, 13, 18, 16);
    for (let n = 0; n < 9; n++) {
      const z = -96 + n*28;
      const paint = n === 0 || n === 6 ? wine : armour;
      box(paint, side*27, 12.5, z, 22, 5, 26, 0, -side*.45);
      box(paint, side*27, -12.5, z, 22, 5, 26, 0, side*.45);
      box(seam, side*22, 18, z, 6, 3, 24);
      box(red, side*22, 19.6, z, 1.6, .5, n % 3 ? 13 : 21);
      if (n < 3) {
        box(wine, side*40, 0, z, 2, 13, 24);
        box(red, side*41.1, 1, z, .5, 1.3, 20);
        continue;
      }
      for (const y of [-1, 1]) {
        box(paint, side*48, y*14, z, 17, 4, 26);
        box(hull, side*56, y*10, z, 15, 5, 25, 0, -side*y*.55);
        box(steel, side*41, y*16, z, 2, 1, 21);
      }
      box(seam, side*59, 0, z, 12, 11, 25);
      for (const y of [-1, 1]) box(red, side*65, y*4.6, z, .8, 1.2, 23);
      for (let j = -2; j <= 2; j++) {
        box(j ? amber : red, side*65, 1, z + j*4, .6, 1.2, 2.3);
        box(seam, side*48, 16, z + j*4, 8, 1.4, 2);
      }
    }
    deck(hull, side*46, 0, 155, 179, 16, 15, 12, 12);
    box(wine, side*46, 14, 158, 13, 4, 12);
    box(copper, side*12, -22, -34, 2, 5, 124);
    for (let n = 0; n < 9; n++) box(amber, side*12, -22, -92 + n*29, 1.5, 6, 9);
  }
  // Elevated combat bridge with an uninterrupted red viewport and paired signal masts.
  deck(armour, 0, 24, 32, 90, 9, 3, 18, 7);
  deck(seam, 0, 30, 43, 75, 14, 2, 21, 2);
  deck(red, 0, 30, 42, 76, 14.5, .85, 21.4, .85);
  deck(hull, 0, 33, 42, 78, 16, 1.8, 21, 1.8);
  for (const side of [-1,1]) {
    box(steel, side*11, 37, 64, 1.4, 9, 2);
    box(red, side*11, 42, 64, 1.6, 1.2, 2);
  }
  const engines = [];
  for (const x of [-46, -20, 0, 20, 46]) {
    const z = Math.abs(x) === 46 ? 192 : 199;
    for (const [color, dz, radius, length] of [
      [seam,-9,9.9,18], [steel,-4,10.4,2], [wine,-1,10,2],
      [red,0,8,1], [amber,.5,6,.75], [frost,1,3,.5],
    ]) {
      add(color, new CylinderGeometry(radius, radius, length, 16).rotateX(Math.PI/2).translate(x, 0, z+dz));
    }
    engines.push([x, 0, z + 1.4]);
  }
  const turrets = [[0,20,-138], [-25,23,-66], [25,23,-66], [-47,18,46], [47,18,46], [0,23,134]];
  for (const [x,y,z] of turrets) {
    drum(seam, y-4, 8.5, 11, 6, x, z);
    drum(red, y-1.5, 8.9, 8.9, 1, x, z);
    drum(steel, y-.5, 8.5, 8.5, 1, x, z);
  }
  const group = finish();
  group.userData = {turrets, engines};
  return group;
}
