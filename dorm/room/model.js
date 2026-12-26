/* 坐标以厘米计，Y 向上，+X 向右，+Z 从背墙指向过道。 */
const DormModel = (() => {
  const T = THREE;
  const refs = {
    D01: ['书桌与层架', '桌面宽 115.5、深 53.4，层架下方主开口宽 72.1、高 54.2。'],
    D02: ['桌下柜体', '桌面离地 76，右侧柜门宽 40、高 59.8。'],
    D03: ['桌下空间', '桌下净宽 73，前挡板下沿高 65.4，桌面下沿高 73.5。后方方管截面为 4 × 2，其上缘距桌面下沿约 7.7。'],
    D04: ['桌后支撑原片', '从桌下看向背墙。后方横梁、侧板和穿线孔可见，连接件与柜脚轮廓暂按照片估算。'],
    D06: ['开放式书架原片', '最上层敞开，隔板前端有圆角。上面看得到床板和支撑方管。'],
    D07: ['桌下小柜', '上层入口高 24.4，内部高 32.5。柜内深 47.8。'],
    D09: ['桌后挡板', '后挡板距墙约 8.5，随摆位变化。'],
    D10: ['穿线孔', '开孔直径约 5.2，孔位按照片估算。'],
    B01: ['床板和挡板', '床板长 195、宽 90。窗侧床头板高 36.7，靠墙短板约 60 × 30，过道侧护栏高约 35。楼梯端留空。'],
    B02: ['床上空间', '床面至顶约 194。四根伸缩立杆独立，伸出高度参考照片中的约 104。'],
    C01: ['衣柜外观', '衣柜外宽 80.3、高 167。照片中衣柜在书桌左侧。'],
    C02: ['衣柜上层', '内部宽 77.3、深 55.8、高 48.3。'],
    C03: ['衣柜下层', '内部宽 77.3、深 55.8、高 113。挂杆直径约 2。'],
    C04: ['衣柜顶部', '柜顶上方有横梁，梁下空间按照片推算。'],
    S01: ['楼梯柜', '踏步宽 60，底阶高约 41.5，其余约 32。'],
    S02: ['楼梯抽屉', '内盒宽 46.7、深 22、高 10.7。抽屉在模型中为闭合状态。'],
    P01: ['1 / 4 号位床侧', '这张照片中床侧宽 57、纵深 101。各寝室有差异。'],
    P02: ['2 / 3 号位床侧', '这张照片中床侧宽 22、纵深 101。各寝室有差异。']
  };

  function surfaces({ side, aisle }) {
    return {
      desk: { name: '桌面', x: -17.6, z: 10.1, y: 76, w: 115.5, d: 53.4, h: 103.5, view: 'desk', ref: 'D01' },
      bed: { name: '床板', x: -97.5, z: 5.5, y: 184, w: 195, d: 90, h: 194, view: 'bed', ref: 'B01' },
      upper: { name: '衣柜上层', x: -96.4, z: 9.5, y: 121.2, w: 77.3, d: 55.8, h: 48.3, view: 'closet', ref: 'C02' },
      lower: { name: '衣柜下层', x: -96.4, z: 9.5, y: 6.7, w: 77.3, d: 55.8, h: 113, view: 'closet', ref: 'C03' },
      under: { name: '桌下地面', x: -17.6, z: 1, y: 0, w: 73, d: 62.5, h: 73.5, view: 'under', ref: 'D03' },
      side: { name: '床侧地面', x: 101, z: 0, y: 0, w: side, d: 101, h: 378, view: 'side', ref: side === 22 ? 'P02' : 'P01' },
      aisle: { name: '过道地面', x: -381, z: 101, y: 0, w: 482 + side, d: aisle, h: 378, view: 'room', ref: 'P01' }
    };
  }

  // 家具与试摆共用这组障碍体。坐标是每个部件的左、下、后角。
  const blocks = [
    ['桌后挡板', -17.6, 73.5, 8.5, 115.1, 10.7, 1.6],
    ['书架竖板', 54.5, 76, 10.1, 1.5, 93.9, 22.4],
    ['书架右侧板', 96, 76, 10.1, 1.5, 93.9, 22.4],
    ['右侧层板', 56, 106, 10.1, 40, 2.5, 22.4],
    ['右侧层板', 56, 138.5, 10.1, 40, 2.5, 22.4],
    ['右侧挡板', 56, 106, 8.5, 40, 10.7, 1.6],
    ['主层架', -17.6, 138.2, 10.1, 72.1, 2.5, 22.4],
    ['层架前挡板', -17.6, 130.2, 31, 72.1, 8, 1.5],
    ['上层挡板', -17.6, 138.2, 8.5, 115.1, 10.7, 1.6],
    ['桌下前挡板', -17.6, 65.4, 60.5, 113, 8.1, 2],
    ['桌下横梁', -97.3, 61.8, 2, 194.6, 4, 2],
    ['衣柜挂杆', -96.4, 111.5, 36.2, 77.3, 2, 2]
  ];

  function grain() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#dfc6aa';
    ctx.fillRect(0, 0, 512, 512);
    let seed = 79;
    function random() {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (let i = 0; i < 1300; i++) {
      const y = random() * 512;
      const drift = Math.sin(y * .056) * 3 + random() * 1.5;
      ctx.strokeStyle = random() < .5 ? 'rgba(107,69,31,.048)' : 'rgba(255,255,251,.108)';
      ctx.lineWidth = .35 + random() * 1.25;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(150, y + drift, 380, y - drift, 512, y);
      ctx.stroke();
    }
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  }

  function material(color, roughness = .74, metalness = 0) {
    return new T.MeshStandardMaterial({ color, roughness, metalness });
  }
  const wood = grain();
  const materials = {
    oak: new T.MeshStandardMaterial({ map: wood, roughness: .69 }),
    pale: new T.MeshStandardMaterial({ map: wood, color: 0xfff1e1, roughness: .72 }),
    floor: material(0xe2ded2), seam: material(0xbab7ad),
    paint: material(0xe9e7de), trim: material(0xeeede5, .45, .15),
    frame: material(0xe8e6d9, .45, .2), sage: material(0x829693, .56),
    inset: material(0x56666a), stripe: material(0x525b60),
    metal: material(0xb1b9b8, .36, .48), dark: material(0x303c3d),
    curtain: material(0x3d6378, .91), light: material(0xeef1ea),
    glass: material(0xc3dce1), felt: material(0x344a4e)
  };
  materials.glass.emissive.setHex(0x657e84);
  const unit = new T.BoxGeometry(1, 1, 1);
  const plain = new T.MeshBasicMaterial({ color: 0x233830, transparent: true, opacity: .11, depthWrite: false });
  function mesh(group, geometry, mat, x, y, z) {
    const object = new T.Mesh(geometry, mat);
    object.position.set(x, y, z);
    object.castShadow = object.receiveShadow = true;
    group.add(object);
    return object;
  }
  function box(group, mat, x, y, z, w, h, d, radius = 0) {
    const geo = radius ? new T.RoundedBoxGeometry(w,h,d,2,radius) : unit;
    const object = mesh(group, geo, mat, x+w/2, y+h/2, z+d/2);
    if (!radius) object.scale.set(w,h,d);
    return object;
  }
  function rod(group, mat, from, to, radius) {
    const a = new T.Vector3(...from);
    const b = new T.Vector3(...to);
    const center = a.clone().lerp(b, .5);
    const line = mesh(group, new T.CylinderGeometry(radius,radius,a.distanceTo(b),16), mat, center.x,center.y,center.z);
    line.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), b.sub(a).normalize());
  }
  function group(parent) {
    const part = new T.Group();
    parent.add(part);
    return part;
  }

  // D02、D03 只给出了支脚高度。收边、脚宽、前后退距暂由实拍估计。
  function cabinetFeet(parent, left, right, rear, front) {
    const section = new T.Shape();
    section.moveTo(-4.5, 5.2);
    section.lineTo(4.5, 5.2);
    section.lineTo(4.5, 3.5);
    section.quadraticCurveTo(3.8, .4, 2.6, .4);
    section.lineTo(-2.6, .4);
    section.quadraticCurveTo(-3.8, .4, -4.5, 3.5);
    section.closePath();
    const foot = new T.ExtrudeGeometry(section, {depth: 8, bevelEnabled: false});
    for (const x of [left, right]) {
      for (const z of [rear, front]) {
        mesh(parent, foot, materials.metal, x, 0, z);
        box(parent, materials.inset, x-2.8, 0, z+.3, 5.6, .4, 7.4, .12);
      }
    }
  }

  function shelfSide(parent, x, y, z, w, h, d) {
    // 截面沿深度从前往后绘制，挤出后沿 X 轴放置。
    const profile = new T.Shape();
    profile.moveTo(0, 0);
    profile.lineTo(d, 0);
    profile.lineTo(d, h);
    profile.lineTo(4, h);
    profile.quadraticCurveTo(0, h, 0, h-4);
    profile.closePath();
    const panel = new T.ExtrudeGeometry(profile, {depth: w, bevelEnabled: false});
    panel.rotateY(Math.PI / 2);
    const uv = panel.getAttribute('uv');
    for (let i=0; i<uv.count; i++) uv.setXY(i, uv.getY(i)/110, uv.getX(i)/85);
    mesh(parent, panel, materials.oak, x, y, z+d);
  }

  function desktop(parent) {
    // D10 的 5.2 是开孔直径，D09 的外圈是盖板。D04 底视也能看到通孔。
    const shape = new T.Shape();
    shape.moveTo(-17.6, -10.1);
    shape.lineTo(-17.6, -63.5);
    shape.lineTo(97.9, -63.5);
    shape.lineTo(97.9, -10.1);
    shape.closePath();
    const hole = new T.Shape();
    hole.absarc(-7, -17, 2.6, 0, Math.PI*2, true);
    shape.holes.push(hole);
    const board = new T.ExtrudeGeometry(shape, {depth: 2.5, bevelEnabled: false, curveSegments: 24});
    const uv = board.getAttribute('uv');
    for (let i=0; i<uv.count; i++) uv.setXY(i,uv.getX(i)/110,uv.getY(i)/85);
    board.rotateX(-Math.PI/2);
    mesh(parent, board, materials.oak, 0, 73.5, 0);
    const rim = new T.RingGeometry(2.6,3.15,48);
    rim.rotateX(-Math.PI/2);
    mesh(parent,rim,materials.metal,-7,76.04,17);
  }

  function loftFrame(base, bed) {
    const m = materials;
    // 主立柱用圆角矩形占位，待补拍后再校准异形截面和伸缩套筒。
    for (const x of [-99.1,99.1]) {
      for (const z of [3,98]) {
        box(base,m.frame,x-1.6,0,z-2.1,3.2,180,4.2,.8);
        box(base,m.inset,x-1.75,0,z-2.25,3.5,1.1,4.5,.35);
        box(bed,m.frame,x-1.6,180,z-2.1,3.2,41,4.2,.8);
        box(bed,m.metal,x-1.8,220,z-2.3,3.6,2.4,4.6,.45);
        rod(bed,m.frame,[x,222,z],[x,325,z],.8);
        rod(bed,m.trim,[x,325,z],[x,325.6,z],.95);
      }
    }
    // 承托床板的方管及挂接片在床面以下。四根伸缩杆顶部各自独立。
    for (const z of [2,95.5]) box(bed,m.frame,-98,175.5,z,196,7,3,.45);
    for (let i=0;i<7;i++) {
      const x = -97+i*31.8;
      box(bed,m.frame,x,179.5,5.5,2.5,2.5,90,.18);
      for (const z of [5,94.5]) box(bed,m.trim,x-.6,178.5,z,3.7,3.5,1,.12);
    }
    for (let i=0;i<9;i++) box(bed,m.pale,-97.5,182,5.5+i*10,195,2,9.72,.18);
    // B01：右侧靠窗，左侧通楼梯。左端的床沿止于床面。
    box(bed,m.frame,-100.7,177,5,3.2,7,91,.3);
    box(bed,m.oak,97.5,184,5.5,1.6,36.7,90,.35);
    box(bed,m.oak,37.5,184,3.9,60,30,1.6,.25);
    // 过道侧为木质下挡板和开窗金属框，分段宽度按 B01、B02 估计。
    const face = 96.8;
    box(bed,m.frame,-45,217,face-1,143,2,2,.45);
    box(bed,m.frame,-45,182,face-1,143,2,2,.25);
    box(bed,m.frame,-45,201.5,face-1,143,1.8,2,.25);
    for (const x of [-45,-15,30,72]) box(bed,m.frame,x,183,face-1,2,35,2,.35);
    for (const [start,end] of [[-43,8],[30,97.5]]) {
      box(bed,m.oak,start,184,face-.65,end-start,17.5,1.3,.15);
    }
    box(bed,m.trim,8,183,face-1.1,22,35,2.2,.5);
  }

  function makeStation() {
    const base = new T.Group();
    const doors = group(base);
    const bed = group(base);
    const m = materials;
    // 左侧衣柜。让门板和柜内搁板分别遵循 C01、C02、C03 的量值。
    const cabinet = group(base);
    for (const x of [-97.9,-19.1]) box(cabinet,m.oak,x,5.2,8,1.5,165.8,57.3);
    box(cabinet,m.pale,-96.4,5.2,8,77.3,165.8,1.5);
    for (const y of [5.2,119.7,169.5]) box(cabinet,m.oak,-96.4,y,9.5,77.3,1.5,55.8);
    cabinetFeet(cabinet,-92,-23.5,10,55);
    for (const [y,h] of [[5.2,115.1],[121.7,50.5]]) {
      box(doors,m.sage,-97.8,y,65.3,39.9,h,1.6,.6);
      box(doors,m.oak,-57.5,y,65.3,39.8,h,1.6,.6);
      const mid = y > 100 ? y+12 : y+h-13;
      for (const x of [-60,-55.5]) {
        box(doors,m.trim,x-.55,mid-9,68.5,1.1,18,1,.45);
        for (const dy of [-8.5,8.5]) box(doors,m.trim,x-.55,mid+dy,66.9,1.1,.9,2.2);
      }
    }
    // D01 – D03 桌面、桌下柜和书架。
    desktop(base);
    box(base,m.pale,55.4,5.2,10,40,68.3,51.9);
    box(base,m.sage,55.4,5.2,61.9,40,59.8,1.5,.4);
    box(base,m.metal,59,46,63.45,4.2,12,.45,.18);
    box(base,m.inset,59.7,47,63.9,2.8,10,.2);
    rod(base,m.stripe,[61,36,63.5],[61,36,65],1.2);
    cabinetFeet(base,60.6,90,12,53);
    // D04 里能看到支撑横梁位于桌板后方，桌后到墙留出走线缝。
    for (const x of [-100.1,98.1]) box(base,m.frame,x,61.8,4,2,4,92);
    for (const [label,x,y,z,w,h,d] of blocks) {
      if (label === '衣柜挂杆') rod(cabinet,m.metal,[x,y+1,z+1],[x+w,y+1,z+1],1);
      else if (label === '书架竖板' || label === '书架右侧板') shelfSide(base,x,y,z,w,h,d);
      else box(base,label === '桌下横梁' ? m.frame : m.oak,x,y,z,w,h,d);
    }
    loftFrame(base,bed);
    return { base, doors, bed };
  }

  function makeSteps() {
    const stairs = new T.Group();
    const m = materials;
    let y = 0;
    const edge = -99;
    for (let i=0;i<4;i++) {
      const h = i ? 32 : 41.5;
      const d = 101.3 - i*22.6;
      box(stairs,m.oak,edge-60,y,0,60,h,d);
      box(stairs,i%2 ? m.pale : m.sage,edge-59.8,y+.4,d,59.6,h-2,1.1,.35);
      box(stairs,m.stripe,edge-60,y+h-1.6,d-1.2,60,1.6,2.5);
      box(stairs,m.metal,edge-37,y+h*.58,d+1.15,14,2.8,.7,.3);
      box(stairs,m.inset,edge-36,y+h*.58+.4,d+1.9,12,1.9,.14);
      y+=h;
    }
    // 两侧挡板止于床面以下，床位本身已有楼梯侧立柱。
    for (const x of [-161,-99]) box(stairs,m.oak,x-1,0,1,2,177,97);
    return stairs;
  }

  // 按实际板件尺寸铺设木纹。在固定接缝和内角附近降低间接光，避免模型显得悬浮。
  const tinted = new Map();
  function bakedMaterial(mat) {
    if (!tinted.has(mat)) {
      const copy = mat.clone();
      copy.vertexColors = true;
      tinted.set(mat,copy);
    }
    return tinted.get(mat);
  }
  function shadeFaces(child, geometry, solids) {
    const {position,normal,uv} = geometry.attributes;
    const color = new Float32Array(position.count*3);
    const vertex = new T.Vector3();
    const direction = new T.Vector3();
    const vertical = child.scale.y > child.scale.x && child.scale.y > child.scale.z;
    for (let i=0; i<position.count; i++) {
      vertex.fromBufferAttribute(position,i);
      direction.fromBufferAttribute(normal,i);
      if (child.material.map && child.geometry === unit) {
        const axis = Math.abs(direction.x)>.5 ? vertex.z : vertex.x;
        const depth = Math.abs(direction.y)>.5 ? vertex.z : vertex.y;
        uv.setXY(i, (vertical ? depth : axis)/110, (vertical ? axis : depth)/85);
      }
      vertex.addScaledVector(direction,.12);
      let occlusion=0;
      for (const {owner,bounds} of solids) {
        if (owner === child) continue;
        const dx=Math.max(bounds.min.x-vertex.x,0,vertex.x-bounds.max.x);
        const dy=Math.max(bounds.min.y-vertex.y,0,vertex.y-bounds.max.y);
        const dz=Math.max(bounds.min.z-vertex.z,0,vertex.z-bounds.max.z);
        const dist=dx*dx+dy*dy+dz*dz;
        if (dist<144) occlusion=Math.max(occlusion,.42*Math.exp(-Math.sqrt(dist)/4));
      }
      const value=1-occlusion;
      color.set([value,value,value],i*3);
    }
    geometry.setAttribute('color',new T.BufferAttribute(color,3));
  }
  function bake(root) {
    const batches = new Map();
    root.updateMatrixWorld(true);
    const solids=[];
    root.traverse(child => {
      if (child.isMesh && child.geometry === unit && Math.min(...child.scale.toArray())>.5) {
        solids.push({owner:child,bounds:new T.Box3().setFromObject(child)});
      }
    });
    root.traverse(child => {
      if (!child.isMesh) return;
      let geometry;
      if (child.geometry === unit) {
        const [w,h,d] = child.scale.toArray().map(length => Math.min(28,Math.ceil(length/8)));
        geometry = new T.BoxGeometry(1,1,1,w,h,d);
      } else {
        geometry = child.geometry.clone();
      }
      geometry.applyMatrix4(child.matrixWorld);
      shadeFaces(child,geometry,solids);
      if (!batches.has(child.material)) batches.set(child.material,[]);
      batches.get(child.material).push(geometry.index ? geometry.toNonIndexed() : geometry);
    });
    const result = new T.Group();
    for (const [mat, list] of batches) {
      mesh(result,T.mergeGeometries(list),bakedMaterial(mat),0,0,0);
      for (const geo of list) geo.dispose();
    }
    return result;
  }

  function roomShell(left,right,depth) {
    const m = materials;
    const floor = new T.Group();
    box(floor,m.floor,left,-4,-2,right-left,4,depth+3);
    for (let x=right-60;x>left;x-=60) box(floor,m.seam,x,.01,0,.15,.02,depth);
    for (let z=60;z<depth;z+=60) box(floor,m.seam,left,.01,z,right-left,.02,.15);
    const back = new T.Group();
    box(back,m.paint,left,0,-4,right-left,262,4);
    box(back,m.stripe,left,0,0,right-left,7,1);
    box(back,m.trim,8,28,0,16,8,1.5,.45);
    for (const x of [10,13,18,21]) box(back,m.dark,x,31,1.52,.55,2,.15);
    const end = new T.Group();
    // 照片只显示窗户相对床头的位置，窗洞与侧墙高度按示意处理。
    box(end,m.paint,right,0,0,4,82,depth);
    box(end,m.paint,right,82,0,4,171,24);
    box(end,m.paint,right,82,depth-24,4,171,24);
    box(end,m.glass,right+1,82,24,1,171,depth-48);
    for (const z of [23,depth/2,depth-25]) box(end,m.dark,right-.4,82,z,3,171,2.5);
    for (const y of [82,199,250]) box(end,m.dark,right-.4,y,23,3,3,depth-46);
    box(end,m.pale,right-4,80.5,18,8,2,depth-36);
    for (let i=0;i<11;i++) {
      rod(end,m.curtain,[right-4-(i%2)*1.5,7,15+i*3.2],[right-4-(i%2)*1.5,274,15+i*3.2],2.05);
    }
    const enclosure = new T.Group();
    box(enclosure,m.paint,left,262,-4,right-left,116,4);
    box(enclosure,m.paint,left,0,depth,right-left,378,4);
    box(enclosure,m.paint,left-4,0,0,4,378,depth);
    box(enclosure,m.paint,right,253,0,4,125,depth);
    box(enclosure,m.paint,left,378,0,right-left,3,depth);
    box(enclosure,m.stripe,left,0,depth-1,right-left,7,1);
    box(enclosure,m.stripe,left,0,0,1,7,depth);
    const closed = bake(enclosure);
    closed.visible=false;
    closed.traverse(child => { child.castShadow=false; });
    return { floor:bake(floor), end:bake(end), back:bake(back), closed };
  }

  function createFurniture() {
    const {base,doors,bed} = makeStation();
    base.remove(doors,bed);
    const cabinetDoors = bake(doors);
    const platform = bake(bed);
    const unit = bake(base);
    const station = new T.Group();
    station.add(unit,platform,cabinetDoors);
    const stairs = bake(makeSteps());
    return {station,stairs,cabinetDoors,platform};
  }

  function itemMesh(item) {
    const g = new T.Group();
    const body = material(item.color,.58);
    const {w,d,h} = item;
    const x = -w/2, z = -d/2;
    if (item.kind === 'monitor') {
      const panel = h*.77;
      box(g,body,x,h-panel,z+d*.25,w,panel,d*.17,Math.min(1.3,d*.05));
      const screen = material(0x254750,.35);
      screen.emissive.setHex(0x0a2425);
      box(g,screen,x+w*.02,h-panel+panel*.05,z+d*.425,w*.96,panel*.9,d*.012);
      box(g,body,-w*.042,h*.04,z+d*.22,w*.084,h*.36,d*.25);
      box(g,body,-w*.23,0,z,w*.46,h*.04,d,.38);
    } else if (item.kind === 'rack') {
      const bar = Math.min(1.5,w/6,d/6,h/12);
      for (const dx of [x,-x-bar]) for (const dz of [z,-z-bar]) box(g,body,dx,0,dz,bar,h,bar);
      for (let i=0;i<4;i++) box(g,body,x,(h-bar)*i/3,z,w,bar,d);
    } else {
      box(g,body,x,0,z,w,h,d,Math.min(1.2,w*.08,h*.16,d*.08));
      if (item.kind === 'box') {
        box(g,materials.felt,-w*.12,h*.65,d*.5-.12,w*.24,h*.09,.12);
      }
    }
    const contact = mesh(g,new T.PlaneGeometry(w,d),plain,0,.06,0);
    contact.rotation.x=-Math.PI/2;
    contact.castShadow=false;
    const edges = new T.EdgesGeometry(new T.BoxGeometry(w,h,d));
    const edge = new T.LineSegments(edges,new T.LineBasicMaterial({color:0x1f795a}));
    edge.position.y = h/2;
    g.add(edge);
    g.userData = { id:item.id, edge };
    return g;
  }
  const shared = new Set([...Object.values(materials),plain]);
  function disposeGroup(root) {
    root.traverse(obj => {
      if (obj.geometry && obj.geometry !== unit) obj.geometry.dispose();
      if (obj.material && !shared.has(obj.material) && !obj.material.vertexColors) obj.material.dispose();
    });
    root.removeFromParent();
  }
  return {refs,surfaces,blocks,createFurniture,roomShell,itemMesh,disposeGroup};
})();
