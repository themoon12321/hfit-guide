/* 房间尺度的低频漫反射近似。六个面各为一个漫反射单元，窗和顶灯作为入射光源。
   先计算多次反弹后的颜色，再生成环境贴图供 Three.js 预滤波。运行时不做逐像素追踪。 */
function lightDorm(scene) {
  const T=THREE;
  // 阳台端、入户端、顶、地、两侧墙。地面与柜板反射少量暖色，窗口偏冷。
  const incident=[[.6,.67,.75],[.065,.065,.063],[.49,.49,.47],[.05,.047,.043],[.085,.084,.084],[.085,.084,.084]];
  const reflectance=[[.65,.68,.7],[.72,.68,.63],[.81,.81,.82],[.48,.45,.41],[.68,.64,.6],[.68,.64,.6]];
  let radiance=incident;
  for (let bounce=0;bounce<7;bounce++) {
    radiance=incident.map((base,i)=>base.map((v,c)=>{
      let incoming=0;
      for (let j=0;j<6;j++) {
        if (i!==j) incoming+=radiance[j][c]*(j===(i^1) ? .26 : .185);
      }
      return v+reflectance[i][c]*incoming;
    }));
  }
  const canvas=document.createElement('canvas');
  canvas.width=256;
  canvas.height=128;
  const ctx=canvas.getContext('2d');
  const field=ctx.createImageData(canvas.width,canvas.height);
  for (let j=0;j<128;j++) {
    const lat=(.5-(j+.5)/128)*Math.PI;
    for (let i=0;i<256;i++) {
      const lon=((i+.5)/256-.5)*2*Math.PI;
      const x=Math.cos(lon)*Math.cos(lat),y=Math.sin(lat),z=Math.sin(lon)*Math.cos(lat);
      const weights=[x,-x,y,-y,z,-z].map(v=>Math.max(0,v)**2);
      for (let c=0;c<3;c++) {
        let color=0;
        for (let k=0;k<6;k++) color+=weights[k]*radiance[k][c];
        field.data[(j*256+i)*4+c]=255*Math.pow(color,.4545);
      }
      field.data[(j*256+i)*4+3]=255;
    }
  }
  ctx.putImageData(field,0,0);
  const environment=new T.CanvasTexture(canvas);
  environment.colorSpace=T.SRGBColorSpace;
  environment.mapping=303; // EquirectangularReflectionMapping，当前精简包未导出该常量。
  scene.environment=environment;
  scene.environmentIntensity=1.05;
  scene.add(new T.HemisphereLight(0xf7faff,0xfff6ed,.74));
}
