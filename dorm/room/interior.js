/* 两端房门、室内饰面。单位 cm。依据用户 B02、P01、P02 与校方公寓内景估算，
   每面墙用面向该墙的水平坐标建模；+Z 朝室内。只建至门框、门槛和可动门扇。 */
const DormInterior=(()=>{
  const sources={
    balcony:'https://www.hfit.edu.cn/2025/0607/c35a703/page.htm',
    entry:'https://mse.hfit.edu.cn/2025/0915/c526a1712/page.htm'
  };
  function openings(depth) {
    const aisle=depth-202;
    const width=Math.min(98,Math.max(68,aisle-12));
    const shift=Math.min(22,Math.max(0,(aisle-width)/2-5));
    return {
      balcony:{name:'阳台门',width,height:222,offset:shift,turn:1.48,source:sources.balcony},
      entry:{name:'入户门',width:Math.min(96,width),height:218,offset:0,turn:-1.495,source:sources.entry}
    };
  }
  // 与模型的门轴保持一致；仅将入户门向室内扫过的扇形作为试摆提醒。
  function entryRisk(frame,box) {
    const {width,height}=openings(frame.depth).entry;
    const hingeX=frame.left+1,hingeZ=frame.depth/2+width/2;
    if (box.y>=height || box.x+box.w<hingeX || box.z>hingeZ) return false;
    const dx=Math.max(0,box.x-hingeX);
    const dz=Math.max(0,hingeZ-box.z-box.d);
    return dx*dx+dz*dz<width*width;
  }
  function create({T,m,material,box,rod,mesh,bake,hinge}) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=384;
    const ctx=canvas.getContext('2d');
    const tile=ctx.createImageData(384,384);
    let seed=17;
    for(let i=0;i<384*384;i++){
      seed=(seed*1664525+1013904223)>>>0;
      const noise=(seed/4294967296-.5)*12;
      const v=(i%384===0 || i<384) ? 139 : 196+noise;
      tile.data.set([v+3,v,v-2,255],4*i);
    }
    ctx.putImageData(tile,0,0);
    const tileMap=new T.CanvasTexture(canvas);
    tileMap.colorSpace=T.SRGBColorSpace;
    tileMap.wrapS=tileMap.wrapT=T.RepeatWrapping;
    tileMap.anisotropy=4;
    tileMap.userData.mimeType='image/jpeg';
    const glazing=document.createElement('canvas');
    glazing.width=192;glazing.height=384;
    const sky=glazing.getContext('2d');
    const g=sky.createLinearGradient(0,0,0,384);
    for (const [stop,color] of [[0,'#90adbf'],[.31,'#d6e4eb'],[.53,'#e3ebe6'],[.78,'#b4c2c7'],[1,'#97a8b5']]) g.addColorStop(stop,color);
    sky.fillStyle=g;sky.fillRect(0,0,192,384);
    // 只表现玻璃上的反光和边缘压暗，不在门外添加景物。
    const reflected=sky.createLinearGradient(0,0,192,18);
    for (const [stop,color] of [[0,'#39546688'],[.05,'#40586512'],[.2,'#ffffff24'],
      [.31,'#ffffff05'],[.55,'#fff0'],[.78,'#ffffff25'],[.93,'#ffffff02'],[1,'#3954667a']]) {
      reflected.addColorStop(stop,color);
    }
    sky.fillStyle=reflected;sky.fillRect(0,0,192,384);
    const glassMap=new T.CanvasTexture(glazing);
    glassMap.colorSpace=T.SRGBColorSpace;
    Object.assign(m,{
      finish:new T.MeshStandardMaterial({map:tileMap,vertexColors:true,roughness:.83}),
      doorOak:new T.MeshStandardMaterial({map:m.oak.map,color:0xf3cfa4,roughness:.64}),
      jamb:material(0xc8ac89,.63), gasket:material(0x202933,.52),
      aluminium:material(0x485e73,.4,.33), sill:material(0xa0978c,.59), plaster:material(0xe3e4e7,.92),
      daylight:new T.MeshStandardMaterial({map:glassMap,emissive:0x536575,roughness:.21,metalness:.08}),
      curtainBlue:material(0x28678f,.96), lamp:material(0xf8fbff,.48)
    });
    m.lamp.emissive.setHex(0xc3c7c3);

    function floorSurface(left,right,depth,whole) {
      const floor=new T.Group(),w=right-left;
      // 底板仅保留四边和底面，避免远处视角下两张近似共面的地板交替闪烁。
      const slab=new T.BoxGeometry(w,4,depth);
      const underside=[];
      for(let i=0;i<slab.index.count;i++) {
        const index=slab.index.getX(i);
        if (slab.attributes.normal.getY(index)<.5) underside.push(index);
      }
      slab.clearGroups();
      slab.setIndex(underside);
      mesh(floor,slab,m.floor,(left+right)/2,-2,depth/2);
      const geo=new T.PlaneGeometry(w,depth,Math.ceil(w/4),Math.ceil(depth/4));
      geo.rotateX(-Math.PI/2);
      geo.translate((left+right)/2,0,depth/2);
      const {position,uv}=geo.attributes;
      const color=new Float32Array(position.count*3);
      // 把接触处的遮蔽烘在地砖顶点上，避免从立杆投出又长又硬的斜影。
      function contact(x,z,x1,x2,z1,z2) {
        const dx=Math.max(x1-x,0,x-x2),dz=Math.max(z1-z,0,z-z2);
        return Math.exp(-(dx*dx+dz*dz)/210);
      }
      function station(x,z) {
        return Math.max(
          .42*contact(x,z,-97,-18,8,65),
          .39*contact(x,z,56,95,10,61),
          .5*contact(x,z,-161,-99,0,101),
          .16*contact(x,z,-96,97,0,64)
        );
      }
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),z=position.getZ(i);
        uv.setXY(i,(x+9)/60,(z-depth/2+30)/60);
        let dark=station(x,z);
        if (whole) dark=Math.max(dark,station(-258-x,z),station(x,depth-z),station(-258-x,depth-z));
        const gap=Math.min(z,right-x,whole ? x-left : Infinity,whole ? depth-z : Infinity);
        const spill=whole ? Math.exp(-((right-x)**2/22000+(z-depth/2-22)**2/9000)) : .1;
        const shade=(1-dark)*(1-.16*Math.exp(-gap/6))*(.86+.29*spill);
        color.set([Math.min(1,shade),Math.min(1,shade*(1+.035*spill)),Math.min(1,shade*(1+.08*spill))],i*3);
      }
      geo.setAttribute('color',new T.BufferAttribute(color,3));
      mesh(floor,geo,m.finish,0,0,0);
      return floor;
    }

    function curtain(parent,u,height=315) {
      // 连续压褶曲面，左右两幅收至窗边。
      const geo=new T.PlaneGeometry(32,height,96,14);
      const {position:p}=geo.attributes;
      for(let i=0;i<p.count;i++){
        const s=p.getX(i)/32+.5,t=p.getY(i)/height+.5;
        const a=s*14*Math.PI+.25*Math.cos(5*t)+.13*Math.sin(13*s+4*t);
        p.setXYZ(i,(s-.5)*(35-t*5),p.getY(i)+Math.sin(a)*.45,2.2*Math.cos(a)+.55*Math.sin(6*s+5*t));
      }
      geo.computeVertexNormals();
      mesh(parent,geo,m.curtainBlue,u,height/2+6,10);
      for(let i=0;i<7;i++) mesh(parent,new T.TorusGeometry(1.6,.22,6,12),m.metal,u-13+i*4.3,height+7,10).rotation.y=Math.PI/2;
    }
    m.curtainBlue.side=T.DoubleSide;

    function airConditioner(parent) {
      box(parent,m.shell,-46,337,-.3,92,32,22,2.4);
      box(parent,m.light,-45.1,345,20.6,90.2,22,1.45,.61);
      box(parent,m.inset,-40,338.5,20.6,80,5,.95,.35);
      for(const y of [339,340.7,342.4]) box(parent,m.trim,-39.4,y,21.58,78.8,.45,1.48,.1);
      for(const u of [-26,-9,9,26]) box(parent,m.trim,u,338.5,21.6,.36,5,.36);
      box(parent,m.metal,-4,349,22.05,8,1,.15);
      box(parent,m.trim,59,348,.1,8.6,8.6,1.5,.28);
      const cord=new T.CatmullRomCurve3([[63,352,2],[67,338,4],[62,332,6],[46,336,7]].map(p=>new T.Vector3(...p)));
      mesh(parent,new T.TubeGeometry(cord,20,.45,8,false),m.stripe,0,0,0);
      const hose=new T.CatmullRomCurve3([[-44,343,5],[-57,341,5],[-69,334,1]].map(p=>new T.Vector3(...p)));
      mesh(parent,new T.TubeGeometry(hose,12,2.5,10,false),m.recess,0,0,0);
    }

    function makeEnd(frame,which) {
      const balcony=which==='balcony';
      const {width,height,offset,turn}=openings(frame.depth)[which];
      const half=frame.depth/2;
      const a=offset-width/2,b=offset+width/2;
      const stationary=new T.Group(),door=new T.Group();
      const top=balcony ? 299 : height+6;
      const first=a-5.5,last=balcony ? half-22 : b+5.5;
      const finish=balcony ? m.aluminium : m.jamb;
      const thickness=balcony ? 12 : 14;
      // 洞口被两侧墙垛和上方墙体包围，开门后没有整墙穿过门洞。
      for(const [u,w] of [[-half,first+half],[last,half-last]]) {
        box(stationary,m.plaster,u,0,-thickness,w,378,thickness);
        box(stationary,m.stripe,u,0,0,w,6,.9);
      }
      box(stationary,m.plaster,first,top,-thickness,last-first,378-top,thickness);
      box(stationary,m.sill,first,.02,-thickness,last-first,1.1,thickness+2,.16);
      for (const u of [first,b]) {
        box(stationary,finish,u,1,-thickness,5.5,top-1,thickness+1,.28);
        box(stationary,m.gasket,u===first ? a-.48 : b-.12,1,-3,.60,height-1,1.2);
      }
      box(stationary,finish,first,height,-thickness,width+11,6,thickness+1,.22);
      for (const y of [19,height/2,height-20]) {
        rod(stationary,m.metal,[a,y-4,balcony ? -5 : 1],[a,y+4,balcony ? -5 : 1],.75);
      }
      if (balcony) {
        // B02 和校方图可见门上亮窗、右侧竖窗、深色窗框和收起的蓝帘。
        const side=b+5.5,sw=last-side;
        box(stationary,m.aluminium,first,top-5,-9,last-first,5,9,.2);
        box(stationary,m.daylight,a,height+6,-6,width,top-height-11,1);
        box(stationary,m.aluminium,last-5,1,-9,5,top-6,9,.2);
        for(const y of [1,112]) box(stationary,m.aluminium,side,y,-9,sw,6,9,.21);
        box(stationary,m.daylight,side,7,-6,sw-5,105,1);
        box(stationary,m.daylight,side,118,-6,sw-5,top-123,1);
        box(stationary,m.aluminium,side+3,119,-3,sw-11,3,3,.16);
        box(stationary,m.aluminium,side+3,122,-3,3,top-129,3,.16);
        box(stationary,m.gasket,side+13,119,.5,14,1.5,2,.3);
        rod(stationary,m.trim,[-half+6,322,10],[half-6,322,10],1.1);
        for (const u of [-half+26,half-26]) curtain(stationary,u);
        airConditioner(stationary);
        // 玻璃门扇的铝型材及压条。
        for (const u of [a+.3,b-6.3]) box(door,m.aluminium,u,1.3,-5,6,height-1.6,5,.24);
        for (const [y,h] of [[1.3,9],[height-6.3,6]]) box(door,m.aluminium,a+6.3,y,-5,width-12.6,h,5,.18);
        box(door,m.gasket,a+6.3,10.3,-3,width-12.6,height-16.6,.85);
        box(door,m.daylight,a+7.1,11.1,-3.3,width-14.2,height-18.2,1.6);
        box(door,m.gasket,b-5.1,95,-.01,3.6,21,1.5,.45);
        rod(door,m.aluminium,[b-3.4,105,1],[b-3.4,105,5.4],1.13);
        box(door,m.aluminium,b-16,103.9,4.7,13.8,2.2,2,.55);
      } else {
        // 入户端浅木色门套、内开平板门、银色执手及上方百叶风口。
        for (const u of [a-7,b]) box(stationary,m.jamb,u,0,.95,7,height+7,1.25,.18);
        box(stationary,m.jamb,a,height,.95,width,7,1.25,.18);
        for (const u of [a-.15,b-.8]) box(stationary,m.gasket,u,1,-.9,.95,height-1,.72);
        box(stationary,m.gasket,a,height-.8,-.95,width,.85,.72);
        box(stationary,m.trim,-19,254,.01,38,16,1.6,.32);
        box(stationary,m.inset,-17,256,1.6,34,12,.3);
        for(let i=0;i<6;i++) box(stationary,m.grip,-17,256.2+1.93*i,1.9,34,1.1,1.1,.17);
        box(door,m.doorOak,a+.72,1.45,-3.1,width-1.44,height-2.1,4.35,.33).userData.axes='yx';
        const lock=b-8.2;
        for (const y of [91,106]) {
          rod(door,m.chrome,[lock,y,1.2],[lock,y,2],3.1);
          rod(door,m.metal,[lock,y,2],[lock,y,2.4],2.6);
        }
        box(door,m.dark,lock-.24,89.8,2.4,.48,2.4,.08);
        rod(door,m.chrome,[lock,106,2.35],[lock,106,7.8],1.23);
        box(door,m.chrome,lock-14,104.74,6.6,15.15,2.52,2.46,.95);
        // 门打开时可见背面的执手和锁座。
        for (const y of [91,106]) rod(door,m.chrome,[lock,y,-3.05],[lock,y,-4.2],3.1);
        rod(door,m.chrome,[lock,106,-4.2],[lock,106,-9.5],1.23);
        box(door,m.chrome,lock-14,104.74,-10.6,15.15,2.52,2.46,.95);
        for (let i=0;i<2;i++) {
          box(stationary,m.trim,b+15+i*8.7,124,.2,8.6,8.6,1.1,.3);
          box(stationary,m.light,b+16+i*8.7,125,1.3,6.6,6.5,.7,.24);
        }
      }
      const group=bake(stationary);
      group.name=balcony ? 'Balcony wall' : 'Entrance wall';
      const pivot=hinge(door,which,a,balcony ? -5 : 1,Math.sign(turn));
      pivot.userData.turn=turn;
      pivot.userData.anchor=[width*.55,132,5];
      group.add(pivot);
      group.position.set(balcony ? frame.right : frame.left,0,half);
      group.rotation.y=balcony ? -Math.PI/2 : Math.PI/2;
      return group;
    }

    // 过道视角的顶面、吸顶灯和窗边吊扇。留出屋顶剖切视线。
    function ceiling({left,right,depth}) {
      const root=new T.Group(),mid=depth/2;
      for(const x of [left+125,right-173]) {
        rod(root,m.trim,[x,374,mid],[x,378,mid],16);
        rod(root,m.lamp,[x,372.8,mid],[x,374,mid],15);
      }
      const x=right-76;
      rod(root,m.trim,[x,347,mid],[x,378,mid],3.1);
      rod(root,m.shell,[x,343,mid],[x,356,mid],6.6);
      for(const y of [343,347]) {
        mesh(root,new T.TorusGeometry(21,.65,6,44),m.trim,x,y,mid).rotation.x=Math.PI/2;
      }
      for(let i=0;i<16;i++) {
        const a=i*Math.PI/8;
        rod(root,m.trim,[x,340,mid],[x+21*Math.cos(a),343,mid+21*Math.sin(a)],.22);
      }
      for(let i=0;i<3;i++){
        const a=i*2*Math.PI/3;
        const blade=box(root,m.light,x+10*Math.cos(a)-8,344.2,mid+10*Math.sin(a)-3.6,16,1,7.2,.4);
        blade.rotation.y=-a;
      }
      const fixtures=bake(root);
      fixtures.name='Ceiling lights and fan';
      const closed=new T.Group();
      box(closed,m.plaster,left,378,-3,right-left,4,depth+6);
      closed.add(fixtures);
      return closed;
    }
    function build(left,right,depth,windowSide,whole) {
      const frame={left,right,depth};
      const result={floor:floorSurface(left,right,depth,whole)};
      for(const key of whole ? ['back','front'] : ['back']) {
        const wall=new T.Group(),front=key==='front';
        box(wall,m.plaster,left,0,front ? depth : -4,right-left,whole ? 378 : 262,4);
        box(wall,m.stripe,left,0,front ? depth-1 : 0,right-left,6,1);
        result[key]=bake(wall);
      }
      if(whole){
        result.end=makeEnd(frame,'balcony');
        result.entry=makeEnd(frame,'entry');
        result.closed=ceiling(frame);
        result.closed.visible=false;
      }
      return result;
    }
    return build;
  }
  // 单床位只引用全屋中同一面端墙的网格。以真实门洞为界，裁去另一排和上方区域。
  function bedside(shell,frame,windowSide,hand) {
    const T=THREE;
    const source=windowSide ? shell.end : shell.entry;
    const opening=openings(frame.depth)[windowSide ? 'balcony' : 'entry'];
    const cutoff=Math.min(157,frame.depth/2+hand*opening.offset-opening.width/2+1);
    const planes=[new T.Plane(new T.Vector3(0,0,-1),cutoff),new T.Plane(new T.Vector3(0,-1,0),262)];
    const side=new T.Group();
    side.userData.cutoff=cutoff;
    side.position.set(hand*(101+frame.side),0,frame.depth/2);
    side.rotation.y=-hand*Math.PI/2;
    for (const part of source.children) {
      if (!part.isMesh) continue;
      const copy=part.clone();
      copy.material=part.material.clone();
      copy.material.clippingPlanes=planes;
      side.add(copy);
    }
    return side;
  }
  return {sources,openings,entryRisk,create,bedside};
})();
