// 家具的门轴、滑轨和床位姿态。动效只在开合期间请求重绘。
function createDormFurniture(scene,redraw) {
  const layout=DormLayout;
  const kit=DormModel.createFurniture();
  const copies=DormModel.createNeighbors(kit);
  const stations=[kit.station,...copies.children.slice(0,3)];
  const stairs=[kit.stairs,copies.children[3]];
  const parts=new Map(), opened=new Set(), moving=new Map();
  const position=object=>object.userData.travel ? object.position.z/object.userData.travel : object.rotation.y/object.userData.turn;
  const groups={upper:['upperL','upperR'],lower:['lowerL','lowerR'],closet:['upperL','upperR','lowerL','lowerR']};
  for (const bed of layout.beds) {
    const station=stations[bed.model];
    station.userData.bed=bed.key;
    station.getObjectByName('Power and Ethernet').scale.x=layout.pose(bed.key,{},false).sx;
    const byName={};
    for (const root of [station,stairs[bed.row]]) root.traverse(obj=>{
      if (obj.userData.part) byName[obj.userData.part]=obj;
    });
    parts.set(bed.key,byName);
  }
  stairs.forEach((object,row)=>{object.userData.row=row;});
  scene.add(...stations,...stairs);

  function place(obj,p) {
    obj.position.set(p.x,0,p.z);
    obj.scale.set(p.sx,1,p.sz);
  }
  function showPlates(whole,back,front) {
    for (const b of layout.beds) {
      parts.get(b.key).ports.visible=whole && b.row===1 ? front : back;
    }
  }
  function show(config,key,whole,showBed) {
    for (const b of layout.beds) {
      const station=stations[b.model];
      station.visible=whole || key===b.key;
      if (!station.visible) continue;
      place(station,layout.pose(b.key,config,whole));
      station.getObjectByName('Bed and rails').visible=showBed;
    }
    stairs.forEach((obj,row)=>{
      obj.visible=whole || row===layout.byKey[key].row;
      const owner=whole ? layout.beds.find(b=>b.row===row).key : key;
      place(obj,layout.pose(owner,config,whole,'stairs'));
    });
  }
  function members(bed,name) {
    return (groups[name] || [name]).map(key=>parts.get(bed)[key]);
  }
  // 两扇房门为四个床位共有。尺寸变化后把开合状态迁移到新门轴上。
  function bindDoors(shell) {
    for (const key of ['entry','balcony']) {
      const next=(key==='entry' ? shell.entry : shell.end).getObjectByName(key);
      const old=parts.get(layout.beds[0].key)[key];
      if (old) {
        moving.delete(old);
        if (opened.delete(old)) {opened.add(next);apply(next,1);}
      }
      for (const byName of parts.values()) byName[key]=next;
    }
  }
  function isOpen(bed,name,all=false) {
    const group=members(bed,name);
    return all ? group.every(obj=>opened.has(obj)) : group.some(obj=>opened.has(obj));
  }
  function apply(obj,t) {
    if (obj.userData.travel) obj.position.z=obj.userData.travel*t;
    else obj.rotation.y=obj.userData.turn*t;
  }
  function set(bed,name,enabled,animate=true) {
    const instant=!animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const obj of members(bed,name)) {
      if (opened.has(obj)===enabled && !instant && (moving.has(obj) || position(obj)===Number(enabled))) continue;
      if (enabled) opened.add(obj);
      else opened.delete(obj);
      const end=Number(enabled);
      if (instant) {
        moving.delete(obj);
        apply(obj,end);
      } else {
        const from=position(obj);
        moving.set(obj,{from,end,start:performance.now(),duration:Math.max(125,Math.sqrt(Math.abs(end-from))*(obj.userData.travel ? 320 : 390))});
      }
    }
    redraw();
  }
  function seek(bed,name,t) {
    for (const obj of members(bed,name)) {
      moving.delete(obj);
      apply(obj,t);
    }
    redraw();
  }
  function progress(bed,name) {
    const objects=members(bed,name);
    return objects.reduce((sum,obj)=>sum+position(obj),0)/objects.length;
  }
  // 锚点用门扇或抽屉的局部坐标，沿动画轨迹投影，镜像床位同样适用。
  function anchor(bed,key,point) {
    if (key==='stairs') key='drawer2';
    const obj=parts.get(bed)[key];
    if (obj?.userData.anchor) return obj.localToWorld(point.fromArray(obj.userData.anchor));
    if (key==='closet') return stations[layout.byKey[bed].model].localToWorld(point.set(-57.75,120.8,69));
    if (key==='ports') return obj.localToWorld(point.set(0,0,1.3));
    if (key==='small') point.set(69.5,42,63.8);
    else if (layout.isDrawer(key)) {
      const i=Number(key.at(-1))-1;
      point.set(-129,56.86+i*32,80.1-i*22.6);
    } else point.set(key.endsWith('L') ? -79 : -36.5,key.startsWith('upper') ? 145 : 89,67);
    return obj.children[0].localToWorld(point);
  }
  function tick(time) {
    if (!moving.size) return false;
    for (const [obj,motion] of moving) {
      const t=Math.max(0,Math.min(1,(time-motion.start)/motion.duration));
      apply(obj,motion.from+(motion.end-motion.from)*(t*t*(3-2*t)));
      if (t===1) moving.delete(obj);
    }
    if (moving.size) redraw();
    return true;
  }
  function slide(bed,surface) {
    return layout.isDrawer(surface) ? parts.get(bed)[surface].position.z : 0;
  }
  return {show,showPlates,isOpen,set,tick,slide,anchor,seek,progress,bindDoors,settled:()=>moving.size===0};
}
