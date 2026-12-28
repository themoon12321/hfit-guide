(() => {
  'use strict';
  const T = THREE;
  const model = DormModel;
  const layout = DormLayout;
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const photo = params.get('photo');
  if (params.get('from') === 'layouts') {
    $('back').href='../../layouts/';
    $('back').setAttribute('aria-label','返回宿舍布置');
  } else if (Object.hasOwn(model.refs,photo)) {
    $('back').href='../#'+photo;
    $('back').setAttribute('aria-label','返回尺寸图集');
  }
  const pages=createRoomPages();
  const canvas = $('scene');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) {
    $('problem').hidden = false;
    document.querySelectorAll('main button, #places button, #settings, #guide, #selectOnMap').forEach(button=>button.disabled=true);
    pages.start();
    return;
  }
  const renderer = new T.WebGLRenderer({canvas, context:gl, antialias:true, alpha:true});
  renderer.localClippingEnabled=true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 1, 5500);
  const rulers = createRulers($('rulers'), camera);
  const controls = new T.OrbitControls(camera,canvas);
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const motionAllowed=()=>!reduceMotion.matches && typeof Element.prototype.animate==='function';
  // 这些拖动区域由 Pointer Events 接管。避免触屏把快速滑动识别为惯性滚动，吞掉下一次点击。
  for (const el of [canvas,$('partPins'),$('bedPins'),$('storagePins'),$('sheetGrip')]) {
    el.addEventListener('touchstart',e=>{if (e.cancelable) e.preventDefault();},{passive:false});
  }
  const {LEFT:rotateMouse, RIGHT:panMouse} = controls.mouseButtons;
  // 右键交还给浏览器手势。按下滚轮平移，转动滚轮仍然缩放。
  controls.mouseButtons.RIGHT = null;
  canvas.addEventListener('contextmenu',event=>event.stopPropagation(),true);
  const rotateTouch = controls.touches.ONE;
  controls.zoomToCursor = true;
  controls.enableDamping = false;
  controls.dampingFactor=.24;
  controls.minDistance = 12;
  controls.maxDistance = 2300;
  controls.maxPolarAngle = Math.PI * .495;
  controls.minPolarAngle = .035;
  controls.screenSpacePanning = true;
  lightDorm(scene);

  const storageKey = 'hfit-dorm-studio-v2';
  const presets = [
    { kind:'custom', name:'自定义', w:30, d:20, h:15, color:'#cc875c', surface:'desk' },
    { kind:'monitor', name:'显示器', w:60.5, d:20, h:45, color:'#303b41', surface:'desk' },
    { kind:'lamp', name:'台灯', w:14, d:15, h:34, color:'#79978c', surface:'desk' },
    { kind:'box', name:'收纳箱', w:38, d:27, h:24, color:'#bf8255', surface:'upper' },
    { kind:'mat', name:'床垫', w:190, d:85, h:6, color:'#83a9b1', surface:'bed' },
    { kind:'rack', name:'置物架', w:50, d:38, h:150, color:'#566e68', surface:'side' }
  ];
  const fields = [['w','宽'],['d','深'],['h','高']];
  const firstBed=photo==='P01' ? 'rightDoor' : 'leftWindow';
  const surfaces = model.surfaces(layout.frame(layout.defaults(),firstBed));
  const defaults = {
    config:layout.defaults(), bed:firstBed, next:2,
    items:[{...presets[1],id:1,x:6,z:17,turned:false,bed:firstBed}], selected:1
  };
  const inRange = (n,min,max) => Number.isFinite(n) && n >= min && n <= max;
  const round = x => Math.round(x*10)/10;
  function loadState() {
    try {
      let saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved) {
        // 原单床位记录只迁移一次，保留旧键，供用户回退。
        saved=JSON.parse(localStorage.getItem('hfit-dorm-studio-v1'));
        if (!saved) return defaults;
        const {side,aisle}=saved.config;
        saved.bed=side===22 ? 'leftWindow' : 'rightDoor';
        saved.config=layout.defaults();
        saved.config.aisle=aisle;
        saved.config.sides[saved.bed]=side;
        for (const item of saved.items) item.bed=saved.bed;
      }
      if (!layout.valid(saved.bed) || !layout.beds.every(b=>inRange(saved.config.sides[b.key],1,250)) || !inRange(saved.config.aisle,40,500) ||
          !Array.isArray(saved.items) || !Number.isSafeInteger(saved.next)) return defaults;
      const ids = new Set();
      for (const item of saved.items) {
        if (!layout.valid(item.bed) || !Object.hasOwn(surfaces,item.surface) || !Number.isSafeInteger(item.id) ||
            ids.has(item.id) || item.id >= saved.next || typeof item.name !== 'string' ||
            !Number.isFinite(item.x) || !Number.isFinite(item.z) ||
            !fields.every(([key]) => inRange(item[key],.1,500)) ||
            !presets.some(p => p.kind === item.kind && p.color === item.color)) return defaults;
        ids.add(item.id);
      }
      return saved;
    } catch {
      return defaults;
    }
  }
  let state = loadState();
  const requestedBed=layout.beds.find(b=>b.number===Number(params.get('bed')));
  if (requestedBed) state.bed=requestedBed.key;
  else if (photo==='P01' || photo==='P02') {
    const width=photo==='P01' ? 57 : 22;
    if (state.config.sides[state.bed]!==width) state.bed=layout.beds.find(b=>state.config.sides[b.key]===width)?.key || state.bed;
  }
  const currentItems=()=>state.items.filter(item=>layout.belongs(item,state.bed));
  const defaultItem=()=>currentItems().find(i=>i.bed===state.bed && !surfaces[i.surface].shared) || currentItems()[0];
  if (!currentItems().some(i=>i.id===state.selected)) state.selected=defaultItem()?.id ?? null;
  let zones, seatZones, frame, dimensions;
  function refreshLayout() {
    frame=layout.frame(state.config,state.bed);
    seatZones=Object.fromEntries(layout.beds.map(b=>[b.key,model.surfaces(layout.frame(state.config,b.key))]));
    zones=seatZones[state.bed];
    dimensions=DormDimensions.measurements(frame);
  }
  refreshLayout();
  let currentView = 'station';
  let panMode = false;
  let measuring = false;
  let allDimensions = false;
  let overviewView = 'station';
  let chosen = null;
  const touchDevice = matchMedia('(pointer: coarse)');
  $('exportLayout').hidden=false;
  $('exportLayout').onclick=()=>{
    const items=state.items.map(item=>({...item,worldBounds:worldBounds(item),conflicts:checkItem(item)}));
    const data=layout.describe(state.config,state.bed,items);
    const file=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    const target=document.createElement('a');
    target.href=URL.createObjectURL(file);
    target.download='hfit-layout.json';
    document.body.append(target);
    target.click();
    target.remove();
    setTimeout(()=>URL.revokeObjectURL(target.href),60000);
  };
  const history = [];
  let tour,planTimer;
  function save() {
    try {
      localStorage.setItem(storageKey,JSON.stringify(state));
      $('saved').textContent = '布局保存在当前浏览器';
    } catch {
      $('saved').textContent = '浏览器无法保存，本次仍可试摆';
    }
  }
  function remember(previous = JSON.stringify(state)) {
    $('planResult').hidden=true;
    history.push(previous);
    if (history.length > 40) history.shift();
    $('undo').disabled = false;
  }
  const selected = () => state.items.find(item => item.id === state.selected);
  const inCloset = item => item?.surface==='upper' || item?.surface==='lower';
  const zoneOf=item=>seatZones[item.bed][item.surface];
  const eyes=createPerspective(adjustEyeHeight);
  const inRoom=(name=currentView)=>eyes.inAisle(name) || eyes.atDesk(name);
  const fullRoom=()=>currentView==='room' || inRoom();
  const pose=(key=state.bed,surface='',whole=fullRoom())=>layout.pose(key,state.config,whole,surface);
  const handed=()=>pose(state.bed,'',false).sx;
  const lastDrawer={};
  let fromFoot = photo==='B01';
  const widthOf = item => item.turned ? item.d : item.w;
  const depthOf = item => item.turned ? item.w : item.d;

  // 物品位置始终保存在当地板面坐标中。碰撞和导出用全屋坐标，渲染另计抽屉行程。
  function bounds(item) {
    const zone = zoneOf(item);
    return { x:zone.x+item.x, y:zone.y, z:zone.z+item.z, w:widthOf(item), d:depthOf(item), h:item.h };
  }
  function worldBounds(item) {
    return layout.transform(bounds(item),pose(item.bed,item.surface,true));
  }
  function itemPose(item) {
    const p=pose(fullRoom() ? item.bed : state.bed,item.surface);
    return {...p,z:p.z+p.sz*furniture.slide(item.bed,item.surface)};
  }
  function overlap(a,b) {
    return a.x < b.x+b.w-.001 && b.x < a.x+a.w-.001 &&
      a.y < b.y+b.h-.001 && b.y < a.y+a.h-.001 &&
      a.z < b.z+b.d-.001 && b.z < a.z+a.d-.001;
  }
  function checkItem(item,others=state.items) {
    const zone = zoneOf(item);
    const size = bounds(item);
    const errors = [];
    for (const [label,limit,used] of [['宽度',zone.w,size.w],['深度',zone.d,size.d],['高度',zone.h,size.h]]) {
      if (used > limit+.001) errors.push(label+'多出 '+round(used-limit)+' cm');
    }
    if (zone.entryHeight && size.h>zone.entryHeight+.001 && size.h<=zone.h)
      errors.push('高于 '+zone.entryHeight+' cm 的入口，需核对能否倾斜放入');
    if (item.x < -.001 || item.z < -.001 || item.x+size.w > zone.w+.001 || item.z+size.d > zone.d+.001) {
      if (!errors.length) errors.push('底面越过边缘');
    }
    if (!zone.shared) for (const [name,x,y,z,w,h,d] of model.blocks) {
      if (overlap(size,{x,y,z,w,h,d})) errors.push('碰到'+name);
    }
    const world=worldBounds(item);
    if (DormInterior.entryRisk(frame,world)) errors.push('可能挡住入户门开启（估算）');
    for (const other of others) {
      if (item.id !== other.id && overlap(world,worldBounds(other))) errors.push('与「'+other.name+'」重叠');
    }
    return [...new Set(errors)];
  }
  function initialPosition(item) {
    const zone = zoneOf(item);
    const maxX = Math.max(0,zone.w-widthOf(item));
    const maxZ = Math.max(0,zone.d-depthOf(item));
    item.x = round(maxX/2);
    item.z = round(maxZ/2);
    if (!checkItem(item).length) return;
    // 同时尝试贴边、相邻物品边缘和书架前沿，保留无法放下的物品供调整。
    const xs = [0,maxX], zs = [maxZ,0];
    for (const other of state.items) {
      if (other.surface === item.surface && layout.belongs(other,item.bed) && other.id !== item.id) {
        xs.push(other.x+widthOf(other),other.x-widthOf(item));
        zs.push(other.z+depthOf(other),other.z-depthOf(item));
      }
    }
    if (item.surface === 'desk') {
      xs.push((72.1-widthOf(item))/2,73.6);
      zs.push(1.5,22.4);
    }
    for (const z of zs) for (const x of xs) {
      if (!inRange(x,0,maxX) || !inRange(z,0,maxZ)) continue;
      const candidate = {...item,x:round(x),z:round(z)};
      if (!checkItem(candidate).length) {
        item.x=candidate.x;
        item.z=candidate.z;
        return;
      }
    }
  }
  function keepOnSurface(item) {
    const zone=zoneOf(item);
    item.x=round(T.MathUtils.clamp(item.x,0,Math.max(0,zone.w-widthOf(item))));
    item.z=round(T.MathUtils.clamp(item.z,0,Math.max(0,zone.d-depthOf(item))));
  }

  const furniture = createDormFurniture(scene,requestDraw);
  const room = new T.Group();
  scene.add(room);
  let shell, roomShell;
  const itemMeshes = new Map();
  const surfacePlane = new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    color:0x39c6a2, transparent:true, opacity:.12, depthWrite:false, side:T.DoubleSide
  }));
  surfacePlane.rotation.x=-Math.PI/2;
  scene.add(surfacePlane);

  function buildRoom() {
    if (shell) {
      model.disposeGroup(shell.back);
      model.disposeGroup(shell.floor);
      // 端墙几何由全屋持有，只释放裁切专用的材质。
      for (const part of shell.end.children) part.material.dispose();
      shell.end.removeFromParent();
    }
    const signature=[frame.left,frame.right,frame.depth].join('/');
    if (room.userData.size!==signature) {
      if (roomShell) for (const part of Object.values(roomShell)) model.disposeGroup(part);
      roomShell=model.roomShell(frame.left,frame.right,frame.depth,true,true);
      room.add(...Object.values(roomShell));
      furniture.bindDoors(roomShell);
      room.userData.size=signature;
    }
    const windowSide=layout.byKey[state.bed].window;
    shell=model.roomShell(-162,101+frame.side,157,windowSide);
    shell.back.scale.x=shell.floor.scale.x=handed();
    shell.end=DormInterior.bedside(roomShell,frame,windowSide,handed());
    scene.add(...Object.values(shell));
  }

  const views = {
    stairs: {title:'楼梯柜', note:'踏步宽 60 cm · 底阶高 41.5 cm', ref:'S01', target:[-129,78,64], dir:[-.09,.64,1], span:[163,237]},
    inside: {title:'门口望向阳台'},
    entry: {title:'看入户门'},
    balcony: {title:'看阳台门'},
    seated: {title:'桌前坐姿',ref:'D06'},
    standing: {title:'桌前站姿',ref:'D01'},
    station: {title:'单人床位', note:'床板 195 × 90 cm · 桌高 76 cm', ref:'C01', target:[-7,145,52], dir:[.42,.35,1], span:[408,393]},
    desk: {title:'书桌', note:'宽 115.5 × 深 53.4 cm', ref:'D01', target:[40,109,37], dir:[.23,.19,1], span:[168,145]},
    under: {title:'桌下', note:'净宽 73 cm · 前挡板下沿 65.4 cm', ref:'D03', target:[22,41,40], dir:[.14,.06,1], span:[150,127]},
    ports: {title:'桌下墙面',note:'一个五孔插座 · 一个网线口',ref:'D04',target:[16,32,1],dir:[.02,.03,1],span:[35,23]},
    bed: {title:'床铺', note:'长 195 × 宽 90 cm', ref:'B01', target:[0,192,51], dir:[.24,1.45,1], span:[284,215]},
    closet: {title:'衣柜', note:'内宽 77.3 × 深 55.8 cm', ref:'C02', target:[-57.75,91,43], dir:[.11,.06,1], span:[163,224]},
    side: {title:'床侧', ref:'P01', target:[100,92,52], dir:[-.24,.58,1], span:[220,260]},
    room: {title:'四人间推演', ref:'P01', target:[0,98,180], dir:[-.24,1.65,1], span:[810,740]}
  };
  if (Object.hasOwn(views,params.get('view'))) currentView=params.get('view');
  let viewRef = 'C01';
  let transition = null;
  let fixedEye=null;
  let previousTime=0;
  let navigating=false;
  let framed=true;
  let pendingFrame = 0;
  if (photo==='C02' || photo==='C03') furniture.set(state.bed,'closet',true,false);
  if (photo==='D07') furniture.set(state.bed,'small',true,false);
  if (photo==='S02') furniture.set(state.bed,'drawer2',true,false);
  if (!photo) revealItem(selected(),false);
  function requestDraw() {
    if (!pendingFrame) pendingFrame=requestAnimationFrame(draw);
  }
  function draw(time) {
    pendingFrame=0;
    if (transition) {
      const t=transition;
      const amount=T.MathUtils.clamp((time-t.time)/t.duration,0,1);
      const eased=t.duration<300 ? 1-Math.pow(1-amount,3) : amount*amount*(3-2*amount);
      // 视线沿最短圆弧转动，距离按比例变化，切到对面床位时相机不会穿过家具。
      const a=t.yaw+t.arc*eased,b=T.MathUtils.lerp(t.pitch,t.endPitch,eased);
      const radius=t.radius*Math.pow(t.ratio,eased);
      const origin=t.turn ? camera.position : controls.target;
      const moving=t.turn ? controls.target : camera.position;
      origin.lerpVectors(t.turn ? t.start : t.from,t.turn ? t.end : t.to,eased);
      moving.set(Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b)).multiplyScalar(radius).add(origin);
      setLens(T.MathUtils.lerp(transition.startFov,transition.fov,eased));
      if (amount === 1) {
        camera.position.copy(t.end);
        controls.target.copy(t.to);
        transition=null;
      }
      else requestDraw();
      controls.update();
    } else if (controls.enableDamping && !drag) {
      controls.dampingFactor=1-Math.pow(.76,T.MathUtils.clamp(time-previousTime,8,40)/16.67);
      if (!controls.update() && !navigating) stopInertia();
    }
    // 第一人称转头时固定眼睛的位置，不能围绕桌面转动或改变眼高。
    if (fixedEye && !transition) {
      controls.target.sub(camera.position).add(fixedEye);
      camera.position.copy(fixedEye);
    }
    if (eyes.inAisle(currentView)) {
      const dx=controls.target.x-camera.position.x,dz=controls.target.z-camera.position.z;
      const along=Math.abs(dx)>=Math.abs(dz);
      const facing=along ? (dx>0 ? '阳台' : '入户门') : (dz>0 ? '3、4 号床' : '1、2 号床');
      const label='过道 · 朝'+facing;
      if ($('viewName').textContent!==label) {
        $('viewName').textContent=label;
        $('sourceLink').hidden=!along;
        if (along) $('sourceLink').href=DormInterior.sources[dx>0 ? 'balcony' : 'entry'];
      }
    }
    previousTime=time;
    if (furniture.tick(time)) positionItems();
    const whole=fullRoom();
    // 概览和局部共用一台相机。按距离调整近平面，避免远处的门板与薄饰面闪烁。
    const near=inRoom() ? .65 : T.MathUtils.clamp(camera.position.distanceTo(controls.target)*.045,.55,55);
    if (Math.abs(camera.near-near)>.01) {
      camera.near=near;
      camera.updateProjectionMatrix();
    }
    const activeShell=whole ? roomShell : shell;
    const showWindow=whole ? camera.position.x<frame.right : camera.position.x*handed()<101+frame.side;
    const showBack=camera.position.z>0;
    if (whole) {
      roomShell.front.visible=camera.position.z<frame.depth;
      roomShell.entry.visible=camera.position.x>frame.left;
    }
    activeShell.end.visible = showWindow;
    activeShell.back.visible = showBack;
    furniture.showPlates(whole,showBack,whole && roomShell.front.visible);
    renderer.render(scene,camera);
    if (currentView==='room' && !measuring) placePins();
    switches.paint(currentView,state.bed,handed(),showControls && !panMode && !measuring && (!transition || transition.follow) && !drag,activeDrawer());
    placeStoragePins();
    if (measuring) {
      const lines=dimensions.filter(entry=>{
        if (entry.photoOnly) return false;
        if (chosen) return entry === chosen;
        if (entry.ref==='C02' && !isOpen('upper')) return false;
        if (entry.ref==='C03' && !isOpen('lower')) return false;
        if (entry.ref==='C01' && entry.label==='上柜门高' && isOpen('upper')) return false;
        if (entry.ref==='C01' && entry.label==='下柜门高' && isOpen('lower')) return false;
        if (entry.ref==='D07' && !isOpen('small')) return false;
        if (entry.ref==='D02' && entry.label.startsWith('小柜') && isOpen('small')) return false;
        if (entry.ref==='S02' && !activeDrawer()) return false;
        if (allDimensions) return entry.view!=='room' || currentView==='room';
        if (currentView==='station') return entry.overview;
        if (currentView==='room') return entry.view==='room' || entry.overview;
        if (currentView==='ports') return false;
        return entry.view===currentView;
      });
      rulers.paint(lines,chosen,renderer.getPixelRatio(),displayLine,allDimensions);
    }
  }
  function updateHint() {
    if (inRoom()) {
      $('hint').textContent=eyes.atDesk(currentView) ? '拖动转头 · 身高与座高仅影响视角' : '拖动转头 · 前进和后退沿过道移动';
    } else if (panMode) {
      $('hint').textContent='拖动平移 · 再点「平移」退出';
    } else if (measuring) {
      $('hint').textContent='单位 cm · 在尺寸表中点选细节';
    } else if (currentView==='room') {
      $('hint').textContent=touchDevice.matches ? '拖动旋转 · 双指平移缩放' : '拖动旋转 · Shift + 左键平移 · 滚轮缩放';
    } else if (currentView==='station') {
      $('hint').textContent=touchDevice.matches ? '点柜门或抽屉开合 · 双指平移缩放' : '点柜门或抽屉开合 · Shift + 左键平移 · 双击聚焦';
    } else if (['closet','stairs','under'].includes(currentView)) {
      $('hint').textContent=currentView==='stairs' ? '点按或上下拖动开关 · 同排共用' : '点按或左右拖动开关 · 拖动空白处旋转';
    } else if (currentView==='desk' || currentView==='bed') {
      $('hint').textContent='点空着的'+(currentView==='desk' ? '桌面' : '床板')+'放物品 · 拖动物品调整';
    } else {
      $('hint').textContent=touchDevice.matches ? '单指旋转 · 双指平移或缩放 · 双点聚焦' : '左键旋转 · Shift + 左键平移 · 双击聚焦';
    }
  }
  function setPan(enabled) {
    panMode=enabled;
    controls.touches.ONE=enabled ? 1 : rotateTouch; // THREE.TOUCH.PAN
    $('pan').setAttribute('aria-pressed',String(enabled));
    canvas.classList.toggle('panning',enabled);
    $('hoverLabel').hidden=true;
    syncActions();
    updateHint();
    requestDraw();
  }
  $('pan').onclick=()=>setPan(!panMode);
  touchDevice.addEventListener('change',updateHint);
  function isOpen(name,all=false) {return furniture.isOpen(state.bed,name,all);}
  function activeDrawer() {
    const last=lastDrawer[layout.byKey[state.bed].row];
    return last && isOpen(last) ? last : ['drawer1','drawer2','drawer3'].find(k=>isOpen(k));
  }
  function revealItem(item,animate=true) {
    if (!item) return;
    let key=item.surface;
    if (key==='smallUpper' || key==='smallLower') key='small';
    else if (layout.isDrawer(key)) lastDrawer[layout.byKey[item.bed].row]=key;
    else if (!inCloset(item)) return;
    furniture.set(item.bed,key,true,animate);
  }
  function displayLine(entry,final=false) {
    const p=pose(state.bed,entry.view==='room' ? 'aisle' : entry.view);
    if (entry.ref==='S02') {
      const drawer=activeDrawer() || 'drawer2';
      const src=zones.drawer2, dst=zones[drawer];
      const shift=final ? model.drawerTravel : furniture.slide(state.bed,drawer);
      const map=([x,y,z])=>layout.point([x,y+dst.y-src.y,z+dst.z-src.z+shift],p);
      return [map(entry.start),map(entry.end)];
    }
    return [layout.point(entry.start,p),layout.point(entry.end,p)];
  }
  function switchBed(key,enter=false) {
    if (!layout.valid(key)) return;
    setPanel(false);
    if (drag) endDrag(true);
    if (key!==state.bed) {
      state.bed=key;
      state.selected=defaultItem()?.id ?? null;
      refreshLayout();
      buildRoom();
      syncEditor();
      save();
    }
    const next=enter || fullRoom() ? 'station' : currentView;
    setView(next);
    tour.advance('seat');
    if (matchMedia('(max-width:730px)').matches && window.scrollY) window.scrollTo(0,0);
  }
  const pins=[];
  let showControls=true;
  function syncPinVisibility() {
    $('bedPins').hidden=currentView!=='room' || measuring || panMode || !showControls;
    $('roomGuide').textContent=measuring ? '全屋尺寸 · 点数值查看细节' : panMode ? '平移中 · 再点平移即可选床' :
      (showControls ? '点床号' : '点床架')+'进入床位　·　从入户门面向阳台编号';
  }
  for (const bed of layout.beds) {
    const pin=document.createElement('button');
    pin.textContent=bed.number+' 号';
    pin.dataset.bed=bed.key;
    pin.setAttribute('aria-label','进入'+layout.title(bed.key));
    onPinPress(pin,()=>switchBed(bed.key,true));
    $('bedPins').append(pin);
    pins.push(pin);
  }
  const switches=createPartPins({
    layer:$('partPins'),canvas,camera,furniture,
    toggle:key=>key==='stairs' ? setView('stairs') : togglePart(key),
    seek:(bed,key,t)=>{
      furniture.seek(bed,key,t);
      positionItems();
    },
    settle:(bed,key,open)=>{
      if (layout.isDrawer(key)) lastDrawer[layout.byKey[bed].row]=key;
      furniture.set(bed,key,open);
      if (bed===state.bed) syncPartView();
    }
  });
  const pinPoint=new T.Vector3();
  function placePins() {
    if ($('bedPins').hidden) return;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    for (const pin of pins) {
      const p=pose(pin.dataset.bed);
      pinPoint.set(p.x,192,p.z+p.sz*50.5).project(camera);
      const x=(1+pinPoint.x)*width/2, y=(1-pinPoint.y)*height/2;
      pin.hidden=pinPoint.z>1 || pinPoint.z< -1 || x<0 || y<0 || x>width || y>height;
      pin.style.left=T.MathUtils.clamp(x,29,width-30)+'px';
      pin.style.top=T.MathUtils.clamp(y,25,height-25)+'px';
    }
  }
  const storagePins=new Map();
  for (const key of ['desk','bed','side','upper','lower','smallUpper','smallLower',...Object.keys(zones).filter(layout.isDrawer)]) {
    const button=document.createElement('button');
    button.innerHTML='<span class="disc"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></span>';
    button.setAttribute('aria-label','添加物品到'+zones[key].name);
    button.dataset.place=key;
    onPinPress(button,()=>openCreate(key,button.placement));
    $('storagePins').append(button);
    storagePins.set(key,button);
  }
  function placeStoragePins() {
    const visible=showControls && !measuring && !panMode && !drag && !switches.dragging() && furniture.settled() && !transition &&
      ['closet','stairs','under','desk','bed','side'].includes(currentView);
    $('storagePins').hidden=!visible;
    if (!visible) return;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    for (const [key,button] of storagePins) {
      const zone=zones[key], drawer=layout.isDrawer(key);
      const part=key.startsWith('small') ? 'small' : key;
      button.hidden=true;
      if (zone.view!==currentView || drawer && key!==activeDrawer()) continue;
      const openSurface=['desk','bed','side'].includes(key);
      if (!openSurface && !isOpen(part,true)) continue;
      const items=currentItems().filter(item=>item.surface===key);
      if (items.length && key!=='desk') continue;
      const u=key==='desk' ? 92 : zone.w/2,v=key==='desk' ? 36 : zone.d/2;
      if (items.some(i=>u>=i.x-6 && u<=i.x+widthOf(i)+6)) continue;
      const z=zone.z+(openSurface ? v : drawer ? model.drawerTravel+v : zone.d-3);
      if (openSurface ? camera.position.y<zone.y+7 : drawer ? camera.position.y<zone.y+30 : camera.position.z<z) continue;
      if (openSurface) button.placement={surface:key,x:u,z:v};
      pinPoint.set(handed()*(zone.x+u),zone.y+(openSurface ? 2 : drawer ? 4 : Math.min(18,zone.h*.42)),z).project(camera);
      const x=(1+pinPoint.x)*width/2,y=(1-pinPoint.y)*height/2;
      if (pinPoint.z< -1 || pinPoint.z>1 || x<24 || y<24 || y>height-28 || x>width-24 || (y>height-72 && x>width-244)) continue;
      button.style.left=x+'px';
      button.style.top=y+'px';
      button.hidden=false;
    }
  }
  $('selectOnMap').onclick=()=>{
    if (measuring) toggleMeasurements(false);
    if (panMode) setPan(false);
    showControls=true;
    setPanel(false);
    setView('room');
  };
  $('toggleControls').onclick=()=>{
    if (!inspector.hidden) {
      setPanel(false);
      showControls=false;
    }
    if (measuring || panMode) {
      if (measuring) toggleMeasurements(false);
      if (panMode) setPan(false);
      showControls=true;
    } else showControls=!showControls;
    syncActions();
    requestDraw();
  };
  function togglePart(key) {
    clearHover();
    if (key==='ports') {setView(currentView==='ports' ? 'under' : 'ports');return;}
    if (layout.isDrawer(key)) lastDrawer[layout.byKey[state.bed].row]=key;
    furniture.set(state.bed,key,!isOpen(key,true));
    syncPartView();
  }
  function syncPartView() {
    if (inRoom()) {requestDraw();return;}
    if (currentView==='stairs' || currentView==='under') {
      setView(currentView);
      if (transition) transition.follow=true;
    }
    else {
      syncActions();
      const view=viewSettings(currentView);
      $('measure').textContent=view.note;
      viewRef=view.ref;
    }
  }
  function syncActions() {
    const b=layout.byKey[state.bed];
    $('bedName').textContent=b.number+' 号床';
    $('selectOnMap').title='在全屋换床，当前为 '+layout.title(state.bed);
    $('selectOnMap').setAttribute('aria-label',$('selectOnMap').title);
    for (const pin of pins) pin.setAttribute('aria-current',String(pin.dataset.bed===state.bed));
    syncPinVisibility();
    $('detailView').hidden=!['bed','ports','desk'].includes(currentView);
    $('detailView').textContent=currentView==='ports' ? '返回桌下' : currentView==='desk' ? '坐到桌前' : (fromFoot ? '俯看床铺' : '从床尾看');
    $('toggleControls').setAttribute('aria-pressed',String(inspector.hidden && showControls && !measuring && !panMode));
    $('toggleControls').querySelector('span').textContent=currentView==='room' ? '床号' : '互动';
    $('toggleControls').hidden=currentView==='ports';
    $('panelName').textContent=measuring ? '尺寸表' : '物品';
    $('count').hidden=measuring || !currentItems().length;
    $('add').hidden=measuring;
    $('allDimensions').hidden=!measuring;
    $('focusItem').hidden=measuring || !selected() || inRoom();
  }
  function syncVisibility() {
    const full=fullRoom();
    roomShell.closed.visible = inRoom();
    room.visible=full;
    shell.floor.visible=shell.back.visible=!full;
    shell.end.visible=!full;
    const showBed=!['desk','under','closet','ports'].includes(currentView);
    furniture.show(state.config,state.bed,full,showBed);
    for (const item of state.items) {
      const group = itemMeshes.get(item.id);
      group.visible = (full || (item.surface!=='aisle' && layout.belongs(item,state.bed))) && (item.surface!=='bed' || showBed);
    }
    positionItems();
    syncActions();
    const desk=eyes.atDesk(currentView),aisle=eyes.inAisle(currentView);
    $('roomNote').hidden=!aisle;
    $('deskNote').hidden=!desk;
    $('roomGuide').hidden=currentView!=='room';
    $('views').hidden=full;
    $('eyeTools').hidden=!inRoom();
    $('chairTool').hidden=currentView!=='seated';
    $('dock').hidden=inRoom();
    const place=desk ? 'seated' : aisle ? 'inside' : full ? 'room' : 'station';
    for (const b of $('places').children) b.setAttribute('aria-pressed',String(b.dataset.placeView===place));
    for (const b of document.querySelectorAll('[data-angle]')) b.setAttribute('aria-pressed',String(b.dataset.angle===currentView));
    $('stage').classList.toggle('indoor',inRoom());
    $('stage').dataset.facing=currentView;
    canvas.setAttribute('aria-label',aisle ? '拖动转头，点前进或后退沿过道移动' : desk ?
      '拖动转头，调节下方身高滑杆改变视角' : '拖动空白处旋转，按住 Shift 拖动或双指平移，双击聚焦，滚轮或双指缩放');
    $('sourceLink').hidden=!aisle;
    $('sourceLink').href=DormInterior.sources[currentView==='entry' ? 'entry' : 'balcony'];
    $('pan').hidden=inRoom();
    for (const id of ['zoomIn','zoomOut','homeView']) {
      const button=$(id);
      button.hidden=desk && id!=='homeView';
      button.querySelector('span').hidden=!inRoom();
      if (id!=='homeView') {
        const plus=id==='zoomIn';
        button.setAttribute('aria-label',aisle ? (plus ? '沿过道前进' : '沿过道后退') : plus ? '拉近视角' : '拉远视角');
        button.querySelector('path').setAttribute('d',aisle ? (plus ? 'M12 20V4m-6 6 6-6 6 6' : 'M12 4v16m-6-6 6 6 6-6') :
          (plus ? 'M4 12h16M12 4v16' : 'M4 12h16'));
      }
    }
    $('focusItem').disabled=!selected() || inRoom();
    updateHint();
    requestDraw();
  }
  function viewSettings(name) {
    const view = {...views[name]};
    if (inRoom(name)) {
      view.note='眼高约 '+eyes.eyeHeight(name)+' cm · 拖动转头';
      if (eyes.atDesk(name)) view.title=layout.byKey[state.bed].number+' 号床 · '+view.title;
    }
    if (name === 'side') {
      view.target=[101+frame.side/2,89,52];
      view.note='净宽 '+frame.side+' × 深 101 cm';
      view.ref=zones.side.ref;
      view.span=[Math.max(210,frame.side+120),260];
    }
    if (name === 'room') {
      const aisle=zones.aisle;
      view.target=[aisle.x+aisle.w/2,147,101+aisle.d/2];
      view.span=[aisle.w+290,594+aisle.d*1.35];
      view.note='过道 '+aisle.d+' cm · 可在空间设置中校准';
    }
    if (name === 'station') {
      view.title=layout.byKey[state.bed].number+' 号床位';
      view.target=[(frame.side-61)/2,142,48];
      view.span=[367+frame.side,446];
    }
    if (name==='closet' && !isOpen('closet')) {
      view.ref='C01';
      view.note='外宽 80.3 × 高 167 cm';
      view.target=[-57.75,89,66.9];
      view.dir=[.04,.08,1];
      view.span=[135,205];
    } else if (name==='closet' && isOpen('lower') && (!isOpen('upper') || selected()?.surface==='lower')) view.ref='C03';
    if (name==='under' && isOpen('small')) {
      view.ref='D07';
      view.note='小柜内深 47.8 cm · 上层入口高 24.4 cm';
      view.target=[59,39,52];
      view.dir=[-.2,.11,1];
      view.span=[137,112];
    }
    if (name==='stairs' && activeDrawer()) {
      const tray=zones[activeDrawer()];
      view.ref='S02';
      view.title=tray.name;
      view.note='内盒 46.7 × 22 cm · 挡板高 10.7 cm';
      view.target=[-129,tray.y+8,tray.z+model.drawerTravel+11];
      view.span=[104,110];
      view.dir=[-.06,4.2,1];
    }
    if (name==='bed' && fromFoot) {
      view.target=[-17,190,50.5];
      view.dir=[-.81,1,0];
      view.span=[172,204];
      view.fov=52;
    }
    if (name!=='room' && !inRoom(name)) {
      view.target=[...view.target];
      view.dir=[...view.dir];
      view.target[0]*=handed();
      view.dir[0]*=handed();
    }
    return view;
  }
  function setLens(fov) {
    if (camera.fov===fov) return;
    camera.fov=fov;
    camera.updateProjectionMatrix();
  }
  function adjustEyeHeight() {
    if (!fixedEye) return;
    const y=eyes.eyeHeight(currentView);
    const delta=y-fixedEye.y;
    fixedEye.y=y;
    camera.position.y+=delta;
    controls.target.y+=delta;
    if (transition) for (const point of [transition.start,transition.end,transition.from,transition.to]) point.y+=delta;
    $('measure').textContent=viewSettings(currentView).note;
    requestDraw();
  }
  function alignTabs() {
    const nav=$('views');
    const active=nav.querySelector('[aria-pressed="true"]');
    if (!active?.offsetWidth) return;
    nav.style.setProperty('--tab-x',active.offsetLeft+'px');
    nav.style.setProperty('--tab-w',active.offsetWidth+'px');
  }
  function stopInertia() {
    if (!controls.enableDamping) return;
    const eye=camera.position.clone(),center=controls.target.clone();
    controls.enableDamping=false;
    controls.update();
    camera.position.copy(eye);
    controls.target.copy(center);
    controls.update();
  }
  function moveCamera(target,end,animated=true,fov=camera.fov,turn=false,duration=440) {
    stopInertia();
    if (animated && !reduceMotion.matches) {
      const start=camera.position.clone(),from=controls.target.clone();
      const v=start.clone().sub(from),u=end.clone().sub(target);
      const radius=Math.max(v.length(),.01),ratio=u.length()/radius;
      v.normalize(); u.normalize();
      if (turn) {v.negate();u.negate();}
      const yaw=Math.atan2(v.z,v.x),delta=Math.atan2(u.z,u.x)-yaw;
      const arc=Math.atan2(Math.sin(delta),Math.cos(delta));
      transition={time:performance.now(),start,end,from,to:target,startFov:camera.fov,fov,turn,
        yaw,arc,radius,ratio,pitch:Math.asin(v.y),endPitch:Math.asin(u.y),duration};
    } else {
      transition=null;
      setLens(fov);
      camera.position.copy(end);
      controls.target.copy(target);
      controls.update();
    }
    requestDraw();
  }
  function setView(name, animated=true, measurement=null, fromList=false) {
    stopInertia();
    framed=true;
    $('hoverLabel').hidden=true;
    clearTimeout(actionTimer);
    const wasInside = inRoom();
    const inside = inRoom(name);
    const changeLocation=inside!==wasInside || eyes.atDesk(name)!==eyes.atDesk(currentView);
    if (animated && motionAllowed() && changeLocation) crossfadeView();
    // 进出全屋时把当前眼位和目标先换到目标坐标系，使点击的床位从原位置靠近。
    if (animated && !wasInside && !inside && fullRoom()!==(name==='room')) {
      const p=pose(state.bed,'',true);
      for (const v of [camera.position,controls.target]) {
        if (name==='room') v.set(p.x+p.sz*v.x,v.y,p.z+p.sz*v.z);
        else v.set((v.x-p.x)*p.sz,v.y,(v.z-p.z)*p.sz);
      }
    }
    currentView=name;
    if (!fromList) allDimensions=false;
    if (name==='closet' && measurement) furniture.set(state.bed,'closet',measurement.ref!=='C01');
    if (name==='under' && measurement) furniture.set(state.bed,'small',measurement.ref==='D07');
    if (measurement?.ref==='S02' && !activeDrawer()) furniture.set(state.bed,'drawer2',true);
    const view=viewSettings(name);
    if (inside) setPan(false);
    chosen=measurement;
    controls.minDistance=inside ? .1 : 12;
    controls.enableZoom=controls.enablePan=!inside;
    controls.rotateSpeed=inside ? -.32 : 1;
    controls.maxPolarAngle=inside ? Math.PI*.9 : Math.PI*.495;
    if (inside) {
      const first=eyes.pose(name,frame,pose(),camera.aspect);
      view.dir=first.dir;
      view.fov=first.fov;
      view.target=new T.Vector3(...first.eye).addScaledVector(new T.Vector3(...first.dir).normalize(),-.2).toArray();
      view.span=[0,0];
    }
    const fov=view.fov || 34;
    const target=new T.Vector3(...view.target);
    const tangent=Math.tan(T.MathUtils.degToRad(fov/2));
    const widthFit=view.span[0]/(2*tangent*camera.aspect);
    const heightFit=view.span[1]/(2*tangent);
    let distance=inside ? .2 : Math.max(widthFit,heightFit);
    if (measurement) {
      const [a,b]=displayLine(measurement,true);
      const half=new T.Vector3(...b).sub(new T.Vector3(...a)).multiplyScalar(.5);
      target.fromArray(a).add(half);
      const fit=(measurement.value*1.16+28)/(2*tangent*Math.min(1,camera.aspect));
      distance=Math.min(distance, Math.max(105,fit));
      if (measurement.ref==='D10' || measurement.ref==='D09') view.dir=[.08*handed(),.85,1];
      if (measurement.ref==='B02') view.dir=[.35*handed(),.2,1];
      if (name==='closet' && half.z) view.dir=[.32*handed(),.31,1];
      if (measurement.ref==='S02') view.dir=[.08*handed(),3,1];
      // 从床尾看，靠近相机的半段在屏幕上更长。按最近端的深度校验两端留白。
      const back=new T.Vector3(...view.dir).normalize();
      const right=new T.Vector3(0,1,0).cross(back).normalize();
      const up=back.clone().cross(right);
      const extent=Math.max(Math.abs(half.dot(right))/camera.aspect,Math.abs(half.dot(up)));
      distance=Math.max(distance,Math.abs(half.dot(back))+extent/(tangent*.8));
    }
    const end=new T.Vector3(...view.dir).normalize().multiplyScalar(distance).add(target);
    viewRef=measurement?.ref || view.ref;
    $('photoLink').hidden=name==='room' || eyes.inAisle(name);
    $('viewName').textContent=view.title;
    $('measure').textContent=measurement ? measurement.label+' '+DormDimensions.format(measurement)+' cm' : view.note;
    const navView = name==='ports' ? 'under' : name;
    for (const button of $('views').children) button.setAttribute('aria-pressed',String(button.dataset.view===navView));
    syncVisibility();
    alignTabs();
    tour?.render();
    fixedEye=inside ? end.clone() : null;
    moveCamera(target,end,animated && !changeLocation,fov,inside);
    if (measuring && !fromList) refreshDimensions();
  }
  controls.addEventListener('change',()=>requestDraw());
  controls.addEventListener('start',()=>{
    navigating=true;
    transition=null;
    framed=false;
    controls.enableDamping=!inRoom() && !reduceMotion.matches && !drag;
  });
  controls.addEventListener('end',()=>{
    navigating=false;
    if (controls.enableDamping) requestDraw();
  });
  function crossfadeView() {
    // 切换剖面和第一人称时，不能把镜头直线穿过墙体。用上一帧短暂过渡。
    const still=document.createElement('canvas');
    still.className='last-frame';
    still.width=canvas.width;
    still.height=canvas.height;
    renderer.render(scene,camera);
    still.getContext('2d').drawImage(canvas,0,0);
    $('stage').querySelector('.last-frame')?.remove();
    canvas.after(still);
    const fade=still.animate([{opacity:1},{opacity:0}],{duration:210,easing:'ease-out'});
    fade.onfinish=fade.oncancel=()=>still.remove();
  }
  let initialSize=true;
  function resize() {
    alignTabs();
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if (!w || !h) return;
    const previousAspect=camera.aspect;
    camera.aspect=w/h;
    renderer.setSize(w,h,false);
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (initialSize) {
      initialSize=false;
      setView(currentView,false);
      if (Object.hasOwn(model.refs,photo)) viewRef=photo;
    } else if (framed && previousAspect!==camera.aspect) {
      const ref=viewRef;
      // 切换视角也会改变工具栏高度。按新的宽高比重算终点，保留正在进行的移动。
      setView(currentView,!!transition,chosen,true);
      viewRef=ref;
    } else {
      if (inRoom()) setLens(eyes.pose(currentView,frame,pose(),camera.aspect).fov);
      else if (previousAspect!==camera.aspect) {
        const adjustment=Math.min(1,previousAspect)/Math.min(1,camera.aspect);
        const relative=camera.position.clone().sub(controls.target).multiplyScalar(adjustment);
        camera.position.copy(controls.target).add(relative);
        controls.update();
      }
      requestDraw();
    }
  }
  $('views').addEventListener('click',e=>{
    if (e.target.dataset.view) {
      setView(e.target.dataset.view);
      tour.advance('view');
    }
  });
  $('homeView').onclick=()=>setView(currentView);
  $('detailView').onclick=()=>{
    if (currentView==='ports') return setView('under');
    if (currentView==='desk') return seeInterior('seated');
    if (currentView==='bed') fromFoot=!fromFoot;
    setView(currentView);
  };
  function seeInterior(name) {
    if (measuring) toggleMeasurements(false);
    if (panMode) setPan(false);
    if (drag) endDrag(true);
    setPanel(false);
    showControls=true;
    setView(name);
    tour.advance('view');
  }
  for (const button of $('places').children) button.onclick=()=>seeInterior(button.dataset.placeView);
  for (const button of document.querySelectorAll('[data-angle]')) button.onclick=()=>seeInterior(button.dataset.angle);
  function zoom(factor) {
    stopInertia();
    framed=false;
    const eye=(transition?.zoom ? transition.end : camera.position).clone();
    const center=(transition?.zoom ? transition.to : controls.target).clone();
    if (eyes.atDesk(currentView)) return;
    if (inRoom()) {
      const advance=eye.x>center.x ? -35 : 35;
      const x=T.MathUtils.clamp(center.x+(factor<1 ? advance : -advance),frame.left+32,frame.right-32);
      eye.x+=x-center.x;
      center.x=x;
      fixedEye=eye.clone();
    } else {
      eye.sub(center);
      eye.setLength(T.MathUtils.clamp(eye.length()*factor,controls.minDistance,controls.maxDistance));
      eye.add(center);
    }
    moveCamera(center,eye,true,camera.fov,inRoom(),200);
    if (transition) transition.zoom=transition.follow=true;
  }
  $('zoomIn').onclick=()=>zoom(.8);
  $('zoomOut').onclick=()=>zoom(1.25);

  function rebuildItem(item) {
    const old=itemMeshes.get(item.id);
    if (old) model.disposeGroup(old);
    const group=model.itemMesh(item);
    itemMeshes.set(item.id,group);
    scene.add(group);
  }
  function positionItems() {
    for (const item of state.items) {
      const group=itemMeshes.get(item.id);
      const p=itemPose(item);
      const b=layout.transform(bounds(item),p);
      group.position.set(b.x+b.w/2,b.y,b.z+b.d/2);
      group.scale.set(p.sx,1,p.sz);
      group.rotation.y=item.turned ? Math.PI/2 : 0;
    }
  }
  function drawItems() {
    positionItems();
    for (const item of state.items) {
      const group=itemMeshes.get(item.id);
      const invalid=checkItem(item).length>0;
      group.userData.edge.visible=invalid || (item.id===state.selected && (!inspector.hidden || !!drag));
      group.userData.edge.material.color.setHex(invalid ? 0xea4527 : 0x198561);
    }
    requestDraw();
  }
  function syncList() {
    const list=$('items');
    list.replaceChildren();
    const items=currentItems();
    $('count').textContent=items.length;
    for (const item of items) {
      const button=document.createElement('button');
      button.className='item';
      button.dataset.id=item.id;
      button.setAttribute('aria-pressed',String(item.id===state.selected));
      const name=document.createElement('span');
      name.textContent=item.name;
      const meta=document.createElement('small');
      meta.textContent=(layout.isDrawer(item.surface) ? '共用' : '')+zoneOf(item).name+' · '+[widthOf(item),depthOf(item),item.h].join(' × ');
      name.append(meta);
      const swatch=document.createElement('i');
      swatch.style.setProperty('--swatch',item.color);
      const warning=document.createElement('em');
      button.append(swatch,name,warning);
      button.onclick=()=>selectItem(item.id,true);
      list.append(button);
    }
  }
  function updateStatus() {
    const item=selected();
    for (const button of $('items').children) {
      const candidate=state.items.find(it=>it.id===Number(button.dataset.id));
      button.querySelector('em').textContent=checkItem(candidate).length ? '冲突' : '';
    }
    const errors=item ? checkItem(item) : [];
    $('conflict').hidden=!errors.length;
    $('conflict').textContent=errors[0] || '';
    $('state').parentElement.classList.toggle('error',errors.length>0);
    if (!item) {
      $('state').textContent='选择一件物品试摆';
      $('clearance').textContent='可输入自己的商品尺寸。';
      return;
    }
    const z=zoneOf(item);
    const reverse=item.surface!=='aisle' && handed()<0;
    const left=reverse ? z.w-item.x-widthOf(item) : item.x;
    $('state').textContent=errors.length ? '需要调整' : '当前摆放没有重叠';
    $('clearance').textContent=errors.length ? errors.join('，') :
      '距左 '+round(left)+' · 右 '+round(z.w-left-widthOf(item))+' · 后 '+round(item.z)+' · 前 '+round(z.d-item.z-depthOf(item))+' cm';
    for (const axis of ['x','z']) {
      const input=axis==='x' ? $('posX') : $('posZ');
      const limit=axis==='x' ? z.w-widthOf(item) : z.d-depthOf(item);
      input.min=Math.min(0,item[axis]);
      input.max=Math.max(0,round(limit),item[axis]);
      input.value=item[axis];
      input.dir=axis==='x' && reverse ? 'rtl' : 'ltr';
      input.disabled=Number(input.min)===Number(input.max);
      input.nextElementSibling.textContent=round(axis==='x' ? left : item.z)+' cm';
    }
  }
  function syncEditor() {
    const item=selected();
    $('editor').hidden=!item;
    if (item) {
      $('surface').value=item.surface;
      for (const [axis] of fields) $('edit-'+axis).value=item[axis];
      $('rotate').textContent=item.turned ? '转回原方向' : '水平旋转 90°';
    }
    syncList();
    updateStatus();
    drawItems();
    syncVisibility();
  }
  function selectItem(id,focus) {
    state.selected=id;
    if (focus) revealItem(selected());
    syncEditor();
    if (focus) setView(zones[selected().surface].view);
    save();
  }
  function restoreScene() {
    for (const obj of itemMeshes.values()) model.disposeGroup(obj);
    itemMeshes.clear();
    refreshLayout();
    buildRoom();
    for (const item of state.items) rebuildItem(item);
    syncEditor();
  }

  for (const select of [$('surface'),$('newSurface')]) {
    for (const [key,zone] of Object.entries(zones)) select.add(new Option(zone.name,key));
  }
  for (const prefix of ['new','edit']) {
    for (const [key,label] of fields) {
      const line=document.createElement('label');
      line.textContent=label+' (cm)';
      const input=document.createElement('input');
      input.type='number';
      input.id=prefix+'-'+key;
      input.inputMode='decimal';
      input.required=true;
      input.min='.1'; input.max='500'; input.step='.1';
      line.append(input);
      $(prefix+'Size').append(line);
      if (prefix==='edit') input.addEventListener('change',()=>{
        const item=selected();
        if (!item) return;
        if (!input.checkValidity()) { input.value=item[key]; return; }
        if (input.valueAsNumber===item[key]) return;
        remember();
        item[key]=input.valueAsNumber;
        keepOnSurface(item);
        rebuildItem(item);
        syncEditor();
        save();
      });
    }
  }
  function reposition(item,placement=null) {
    item.bed=state.bed;
    if (placement && placement.surface===item.surface) {
      item.x=placement.x-widthOf(item)/2;
      item.z=placement.z-depthOf(item)/2;
      keepOnSurface(item);
    } else initialPosition(item);
    revealItem(item);
    syncEditor();
    setView(zones[item.surface].view);
    save();
  }
  $('surface').onchange=()=>{
    const item=selected();
    remember();
    item.surface=$('surface').value;
    reposition(item);
  };
  $('rotate').onclick=()=>{
    const item=selected();
    remember();
    const cx=item.x+widthOf(item)/2;
    const cz=item.z+depthOf(item)/2;
    item.turned=!item.turned;
    item.x=cx-widthOf(item)/2;
    item.z=cz-depthOf(item)/2;
    keepOnSurface(item);
    syncEditor();
    save();
  };
  for (const [axis,control] of [['x',$('posX')],['z',$('posZ')]]) {
    let previous=null;
    control.oninput=()=>{
      if (!previous) previous=JSON.stringify(state);
      selected()[axis]=control.valueAsNumber;
      drawItems();
      updateStatus();
    };
    control.onchange=()=>{
      if (previous) remember(previous);
      previous=null;
      save();
    };
  }
  $('remove').onclick=()=>{
    remember();
    model.disposeGroup(itemMeshes.get(state.selected));
    itemMeshes.delete(state.selected);
    state.items=state.items.filter(item=>item.id!==state.selected);
    state.selected=currentItems().at(-1)?.id ?? null;
    syncEditor();
    save();
  };
  $('undo').onclick=()=>{
    if (!history.length) return;
    $('planResult').hidden=true;
    state=JSON.parse(history.pop());
    revealItem(selected());
    $('undo').disabled=!history.length;
    restoreScene();
    setView(selected() ? zones[selected().surface].view : 'station');
    save();
  };
  let activePreset=presets[0], placement=null, lockedSurface=null;
  function updateSizeNote() {
    const zone=zones[$('newSurface').value];
    const exceeded=fields.filter(([axis])=>$('new-'+axis).valueAsNumber>zone[axis]);
    const owner=zone.shared==='row' ? '同排共用' : zone.shared==='room' ? '全屋共用' : layout.byKey[state.bed].number+' 号床';
    const extra=exceeded.length ? '超出'+exceeded.map(([,label])=>label).join('、')+'，放入后可调整' :
      zone.entryHeight ? '入口高 '+zone.entryHeight+' cm' : zone.shared==='row' ? '高度按挡板估算' : '请计入底座等突出部分';
    $('sizeNote').textContent=owner+' · '+zone.name+' '+zone.w+' × '+zone.d+' × '+zone.h+' cm。'+extra+'。';
    $('sizeNote').classList.toggle('warn',!!exceeded.length);
  }
  $('newSize').oninput=updateSizeNote;
  $('newSurface').onchange=()=>{lockedSurface=$('newSurface').value;updateSizeNote();};
  function pickPreset(preset) {
    activePreset=preset;
    $('newName').value=preset.kind==='custom' ? '自定义物品' : preset.name;
    const focused = currentView==='stairs' ? activeDrawer() || 'drawer2' :
      currentView==='under' && isOpen('small') ? 'smallUpper' :
      currentView==='closet' && isOpen('lower') && !isOpen('upper') ? 'lower' :
      Object.keys(zones).find(key=>zones[key].view===currentView && !key.startsWith('small'));
    $('newSurface').value=lockedSurface || (preset.kind==='custom' && focused ? focused : preset.surface);
    for (const [axis] of fields) $('new-'+axis).value=preset[axis];
    if (preset.kind==='custom' && layout.isDrawer($('newSurface').value)) $('new-h').value=8;
    if (preset.kind==='custom' && $('newSurface').value==='side') $('new-w').value=Math.min(30,frame.side);
    for (const button of $('presets').children) button.setAttribute('aria-pressed',String(button.dataset.kind===preset.kind));
    updateSizeNote();
  }
  for (const preset of presets) {
    const button=document.createElement('button');
    button.type='button';
    button.dataset.kind=preset.kind;
    button.textContent=preset.name;
    button.onclick=()=>pickPreset(preset);
    $('presets').append(button);
  }
  function openCreate(surface=null,location=null) {
    lockedSurface=surface;
    placement=location;
    pickPreset(presets[0]);
    pages.dialog('create');
  }
  $('add').onclick=()=>openCreate();
  $('newItem').onsubmit=event=>{
    event.preventDefault();
    remember();
    const item={...activePreset,name:$('newName').value.trim() || '自定义物品',surface:$('newSurface').value,
      id:state.next++,bed:state.bed,turned:false};
    for (const [axis] of fields) item[axis]=$('new-'+axis).valueAsNumber;
    state.items.push(item);
    state.selected=item.id;
    rebuildItem(item);
    reposition(item,placement);
    $('create').close();
    tour.advance('place');
    if (!inspector.hidden) $('items').lastElementChild.scrollIntoView({block:'nearest',inline:'nearest'});
  };
  $('settings').onclick=()=>{
    $('space').querySelector('h2').textContent=layout.byKey[state.bed].number+' 号床 · 空间设置';
    $('sidePreset').value=[22,57].includes(frame.side) ? String(frame.side) : 'custom';
    $('sideWidth').value=frame.side;
    $('aisle').value=state.config.aisle;
    pages.dialog('space');
  };
  $('sidePreset').onchange=()=>{
    if ($('sidePreset').value!=='custom') $('sideWidth').value=$('sidePreset').value;
    else $('sideWidth').focus();
  };
  $('sideWidth').oninput=()=>{ $('sidePreset').value='custom'; };
  $('spaceForm').onsubmit=event=>{
    event.preventDefault();
    remember();
    state.config.sides[state.bed]=$('sideWidth').valueAsNumber;
    state.config.aisle=$('aisle').valueAsNumber;
    refreshLayout();
    state.items.forEach(keepOnSurface);
    restoreScene();
    setView(currentView);
    $('space').close();
    save();
  };
  for (const [id,[name]] of Object.entries(model.refs)) $('photoSelect').add(new Option(id+' · '+name,id));
  function displayPhoto(id) {
    const [name,caption]=model.refs[id];
    $('photoSelect').value=id;
    const raw = id === 'D04' || id === 'D06';
    $('photo').src = raw ? '../../img/raw/'+id+'.jpg' : '../../assets/img/plates/'+id+'.webp';
    $('photo').alt=name+'实测图';
    $('photoCaption').textContent=caption;
  }
  $('photoSelect').onchange=()=>displayPhoto($('photoSelect').value);
  function showPhoto(id) {
    displayPhoto(id);
    pages.dialog('reference');
  }
  $('photoLink').onclick=()=>showPhoto(viewRef);

  const dimensionButtons=new Map();
  function focusDimension(entry) {
    const button=dimensionButtons.get(entry);
    if (!button) return;
    const returning=chosen===entry;
    $('dimensionList').querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
    setView(returning && allDimensions ? overviewView : entry.view,true,returning ? null : entry,true);
    button.setAttribute('aria-pressed',String(!returning));
    button.closest('details').open=true;
    if (!returning && matchMedia('(max-width:800px), (max-height:520px)').matches) setPanel(false);
  }
  function refreshDimensions() {
    const list=$('dimensionList');
    dimensionButtons.clear();
    $('allDimensions').setAttribute('aria-pressed',String(allDimensions));
    $('allDimensions').textContent=allDimensions ? '分区查看' : '全部尺寸';
    list.replaceChildren();
    const activeGroup=currentView==='station' ? 'desk' : currentView==='ports' ? 'under' : currentView;
    const groups={...DormDimensions.groups,room:'全屋推演'};
    for (const key of [activeGroup,...Object.keys(groups).filter(k=>k!==activeGroup)]) {
      const group=document.createElement('details');
      group.open=allDimensions || key===activeGroup;
      const title=document.createElement('summary');
      title.textContent=groups[key];
      group.append(title);
      for (const entry of dimensions.filter(entry=>entry.view===key)) {
        const row=document.createElement('div');
        row.className='dimension-row';
        const button=document.createElement('button');
        button.className='dimension-name';
        button.setAttribute('aria-pressed',String(chosen===entry));
        const value=document.createElement('b');
        value.textContent=DormDimensions.format(entry);
        button.append(entry.label,value);
        if (entry.photoOnly) {
          button.title='查看照片中的标注';
          button.onclick=()=>showPhoto(entry.ref);
        } else {
          dimensionButtons.set(entry,button);
          button.onclick=()=>focusDimension(entry);
        }
        row.append(button);
        if (entry.ref) {
          const ref=document.createElement('button');
          ref.className='dimension-ref';
          ref.textContent=entry.ref;
          ref.setAttribute('aria-label','查看实拍 '+entry.ref);
          ref.onclick=()=>showPhoto(entry.ref);
          row.append(ref);
        }
        group.append(row);
      }
      list.append(group);
    }
    document.querySelector('.sheet-body').scrollTop=0;
    if (matchMedia('(max-width:730px)').matches && window.scrollY>0) window.scrollTo(0,0);
  }
  $('allDimensions').onclick=()=>{
    allDimensions=!allDimensions;
    if (allDimensions) overviewView=currentView==='room' ? 'room' : 'station';
    setView(allDimensions ? overviewView : currentView,true,null,true);
    refreshDimensions();
  };
  function toggleMeasurements(enabled) {
    if (enabled && currentView==='ports') setView('under');
    measuring=enabled;
    allDimensions=false;
    $('toggleRulers').setAttribute('aria-pressed',String(enabled));
    $('toggleRulers').title=enabled ? '隐藏尺寸' : '显示尺寸';
    setPanel(false);
    $('rulers').hidden=$('measurements').hidden=!enabled;
    $('objects').hidden=enabled;
    document.querySelector('.sheet-body').scrollTop=0;
    if (enabled) {
      if (inRoom()) setView('room');
      else refreshDimensions();
    } else if (chosen) {
      chosen=null;
      $('measure').textContent=viewSettings(currentView).note;
    }
    if (!enabled && matchMedia('(max-width:730px)').matches) window.scrollTo(0,0);
    updateHint();
    syncActions();
    if (enabled) tour?.advance('measure');
    else tour?.render();
    requestDraw();
  }
  const inspector=$('inspector');
  function setPanel(open) {
    if (inspector.hidden===!open) return;
    const caption=document.querySelector('.caption');
    const before=caption.getBoundingClientRect().top;
    const height=canvas.clientHeight,width=canvas.clientWidth,top=$('stage').offsetTop;
    inspector.hidden=!open;
    $('panelToggle').setAttribute('aria-expanded',String(open));
    $('toggleControls').setAttribute('aria-pressed',String(!open && showControls && !measuring && !panMode));
    if (open) {
      document.querySelector('.sheet-body').scrollTop=0;
      $('items').querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    if (motionAllowed()) {
      // 布局只变一次。用变换消化工具栏位移，避免逐帧重设 WebGL 缓冲区。
      const delta=before-caption.getBoundingClientRect().top;
      const easing={duration:240,easing:'cubic-bezier(.22,.78,.22,1)'};
      caption.getAnimations().forEach(a=>a.cancel());
      caption.animate([{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}],easing);
      const after=canvas.clientHeight;
      if (height>0 && after>0 && framed) {
        const scale=Math.min(height,width)/Math.min(after,canvas.clientWidth);
        const dx=(width-canvas.clientWidth)*.5;
        const dy=top-$('stage').offsetTop+(height-after)*.5;
        for (const surface of [canvas,$('rulers')]) {
          surface.getAnimations().forEach(a=>a.cancel());
          surface.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'},
            {transform:'translate(0,0) scale(1)'}],easing);
        }
      }
    }
    drawItems();
  }
  $('panelToggle').onclick=()=>setPanel(inspector.hidden);
  for (const b of document.querySelectorAll('.fold')) b.onclick=()=>setPanel(false);
  const grip=$('sheetGrip');
  let pull=null;
  grip.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0) return;
    grip.setPointerCapture(e.pointerId);
    pull={id:e.pointerId,y:e.clientY,time:performance.now()};
  };
  grip.onpointermove=e=>{
    if (pull?.id!==e.pointerId) return;
    const distance=e.clientY-pull.y;
    inspector.style.transform='translateY('+(distance>0 ? distance : distance*.08)+'px)';
  };
  grip.onpointerup=grip.onpointercancel=e=>{
    if (pull?.id!==e.pointerId) return;
    const distance=e.clientY-pull.y;
    const speed=distance/Math.max(1,performance.now()-pull.time);
    pull=null;
    inspector.style.transform='';
    if (e.type==='pointerup' && (Math.abs(distance)<5 || distance>58 || speed>.35)) setPanel(false);
  };
  grip.onclick=e=>{ if (!e.detail) setPanel(false); };
  $('toggleRulers').onclick=()=>toggleMeasurements(!measuring);
  $('rulers').hidden=true;

  const ray=new T.Raycaster();
  const pointer=new T.Vector2();
  const plane=new T.Plane(new T.Vector3(0,1,0));
  const hit=new T.Vector3();
  let drag=null;
  let tap=null;
  let previousTap=null;
  let actionTimer;
  let focusTimer;
  function pointRay(event) {
    const rect=canvas.getBoundingClientRect();
    pointer.set(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height);
    ray.setFromCamera(pointer,camera);
  }
  function pickSurface(event) {
    pointRay(event);
    const visible=[];
    scene.traverseVisible(object=>{
      if (object.isMesh && object!==surfacePlane && !object.material.transparent) visible.push(object);
    });
    return ray.intersectObjects(visible,false).find(hit=>hit.object.parent!==shell.end ||
      (hit.point.z<=shell.end.userData.cutoff && hit.point.y<=262));
  }
  function focusPoint(target, distance) {
    if (inRoom()) return;
    framed=false;
    const direction=transition ? transition.end.clone().sub(transition.to) : camera.position.clone().sub(controls.target);
    const clamped=T.MathUtils.clamp(distance,controls.minDistance,controls.maxDistance);
    moveCamera(target,target.clone().addScaledVector(direction.normalize(),clamped),true,transition?.fov ?? camera.fov);
    $('focusMark').hidden=false;
    clearTimeout(focusTimer);
    focusTimer=setTimeout(()=>{ $('focusMark').hidden=true; },750);
  }
  function focusSelected() {
    const item=selected();
    if (!item || inRoom()) return;
    if (measuring) toggleMeasurements(false);
    const name=zones[item.surface].view;
    revealItem(item);
    if (name!==currentView || inCloset(item) || item.surface.startsWith('small') || layout.isDrawer(item.surface)) setView(name);
    const p=pose(fullRoom() ? item.bed : state.bed,item.surface);
    const slide=layout.isDrawer(item.surface) ? model.drawerTravel : 0;
    const b=layout.transform(bounds(item),{...p,z:p.z+p.sz*slide});
    const target=new T.Vector3(b.x+b.w/2,b.y+b.h/2,b.z+b.d/2);
    const size=Math.max(b.h,Math.hypot(b.w,b.d)/Math.min(1,camera.aspect));
    focusPoint(target,Math.max(65,size*2.45));
  }
  $('focusItem').onclick=focusSelected;
  const partNames={upperL:'上柜门',upperR:'上柜门',lowerL:'下柜门',lowerR:'下柜门',
    small:'小柜门',drawer1:'下抽屉',drawer2:'中抽屉',drawer3:'上抽屉'};
  function actionFor(pick) {
    if (!pick || measuring || panMode) return null;
    let part,bed,row;
    for (let obj=pick.object;obj;obj=obj.parent) {
      if (obj.userData.part) part=obj.userData.part;
      if (obj.userData.bed) bed=obj.userData.bed;
      if (obj.userData.row!=null) row=obj.userData.row;
      if (obj.userData.id!=null) {
        const item=state.items.find(i=>i.id===obj.userData.id);
        if (item && !layout.belongs(item,state.bed)) bed=item.bed;
        else return item ? {text:'调整'+item.name,run:()=>setPanel(true)} : null;
      }
    }
    if (part==='entry' || part==='balcony') {
      const name=part==='entry' ? '入户门' : '阳台门';
      return {text:(isOpen(part) ? '关闭' : '打开')+name,run:()=>togglePart(part)};
    }
    if (inRoom()) return null;
    if (currentView==='room') {
      if (!bed && row!=null) bed=layout.beds.find(b=>b.row===row && b.window===layout.byKey[state.bed].window).key;
      if (bed) return {text:'进入 '+layout.title(bed),run:()=>{
        switchBed(bed,true);
        if (row!=null) setView('stairs');
      }};
    }
    if (currentView==='desk' || currentView==='bed') {
      const zone=zones[currentView],surface=currentView;
      const x=pick.point.x*handed()-zone.x,z=pick.point.z-zone.z;
      if (Math.abs(pick.point.y-zone.y)<.15 && inRange(x,0,zone.w) && inRange(z,0,zone.d)) {
        return {text:'在这里放物品',run:()=>openCreate(surface,{surface,x,z})};
      }
    }
    if (part==='ports') return {text:currentView==='ports' ? '返回桌下' : '查看插座与网口',run:()=>togglePart('ports')};
    if (part) return {text:(isOpen(part) ? '关上' : '打开')+partNames[part],run:()=>togglePart(part)};
    if (row!=null && currentView!=='stairs') return {text:'查看楼梯柜',run:()=>setView('stairs')};
    if (bed && currentView==='station') {
      const {x,y}=pick.point;
      const name=y>=175 ? 'bed' : x*handed()< -17.6 ? 'closet' : y<73.5 ? 'under' : 'desk';
      return {text:'查看'+views[name].title,run:()=>setView(name)};
    }
    return null;
  }
  document.addEventListener('keydown',event=>{
    if (!$('aiGuide').hidden || event.target.closest('input,select,textarea,dialog') || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.toLowerCase()==='f') focusSelected();
    if (event.key==='Escape') {
      if (!inspector.hidden) setPanel(false);
      else if (panMode) setPan(false);
      else if (measuring) toggleMeasurements(false);
      else if (!$('tour').hidden) tour.close();
    }
  });
  function finishTap(event) {
    if (!tap || event.pointerId!==tap.id) return;
    const now=performance.now();
    const candidate=tap;
    tap=null;
    if (now-candidate.time>350 || Math.hypot(event.clientX-candidate.x,event.clientY-candidate.y)>7) return;
    const label=measuring && rulers.hitTest(event.clientX,event.clientY);
    if (label) {
      previousTap=null;
      focusDimension(label);
      return;
    }
    if (previousTap && now-previousTap.time<300 &&
        Math.hypot(event.clientX-previousTap.x,event.clientY-previousTap.y)<22) {
      clearTimeout(actionTimer);
      previousTap=null;
      const pick=pickSurface(event);
      if (pick) focusPoint(pick.point.clone(),camera.position.distanceTo(pick.point)*.62);
    } else {
      previousTap={time:now,x:event.clientX,y:event.clientY};
      const action=actionFor(candidate.pick);
      if (action) {
        clearTimeout(actionTimer);
        actionTimer=setTimeout(()=>{
          if (!drag && !tap && !panMode && !measuring) action.run();
          previousTap=null;
        },300);
      }
    }
  }
  // 让 OrbitControls 始终收到触点。第二指加入时，交还给双指平移与缩放。
  canvas.addEventListener('pointerdown',event=>{
    $('hoverLabel').hidden=true;
    clearTimeout(actionTimer);
    const modified=event.shiftKey || event.ctrlKey || event.metaKey;
    if (event.pointerType!=='touch') {
      if (event.button===2) {
        tap=previousTap=null;
        event.stopPropagation(); // 不让 OrbitControls 捕获右键指针。
        return;
      }
      if (event.button===1) event.preventDefault();
      // OrbitControls 遇到修饰键会交换旋转与平移，避免平移模式下再按 Shift 反转。
      controls.mouseButtons.LEFT=panMode && !modified ? panMouse : rotateMouse;
      controls.mouseButtons.MIDDLE=modified ? rotateMouse : panMouse;
    }
    if (!event.isPrimary || event.button!==0 || modified) {
      tap=previousTap=null;
      if (drag) endDrag(true);
      return;
    }
    tap={id:event.pointerId,x:event.clientX,y:event.clientY,time:performance.now()};
    if (panMode || measuring) return;
    const pick=pickSurface(event);
    tap.pick=pick;
    if (inRoom()) return;
    const item=pick && state.items.find(it=>it.id===pick.object.parent.userData.id);
    if (!item || !layout.belongs(item,state.bed)) return;
    const p=itemPose(item);
    const zone=layout.transform(zoneOf(item),p);
    plane.constant=-pick.point.y;
    if (!ray.ray.intersectPlane(plane,hit)) return;
    controls.enableRotate=false;
    transition=null;
    selectItem(item.id,false);
    drag={id:event.pointerId,item,x:hit.x,z:hit.z,p,before:JSON.stringify(state),
      startX:item.x,startZ:item.z,clientX:event.clientX,clientY:event.clientY};
    surfacePlane.scale.set(zone.w,zone.d,1);
    surfacePlane.position.set(zone.x+zone.w/2,zone.y+.09,zone.z+zone.d/2);
  },true);
  let hoverFrame=0;
  function clearHover() {
    cancelAnimationFrame(hoverFrame);
    $('hoverLabel').hidden=true;
    canvas.style.cursor='';
  }
  canvas.addEventListener('pointerleave',clearHover);
  canvas.addEventListener('pointermove',event=>{
    if (event.pointerType==='mouse' && !event.buttons && !drag && !transition) {
      clearHover();
      hoverFrame=requestAnimationFrame(()=>{
        const label=$('hoverLabel');
        const action=measuring || panMode ? null : actionFor(pickSurface(event));
        const dimension=measuring && rulers.hitTest(event.clientX,event.clientY);
        const active=action || dimension;
        canvas.style.cursor=active ? 'pointer' : '';
        if (active) {
          label.textContent=dimension ? dimension.label : action.text;
          label.hidden=false;
          const rect=canvas.getBoundingClientRect();
          label.style.left=Math.min(event.clientX-rect.left+12,rect.width-label.offsetWidth-6)+'px';
          label.style.top=Math.max(4,event.clientY-rect.top-label.offsetHeight-10)+'px';
        }
      });
    }
    if (tap && Math.hypot(event.clientX-tap.x,event.clientY-tap.y)>7) tap=previousTap=null;
    if (!drag || event.pointerId!==drag.id) return;
    if (!surfacePlane.visible && Math.hypot(event.clientX-drag.clientX,event.clientY-drag.clientY)<5) return;
    surfacePlane.visible=true;
    tap=previousTap=null;
    pointRay(event);
    if (!ray.ray.intersectPlane(plane,hit)) return;
    const item=drag.item;
    item.x=drag.startX+(hit.x-drag.x)*drag.p.sx;
    item.z=drag.startZ+(hit.z-drag.z)*drag.p.sz;
    keepOnSurface(item);
    drawItems();
    updateStatus();
  });
  function endDrag(cancel) {
    if (cancel) {
      drag.item.x=drag.startX;
      drag.item.z=drag.startZ;
      drawItems();
      updateStatus();
    } else if (JSON.stringify(state)!==drag.before) remember(drag.before);
    controls.enableRotate=true;
    surfacePlane.visible=false;
    drag=null;
    drawItems();
    save();
  }
  canvas.addEventListener('pointerup',event=>{
    if (drag && event.pointerId===drag.id) endDrag(false);
    finishTap(event);
  },true);
  function cancelGesture(event) {
    if (drag && event.pointerId===drag.id) endDrag(true);
    tap=null;
  }
  canvas.addEventListener('pointercancel',cancelGesture,true);
  canvas.addEventListener('lostpointercapture',cancelGesture,true);

  // 对外统一用面向床位时的左后角作原点，镜像床位在这里转换。只分享选定区域。
  function planningContext(key) {
    const zone=zones[key],bed=layout.byKey[state.bed];
    const local=(name,b)=>{
      const x=b.x-zone.x;
      return {name,x:round(handed()<0 ? zone.w-x-b.w : x),z:round(b.z-zone.z),y:round(b.y-zone.y),
        w:b.w,d:b.d,h:b.h};
    };
    const obstacles=[];
    for (const [name,x,y,z,w,h,d] of model.blocks) {
      const b={x,y,z,w,h,d};
      if (overlap(zone,b)) obstacles.push(local(handed()<0 ? name.replace('右侧','左侧') : name,b));
    }
    const items=currentItems().filter(it=>it.surface===key).map(it=>local(it.name,bounds(it)));
    return {bed,zone,items,obstacles,view:currentView,selected:selected()?.surface};
  }
  function validatePlan(key,proposals) {
    const batch=proposals.map((p,i)=>{
      const preset=presets.find(option=>option.kind!=='custom' && p.name.includes(option.name)) || presets[0];
      return {...preset,...p,bed:state.bed,id:state.next+i,surface:key,turned:false,
        x:handed()<0 ? round(zones[key].w-p.x-p.w) : p.x};
    });
    const all=state.items.concat(batch);
    for (const item of batch) {
      const errors=checkItem(item,all);
      if (errors.length) return {error:'「'+item.name+'」'+errors[0]};
    }
    return {items:batch};
  }
  function applyPlan(batch) {
    pages.close();
    remember();
    state.items.push(...batch);
    state.next+=batch.length;
    state.selected=batch[0].id;
    if (measuring) toggleMeasurements(false);
    setPanel(false);
    setPan(false);
    for (const item of batch) rebuildItem(item);
    revealItem(selected());
    syncEditor();
    setView(zoneOf(selected()).view);
    save();
    $('planResult').querySelector('span').textContent='已放入 '+batch.length+' 件物品';
    $('planResult').hidden=false;
    clearTimeout(planTimer);
    planTimer=setTimeout(()=>{$('planResult').hidden=true;},6500);
  }
  $('undoPlan').onclick=()=>$('undo').click();
  const planning=createPlanning({context:planningContext,validate:validatePlan,apply:applyPlan});
  $('replayTour').addEventListener('click',()=>{
    setPanel(false);
    if (inRoom()) setView('station',false);
  });
  surfacePlane.visible=false;
  restoreScene();
  tour=createTour({openPlan:pages.open});
  resize();
  $('views').classList.add('tab-ready');
  pages.start(()=>{
    if (!$('tour').hidden) tour.close();
    planning.prepare();
    return layout.byKey[state.bed];
  });
  if (params.get('guide')==='tour') $('replayTour').click();
  model.ready.then(()=>requestDraw());
  new ResizeObserver(resize).observe(canvas);
})();
