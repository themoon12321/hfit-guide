/* 屏幕空间的工程标尺。先投影实测端点，再在该线段附近寻找短标尺和读数的位置。 */
function createRulers(canvas,camera) {
  const ctx=canvas.getContext('2d');
  const vector=new THREE.Vector3();
  let width=0,height=0,visible=[];
  const tools=['.scene-tools','#roomNote','#detailView'].map(s=>document.querySelector(s));
  const unitFont='500 10px system-ui, sans-serif';
  function hitTest(clientX,clientY) {
    const r=canvas.getBoundingClientRect();
    const x=clientX-r.left,y=clientY-r.top;
    return visible.find(({box:b})=>x>=b.x-4 && x<=b.x+b.w+4 && y>=b.y-6 && y<=b.y+b.h+6)?.entry;
  }
  function project(point) {
    vector.fromArray(point).project(camera);
    if (vector.z< -1 || vector.z>1) return null;
    return {x:(1+vector.x)*width/2,y:(1-vector.y)*height/2};
  }
  function line(a,b) {
    ctx.moveTo(a.x,a.y);
    ctx.lineTo(b.x,b.y);
  }
  function overlaps(a,b,gap=8) {
    return a.x<b.x+b.w+gap && a.x+a.w+gap>b.x && a.y<b.y+b.h+gap && a.y+a.h+gap>b.y;
  }
  function blocked(a,b,box) {
    // 用线段在矩形两轴上的参数区间判断是否穿过另一枚读数。
    let lo=0,hi=1;
    for (const k of ['x','y']) {
      const d=b[k]-a[k],min=box[k]-3,max=box[k]+(k==='x' ? box.w : box.h)+3;
      if (Math.abs(d)<.001) {
        if (a[k]<min || a[k]>max) return false;
      } else {
        const p=(min-a[k])/d,q=(max-a[k])/d;
        lo=Math.max(lo,Math.min(p,q));
        hi=Math.min(hi,Math.max(p,q));
      }
    }
    return hi>=lo;
  }
  function fit(entry,a,b,length,w,h,busy,selected) {
    const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    const nx=length<1 ? 0 : (a.y-b.y)/length;
    const ny=length<1 ? -1 : (b.x-a.x)/length;
    const sign=(mid.x-width*.5)*nx+(mid.y-height*.5)*ny>=0 ? 1 : -1;
    const gap=width<560 ? 15 : 20;
    const offset=(p,t)=>({x:p.x+nx*t,y:p.y+ny*t});
    // 主读数跟着两端的中点走。放不下时才换边、沿线微移或隐藏，不吸附到屏幕边缘。
    const fractions=length>100 ? [.5,.36,.64] : [.5];
    for (const t of [gap,-gap,gap*1.85,-gap*1.85,0]) {
      const distance=t*sign;
      const q=offset(a,distance),r=offset(b,distance);
      const lift=length<Math.abs(ny)*w+Math.abs(nx)*h+26 ? Math.sign(distance||sign)*(Math.abs(ny)*h/2+Math.abs(nx)*w/2+8) : 0;
      if (!selected && (q.x<6 || q.x>width-6 || q.y<6 || q.y>height-6 || r.x<6 || r.x>width-6 || r.y<6 || r.y>height-6)) continue;
      if (visible.some(l=>blocked(q,r,l.box))) continue;
      for (const f of fractions) {
        const anchor={x:q.x+(r.x-q.x)*f,y:q.y+(r.y-q.y)*f};
        const center=offset(anchor,lift);
        const box={x:center.x-w/2,y:center.y-h/2,w,h};
        const margin=Math.min(30,width*.055);
        if (box.x<margin || box.x+w>width-margin || box.y<16 || box.y+h>height-16) continue;
        if (busy.some(other=>overlaps(box,other)) ||
            visible.some(l=>overlaps(box,l.box,12) || blocked(l.q,l.r,box))) continue;
        return {entry,a,b,q,r,center,anchor,box,nx,ny,distance,lift};
      }
    }
  }
  function paint(entries,selected,ratio,endpoints,dense=false) {
    visible=[];
    width=canvas.clientWidth;
    height=canvas.clientHeight;
    if (!width || !height) return;
    ratio=Math.max(1.5,ratio);
    const w=Math.round(width*ratio),h=Math.round(height*ratio);
    if (canvas.width!==w || canvas.height!==h) {canvas.width=w;canvas.height=h;}
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,width,height);
    const rect=canvas.getBoundingClientRect();
    const busy=tools.filter(el=>el.offsetWidth).map(el=>{
      const r=el.getBoundingClientRect();
      return {x:r.left-rect.left,y:r.top-rect.top,w:r.width,h:r.height};
    });
    const compact=width<580 || height<420;
    const numberFont='600 '+(compact ? 12 : 14)+'px system-ui, sans-serif';
    const max=dense ? (compact ? 9 : 17) : (compact ? 5 : 8);
    const candidates=[];
    for (const entry of entries) {
      const [start,end]=endpoints(entry),a=project(start),b=project(end);
      if (!a || !b) continue;
      const length=Math.hypot(b.x-a.x,b.y-a.y);
      if (!selected && length<13) continue;
      const priority=entry.view==='room' ? 4 : entry.overview ? 3 : ['D07','S02'].includes(entry.ref) ? 2 : 1;
      candidates.push({entry,a,b,length,priority});
    }
    candidates.sort((a,b)=>b.priority-a.priority || Math.round(b.length/24)-Math.round(a.length/24));
    for (const {entry,a,b,length} of candidates) {
      if (visible.length>=max) break;
      ctx.font=numberFont;
      const value=DormDimensions.format(entry);
      const bw=Math.ceil(ctx.measureText(value).width)+38;
      const l=fit(entry,a,b,length,bw,compact ? 25 : 29,busy,selected);
      if (l) visible.push({...l,value});
    }
    ctx.lineCap='round';
    ctx.lineJoin='round';
    const ink=selected ? '#99ffca' : '#f9fcff';
    for (const {a,b,q,r,center,anchor,nx,ny,distance,lift} of visible) {
      ctx.beginPath();
      for (const [p,end] of [[a,q],[b,r]]) {
        const tail=Math.sign(distance||1)*5;
        line({x:p.x-nx*tail*.45,y:p.y-ny*tail*.45},{x:end.x+nx*tail,y:end.y+ny*tail});
      }
      if (lift) line(anchor,center);
      ctx.strokeStyle='rgba(18,25,31,.46)';ctx.lineWidth=2.15;ctx.stroke();
      ctx.strokeStyle=ink;ctx.lineWidth=.85;ctx.stroke();
      ctx.beginPath();
      line(q,r);
      ctx.strokeStyle='rgba(11,20,26,.56)';ctx.lineWidth=selected ? 3.6 : 2.8;ctx.stroke();
      ctx.strokeStyle=ink;ctx.lineWidth=selected ? 2 : 1.3;ctx.stroke();
      for (const p of [q,r]) {
        ctx.beginPath();ctx.arc(p.x,p.y,selected ? 3.1 : 2.6,0,Math.PI*2);
        ctx.fillStyle=ink;ctx.fill();
        ctx.strokeStyle='#14272d90';ctx.lineWidth=1;ctx.stroke();
      }
    }
    ctx.textBaseline='middle';
    ctx.textAlign='left';
    for (const {box,center,value} of visible) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(box.x,box.y,box.w,box.h,box.h/2);
      else ctx.rect(box.x,box.y,box.w,box.h);
      ctx.shadowColor='#070d1455';ctx.shadowBlur=7*ratio;ctx.shadowOffsetY=2*ratio;
      ctx.fillStyle=selected ? '#aff6cf' : 'rgba(250,252,254,.97)';
      ctx.fill();
      ctx.shadowColor='transparent';ctx.shadowBlur=ctx.shadowOffsetY=0;
      ctx.font=numberFont;ctx.fillStyle='#172026';
      ctx.fillText(value,box.x+10,center.y+.6);
      ctx.font=unitFont;ctx.fillStyle=selected ? '#28543e' : '#53616a';
      ctx.fillText('cm',box.x+box.w-24,center.y+1.25);
    }
  }
  return {paint,hitTest};
}
