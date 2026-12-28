// 控制点跟随三维场景移动。用同一指针的抬起事件确认短按，避免拖动后触屏丢失合成的 click。
function onPinPress(button,activate) {
  let down;
  button.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0) return;
    down={id:e.pointerId,x:e.clientX,y:e.clientY};
    button.setPointerCapture(e.pointerId);
  };
  button.onpointerup=e=>{
    if (down?.id!==e.pointerId) return;
    const moved=Math.hypot(e.clientX-down.x,e.clientY-down.y);
    down=null;
    if (moved<9) activate();
  };
  button.onpointercancel=button.onlostpointercapture=()=>{down=null;};
  button.onclick=e=>{ if (!e.detail) activate(); };
}

/* 车机式门控。按钮投影到实际部件，指针捕获只发生在按钮上，画布保留旋转和缩放。 */
function createPartPins({layer,canvas,camera,furniture,toggle,seek,settle}) {
  const names={entry:'入户门',balcony:'阳台门',closet:'衣柜',upperL:'左上柜门',upperR:'右上柜门',lowerL:'左下柜门',lowerR:'右下柜门',
    small:'桌下柜门',drawer1:'下层抽屉',drawer2:'中层抽屉',drawer3:'上层抽屉',ports:'插座与网口',stairs:'楼梯抽屉'};
  const icons={
    closet:'M3 5h18v14H3zM12 5v14M9 11v2m6-2v2',
    small:'M6 4h12v16H6zM9 11v2',
    stairs:'M4 4h16v16H4zM4 12h16M11 8h2m-2 8h2',
    slide:'M6 7h12M7 12l5 5 5-5',
    hinge:'M6 5v14M12 7l5 5-5 5',
    ports:'M8 3v5m8-5v5M5 8h14v3a7 7 0 0 1-14 0zM12 18v3'
  };
  const modes={
    station:['closet','small','stairs'],
    closet:['upperL','upperR','lowerL','lowerR'],
    stairs:['drawer1','drawer2','drawer3'],
    under:['small','ports'],
    inside:['entry','balcony'],entry:['entry','balcony'],balcony:['entry','balcony']
  };
  const point=new THREE.Vector3(), buttons=new Map();
  let gesture;
  function direction(key,hand) {
    if (key==='entry' || key==='balcony') return -1;
    if (key==='closet' || key.startsWith('drawer')) return 1;
    return key.endsWith('L') ? -hand : hand;
  }
  for (const [key,name] of Object.entries(names)) {
    const button=document.createElement('button');
    button.dataset.part=key;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',icons[key] || (key.startsWith('drawer') ? icons.slide : icons.hinge));
    svg.append(path);
    const disc=document.createElement('span');
    disc.className='disc';
    disc.append(svg);
    const tag=document.createElement('span');
    tag.className='tag';
    disc.append(tag);
    button.append(disc);
    button.hidden=true;
    layer.append(button);
    const direct=key==='ports' || key==='stairs';
    const state={button,svg,tag,name,direct,key};
    buttons.set(key,state);
    if (direct) {
      onPinPress(button,()=>toggle(key));
      continue;
    }
    button.onclick=e=>{ if (!e.detail) toggle(key); };
    button.onpointerdown=e=>{
      if (gesture || !e.isPrimary || e.button!==0) return;
      button.setPointerCapture(e.pointerId);
      gesture={id:e.pointerId,key,bed:state.bed,startX:e.clientX,startY:e.clientY,
        hand:state.hand,open:state.open,moved:false};
    };
    button.onpointermove=e=>{
      const g=gesture;
      if (!g || g.id!==e.pointerId) return;
      const dx=e.clientX-g.startX,dy=e.clientY-g.startY;
      if (!g.moved && Math.hypot(dx,dy)<5) return;
      if (!g.moved) g.from=furniture.progress(g.bed,key);
      g.moved=true;
      const delta=key.startsWith('drawer') ? dy : key==='closet' ? Math.abs(dx)*(g.open ? -1 : 1) : dx*direction(key,g.hand);
      const range=Math.max(52,Math.min(110,canvas.clientWidth*.16));
      g.progress=Math.min(1,Math.max(0,g.from+delta/range));
      seek(g.bed,key,g.progress);
    };
    function end(e) {
      const g=gesture;
      if (!g || g.id!==e.pointerId) return;
      gesture=null;
      if (e.type!=='pointerup') {
        if (g.moved) settle(g.bed,key,g.open);
      } else if (!g.moved) toggle(key);
      else settle(g.bed,key,g.progress>=.5);
    }
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=end;
  }

  function paint(view,bed,hand,visible,activeDrawer) {
    const mode=view==='stairs' && activeDrawer ? [activeDrawer] : modes[view];
    layer.hidden=!visible || !mode || camera.position.z<5;
    if (layer.hidden) return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const areas=[];
    for (const ctl of buttons.values()) {
      const {key,button,svg,tag,direct}=ctl;
      if (!mode.includes(key)) {button.hidden=true;continue;}
      furniture.anchor(bed,key,point).project(camera);
      let x=(point.x+1)*w/2,y=(1-point.y)*h/2;
      if (key==='ports') y-=35;
      if (key===activeDrawer) y+=13;
      if (view==='closet' && h<260) x+=direction(key,hand)*(260-h)*.11;
      if (key==='stairs' && h<410) x-=hand*(410-h)*.11;
      const isOpen=!direct && furniture.isOpen(bed,key,true);
      const grabbing=gesture?.key===key;
      const invalid=point.z< -1 || point.z>1 || x<20 || x>w-20 || y<20 || y>h-20 ||
        (y>h-71 && x>w-240) || areas.some(a=>Math.abs(x-a.x)<43 && Math.abs(y-a.y)<43);
      button.hidden=invalid && !grabbing;
      if (button.hidden) continue;
      areas.push({x,y});
      button.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
      const tagText=(key==='entry'||key==='balcony') && x>50 && x<w-50 ? (isOpen ? '关门' : '开门') :
        key==='ports' && x>60 && x<w-60 ? '插座与网口' : view==='station' && w>=620 && h>=635 ? (key==='stairs' ? '抽屉' : key==='small' ? '小柜' : '衣柜') : '';
      if (ctl.bed===bed && ctl.open===isOpen && tag.textContent===tagText && ctl.view===view) continue;
      Object.assign(ctl,{bed,hand,open:isOpen,view});
      const name=key.endsWith('L') || key.endsWith('R') ?
        (direction(key,hand)<0 ? '左' : '右')+ctl.name.slice(1) : ctl.name;
      button.title=(direct ? '查看' : isOpen ? '关闭' : '打开')+name;
      button.setAttribute('aria-label',button.title);
      if (!direct) button.setAttribute('aria-pressed',String(isOpen));
      tag.hidden=!tagText;
      tag.textContent=tagText;
      if (key.startsWith('drawer')) svg.style.transform=isOpen ? 'rotate(180deg)' : '';
      else svg.style.transform='scaleX('+direction(key,hand)*(isOpen ? -1 : 1)+')';
    }
  }
  return {paint,dragging:()=>!!gesture};
}
