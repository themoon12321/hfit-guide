// 运行 node scripts/dorm-materials.mjs。根据实拍上的取样点，为 3D 模型烘焙两张木材 UV 图集。
// 只取无标注照片的板面。拼缝、护栏、拉手等均由三维几何表现。
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const dir = 'dorm/room/materials';
await mkdir(dir, {recursive: true});
const surfaces = new Map();
for (const id of ['B01','C01','C03']) {
  const raw = await sharp('img/raw/'+id+'.jpg').removeAlpha().raw().toBuffer({resolveWithObject:true});
  if (raw.info.width!==2400 || raw.info.height!==3200) throw new Error(id+' 原片尺寸已改变，请重新校准取样点');
  surfaces.set(id,raw.data);
}
const mix = (a,b,t) => a+(b-a)*t;
const clamp = n => Math.max(0,Math.min(n,1));

function atlas(width,height) {
  const data = Buffer.alloc(width*height*3);
  function tile(id,x,y,w,h,uv,albedo) {
    const photo=surfaces.get(id);
    // 在 UV 岛边缘重复邻近纹理，让缩小后的 mipmap 不出现相邻板件的颜色。
    for (let i=0;i<w;i++) {
      const u=clamp((i-8)/(w-17));
      const exposure=albedo(u);
      for (let j=0;j<h;j++) {
        const v=clamp((j-8)/(h-17));
        const [px,py]=uv(u,v);
        const col=Math.floor(px),row=Math.floor(py);
        const k=(row*2400+col)*3;
        for (let ch=0;ch<3;ch++) {
          const index=k+ch;
          const a=mix(photo[index],photo[index+3],px-col);
          const b=mix(photo[index+7200],photo[index+7203],px-col);
          data[((y+j)*width+x+i)*3+ch]=Math.min(255,Math.round(mix(a,b,py-row)*exposure[ch]));
        }
      }
    }
  }
  const save = name => sharp(data,{raw:{width,height,channels:3}}).webp({quality:90,effort:5}).toFile(dir+'/'+name+'.webp');
  return {tile,save};
}

// B01，从墙侧往过道逐条定位。第 2、8 条比相邻的窄，靠近楼梯的末端有局部遮挡。
const atHead=[841,945,1034,1143,1250,1359,1460,1568,1657,1752];
const atFoot=[260,515,725,990,1251,1513,1766,2022,2228,2478];
const slats=atlas(2048,1152);
for (let i=0;i<9;i++) {
  slats.tile('B01',0,i*128,2048,128,(u,v)=>{
    // 近远端宽度比约 2.45。按透视取样，使每条板的木节位置与床头方向一致。
    const t=(1-u)/(1+1.45*u);
    const y=mix(i===0 ? 965 : 790,[2950,3025,3025,3025,3025,3025,2860,2830,2710][i],t);
    const s=(y-790)/2280;
    const edge=k=>mix(atHead[k],atFoot[k],s);
    return [mix(edge(i)+13,edge(i+1)-13,v),y];
  },u=>{
    const shade=1.095+.12*Math.pow(u,5);
    return [shade,shade*1.04,shade*1.06];
  });
}
await slats.save('bed');

// C01 下门、上门，B01 床头，C03 柜背。U 统一顺木纹，V 横跨木纹。
const boards=atlas(1536,1792);
function panel(id,x,y,w,h,[a,b,c,d],ratio,gain) {
  boards.tile(id,x,y,w,h,(u,v)=>{
    const t=u/(ratio+(1-ratio)*u);
    return a.map((val,i)=>mix(mix(val,b[i],t),mix(d[i],c[i],t),v));
  },gain);
}
panel('C01',0,0,1536,448,[[1200,2905],[1230,1296],[1887,1299],[1735,2922]],.81,
  u=>[1.06+.14*u,1.065+.14*u,1.05+.14*u]);
panel('C01',0,448,640,448,[[1236,1227],[1195,207],[1980,192],[1892,1224]],.86,
  u=>[1.19+.11*u,1.22+.11*u,1.21+.11*u]);
panel('B01',640,448,896,448,[[906,351],[1782,388],[1706,728],[879,699]],1,
  ()=>[1.31,1.36,1.4]);
panel('C03',0,896,1536,896,[[605,737],[1776,757],[1688,2248],[647,2223]],1,
  ()=>[1.17,1.19,1.19]);
await boards.save('veneer');
