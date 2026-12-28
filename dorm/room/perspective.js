// 单位为厘米。眼高按成人尺寸表的中位数近似，只用于取景，不参与家具尺寸或碰撞计算。
// https://www.roymech.co.uk/Useful_Tables/Ergonomics/Human_sizes.html
function createPerspective(change) {
  const $=id=>document.getElementById(id);
  const height=$('stature'),seat=$('seatHeight');
  const key='hfit-dorm-eye-v1';
  const atDesk=name=>name==='seated' || name==='standing';
  const inAisle=name=>name==='inside' || name==='entry' || name==='balcony';
  const eyeHeight=name=>name==='seated' ? Math.round(seat.valueAsNumber+.46*height.valueAsNumber) : height.valueAsNumber-11;
  function readout() {
    for (const [field,id] of [[height,'statureValue'],[seat,'seatValue']]) {
      $(id).value=field.value+' cm';
      field.setAttribute('aria-valuetext',field.value+' 厘米');
      field.style.setProperty('--amount',(field.valueAsNumber-field.min)*100/(field.max-field.min)+'%');
    }
  }
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    for (const field of [height,seat]) {
      const n=saved?.[field.id];
      if (Number.isInteger(n) && n>=Number(field.min) && n<=Number(field.max)) field.value=n;
    }
  } catch { /* 无本地存储时沿用默认值。 */ }
  readout();
  for (const field of [height,seat]) {
    field.oninput=()=>{readout();change();};
    field.onchange=()=>{
      try {localStorage.setItem(key,JSON.stringify({stature:height.valueAsNumber,seatHeight:seat.valueAsNumber}));}
      catch { /* 仅在本页生效。 */ }
    };
  }
  function pose(name,frame,bedPose,aspect) {
    const y=eyeHeight(name);
    if (atDesk(name)) {
      // 坐在桌下净空的中线，面朝背墙。床位镜像后仍落在同一张桌子的正前方。
      const sitting=name==='seated';
      const x=bedPose.x+bedPose.sx*18.9;
      const z=bedPose.z+bedPose.sz*Math.min(sitting ? 109 : 130,frame.depth/2);
      return {eye:[x,y,z],dir:[0,sitting ? .27 : .48,bedPose.sz],
        fov:THREE.MathUtils.clamp(74/Math.sqrt(aspect),59,90)};
    }
    const entry=name==='entry',overview=name==='inside';
    const distance=overview ? frame.right-frame.left-53 :
      Math.min(frame.right-frame.left-38,Math.max(entry ? 268 : 283,181/aspect));
    const x=entry ? frame.left+distance : frame.right-distance;
    return {eye:[x,y,frame.depth/2],dir:[entry ? 1 : -1,overview ? .045 : .13,0],
      fov:THREE.MathUtils.clamp(81/Math.sqrt(aspect),52,87)};
  }
  return {eyeHeight,atDesk,inAisle,pose};
}
