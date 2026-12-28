/* 床号、家具局部坐标和全屋坐标共用这一份映射。+X 从门朝向窗，+Z 从左排朝右排。 */
const DormLayout=(()=>{
  // 从门口朝窗看，先按示意编号。保存的物品使用固定位置键，不依赖显示编号。
  const beds=[
    {key:'leftDoor',number:1,side:'左',window:false,row:0,model:1},
    {key:'leftWindow',number:2,side:'左',window:true,row:0,model:0},
    {key:'rightWindow',number:3,side:'右',window:true,row:1,model:2},
    {key:'rightDoor',number:4,side:'右',window:false,row:1,model:3}
  ];
  const byKey=Object.fromEntries(beds.map(b=>[b.key,b]));
  const shared={x:0,z:0,sx:1,sz:1};
  const valid=key=>Object.hasOwn(byKey,key);
  const isDrawer=surface=>surface.startsWith('drawer');
  function defaults() {
    return {sides:Object.fromEntries(beds.map(b=>[b.key,[1,4].includes(b.number) ? 57 : 22])),aisle:160};
  }
  function frame(config,key) {
    const width=nearWindow=>Math.max(...beds.filter(b=>b.window===nearWindow).map(b=>config.sides[b.key]));
    return {side:config.sides[key],aisle:config.aisle,left:-359-width(false),right:101+width(true),depth:202+config.aisle};
  }
  function pose(key,config,whole=true,surface='') {
    if (surface==='aisle') return shared;
    const b=byKey[key];
    const sx=b.window ? 1 : -1, sz=b.row ? -1 : 1;
    if (!whole) return {x:0,z:0,sx:sx*sz,sz:1};
    const stair=isDrawer(surface) || surface==='stairs';
    return {x:stair || b.window ? 0 : -258,z:b.row ? 202+config.aisle : 0,sx:stair ? 1 : sx,sz};
  }
  function point([x,y,z],p) {
    return [p.x+p.sx*x,y,p.z+p.sz*z];
  }
  function transform(b,p) {
    return {...b,x:p.x+p.sx*b.x-(p.sx<0 ? b.w : 0),z:p.z+p.sz*b.z-(p.sz<0 ? b.d : 0)};
  }
  function belongs(item,key) {
    return item.surface==='aisle' || item.bed===key ||
      (isDrawer(item.surface) && byKey[item.bed].row===byKey[key].row);
  }
  function title(key) {
    const b=byKey[key];
    return b.number+' 号 · '+b.side+'侧靠'+(b.window ? '窗' : '门');
  }
  function describe(config,key,items=[]) {
    const data=DormDimensions.describe(frame(config,key),items);
    data.schema='hfit-dorm/2';
    data.activeBed=key;
    data.config.sides={...config.sides};
    data.roomAxis={x:'门到窗',y:'向上',z:'左排朝右排',origin:'leftWindow 床位的局部原点'};
    data.wallServices={power:1,ethernet:1,ref:'D04',approx:true};
    data.drawerTravel={value:DormModel.drawerTravel,approx:true};
    const {left,right,depth}=data.config;
    const {entry,balcony}=DormInterior.openings(depth);
    data.openings={
      entry:{...entry,approx:true,hinge:[left+1,0,depth/2+entry.width/2],swing:'向室内'},
      balcony:{...balcony,approx:true,hinge:[right+5,0,depth/2+balcony.offset-balcony.width/2],swing:'向阳台'}
    };
    data.notes.push('openings 的尺寸、开向和门轴 hinge 均为室内照片推算。turn 是绕局部 Y 轴旋转的弧度。分配过道空间时要为门扇和出入留出余量。');
    data.beds=beds.map(b=>{
      const {side}=frame(config,b.key);
      const surfaces=DormModel.surfaces(frame(config,b.key));
      return {...b,sideWidth:side,pose:pose(b.key,config),stairPose:pose(b.key,config,true,'stairs'),surfaces:Object.fromEntries(
        Object.entries(surfaces).map(([k,zone])=>[k,transform(zone,pose(b.key,config,true,k))])
      )};
    });
    data.notes.push('编号按门口朝窗的视角示意。顶层 surfaces、measurements、obstacles 采用单床位局部坐标。beds 中的 surfaces 和物品 worldBounds 采用全屋坐标，均按门、抽屉关闭时计算。',
      '床位通过 key 关联，pose 的 x、z 是偏移，sx、sz 是镜像系数。同一 row 共用楼梯及抽屉，用 stairPose 定位。公共过道直接使用全屋坐标。墙上为一个五孔插座和一个网线插口，位置按照片估计。');
    return data;
  }
  return {beds,byKey,valid,isDrawer,defaults,frame,pose,point,transform,belongs,title,describe};
})();
