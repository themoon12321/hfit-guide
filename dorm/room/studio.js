(() => {
  'use strict';
  const T = THREE;
  const model = DormModel;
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
  for (const button of document.querySelectorAll('[data-close]')) button.onclick=()=>button.closest('dialog').close();
  $('download').onclick=()=>$('files').showModal();
  $('guide').onclick=()=>$('help').showModal();
  const canvas = $('scene');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) {
    $('problem').hidden = false;
    document.querySelectorAll('main button, #settings, #guide').forEach(button=>button.disabled=true);
    return;
  }
  const renderer = new T.WebGLRenderer({canvas, context:gl, antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 1, 5500);
  const rulers = createRulers($('rulers'), camera);
  const controls = new T.OrbitControls(camera,canvas);
  const {LEFT:rotateMouse, RIGHT:panMouse} = controls.mouseButtons;
  // 右键交还给浏览器手势。按下滚轮平移，转动滚轮仍然缩放。
  controls.mouseButtons.RIGHT = null;
  canvas.addEventListener('contextmenu',event=>event.stopPropagation(),true);
  const rotateTouch = controls.touches.ONE;
  controls.zoomToCursor = true;
  controls.enableDamping = false;
  controls.minDistance = 12;
  controls.maxDistance = 2300;
  controls.maxPolarAngle = Math.PI * .495;
  controls.minPolarAngle = .035;
  controls.screenSpacePanning = true;
  const sun = new T.DirectionalLight(0xffecd7,1.9);
  sun.position.set(395,485,325);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias = .1;
  sun.shadow.bias = -.00018;
  Object.assign(sun.shadow.camera,{near:5,far:1600,left:-410,right:410,top:410,bottom:-410});
  sun.shadow.camera.updateProjectionMatrix();
  const sky = new T.HemisphereLight(0xf5f8ff,0xffefdf,1.58);
  const fill = new T.DirectionalLight(0xe5efff, .71);
  fill.position.set(-225,175,280);
  scene.add(sun,sun.target,sky,fill);

  const storageKey = 'hfit-dorm-studio-v1';
  const presets = [
    { kind:'custom', name:'自定义', w:30, d:20, h:15, color:'#cc875c', surface:'desk' },
    { kind:'monitor', name:'显示器', w:60.5, d:20, h:45, color:'#303b41', surface:'desk' },
    { kind:'box', name:'收纳箱', w:38, d:27, h:24, color:'#bf8255', surface:'upper' },
    { kind:'mat', name:'床垫', w:190, d:85, h:6, color:'#83a9b1', surface:'bed' },
    { kind:'rack', name:'置物架', w:50, d:38, h:150, color:'#566e68', surface:'side' }
  ];
  const fields = [['w','宽'],['d','深'],['h','高']];
  const surfaces = model.surfaces({side:57,aisle:160});
  const defaults = {
    config:{side:photo==='P02' ? 22 : 57,aisle:160}, next:2,
    items:[{...presets[1],id:1,x:6,z:17,turned:false}], selected:1
  };
  const inRange = (n,min,max) => Number.isFinite(n) && n >= min && n <= max;
  const round = x => Math.round(x*10)/10;
  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved || !inRange(saved.config.side,1,250) || !inRange(saved.config.aisle,40,500) ||
          !Array.isArray(saved.items) || !Number.isSafeInteger(saved.next)) return defaults;
      const ids = new Set();
      for (const item of saved.items) {
        if (!Object.hasOwn(surfaces,item.surface) || !Number.isSafeInteger(item.id) ||
            ids.has(item.id) || item.id >= saved.next || typeof item.name !== 'string' ||
            !Number.isFinite(item.x) || !Number.isFinite(item.z) ||
            !fields.every(([key]) => inRange(item[key],.1,500)) ||
            !presets.some(p => p.kind === item.kind && p.color === item.color)) return defaults;
        ids.add(item.id);
      }
      if (!ids.has(saved.selected)) saved.selected = saved.items[0]?.id ?? null;
      return saved;
    } catch {
      return defaults;
    }
  }
  let state = loadState();
  let zones = model.surfaces(state.config);
  let currentView = 'station';
  let panMode = false;
  let measuring = false;
  let allDimensions = false;
  let overviewView = 'station';
  let dimensions = DormDimensions.measurements(state.config);
  let chosen = null;
  const touchDevice = matchMedia('(pointer: coarse)');
  $('exportLayout').hidden=false;
  $('exportLayout').onclick=()=>{
    const items=state.items.map(item=>({...item,worldBounds:bounds(item),conflicts:checkItem(item)}));
    const data=DormDimensions.describe(state.config,items);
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
  function save() {
    try {
      localStorage.setItem(storageKey,JSON.stringify(state));
      $('saved').textContent = '布局保存在当前浏览器';
    } catch {
      $('saved').textContent = '浏览器无法保存，本次仍可试摆';
    }
  }
  function remember(previous = JSON.stringify(state)) {
    history.push(previous);
    if (history.length > 40) history.shift();
    $('undo').disabled = false;
  }
  const selected = () => state.items.find(item => item.id === state.selected);
  const inCloset = item => item?.surface==='upper' || item?.surface==='lower';
  let cabinetOpen = photo==='C02' || photo==='C03' || (!photo && inCloset(selected()));
  let fromFoot = photo==='B01';
  const widthOf = item => item.turned ? item.d : item.w;
  const depthOf = item => item.turned ? item.w : item.d;

  // 所有包围盒都在同一世界坐标系内计算，恰好接触允许摆放。
  function bounds(item) {
    const zone = zones[item.surface];
    return { x:zone.x+item.x, y:zone.y, z:zone.z+item.z, w:widthOf(item), d:depthOf(item), h:item.h };
  }
  function overlap(a,b) {
    return a.x < b.x+b.w-.001 && b.x < a.x+a.w-.001 &&
      a.y < b.y+b.h-.001 && b.y < a.y+a.h-.001 &&
      a.z < b.z+b.d-.001 && b.z < a.z+a.d-.001;
  }
  function checkItem(item) {
    const zone = zones[item.surface];
    const size = bounds(item);
    const errors = [];
    for (const [label,limit,used] of [['宽度',zone.w,size.w],['深度',zone.d,size.d],['高度',zone.h,size.h]]) {
      if (used > limit+.001) errors.push(label+'多出 '+round(used-limit)+' cm');
    }
    if (item.x < -.001 || item.z < -.001 || item.x+size.w > zone.w+.001 || item.z+size.d > zone.d+.001) {
      if (!errors.length) errors.push('底面越过边缘');
    }
    for (const [name,x,y,z,w,h,d] of model.blocks) {
      if (overlap(size,{x,y,z,w,h,d})) errors.push('碰到'+name);
    }
    for (const other of state.items) {
      if (item.id !== other.id && overlap(size,bounds(other))) errors.push('与「'+other.name+'」重叠');
    }
    return [...new Set(errors)];
  }
  function initialPosition(item) {
    const zone = zones[item.surface];
    const maxX = Math.max(0,zone.w-widthOf(item));
    const maxZ = Math.max(0,zone.d-depthOf(item));
    item.x = round(maxX/2);
    item.z = round(maxZ/2);
    if (!checkItem(item).length) return;
    // 同时尝试贴边、相邻物品边缘和书架前沿，保留无法放下的物品供调整。
    const xs = [0,maxX], zs = [maxZ,0];
    for (const other of state.items) {
      if (other.surface === item.surface && other.id !== item.id) {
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
    const zone=zones[item.surface];
    item.x=round(T.MathUtils.clamp(item.x,0,Math.max(0,zone.w-widthOf(item))));
    item.z=round(T.MathUtils.clamp(item.z,0,Math.max(0,zone.d-depthOf(item))));
  }

  const furniture = model.createFurniture();
  const neighbors = model.createNeighbors(furniture);
  const room = new T.Group();
  scene.add(furniture.station, furniture.stairs, neighbors, room);
  let shell, roomShell;
  const itemMeshes = new Map();
  const surfacePlane = new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    color:0x39c6a2, transparent:true, opacity:.12, depthWrite:false, side:T.DoubleSide
  }));
  surfacePlane.rotation.x=-Math.PI/2;
  scene.add(surfacePlane);

  function buildRoom() {
    const depth = 202+state.config.aisle;
    const right = 101+state.config.side;
    const left = zones.aisle.x;
    if (shell) {
      for (const part of [...Object.values(shell), ...Object.values(roomShell)]) model.disposeGroup(part);
    }
    shell = model.roomShell(-162,right,157);
    roomShell = model.roomShell(left,right,depth);
    scene.add(...Object.values(shell));
    room.add(...Object.values(roomShell));
    for (const other of neighbors.children) if (other.scale.z<0) other.position.z=depth;
  }

  const views = {
    stairs: {title:'楼梯柜', note:'踏步宽 60 cm · 底阶高 41.5 cm', ref:'S01', target:[-129,78,64], dir:[-.09,.64,1], span:[163,237]},
    inside: {title:'过道视角', note:'模拟视高 155 cm', ref:'B02'},
    station: {title:'单人床位', note:'床板 195 × 90 cm · 桌高 76 cm', ref:'C01', target:[-7,145,52], dir:[.42,.35,1], span:[408,393]},
    desk: {title:'书桌', note:'宽 115.5 × 深 53.4 cm', ref:'D01', target:[40,109,37], dir:[.23,.19,1], span:[168,145]},
    under: {title:'桌下', note:'净宽 73 cm · 前挡板下沿 65.4 cm', ref:'D03', target:[22,41,40], dir:[.14,.06,1], span:[150,127]},
    bed: {title:'床铺', note:'长 195 × 宽 90 cm', ref:'B01', target:[0,192,51], dir:[.24,1.45,1], span:[284,215]},
    closet: {title:'衣柜', note:'内宽 77.3 × 深 55.8 cm', ref:'C02', target:[-57.75,91,43], dir:[.11,.06,1], span:[163,224]},
    side: {title:'床侧', ref:'P01', target:[100,92,52], dir:[-.24,.58,1], span:[220,260]},
    room: {title:'四人间推演', ref:'P01', target:[0,98,180], dir:[-.24,1.65,1], span:[810,740]}
  };
  if (Object.hasOwn(views,params.get('view')) && params.get('view') !== 'inside') currentView=params.get('view');
  let viewRef = 'C01';
  let transition = null;
  let pendingFrame = 0;
  function requestDraw(shadows = false) {
    if (shadows) renderer.shadowMap.needsUpdate=true;
    if (!pendingFrame) pendingFrame=requestAnimationFrame(draw);
  }
  function draw(time) {
    pendingFrame=0;
    if (transition) {
      const amount = Math.min(1,(time-transition.time)/420);
      const eased = 1-Math.pow(1-Math.max(0,amount),3);
      camera.position.lerpVectors(transition.start,transition.end,eased);
      controls.target.lerpVectors(transition.from,transition.to,eased);
      setLens(T.MathUtils.lerp(transition.startFov,transition.fov,eased));
      if (amount === 1) transition=null;
      else requestDraw();
      controls.update();
    }
    const whole = currentView === 'room' || currentView === 'inside';
    const activeShell = whole ? roomShell : shell;
    const showWindow = camera.position.x < 101+state.config.side;
    const showBack = camera.position.z > 0;
    if (activeShell.end.visible !== showWindow || activeShell.back.visible !== showBack) {
      renderer.shadowMap.needsUpdate=true;
    }
    activeShell.end.visible = showWindow;
    activeShell.back.visible = showBack;
    renderer.render(scene,camera);
    if (measuring) {
      const lines=dimensions.filter(entry=>{
        if (entry.photoOnly) return false;
        if (chosen) return entry === chosen;
        if (allDimensions) return entry.view!=='room' || currentView==='room';
        if (currentView==='station') return entry.overview;
        if (currentView==='room') return entry.view==='room' || entry.overview;
        if (currentView==='closet') return entry.view==='closet' && (entry.ref!=='C01')===cabinetOpen;
        return entry.view===currentView;
      });
      rulers.paint(lines,chosen,renderer.getPixelRatio());
    }
  }
  function updateHint() {
    if (currentView==='inside') {
      $('hint').textContent='拖动转头 · ＋ / − 沿过道移动';
    } else if (panMode) {
      $('hint').textContent='拖动平移 · 再点「平移」退出';
    } else if (measuring) {
      $('hint').textContent='单位 cm · 在尺寸表中点选细节';
    } else {
      $('hint').textContent=touchDevice.matches ? '单指旋转 · 双指平移或缩放 · 双点聚焦' : '左键旋转 · Shift + 左键平移 · 双击聚焦';
    }
  }
  function setPan(enabled) {
    panMode=enabled;
    controls.touches.ONE=enabled ? 1 : rotateTouch; // THREE.TOUCH.PAN
    $('pan').setAttribute('aria-pressed',String(enabled));
    canvas.classList.toggle('panning',enabled);
    updateHint();
  }
  $('pan').onclick=()=>setPan(!panMode);
  touchDevice.addEventListener('change',updateHint);
  function syncVisibility() {
    const full = currentView === 'room' || currentView === 'inside';
    roomShell.closed.visible = currentView === 'inside';
    neighbors.visible=room.visible=full;
    shell.floor.visible=shell.back.visible=!full;
    shell.end.visible=!full;
    furniture.platform.visible=!['desk','under','closet'].includes(currentView);
    furniture.cabinetDoors.visible=currentView==='closet' ? !cabinetOpen : !state.items.some(inCloset);
    for (const item of state.items) {
      const group = itemMeshes.get(item.id);
      group.visible = (item.surface !== 'aisle' || full) && (item.surface !== 'bed' || furniture.platform.visible)
        && (!inCloset(item) || !furniture.cabinetDoors.visible);
    }
    $('detailView').hidden=currentView!=='closet' && currentView!=='bed';
    $('detailView').textContent=currentView==='closet' ? (cabinetOpen ? '看柜门' : '看柜内') : (fromFoot ? '俯看床铺' : '从床尾看');
    $('roomNote').hidden = !full;
    $('inside').textContent = currentView === 'inside' ? '回到全屋' : '走进过道';
    $('pan').hidden=currentView==='inside';
    $('focusItem').disabled=!selected() || currentView==='inside';
    updateHint();
    requestDraw(true);
  }
  function viewSettings(name) {
    const view = {...views[name]};
    if (name === 'side') {
      view.target=[101+state.config.side/2,89,52];
      view.note='净宽 '+state.config.side+' × 深 101 cm';
      view.ref=zones.side.ref;
      view.span=[Math.max(210,state.config.side+120),260];
    }
    if (name === 'room') {
      const aisle=zones.aisle;
      view.target=[aisle.x+aisle.w/2,95,101+aisle.d/2];
      view.span=[aisle.w+260,495+aisle.d*1.35];
      view.note='过道 '+aisle.d+' cm · 可在空间设置中校准';
    }
    if (name === 'station') {
      view.target=[(state.config.side-61)/2,142,48];
      view.span=[367+state.config.side,446];
    }
    if (name==='closet' && !cabinetOpen) {
      view.ref='C01';
      view.note='外宽 80.3 × 高 167 cm';
      view.target=[-57.75,89,66.9];
      view.dir=[.04,.08,1];
      view.span=[135,205];
    } else if (name==='closet' && selected()?.surface==='lower') view.ref='C03';
    if (name==='bed' && fromFoot) {
      view.target=[-17,190,50.5];
      view.dir=[-.81,1,0];
      view.span=[172,204];
      view.fov=52;
    }
    return view;
  }
  function setLens(fov) {
    if (camera.fov===fov) return;
    camera.fov=fov;
    camera.updateProjectionMatrix();
  }
  function moveCamera(target,end,animated=true,fov=camera.fov) {
    if (animated && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      transition={time:performance.now(), start:camera.position.clone(),end,from:controls.target.clone(),to:target,
        startFov:camera.fov,fov};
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
    const wasInside = currentView === 'inside';
    const inside = name === 'inside';
    currentView=name;
    if (!fromList) allDimensions=false;
    if (name==='closet' && measurement) cabinetOpen=measurement.ref!=='C01';
    const view=viewSettings(name);
    if (inside) setPan(false);
    chosen=measurement;
    controls.minDistance=inside ? .1 : 12;
    controls.enableZoom=controls.enablePan=!inside;
    controls.rotateSpeed=inside ? -.32 : 1;
    controls.maxPolarAngle=inside ? Math.PI*.9 : Math.PI*.495;
    const fov=inside ? 72 : view.fov || 34;
    if (inside) {
      view.target=[-212,155,101+state.config.aisle/2];
      view.dir=[-1,.16,.26];
      view.span=[0,0];
    }
    const target=new T.Vector3(...view.target);
    const tangent=Math.tan(T.MathUtils.degToRad(fov/2));
    const widthFit=view.span[0]/(2*tangent*camera.aspect);
    const heightFit=view.span[1]/(2*tangent);
    let distance=inside ? .2 : Math.max(widthFit,heightFit);
    if (measurement) {
      const half=new T.Vector3(...measurement.end).sub(new T.Vector3(...measurement.start)).multiplyScalar(.5);
      target.fromArray(measurement.start).add(half);
      const fit=(measurement.value*1.16+28)/(2*tangent*Math.min(1,camera.aspect));
      distance=Math.min(distance, Math.max(105,fit));
      if (measurement.ref==='D10' || measurement.ref==='D09') view.dir=[.08,.85,1];
      if (measurement.ref==='B02') view.dir=[.35,.2,1];
      if (name==='closet' && half.z) view.dir=[.68,.48,1];
      // 从床尾看，靠近相机的半段在屏幕上更长。按最近端的深度校验两端留白。
      const back=new T.Vector3(...view.dir).normalize();
      const right=new T.Vector3(0,1,0).cross(back).normalize();
      const up=back.clone().cross(right);
      const extent=Math.max(Math.abs(half.dot(right))/camera.aspect,Math.abs(half.dot(up)));
      distance=Math.max(distance,Math.abs(half.dot(back))+extent/(tangent*.8));
    }
    const end=new T.Vector3(...view.dir).normalize().multiplyScalar(distance).add(target);
    viewRef=measurement?.ref || view.ref;
    $('photoLink').hidden=name==='room' || inside;
    $('viewName').textContent=view.title;
    $('measure').textContent=measurement ? measurement.label+' '+DormDimensions.format(measurement)+' cm' : view.note;
    const navView = inside ? 'room' : name;
    for (const button of $('views').children) button.setAttribute('aria-pressed',String(button.dataset.view===navView));
    syncVisibility();
    moveCamera(target,end,animated && !inside && !wasInside,fov);
    if (measuring && !fromList) refreshDimensions();
  }
  controls.addEventListener('change',()=>requestDraw());
  controls.addEventListener('start',()=>{transition=null;});
  let initialSize=true;
  function resize() {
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
    } else {
      if (currentView!=='inside' && previousAspect!==camera.aspect) {
        const adjustment=Math.min(1,previousAspect)/Math.min(1,camera.aspect);
        const relative=camera.position.clone().sub(controls.target).multiplyScalar(adjustment);
        camera.position.copy(controls.target).add(relative);
        controls.update();
      }
      requestDraw();
    }
  }
  $('views').addEventListener('click',e=>{
    if (e.target.dataset.view) setView(e.target.dataset.view);
  });
  $('homeView').onclick=()=>setView(currentView);
  $('detailView').onclick=()=>{
    if (currentView==='closet') cabinetOpen=!cabinetOpen;
    if (currentView==='bed') fromFoot=!fromFoot;
    setView(currentView);
  };
  $('inside').onclick=()=>{
    if (measuring) toggleMeasurements(false);
    setView(currentView==='inside' ? 'room' : 'inside');
  };
  function zoom(factor) {
    transition=null;
    if (currentView==='inside') {
      const x=T.MathUtils.clamp(controls.target.x+(factor<1 ? 35 : -35),zones.aisle.x+22,101+state.config.side-22);
      camera.position.x+=x-controls.target.x;
      controls.target.x=x;
      controls.update();
      requestDraw();
      return;
    }
    const relative=camera.position.clone().sub(controls.target);
    relative.setLength(T.MathUtils.clamp(relative.length()*factor,controls.minDistance,controls.maxDistance));
    camera.position.copy(controls.target).add(relative);
    controls.update();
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
  function drawItems() {
    for (const item of state.items) {
      const group=itemMeshes.get(item.id);
      const b=bounds(item);
      group.position.set(b.x+b.w/2,b.y,b.z+b.d/2);
      group.rotation.y=item.turned ? Math.PI/2 : 0;
      const invalid=checkItem(item).length>0;
      group.userData.edge.visible=item.id===state.selected || invalid;
      group.userData.edge.material.color.setHex(invalid ? 0xea4527 : 0x198561);
    }
    requestDraw(true);
  }
  function syncList() {
    const list=$('items');
    list.replaceChildren();
    $('count').textContent=state.items.length;
    for (const item of state.items) {
      const button=document.createElement('button');
      button.className='item';
      button.dataset.id=item.id;
      button.setAttribute('aria-pressed',String(item.id===state.selected));
      const name=document.createElement('span');
      name.textContent=item.name;
      const meta=document.createElement('small');
      meta.textContent=zones[item.surface].name+' · '+[widthOf(item),depthOf(item),item.h].join(' × ');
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
    const z=zones[item.surface];
    $('state').textContent=errors.length ? '需要调整' : '当前摆放没有重叠';
    $('clearance').textContent=errors.length ? errors.join('，') :
      '距左 '+round(item.x)+' · 右 '+round(z.w-item.x-widthOf(item))+' · 后 '+round(item.z)+' · 前 '+round(z.d-item.z-depthOf(item))+' cm';
    for (const axis of ['x','z']) {
      const input=axis==='x' ? $('posX') : $('posZ');
      const limit=axis==='x' ? z.w-widthOf(item) : z.d-depthOf(item);
      input.min=Math.min(0,item[axis]);
      input.max=Math.max(0,round(limit),item[axis]);
      input.value=item[axis];
      input.disabled=Number(input.min)===Number(input.max);
      input.nextElementSibling.textContent=round(item[axis])+' cm';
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
    if (inCloset(selected())) cabinetOpen=true;
    syncEditor();
    if (focus) setView(zones[selected().surface].view);
    save();
  }
  function restoreScene() {
    for (const obj of itemMeshes.values()) model.disposeGroup(obj);
    itemMeshes.clear();
    zones=model.surfaces(state.config);
    dimensions=DormDimensions.measurements(state.config);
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
  function reposition(item) {
    initialPosition(item);
    if (inCloset(item)) cabinetOpen=true;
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
    state.selected=state.items.at(-1)?.id ?? null;
    syncEditor();
    save();
  };
  $('undo').onclick=()=>{
    if (!history.length) return;
    state=JSON.parse(history.pop());
    if (inCloset(selected())) cabinetOpen=true;
    $('undo').disabled=!history.length;
    restoreScene();
    setView(selected() ? zones[selected().surface].view : 'station');
    save();
  };
  let activePreset=presets[0];
  function pickPreset(preset) {
    activePreset=preset;
    $('newName').value=preset.kind==='custom' ? '自定义物品' : preset.name;
    const focused = Object.keys(zones).find(key=>zones[key].view===currentView);
    $('newSurface').value=preset.kind==='custom' && focused ? focused : preset.surface;
    for (const [axis] of fields) $('new-'+axis).value=preset[axis];
    for (const button of $('presets').children) button.setAttribute('aria-pressed',String(button.dataset.kind===preset.kind));
  }
  for (const preset of presets) {
    const button=document.createElement('button');
    button.type='button';
    button.dataset.kind=preset.kind;
    button.textContent=preset.name;
    button.onclick=()=>pickPreset(preset);
    $('presets').append(button);
  }
  $('add').onclick=()=>{
    pickPreset(presets[0]);
    $('create').showModal();
  };
  $('newItem').onsubmit=event=>{
    event.preventDefault();
    remember();
    const item={...activePreset,name:$('newName').value.trim() || '自定义物品',surface:$('newSurface').value,
      id:state.next++,turned:false};
    for (const [axis] of fields) item[axis]=$('new-'+axis).valueAsNumber;
    state.items.push(item);
    state.selected=item.id;
    rebuildItem(item);
    reposition(item);
    $('create').close();
    $('items').lastElementChild.scrollIntoView({block:'nearest',inline:'nearest'});
  };
  $('settings').onclick=()=>{
    $('sidePreset').value=[22,57].includes(state.config.side) ? String(state.config.side) : 'custom';
    $('sideWidth').value=state.config.side;
    $('aisle').value=state.config.aisle;
    $('space').showModal();
  };
  $('sidePreset').onchange=()=>{
    if ($('sidePreset').value!=='custom') $('sideWidth').value=$('sidePreset').value;
    else $('sideWidth').focus();
  };
  $('sideWidth').oninput=()=>{ $('sidePreset').value='custom'; };
  $('spaceForm').onsubmit=event=>{
    event.preventDefault();
    remember();
    state.config={side:$('sideWidth').valueAsNumber,aisle:$('aisle').valueAsNumber};
    zones=model.surfaces(state.config);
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
    $('reference').showModal();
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
  }
  function refreshDimensions() {
    const list=$('dimensionList');
    dimensionButtons.clear();
    $('allDimensions').setAttribute('aria-pressed',String(allDimensions));
    $('allDimensions').textContent=allDimensions ? '分区查看' : '全部尺寸';
    list.replaceChildren();
    const activeGroup=currentView==='station' ? 'desk' : currentView;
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
    list.closest('.inspector').scrollTop=0;
    if (matchMedia('(max-width:730px)').matches && window.scrollY>0) window.scrollTo(0,0);
  }
  $('allDimensions').onclick=()=>{
    allDimensions=!allDimensions;
    if (allDimensions) overviewView=currentView==='room' ? 'room' : 'station';
    setView(allDimensions ? overviewView : currentView,true,null,true);
    refreshDimensions();
  };
  function toggleMeasurements(enabled) {
    measuring=enabled;
    allDimensions=false;
    $('toggleRulers').setAttribute('aria-pressed',String(enabled));
    $('toggleRulers').textContent=enabled ? '隐藏尺寸' : '显示尺寸';
    $('rulers').hidden=$('measurements').hidden=!enabled;
    $('objects').hidden=enabled;
    document.querySelector('.inspector').scrollTop=0;
    if (enabled) {
      if (currentView==='inside') setView('room');
      else refreshDimensions();
    } else if (chosen) {
      chosen=null;
      $('measure').textContent=viewSettings(currentView).note;
    }
    if (!enabled && matchMedia('(max-width:730px)').matches) window.scrollTo(0,0);
    updateHint();
    requestDraw();
  }
  $('toggleRulers').onclick=()=>toggleMeasurements(!measuring);
  $('toObjects').onclick=()=>toggleMeasurements(false);
  $('rulers').hidden=true;

  const ray=new T.Raycaster();
  const pointer=new T.Vector2();
  const plane=new T.Plane(new T.Vector3(0,1,0));
  const hit=new T.Vector3();
  let drag=null;
  let tap=null;
  let previousTap=null;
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
    return ray.intersectObjects(visible,false)[0];
  }
  function focusPoint(target, distance) {
    if (currentView==='inside') return;
    const direction=transition ? transition.end.clone().sub(transition.to) : camera.position.clone().sub(controls.target);
    const clamped=T.MathUtils.clamp(distance,controls.minDistance,controls.maxDistance);
    moveCamera(target,target.clone().addScaledVector(direction.normalize(),clamped),true,transition?.fov ?? camera.fov);
    $('focusMark').hidden=false;
    clearTimeout(focusTimer);
    focusTimer=setTimeout(()=>{ $('focusMark').hidden=true; },750);
  }
  function focusSelected() {
    const item=selected();
    if (!item || currentView==='inside') return;
    if (measuring) toggleMeasurements(false);
    const b=bounds(item);
    const name=zones[item.surface].view;
    if (name!==currentView || (inCloset(item) && !cabinetOpen)) {
      if (inCloset(item)) cabinetOpen=true;
      setView(name);
    }
    const target=new T.Vector3(b.x+b.w/2,b.y+b.h/2,b.z+b.d/2);
    const size=Math.max(b.h,Math.hypot(b.w,b.d)/Math.min(1,camera.aspect));
    focusPoint(target,Math.max(65,size*2.45));
  }
  $('focusItem').onclick=focusSelected;
  document.addEventListener('keydown',event=>{
    if (event.target.closest('input,select,textarea,dialog') || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.toLowerCase()==='f') focusSelected();
    if (event.key==='Escape') setPan(false);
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
    if (previousTap && now-previousTap.time<360 &&
        Math.hypot(event.clientX-previousTap.x,event.clientY-previousTap.y)<22) {
      previousTap=null;
      const pick=pickSurface(event);
      if (pick) focusPoint(pick.point.clone(),camera.position.distanceTo(pick.point)*.62);
    } else previousTap={time:now,x:event.clientX,y:event.clientY};
  }
  // 让 OrbitControls 始终收到触点。第二指加入时，交还给双指平移与缩放。
  canvas.addEventListener('pointerdown',event=>{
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
    if (currentView==='inside') return;
    tap={id:event.pointerId,x:event.clientX,y:event.clientY,time:performance.now()};
    if (panMode || measuring) return;
    const pick=pickSurface(event);
    const item=pick && state.items.find(it=>it.id===pick.object.parent.userData.id);
    if (!item) return;
    const zone=zones[item.surface];
    plane.constant=-pick.point.y;
    if (!ray.ray.intersectPlane(plane,hit)) return;
    controls.enableRotate=false;
    transition=null;
    selectItem(item.id,false);
    drag={id:event.pointerId,item,x:item.x-hit.x,z:item.z-hit.z,before:JSON.stringify(state),
      startX:item.x,startZ:item.z,clientX:event.clientX,clientY:event.clientY};
    surfacePlane.scale.set(zone.w,zone.d,1);
    surfacePlane.position.set(zone.x+zone.w/2,zone.y+.09,zone.z+zone.d/2);
  },true);
  canvas.addEventListener('pointermove',event=>{
    if (event.pointerType==='mouse') canvas.style.cursor=measuring && rulers.hitTest(event.clientX,event.clientY) ? 'pointer' : '';
    if (!drag || event.pointerId!==drag.id) return;
    if (!surfacePlane.visible && Math.hypot(event.clientX-drag.clientX,event.clientY-drag.clientY)<5) return;
    surfacePlane.visible=true;
    tap=previousTap=null;
    pointRay(event);
    if (!ray.ray.intersectPlane(plane,hit)) return;
    const item=drag.item;
    item.x=hit.x+drag.x;
    item.z=hit.z+drag.z;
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
    requestDraw();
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
  surfacePlane.visible=false;
  restoreScene();
  resize();
  model.ready.then(()=>requestDraw());
  new ResizeObserver(resize).observe(canvas);
})();
