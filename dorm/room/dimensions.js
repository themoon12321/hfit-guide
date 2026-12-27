/* 标注基于原照片读数。坐标以厘米表示，和 model.js 使用同一原点。
   细节尚未建模时只列出照片数值，不在三维空间中虚构对应边线。 */
const DormDimensions = (() => {
  const groups = {
    desk:'书桌与书架', under:'桌下与小柜', bed:'床铺与护栏',
    closet:'衣柜', stairs:'楼梯与抽屉', side:'床侧空间'
  };
  const entries = [];
  function line(view, ref, label, value, start, axis, options = {}) {
    const end = start.slice();
    const index = 'xyz'.indexOf(axis);
    end[index] = Math.round((end[index] + value) * 100) / 100;
    entries.push({ view, ref, label, value, start, end, ...options });
  }
  function detail(view, ref, label, value, options = {}) {
    entries.push({ view, ref, label, value, photoOnly:true, ...options });
  }
  line('desk','D01','桌面宽',115.5,[-17.6,76,63.5],'x',{ overview:true });
  line('desk','D01','桌面深',53.4,[97.9,76,10.1],'z');
  line('desk','D01','主开口净宽',72.1,[-17.6,76,32.5],'x');
  line('desk','D01','主开口净高',54.2,[-17.6,76,32.5],'y');
  line('desk','D01','右侧格宽',40,[56,76,32.5],'x');
  line('desk','D01','书架进深',22.4,[54.5,76,10.1],'z');
  line('desk','D01','下格净高',30,[96,76,32.5],'y');
  line('desk','D01','中格净高',30,[96,108.5,32.5],'y');
  line('desk','D01','上格侧板高',28.9,[96,141,32.5],'y');
  line('desk','D01','桌后挡板高',8.2,[14,76,10.1],'y');
  line('desk','D01','书架后挡板高',8.2,[14,140.7,10.1],'y');
  line('desk','D01','前挡板总高',10.5,[20,130.2,32.5],'y');
  line('desk','D01','竖板厚',1.5,[54.5,150,32.5],'x');
  line('desk','D01','横板厚',2.5,[40,73.5,63.5],'y');
  line('desk','D09','挡板距墙',8.5,[12,84.2,0],'z',{ approx:true });
  line('desk','D10','穿线孔直径',5.2,[-9.6,76,17],'x',{ approx:true });
  detail('desk','D09','外圈标注 6.5 mm，单位待核实',null,{ note:'D10 标注的开孔直径约 5.2 cm。外圈原图的单位有疑问，未用于建模。' });

  line('under','D02','桌面离地',76,[97.9,0,63.5],'y',{ overview:true });
  line('under','D02','桌下挡板宽',113,[-17.6,65.4,62.5],'x');
  line('under','D02','小柜门宽',40,[55.4,5.2,63.5],'x');
  line('under','D02','小柜门高',59.8,[95.4,5.2,63.5],'y');
  line('under','D03','腿部净宽',73,[-17.6,1,60.5],'x');
  line('under','D03','桌板下沿高',73.5,[-17.6,0,50],'y');
  line('under','D03','挡板下沿高',65.4,[55.4,0,62.5],'y');
  line('under','D03','桌沿距墙',63.5,[15,0,0],'z',{ approx:true });
  line('under','D03','支脚高度',5.2,[60.6,0,58],'y');
  line('under','D03','横梁高度',4,[10,61.8,4],'y');
  line('under','D03','横梁厚度',2,[10,61.8,2],'z');
  line('under','D03','横梁离桌板',7.7,[10,65.8,4],'y',{ approx:true });
  detail('under','D03','左侧柜板深',60.1);
  detail('under','D03','右侧柜板深',51.9);
  detail('under','D03','左柜距墙',8,{ approx:true });
  detail('under','D03','右柜距墙',10,{ approx:true });
  line('under','D07','小柜上层入口高',24.4,[56.9,41,61.9],'y');
  line('under','D07','小柜上层内部高',32.5,[77,41,14.1],'y');
  line('under','D07','小柜内部深',47.8,[65,41,14.1],'z');
  line('under','D07','小柜板厚',1.5,[63,39.5,61.9],'y');
  line('under','D07','铰链占用宽',2.5,[91.4,12,61.9],'x');
  line('under','D07','铰链占用深',8,[91.4,12,53.9],'z');

  line('bed','B01','床板长',195,[-97.5,184,95.5],'x',{ overview:true });
  line('bed','B01','床板宽',90,[97.5,184,5.5],'z',{ overview:true });
  line('bed','B01','床头板高',36.7,[97.5,184,95.5],'y');
  line('bed','B01','护栏高',35,[-44,184,96.8],'y');
  line('bed','B01','靠墙短板长',60,[37.5,214,5.5],'x');
  line('bed','B01','靠墙短板高',30,[37.5,184,5.5],'y');
  line('bed','B02','床面至顶',194,[0,184,6],'y',{ approx:true });
  line('bed','B02','伸缩杆伸出',104,[99.1,221,98],'y',{ approx:true });

  line('closet','C01','衣柜外宽',80.3,[-97.9,172.2,66.9],'x',{ overview:true });
  line('closet','C01','衣柜外高',167,[-97.9,5.2,66.9],'y',{ overview:true });
  line('closet','C01','上柜门高',50.5,[-17.6,121.7,66.9],'y');
  line('closet','C01','下柜门高',115.1,[-17.6,5.2,66.9],'y');
  detail('closet','C01','单扇门宽',40);
  detail('closet','C01','侧板到柜门',27);
  detail('closet','C01','立柱到柜门',33.5);
  detail('closet','C01','图示床底离地',179.5);
  for (const [ref,part,y,height] of [['C02','上层',121.2,48.3],['C03','下层',6.7,113]]) {
    line('closet',ref,part+'内宽',77.3,[-96.4,y,65.3],'x');
    line('closet',ref,part+'内深',55.8,[-19.1,y,9.5],'z');
    line('closet',ref,part+'净高',height,[-96.4,y,9.5],'y');
  }
  line('closet','C03','挂杆直径',2,[-58,111.5,37.2],'y',{ approx:true });
  line('closet','C03','杆顶距顶板',6.2,[-58,113.5,37.2],'y');
  line('closet','C03','挂杆距前沿',28.1,[-58,112.5,37.2],'z');
  detail('closet','C04','柜顶上方横梁长',89.2);
  detail('closet','C04','方管边长',2.5,{ approx:true });
  detail('closet','C04','柜顶缝隙（左）',5.3);
  detail('closet','C04','柜顶缝隙（右）',6.4);
  detail('closet','C04','图中上部横向距离',60);
  detail('closet','C04','上层架距横梁',35.6);

  line('stairs','S01','楼梯宽',60,[-159,73.5,78.7],'x',{ overview:true });
  line('stairs','S01','底阶高',41.5,[-159,0,101.3],'y');
  line('stairs','S01','上阶高',32,[-159,41.5,78.7],'y');
  line('stairs','S01','踏面深',22.6,[-128,41.5,78.7],'z');
  line('stairs','S01','顶阶深',33.5,[-128,137.5,0],'z');
  // 以关闭的中屉为基准，显示时跟随正在观察的抽屉平移。
  line('stairs','S02','抽屉内盒宽',46.7,[-152.35,77.5,45.1],'x');
  line('stairs','S02','抽屉内盒深',22,[-129,77.5,34.1],'z');
  line('stairs','S02','抽屉挡板高',10.7,[-152.35,77.5,34.1],'y');
  detail('stairs','S02','抽屉总深',25);

  function measurements(config) {
    const data = entries.slice();
    const ref = config.side===22 ? 'P02' : 'P01';
    data.push(
      {view:'side',ref,label:'床侧净宽',value:config.side,start:[101,1,101],end:[101+config.side,1,101],overview:true,
       custom:![22,57].includes(config.side),approx:true},
      {view:'side',ref,label:'床侧纵深',value:101,start:[101,1,0],end:[101,1,101],approx:true},
      {view:'side',ref:'P01',label:'1 / 4 号位参考宽度',value:57,photoOnly:true,approx:true},
      {view:'side',ref:'P02',label:'2 / 3 号位参考宽度',value:22,photoOnly:true,approx:true},
      {view:'side',ref:'P01',label:'侧墙长度',value:[110,120],photoOnly:true,approx:true},
      {view:'room',ref:null,label:'过道宽（设置值）',value:config.aisle,start:[0,1,101],end:[0,1,101+config.aisle],custom:true}
    );
    return data;
  }
  function format(entry) {
    if (entry.value === null) return '待核';
    const n = Array.isArray(entry.value) ? entry.value.join('–') : entry.value;
    return (entry.custom ? '设 ' : entry.approx ? '≈' : '') + n;
  }
  function describe(config,items = []) {
    const zones = DormModel.surfaces(config);
    return {
      schema:'hfit-dorm/1', units:'cm', glbUnits:'m', axis:{x:'向右',y:'向上',z:'背墙朝过道'},
      origin:'示例床位床板长边中点向背墙投影后对应的地面。GLB 坐标乘 100 即为本表坐标。',
      notes:[
        '照片标注为手工测量。start/end 是在模型中的示意定位，和 value 同为 cm。approx 表示近似，custom 表示使用设置值，photoOnly 表示只在照片中可核对。',
        '单床位和四人间使用同一原点。床面离地 184 cm 为推算。门窗、过道、床架截面、柜脚与护栏分段待实测，四床排布仅作示意。',
        '床板试摆面为 195 × 90 cm。九条板的分宽、板缝、拉手和扶手轮廓按照片估算，不宜用作加工或安装尺寸。',
        '摆放面 x/y/z 是左后底角，w/d/h 是宽深高上限。请扣除障碍物、安装空间和开门路径，保留余量。',
        '物品 x/z 相对各自摆放面的局部原点，turned 为 true 时宽深互换。小柜宽度、下层净高和开合行程为推算，抽屉试摆高度取挡板高。'
      ],
      config, surfaces:zones, obstacles:DormModel.blocks.map(([name,x,y,z,w,h,d])=>({name,x,y,z,w,h,d})),
      measurements:measurements(config), photos:DormModel.refs, items
    };
  }
  return {groups,measurements,format,describe};
})();
