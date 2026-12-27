/* 将世界坐标的标尺投影到与 WebGL 同尺寸的透明画布。文字按屏幕像素排版。 */
function createRulers(canvas, camera) {
  const ctx = canvas.getContext('2d');
  const T = THREE;
  let width, height;
  let visible=[];
  function hitTest(clientX,clientY) {
    const rect=canvas.getBoundingClientRect();
    const x=clientX-rect.left, y=clientY-rect.top;
    return visible.find(({box:b})=>x>=b.left && x<=b.left+b.w && y>=b.top-3 && y<=b.top+b.h+3)?.entry;
  }
  function project(point) {
    const p = new T.Vector3(...point).project(camera);
    if (p.z < -1 || p.z > 1) return null;
    return { x:(p.x+1)*width/2, y:(1-p.y)*height/2 };
  }
  function segment(a,b) {
    ctx.moveTo(a.x,a.y);
    ctx.lineTo(b.x,b.y);
  }
  function prepare(ratio) {
    width=canvas.clientWidth;
    height=canvas.clientHeight;
    const w=Math.round(width*ratio), h=Math.round(height*ratio);
    if (canvas.width!==w || canvas.height!==h) {
      canvas.width=w;
      canvas.height=h;
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,width,height);
  }
  function paint(entries, selected, ratio) {
    visible=[];
    prepare(ratio);
    if (!width || !height) return;
    const compact = width < 580;
    const font = compact ? 11 : 12;
    const labelHeight = font+10;
    const horizontalTools=matchMedia('(max-height:520px) and (orientation:landscape)').matches;
    const top = document.getElementById('roomNote').hidden && document.getElementById('detailView').hidden ? 9 : 66;
    const bottom = height-(horizontalTools ? 56 : 8);
    const lanes=[[],[]];
    const occupied=[];
    ctx.font = '600 '+font+'px system-ui, sans-serif';
    ctx.textBaseline='middle';
    ctx.textAlign='center';
    for (const entry of entries) {
      const a=project(entry.start), b=project(entry.end);
      if (!a || !b) continue;
      const x=(a.x+b.x)/2, y=(a.y+b.y)/2;
      if (x<0 || x>width || y<0 || y>height) continue;
      const length=Math.hypot(b.x-a.x,b.y-a.y);
      const title=entry.label+' '+DormDimensions.format(entry);
      const w=Math.ceil(ctx.measureText(title).width)+16;
      const side=Number(x>=width*.5);
      const label={entry,a,b,x,y,w,title,length,side};
      lanes[side].push(label);
    }
    for (const lane of lanes) {
      // 保留总览和长边，放大后随视野变化补入较短的标尺。
      const limit=Math.max(1,Math.floor((bottom-top)/(labelHeight+(compact ? 24 : 14))));
      if (lane.length>limit) {
        const priority=({entry})=>entry.view==='room' ? 2 : entry.overview ? 1 : 0;
        lane.sort((a,b)=>priority(b)-priority(a) || b.length-a.length);
        lane.length=limit;
      }
      lane.sort((a,b)=>a.y-b.y);
      const gap=Math.min(labelHeight+9,(bottom-top)/Math.max(1,lane.length));
      let previous=top-labelHeight/2;
      for (const label of lane) {
        label.yLabel=Math.max(previous+gap,label.y);
        previous=label.yLabel;
      }
      let next=bottom+gap-labelHeight/2;
      for (const label of [...lane].reverse()) {
        label.yLabel=Math.min(next-gap,label.yLabel);
        next=label.yLabel;
      }
      for (const l of lane) {
        const right=l.side===1;
        const avoidTools=!horizontalTools && right && l.yLabel>height-245;
        const inset=avoidTools ? (matchMedia('(max-width:730px)').matches ? 51 : 69) : (compact ? 6 : 13);
        const left=right ? width-inset-l.w : inset;
        const box={left,top:l.yLabel-labelHeight/2,w:l.w,h:labelHeight};
        // 窄屏上优先让当前选中的数值占据可读位置。
        const overlap = occupied.some(other => box.left<other.left+other.w+3 && box.left+box.w+3>other.left &&
          box.top<other.top+other.h+3 && box.top+box.h+3>other.top);
        if (overlap && l.entry!==selected) continue;
        occupied.push(box);
        l.box=box;
      }
    }
    visible=lanes.flat().filter(l=>l.box);
    for (const l of visible) {
      const {a,b,x,y,length}=l;
      const highlight=l.entry===selected;
      const color=highlight ? '#ffcf73' : '#83f9c8';
      const normX=-(b.y-a.y)/Math.max(1,length);
      const normY=(b.x-a.x)/Math.max(1,length);
      const tick=highlight ? 5.5 : 3.5;
      ctx.beginPath();
      segment(a,b);
      for (const p of [a,b]) {
        segment({x:p.x-normX*tick,y:p.y-normY*tick},{x:p.x+normX*tick,y:p.y+normY*tick});
      }
      ctx.lineCap='round';
      ctx.strokeStyle='rgba(8,22,21,.8)';
      ctx.lineWidth=highlight ? 4.7 : 3.2;
      ctx.stroke();
      ctx.strokeStyle=color;
      ctx.lineWidth=highlight ? 2.6 : 1.45;
      ctx.stroke();
      const join={x:l.side ? l.box.left : l.box.left+l.w, y:l.yLabel};
      ctx.beginPath();
      segment({x,y},join);
      ctx.lineWidth=2.4; ctx.strokeStyle='#17252099'; ctx.stroke();
      ctx.lineWidth=1; ctx.strokeStyle=color; ctx.stroke();
      ctx.beginPath();
      ctx.arc(x,y,2.6,0,Math.PI*2);
      ctx.fillStyle=color;
      ctx.fill();
    }
    for (const l of visible) {
      const {left,top,w,h}=l.box;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(left,top,w,h,5);
      else ctx.rect(left,top,w,h);
      ctx.fillStyle=l.entry===selected ? '#ffda90' : '#10251ff5';
      ctx.fill();
      ctx.lineWidth=1;
      ctx.strokeStyle=l.entry===selected ? '#64462c' : '#7ce1b9';
      ctx.stroke();
      ctx.fillStyle=l.entry===selected ? '#3b280e' : '#c0ffe2';
      ctx.fillText(l.title,left+w/2,top+h/2+.5);
    }
  }
  return {paint,hitTest};
}
