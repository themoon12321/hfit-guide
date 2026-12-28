/* 坐标以厘米计，Y 向上，+X 向右，+Z 从背墙指向过道。 */
const DormModel = (() => {
  const T = THREE;
  const refs = {
    D01: ['书桌与层架', '桌面宽 115.5、深 53.4，层架下方主开口宽 72.1、高 54.2。'],
    D02: ['桌下柜体', '桌面离地 76，右侧柜门宽 40、高 59.8。竖向嵌入式拉手下方是锁芯。'],
    D03: ['桌下空间', '桌下净宽 73，前挡板下沿高 65.4，桌面下沿高 73.5。后方方管截面为 4 × 2，其上缘距桌面下沿约 7.7。'],
    D04: ['桌下墙面与支撑', '一个五孔电源插座和一个网线插口。安装位置按照片估算，网口能否使用以实际网络开通情况为准。'],
    D06: ['开放式书架原片', '最上层敞开，隔板前端有圆角。上面看得到床板和支撑方管。'],
    D07: ['桌下小柜', '上层入口高 24.4，内部高 32.5。柜内深 47.8。'],
    D09: ['桌后挡板', '后挡板距墙约 8.5，随摆位变化。'],
    D10: ['穿线孔', '开孔直径约 5.2，孔位按照片估算。'],
    B01: ['床板和挡板', '床面长 195、宽 90，九条纵向木板的单板宽度和板缝按照片估算。窗侧床头板高 36.7，靠墙短板约 60 × 30，过道侧护栏高约 35。楼梯端留空。'],
    B02: ['床上空间', '床面至顶约 194。四根伸缩立杆独立，伸出高度参考照片中的约 104。'],
    C01: ['衣柜外观', '衣柜外宽 80.3、高 167。四扇门采用白色包边，中缝处的折角拉手按照片估算。'],
    C02: ['衣柜上层', '内部宽 77.3、深 55.8、高 48.3。'],
    C03: ['衣柜下层', '内部宽 77.3、深 55.8、高 113。挂杆直径约 2。'],
    C04: ['衣柜顶部', '柜顶上方有横梁，梁下空间按照片推算。'],
    S01: ['楼梯柜', '踏步宽 60，底阶高约 41.5，其余约 32。'],
    S02: ['楼梯抽屉', '内盒宽 46.7、深 22，挡板高 10.7。试摆按挡板高度保守估算，抽屉行程为示意。'],
    P01: ['1 / 4 号位床侧', '这张照片中床侧宽 57、纵深 101。各寝室有差异。'],
    P02: ['2 / 3 号位床侧', '这张照片中床侧宽 22、纵深 101。各寝室有差异。']
  };

  const drawerTravel=22;
  const drawerZones={};
  for (let i=1;i<=3;i++) {
    drawerZones['drawer'+i]={
      name:'楼梯'+['下','中','上'][i-1]+'抽屉', view:'stairs', ref:'S02',
      x:-152.35, y:45.5+(i-1)*32, z:101.3-i*22.6-22, w:46.7, d:22, h:10.7, shared:'row'
    };
  }
  function surfaces({ side, aisle, left=-381, right=101+side }) {
    return {
      desk: { name: '桌面', x: -17.6, z: 10.1, y: 76, w: 115.5, d: 53.4, h: 103.5, view: 'desk', ref: 'D01' },
      bed: { name: '床板', x: -97.5, z: 5.5, y: 184, w: 195, d: 90, h: 194, view: 'bed', ref: 'B01' },
      upper: { name: '衣柜上层', x: -96.4, z: 9.5, y: 121.2, w: 77.3, d: 55.8, h: 48.3, view: 'closet', ref: 'C02' },
      lower: { name: '衣柜下层', x: -96.4, z: 9.5, y: 6.7, w: 77.3, d: 55.8, h: 113, view: 'closet', ref: 'C03' },
      smallUpper: { name:'桌下小柜上层', x:56.9, z:14.1, y:41, w:37, d:47.8, h:32.5, entryHeight:24.4, view:'under', ref:'D07' },
      smallLower: { name:'桌下小柜下层', x:56.9, z:14.1, y:6.7, w:37, d:47.8, h:32.8, view:'under', ref:'D07' },
      ...drawerZones,
      under: { name: '桌下地面', x: -17.6, z: 1, y: 0, w: 73, d: 62.5, h: 73.5, view: 'under', ref: 'D03' },
      side: { name: '床侧地面', x: 101, z: 0, y: 0, w: side, d: 101, h: 378, view: 'side', ref: side === 22 ? 'P02' : 'P01' },
      aisle: { name: '公共过道', x:left, z:101, y:0, w:right-left, d:aisle, h:378, view:'room', ref:null, shared:'room' }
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
    ['衣柜挂杆', -96.4, 111.5, 36.2, 77.3, 2, 2],
    ['小柜下铰链',91.4,12,53.9,2.5,5,8],
    ['小柜上铰链',91.4,53,53.9,2.5,5,8]
  ];

  // 预先按照片中每一块板的透视烘焙。贴图加载时使用相近的底色，慢网下也能先试摆。
  const pending=[];
  function grain(name, fallback) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = fallback;
    ctx.fillRect(0,0,1,1);
    const texture = new T.CanvasTexture(canvas);
    texture.name = name;
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.userData.mimeType='image/jpeg';
    const image=new Image();
    image.crossOrigin='anonymous';
    image.src='materials/'+name+'.webp';
    pending.push(image.decode().then(()=>{
      texture.dispose();
      texture.image=image;
      texture.needsUpdate=true;
    }));
    return texture;
  }

  function material(color, roughness = .74, metalness = 0) {
    return new T.MeshStandardMaterial({ color, roughness, metalness });
  }
  const wood = grain('veneer','#d8c6b2');
  const veneerHeight=1920; // 最后 128 像素为封边，见 scripts/dorm-materials.mjs。
  const planks = grain('bed','#c28c6d');
  const materials = {
    oak: new T.MeshStandardMaterial({ map: wood, roughness: .69 }),
    pale: new T.MeshStandardMaterial({ map: wood, color: 0xfffaf6, roughness: .72 }),
    band: new T.MeshStandardMaterial({map:wood,roughness:.65}),
    plank: new T.MeshStandardMaterial({ map: planks, roughness:.85 }),
    floor: material(0xbdbab6), trim: material(0xeeede5, .45, .15),
    frame: material(0xeeeae0, .45, .13), sage: material(0x818b84, .56),
    shell: material(0xfbf6ed, .42), recess: material(0xd8cfc0, .6),
    chrome: material(0xe0e5eb, .22, .64), grip: material(0xe9edf0, .36, .1),
    socket: material(0x8d999f, .48, .18),
    inset: material(0x56666a), stripe: material(0x525b60),
    stairTrim: material(0x949da1, .39, .42), stairGroove: material(0x838c90, .48, .38),
    metal: material(0xb1b9b8, .36, .48), dark: material(0x303c3d),
    light: material(0xeef1ea), felt: material(0x344a4e),
    diffuser:new T.MeshStandardMaterial({color:0xfff5d8,emissive:0xa28752,roughness:.68})
  };
  const ready=Promise.allSettled(pending);
  // 银色拉手在柜下也会接到窗户的反光。只给五金使用小尺寸环境贴图。
  function windowLight() {
    const env=document.createElement('canvas');
    env.width=256;
    env.height=128;
    const ctx=env.getContext('2d');
    const light=ctx.createLinearGradient(0,0,0,128);
    for (const [stop,color] of [[0,'#b0bcd0'],[.46,'#596876'],[.52,'#232b32'],[1,'#b8a894']]) {
      light.addColorStop(stop,color);
    }
    ctx.fillStyle=light;
    ctx.fillRect(0,0,256,128);
    ctx.fillStyle='#fff';
    for (const x of [32,50,145,162,184,201]) ctx.fillRect(x,29,14,40);
    const reflection=new T.CanvasTexture(env);
    reflection.mapping=303; // Three.js r170 EquirectangularReflectionMapping
    reflection.colorSpace=T.SRGBColorSpace;
    return reflection;
  }
  const reflection=windowLight();
  for (const mat of [materials.chrome,materials.grip,materials.metal]) {
    mat.envMap=reflection;
    mat.envMapIntensity=mat===materials.grip ? 1 : 1.36;
  }
  const unit = new T.BoxGeometry(1, 1, 1);
  const contactMap=document.createElement('canvas');
  contactMap.width=contactMap.height=96;
  const pen=contactMap.getContext('2d');
  pen.filter='blur(8px)';
  pen.fillStyle='#fff';
  pen.fillRect(16,16,64,64);
  const plain = new T.MeshBasicMaterial({map:new T.CanvasTexture(contactMap),color:0x241d16,transparent:true,opacity:.21,depthWrite:false});
  function mesh(group, geometry, mat, x, y, z) {
    const object = new T.Mesh(geometry, mat);
    object.position.set(x, y, z);
    group.add(object);
    return object;
  }
  function box(group, mat, x, y, z, w, h, d, radius = 0) {
    const geo = radius ? new T.RoundedBoxGeometry(w,h,d,radius<.25 ? 1 : 2,radius) : unit;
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

  // UV 随板件走。柜门、床头和九条床板使用各自的实拍区域，其他小板按厘米裁取不同位置。
  function mapBoard(child,geometry) {
    geometry.computeBoundingBox();
    const min=geometry.boundingBox.min;
    const size=geometry.boundingBox.getSize(new T.Vector3());
    const order=['x','y','z'].sort((a,b)=>size[b]-size[a]);
    const [along,across]=child.userData.axes || order;
    const slat=child.material===materials.plank;
    let tile=child.userData.tile;
    if (!tile) {
      const u=Math.min(1536,Math.round(size[along]*12)+16);
      const v=Math.min(896,Math.round(size[across]*12)+16);
      const phase=min.x*.137+min.y*.279+min.z*.367;
      tile=[(1536-u)*Math.abs(Math.sin(phase)),896+(896-v)*Math.abs(Math.cos(phase)),u,v];
    }
    const [x,y,w,h]=tile;
    const {position,uv}=geometry.attributes;
    const p=new T.Vector3();
    for (let i=0;i<position.count;i++) {
      p.fromBufferAttribute(position,i).sub(min).divide(size);
      const u=p[along],v=across==='y' ? 1-p[across] : p[across];
      uv.setXY(i,(x+9+(w-18)*u)/(slat ? 2048 : 1536),1-(y+9+(h-18)*v)/(slat ? 1152 : veneerHeight));
    }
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
    board.rotateX(-Math.PI/2);
    mesh(parent, board, materials.oak, 0, 73.5, 0);
    const rim = new T.RingGeometry(2.6,3.15,48);
    rim.rotateX(-Math.PI/2);
    mesh(parent,rim,materials.metal,-7,76.04,17);
  }

  function outline(points) {
    const shape=new T.Shape();
    shape.moveTo(...points[0]);
    for (const p of points.slice(1)) shape.lineTo(...p);
    shape.closePath();
    return shape;
  }
  function relief(parent,mat,shape,z,depth,bevel=0) {
    const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:!!bevel,bevelSegments:1,
      bevelSize:bevel,bevelThickness:bevel,curveSegments:4});
    return mesh(parent,geometry,mat,0,0,z);
  }

  // 门扇围绕外缘的铰链转动，合并材质时保留每扇门独立的旋转中心。
  function hinge(source,key,x,z,sign) {
    const pivot=bake(source);
    for (const child of pivot.children) child.position.set(-x,0,-z);
    pivot.position.set(x,0,z);
    pivot.name=key;
    pivot.userData={part:key,turn:sign*Math.PI*.496};
    return pivot;
  }

  function wallPorts() {
    const m=materials, face=new T.Group();
    for (const cx of [-4.33,4.33]) {
      box(face,m.shell,cx-4.28,-4.3,0,8.56,8.6,.94,.2);
      box(face,m.trim,cx-4.03,-4.05,.92,8.06,8.1,.19,.07);
    }
    // D04 左侧为五孔面板，右侧是有标签框、防尘盖和插槽的单口网络面板。
    for (const [dx,y,angle] of [[-.7,2.1,0],[.7,2.1,0],[0,-.32,0],[-.98,-1.94,.47],[.98,-1.94,-.47]]) {
      const slot=box(face,m.dark,-4.33+dx-.14,y-.48,1.105,.28,.96,.04,.014);
      slot.rotation.z=angle;
    }
    box(face,m.metal,2.25,1.58,1.1,4.16,.84,.06);
    box(face,m.shell,2.36,1.67,1.16,3.94,.66,.07);
    box(face,m.shell,3.13,-1.78,1.1,2.4,2.72,.34,.1);
    box(face,m.dark,3.55,-1.27,1.43,1.56,1.11,.04);
    box(face,m.dark,3.93,-1.52,1.43,.8,.28,.04);
    for(let i=0;i<8;i++) box(face,m.metal,3.7+i*.17,-.64,1.47,.07,.36,.04);
    const cover=box(face,m.shell,3.36,-.25,1.43,1.94,.97,.26,.08);
    cover.rotation.x=-.24;
    const plates=bake(face);
    plates.position.set(16,32,.04);
    plates.name='Power and Ethernet';
    plates.userData={part:'ports'};
    return plates;
  }

  // C01：从十字门缝向外画四扇门。面板切角嵌入白框，拉手沿中缝折回，与门框连成一体。
  function closetFronts() {
    const m=materials, w=40;
    const fronts=new T.Group();
    fronts.name='Closet fronts';
    for (const upper of [false,true]) for (const right of [false,true]) {
      const doors=new T.Group();
      const x=right ? -57.6 : -57.9;
      const y=upper ? 121.7 : 120.3;
      const h=upper ? 50.5 : 115.1;
      const shape=points=>outline(points.map(([u,v])=>[x+(right ? u : -u),y+(upper ? v : -v)]));
      box(doors,m.shell,right ? x : x-w,upper ? y-.54 : y-h,65.3,w,h+.54,1.46,.26);
      const panel=shape([[3.38,.15],[w-1.45,.15],[w-.48,1.12],[w-.48,h-1.42],
        [w-1.42,h-.48],[1.42,h-.48],[.48,h-1.42],[.48,20.42],[2.42,18.48],[2.42,1.11]]);
      const inlay=relief(doors,right ? m.oak : m.sage,panel,66.76,.11,.03);
      if (right) {
        inlay.userData.axes='yx';
        inlay.userData.tile=upper ? [0,448,640,448] : [0,0,1536,448];
      }
      // 浅槽、靠门缝的底板和向前突起的斜切握边。四段把手在横缝处各自断开。
      relief(doors,m.recess,shape([[.09,-.35],[2.1,-.35],[2.1,18.12],[.09,20.13]]),66.77,.04);
      relief(doors,m.shell,shape([[1.95,-.38],[2.39,-.38],[2.39,18.39],[.1,20.68],
        [.1,20],[1.95,18.15]]),66.8,1.86,.05);
      relief(doors,m.shell,shape([[1.53,-.36],[2.39,-.36],[2.39,18.39],[.1,20.68],
        [.1,19.47],[1.53,18.04]]),68.67,.23,.06);
      const edge=right ? x+w : x-w;
      const key=(upper ? 'upper' : 'lower')+(right ? 'R' : 'L');
      const leaf=hinge(doors,key,edge,66.9,right ? 1 : -1);
      fronts.add(leaf);
    }
    return fronts;
  }

  // D02、S01：在门/屉面开槽，同一组嵌入式银色拉手分别竖装、横装。
  function recessedFront(parent,mat,x,y,z,w,h,cx,cy,vertical=false) {
    const m=materials;
    const face=outline([[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
    const width=vertical ? 4.3 : 10.6, height=vertical ? 11 : 4;
    const l=cx-width/2,r=cx+width/2,b=cy-height/2,t=cy+height/2;
    face.holes.push(outline([[l,b],[l,t],[r,t],[r,b]]));
    const thickness=vertical ? 1.6 : 1.1;
    relief(parent,mat,face,z-thickness,thickness-.06,.06);
    box(parent,m.inset,l,b,z-thickness+.04,width,height,.12);
    const grip=group(parent);
    grip.position.set(cx,cy,z);
    if (vertical) grip.rotation.z=Math.PI/2;
    const length=vertical ? height : width, half=(vertical ? width : height)/2;
    box(grip,m.metal,-length/2,-half+.12,-thickness+.2,length,2*half-.24,.16);
    for (const side of [-1,1]) {
      box(grip,m.chrome,side*length/2-.35,-half-.12,-thickness+.14,.7,2*half+.24,thickness+.34,.31);
      box(grip,m.chrome,-length/2,side*half-.12,-thickness+.22,length,.24,thickness,.1);
    }
    box(grip,m.grip,-length/2+.3,half-1.54,-.18,length-.6,1.54,.58,.26);
    box(grip,m.inset,-length/2+.35,half-1.66,-thickness+.38,length-.7,.62,.1);
  }

  function bedDeck(bed) {
    const m=materials;
    // D05、D06、C04 能看到床底方管、挂片和木横档。数量和间距按可见部分推算。
    for (const z of [2.5,95.5]) box(bed,m.frame,-98,175.5,z,196,8.5,3,.32);
    for (let i=0;i<7;i++) {
      const x=-96.65+i*31.8;
      box(bed,m.frame,x,179.5,5.5,2.5,2.5,90,.18);
      for (const z of [5.45,94.35]) {
        box(bed,m.trim,x-.53,178.95,z,3.56,3.06,1.2,.1);
        rod(bed,m.metal,[x+1.25,178.81,z+.6],[x+1.25,178.95,z+.6],.28);
      }
    }
    for (const x of [-85,8,85]) box(bed,m.plank,x,179.6,5.8,3,2.4,89.4,.09).userData.tile=[230,272,960,65];

    // B01：床面 195 × 90。板缝中心和缝宽取自照片比例，不把它们当作独立实测值。
    const seams=[0,10.15,18.95,29.6,40.2,50.9,61.35,71.75,80.55,90];
    const gaps=[0,.24,.32,.59,.74,.56,.43,.23,.18,0];
    for (let i=0;i<9;i++) {
      const back=5.5+seams[i]+gaps[i]/2;
      const front=5.5+seams[i+1]-gaps[i+1]/2;
      // 楼梯侧、靠墙那块板有切角。实缝可以透视到下面的方管。
      const corner=i===0 ? [[-97.43,-back-2.15],[-95.35,-back-.07]] : [[-97.43,-back-.07]];
      const section=outline([...corner,[97.43,-back-.07],
        [97.43,-front+.07],[-97.43,-front+.07]]);
      const board=new T.ExtrudeGeometry(section,{depth:1.86,bevelSize:.07,bevelThickness:.07,bevelSegments:1});
      board.rotateX(-Math.PI/2);
      const piece=mesh(bed,board,m.plank,0,182.07,0);
      piece.userData.tile=[0,i*128,2048,128];
    }
  }

  function bedSurround(bed) {
    const m=materials;
    // 窗边床头：横向木纹嵌在浅色边框内。靠墙的短板止于床头附近。
    const head=box(bed,m.oak,97.6,184.45,5.5,1.5,34.05,90,.14);
    head.userData.tile=[640,448,896,448];
    box(bed,m.frame,97.5,218.5,4.5,2.35,2.2,92,.22);
    box(bed,m.frame,97.5,183.5,4.5,2.35,1,92,.12);
    box(bed,m.oak,37.5,184,3.9,60,30,1.6,.2);

    // 过道侧两块木质下挡板，上半部留空。中间为带圆形压纹和透孔的连接板。
    const face=96.8;
    box(bed,m.frame,-98,216.95,face-1,196,2.05,2,.33);
    box(bed,m.frame,-98,201.3,face-1,196,1.9,2,.2);
    for (const x of [-56,56]) box(bed,m.frame,x-1,203.2,face-.98,2,13.75,1.96,.18);
    for (const x of [-97.5,12]) {
      box(bed,m.oak,x,184,face-.61,85.5,17.3,1.22,.14);
      for (const dx of [7,78.5]) for (const y of [184,199.55]) {
        box(bed,m.trim,x+dx-.82,y,face-.85,1.64,1.75,.29,.1);
        rod(bed,m.metal,[x+dx,y+.82,face-.97],[x+dx,y+.82,face-.84],.32);
      }
    }
    const center=outline([[-12,184],[12,184],[12,217],[-12,217]]);
    for (const x of [-3.3,3.3]) center.holes.push(outline([[x-.4,188],[x-.4,192],[x+.4,192],[x+.4,188]]));
    relief(bed,m.frame,center,face-.93,1.86,.09);
    for (const dz of [-1.01,1.01]) mesh(bed,new T.TorusGeometry(6.6,.24,8,48),m.frame,0,207.3,face+dz);

    // 楼梯端不设挡板。B01 近景仅在靠过道的角落有一道弯折扶手。
    box(bed,m.frame,-100.7,177,5,3.2,7,91,.3);
    const rail=new T.Shape();
    rail.moveTo(0,184);
    rail.lineTo(0,211);
    rail.quadraticCurveTo(0,219,8,219);
    rail.lineTo(30,219);
    rail.lineTo(30,217);
    rail.lineTo(8,217);
    rail.quadraticCurveTo(2,217,2,211);
    rail.lineTo(2,184);
    rail.closePath();
    const bend=new T.ExtrudeGeometry(rail,{depth:1.8,bevelSize:.07,bevelThickness:.07,bevelSegments:1});
    bend.rotateY(-Math.PI/2);
    mesh(bed,bend,m.frame,-98.1,0,67);
    box(bed,m.frame,-99.9,184,83,1.8,33,1.8,.22);
  }

  function loftFrame(base, bed) {
    const m = materials;
    // 主立柱用圆角矩形占位，待补拍后再校准异形截面和伸缩套筒。
    for (const x of [-99.1,99.1]) {
      for (const z of [3,98]) {
        box(base,m.frame,x-1.6,0,z-2.1,3.2,180,4.2,.8);
        box(base,m.inset,x-1.75,0,z-2.25,3.5,1.1,4.5,.35);
        box(bed,m.frame,x-1.6,180,z-2.1,3.2,41,4.2,.8);
        box(bed,m.socket,x-1.89,220,z-2.39,3.78,2.45,4.78,.56);
        rod(bed,m.socket,[x,222.4,z],[x,223.36,z],1.64);
        rod(bed,m.socket,[x,223.35,z],[x,226.6,z],1.22);
        rod(bed,m.frame,[x,226.6,z],[x,325,z],.8);
        rod(bed,m.trim,[x,325,z],[x,325.6,z],.95);
      }
    }
    bedDeck(bed);
    bedSurround(bed);
  }

  function makeStation() {
    const base = new T.Group();
    const bed = new T.Group();
    const m = materials;
    // 左侧衣柜。让门板和柜内搁板分别遵循 C01、C02、C03 的量值。
    const cabinet = group(base);
    for (const x of [-97.9,-19.1]) box(cabinet,m.oak,x,5.2,8,1.5,165.8,57.3);
    box(cabinet,m.pale,-96.4,5.2,8,77.3,165.8,1.5).userData.axes='xy';
    for (const y of [5.2,119.7,169.5]) box(cabinet,m.oak,-96.4,y,9.5,77.3,1.5,55.8);
    cabinetFeet(cabinet,-92,-23.5,10,55);
    for (const x of [-96.4,-19.1]) for (const y of [14,63,109,129,161]) {
      box(cabinet,m.metal,x===-96.4 ? x : x-.67,y-1.6,60,.67,3.2,5.25,.1);
    }
    // D01 – D03 桌面、桌下柜和书架。
    desktop(base);
    for (const x of [55.4,93.9]) box(base,m.oak,x,5.2,10,1.5,68.3,51.9);
    box(base,m.pale,56.9,5.2,12.6,37,68.3,1.5).userData.axes='xy';
    for (const y of [5.2,39.5]) box(base,m.oak,56.9,y,14.1,37,1.5,47.8).userData.axes='xz';
    const small=new T.Group();
    recessedFront(small,m.sage,55.4,5.2,63.5,40,59.8,60.6,49.7,true);
    rod(small,m.dark,[60.6,35.7,63.5],[60.6,35.7,64.1],1.28);
    rod(small,m.chrome,[60.6,35.7,64.1],[60.6,35.7,64.48],.96);
    box(small,m.dark,60.49,35.15,64.48,.22,1.1,.04);
    cabinetFeet(base,60.6,90,12,53);
    // D04 里能看到支撑横梁位于桌板后方，桌后到墙留出走线缝。
    for (const x of [-100.1,98.1]) box(base,m.frame,x,61.8,4,2,4,92);
    for (const [label,x,y,z,w,h,d] of blocks) {
      if (label === '衣柜挂杆') rod(cabinet,m.metal,[x,y+1,z+1],[x+w,y+1,z+1],1);
      else if (label.endsWith('铰链')) {
        box(base,m.chrome,x+w-.5,y,z,.5,h,d,.12);
        box(base,m.metal,x,y+1,z+3,w,2.5,d-3,.15);
        box(small,m.chrome,x-3,y,61.51,4,h,.39,.1);
      }
      else if (label === '书架竖板' || label === '书架右侧板') shelfSide(base,x,y,z,w,h,d);
      else {
        const part=box(base,label === '桌下横梁' ? m.frame : m.oak,x,y,z,w,h,d);
        // D02、D06 的前挡板是竖纹，后挡板是横纹。
        if (label==='桌下前挡板' || label==='层架前挡板') part.userData.axes='yx';
      }
    }
    loftFrame(base,bed);
    return {base,small,bed};
  }

  function makeSteps() {
    const stairs = new T.Group();
    const drawers = new T.Group();
    const m = materials;
    let y = 0;
    const edge = -99;
    for (let i=0;i<4;i++) {
      const h = i ? 32 : 41.5;
      const d = 101.3 - i*22.6;
      box(stairs,m.oak,edge-60,y+h-1.6,0,60,1.6,d-2.7).userData.axes='xz';
      if (i===0) {
        box(stairs,m.sage,edge-59.8,y+.4,d,59.6,h-2,1.1,.35);
      } else {
        const key='drawer'+i, zone=drawerZones[key];
        const tray=new T.Group();
        recessedFront(tray,i%2 ? m.pale : m.sage,edge-59.8,y+.4,d+1.1,59.6,h-2,edge-30,y+h*.48);
        // S02 的 46.7 × 22 为内净尺寸，底、背及两侧与抽面一起移动。
        box(tray,m.pale,zone.x-1.5,zone.y-1.5,zone.z-1.5,49.7,1.5,23.5);
        box(tray,m.oak,zone.x,zone.y,zone.z-1.5,zone.w,10.7,1.5);
        for (const x of [zone.x-1.5,zone.x+zone.w]) {
          box(tray,m.oak,x,zone.y,zone.z-1.5,1.5,zone.h,23.5);
          box(tray,m.metal,x+.75+(x<zone.x ? -1.3 : 1.3)-.55,zone.y+1,zone.z-1.5,1.1,2.5,23);
        }
        for (const x of [edge-59.9,edge-4]) box(stairs,m.oak,x,y,0,3.9,h-1.6,d-.15);
        box(stairs,m.oak,edge-56,y,1,52,h-1.6,1.5);
        const drawer=bake(tray);
        drawer.name=key;
        drawer.userData={part:key,travel:drawerTravel};
        drawers.add(drawer);
      }
      box(stairs,m.stairTrim,edge-60,y+h-1.6,d-2.7,60,1.6,4.15,.15);
      box(stairs,m.metal,edge-60,y+h-1.44,d+1.45,60,.24,.07);
      for (const offset of [-2.1,-1.35,-.6,.15,.9]) box(stairs,m.stairGroove,edge-60,y+h,d+offset,60,.05,.14);
      y+=h;
    }
    // 两侧挡板止于床面以下，床位本身已有楼梯侧立柱。
    for (const x of [-161,-99]) box(stairs,m.oak,x-1,0,1,2,177,97);
    const result=bake(stairs);
    result.add(drawers);
    result.name='Stair storage';
    return result;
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
    const {position,normal} = geometry.attributes;
    const color = new Float32Array(position.count*3);
    const vertex = new T.Vector3();
    const direction = new T.Vector3();
    const veneer=child.material.map===wood;
    if (veneer || child.material.map===planks) mapBoard(child,geometry);
    // 浅色饰面会反射邻板的光。将暗部限制在接缝附近，保留板面本身的明度。
    const falloff=veneer ? 2.1 : 4;
    const strength=child.geometry!==unit ? .18 : veneer ? .24 : .73;
    for (let i=0; i<position.count; i++) {
      vertex.fromBufferAttribute(position,i);
      direction.fromBufferAttribute(normal,i);
      vertex.addScaledVector(direction,.12);
      let occlusion=0;
      for (const {owner,bounds} of solids) {
        if (owner===child || owner.material===materials.plaster) continue;
        const dx=Math.max(bounds.min.x-vertex.x,0,vertex.x-bounds.max.x);
        const dy=Math.max(bounds.min.y-vertex.y,0,vertex.y-bounds.max.y);
        const dz=Math.max(bounds.min.z-vertex.z,0,vertex.z-bounds.max.z);
        const dist=dx*dx+dy*dy+dz*dz;
        if (dist<144) occlusion=Math.max(occlusion,.42*Math.exp(-Math.sqrt(dist)/falloff));
      }
      // 低细分的倒角件不在大三角形上插值强遮蔽，否则会留下斜向色块。
      let value=1-occlusion*strength;
      if (child.material===materials.plaster) {
        value*=1-.23*Math.exp(-Math.max(vertex.y,0)/65)-.1*Math.exp(-Math.abs(378-vertex.y)/16);
      }
      if (child.material===materials.curtainBlue) {
        const fold=geometry.attributes.position.getZ(i)-child.position.z;
        value*=.70+.29*fold/2.75;
      }
      color.set([value,value,value],i*3);
    }
    geometry.setAttribute('color',new T.BufferAttribute(color,3));
  }

  // 封边从 C03 单独沿长边取样，跨板厚也有纹理，避免把板面最后一行拉伸成黑线。
  function separateBand(mat,geometry,append) {
    const size=geometry.boundingBox.getSize(new T.Vector3());
    const thin=['x','y','z'].sort((a,b)=>size[a]-size[b])[0];
    if (size[thin]<.6 || size[thin]>3) return false;
    const {normal,color,position,uv}=geometry.attributes;
    const axis='xyz'.indexOf(thin);
    const min=geometry.boundingBox.min;
    const strip=1805+Math.abs(Math.sin(min.x*.31+min.y*.13+min.z*.27))*55;
    const p=new T.Vector3();
    const along=(axis+1)%3, across=(axis+2)%3;
    const density=Math.min(10,1500/(size.getComponent(along)+size.getComponent(across)));
    const panels=[],edges=[];
    for (let i=0;i<normal.count;i+=3) {
      const tilt=Math.abs(normal.array[3*i+axis])+Math.abs(normal.array[3*i+3+axis])+Math.abs(normal.array[3*i+6+axis]);
      if (tilt<1.5) {
        edges.push(i,i+1,i+2);
        for(let k=i;k<i+3;k++) {
          const v=.84+.16*color.getX(k);
          color.setXYZ(k,v,v,v);
          p.fromBufferAttribute(position,k).sub(min);
          uv.setXY(k,(16+(p.getComponent(along)+p.getComponent(across))*density)/1536,
            1-(strip+p.getComponent(axis)*15)/veneerHeight);
        }
      } else panels.push(i,i+1,i+2);
    }
    if (!edges.length || !panels.length) return false;
    for (const [part,indices] of [[mat,panels],[materials.band,edges]]) {
      geometry.setIndex(indices);
      append(part,geometry.toNonIndexed());
    }
    geometry.dispose();
    return true;
  }
  function bake(root) {
    const batches = new Map();
    function append(mat,g) {
      if (!batches.has(mat)) batches.set(mat,[]);
      batches.get(mat).push(g);
    }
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
        // 8 cm 高的挡板原本只有上下两排顶点，接缝的暗色会被线性插值到整块板上。
        const [w,h,d] = child.scale.toArray().map(length =>
          child.material.map===wood && length>3 && length<25 ? 4 : Math.min(28,Math.ceil(length/8)));
        geometry = new T.BoxGeometry(1,1,1,w,h,d);
      } else {
        geometry = child.geometry.clone();
      }
      geometry.applyMatrix4(child.matrixWorld);
      shadeFaces(child,geometry,solids);
      const mat=child.material;
      const faces=geometry.index ? geometry.toNonIndexed() : geometry;
      if (mat===materials.oak || mat===materials.pale) {
        faces.computeBoundingBox();
        if (separateBand(mat,faces,append)) return;
      }
      append(mat,faces);
    });
    const result = new T.Group();
    for (const [mat, list] of batches) {
      mesh(result,T.mergeGeometries(list),bakedMaterial(mat),0,0,0);
      for (const geo of list) geo.dispose();
    }
    return result;
  }

  const roomShell=DormInterior.create({T,m:materials,material,box,rod,mesh,bake,hinge});

  function createFurniture() {
    const {base,small,bed} = makeStation();
    const cabinetDoors = closetFronts();
    const platform = bake(bed);
    platform.name='Bed and rails';
    const unit = bake(base);
    unit.name='Desk and wardrobe';
    const station = new T.Group();
    station.name='Loft unit';
    station.add(unit,platform,cabinetDoors,hinge(small,'small',95.4,63.5,1),wallPorts());
    const stairs = makeSteps();
    return {station,stairs,cabinetDoors,platform};
  }

  // 实拍床位保留 B01 的顺序，推演床位调换板条纹理、翻转柜门木纹，避免四套相同的木节。
  function createNeighbors({station,stairs,cabinetDoors}) {
    const neighbors=new T.Group();
    for (let i=1;i<=3;i++) {
      const other=station.clone();
      const doors=other.children[station.children.indexOf(cabinetDoors)];
      other.position.x=i===2 ? 0 : -258;
      other.scale.set(i===2 ? 1 : -1,1,i===1 ? 1 : -1);
      other.traverse(part=>{
        if (!part.isMesh) return;
        const isSlat=part.material.map===planks;
        if (!isSlat && !(part.parent.parent===doors && part.material.map===wood)) return;
        part.geometry=part.geometry.clone();
        const uv=part.geometry.attributes.uv;
        for (let j=0;j<uv.count;j++) {
          let u=uv.getX(j),v=uv.getY(j);
          if (isSlat) {
            const strip=9*(1-v),row=Math.floor(strip);
            if ((i+row)%2) u=1-u;
            v=1-((row+2*i)%9+(strip-row))/9;
          } else {
            const lower=v>1-448/veneerHeight;
            if (i!==2) u=(lower ? 1 : 640/1536)-u;
            if (i!==1) v=2-(lower ? 448 : 1344)/veneerHeight-v;
          }
          uv.setXY(j,u,v);
        }
      });
      neighbors.add(other);
    }
    const opposite=stairs.clone();
    opposite.scale.z=-1;
    neighbors.add(opposite);
    return neighbors;
  }

  function itemMesh(item) {
    const g = new T.Group();
    const body = material(item.color,.58);
    const {w,d,h} = item;
    const x = -w/2, z = -d/2;
    if (item.kind==='lamp') {
      // 台灯以底座外廓为占地范围，灯罩、支臂和转轴保持在用户指定的包围盒内。
      const disc=(mat,y,top,bottom,height,z=0)=>{
        const part=mesh(g,new T.CylinderGeometry(top,bottom,1,36),mat,0,y,z);
        part.scale.set(w/2,height,d/2);
      };
      const r=Math.min(w,d,h)*.047;
      disc(materials.felt,h*.012,.91,.87,h*.024);
      disc(body,h*.042,.91,1,h*.054);
      disc(materials.light,h*.073,.89,.91,h*.012);
      const elbow=[0,h*.69,-d*.31],neck=[0,h*.90,d*.015];
      rod(g,body,[0,h*.068,-d*.31],elbow,r);
      rod(g,body,elbow,neck,r*.92);
      rod(g,materials.chrome,[-r*1.55,elbow[1],elbow[2]],[r*1.55,elbow[1],elbow[2]],r*1.6);
      disc(body,h*.955,.35,.78,h*.09,d*.09);
      disc(body,h*.897,.78,.78,h*.026,d*.09);
      disc(materials.diffuser,h*.878,.7,.69,h*.012,d*.09);
      disc(materials.metal,h*.086,.09,.09,h*.017,d*.25);
    } else if (item.kind === 'monitor') {
      const panel = h*.77;
      box(g,body,x,h-panel,z+d*.25,w,panel,d*.17,Math.min(1.3,d*.05));
      const screen = material(0x254750,.35);
      screen.emissive.setHex(0x0a2425);
      box(g,screen,x+w*.02,h-panel+panel*.05,z+d*.425,w*.96,panel*.9,d*.012);
      box(g,body,-w*.042,h*.04,z+d*.12,w*.084,h*.36,d*.18);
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
    const contact = mesh(g,new T.PlaneGeometry(w*1.33,d*1.36),plain,0,.06,0);
    contact.rotation.x=-Math.PI/2;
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
  return {refs,surfaces,blocks,drawerTravel,createFurniture,createNeighbors,roomShell,itemMesh,disposeGroup,ready};
})();
