/* 将当前床位的一个摆放面交给用户自己的 AI。只接受尺寸、名称和坐标，整组通过本地检查后才允许新增。 */
function createPlanning({context,validate,apply}) {
  const $=id=>document.getElementById(id);
  const dialog=$('planning'), place=$('planSurface'), goal=$('planGoal');
  const question=$('planQuestion'), reply=$('planReply'), feedback=$('planCheck');
  const tasks={
    desk:['桌上还能放一盏底座 14 × 15 cm、高 34 cm 的台灯吗？我想在前面留出写字的位置。','台灯',14,15,34],
    bed:['我想在床头放一个 40 × 12 × 10 cm 的软收纳袋，尽量不占睡觉的位置。','收纳袋',40,12,10],
    upper:['我有一个 38 × 27 × 24 cm 的换季收纳箱，怎样放才方便取出？','收纳箱',38,27,24],
    lower:['挂衣杆下面想放一个 35 × 30 × 25 cm 的衣物筐，请帮我留出挂衣空间。','衣物筐',35,30,25],
    under:['帮我给 20 × 42 × 40 cm 的电脑主机找个位置，尽量留出腿部空间和散热距离。','电脑主机',20,42,40],
    smallUpper:['桌下小柜想放一个 22 × 28 × 18 cm 的零食盒，请确认能从柜门放进去。','零食盒',22,28,18],
    smallLower:['帮我在下层放一个 24 × 33 × 15 cm 的鞋盒，避开铰链。','鞋盒',24,33,15],
    side:['我想在床侧放一辆 18 × 40 × 75 cm 的窄推车，留出拿东西的空间。','窄推车',18,40,75]
  };
  const pages=['planChoose','planSend','planTry'];
  let sample=false,showingPreview=false;
  const drafts=new Map();
  function preview(next) {
    const {zone,items,obstacles}=context(place.value);
    const svg=$('footprint');
    const scale=Math.min(304/zone.w,118/zone.d);
    const x=(320-zone.w*scale)/2,y=(125-zone.d*scale)/2+3;
    svg.replaceChildren();
    function shape(type,attrs,text='') {
      const el=document.createElementNS(svg.namespaceURI,type);
      for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
      el.textContent=text;
      svg.append(el);
    }
    shape('rect',{x,y,width:zone.w*scale,height:zone.d*scale,rx:5,fill:'#242c2e',stroke:'#637475'});
    shape('text',{x:160,y:145,fill:'#a3b2b0'},zone.name+' · 前沿');
    const item=next[0];
    const shelf=obstacles.find(o=>o.name.includes('层板') && o.y>0 && o.y<item.h && item.x<o.x+o.w && item.x+item.w>o.x && item.z>=o.z+o.d);
    if (shelf) {
      const sx=x+shelf.x*scale,sy=y+shelf.z*scale;
      shape('rect',{x:sx,y:sy,width:shelf.w*scale,height:shelf.d*scale,fill:'#b3c9ce14',
        stroke:'#9bacad','stroke-dasharray':'3 3',rx:3});
      if (shelf.w*scale>68 && shelf.d*scale>18) {
        shape('text',{x:sx+shelf.w*scale/2,y:sy+shelf.d*scale/2+4,fill:'#bacbcc'},'限高 '+shelf.y+' cm');
      }
    }
    for (const item of [...items,...next]) {
      const fresh=next.includes(item),width=item.w*scale,height=item.d*scale;
      const left=x+item.x*scale,top=y+item.z*scale;
      shape('rect',{x:left,y:top,width,height,rx:Math.min(4,width/2,height/2),
        fill:fresh ? '#8aefb6' : '#4c5c62',stroke:fresh ? '#c0ffdc' : '#829094'});
      const name=Array.from(item.name).slice(0,Math.max(0,Math.floor((width-4)/11))).join('');
      if (name && height>15) shape('text',{x:left+width/2,y:top+height/2+4,fill:fresh ? '#0c3421' : '#f4f5f6'},name);
    }
    $('planExplain').textContent=shelf ?
      item.name+'高 '+item.h+' cm，层板下只有 '+shelf.y+' cm。向前挪到虚线外，距层板前沿还剩 '+Math.round((item.z-shelf.z-shelf.d)*10)/10+' cm。' :
      '绿色是新增物品的占地。图中只检查外尺寸，实际摆放还要留出安装和拿取空间。';
  }
  function showReply(editing) {
    showingPreview=!editing;
    reply.hidden=showingPreview;
    $('planSketch').hidden=editing;
    $('tryExample').textContent=editing ? '试试本地示例' : '修改回复';
    $('planTryTitle').textContent=editing ? '粘贴 AI 的回复' : sample ? '本地示例 · 看看怎么摆' : '看看 AI 的摆放方案';
    if (editing) $('planExplain').textContent='可以直接粘贴含 JSON 的整段回复。只会新增物品，可以整组撤销。';
  }
  function page(index) {
    pages.forEach((id,i)=>{$(id).hidden=i!==index;});
    dialog.querySelectorAll('li').forEach((li,i)=>{
      if (i===index) li.setAttribute('aria-current','step');
      else li.removeAttribute('aria-current');
    });
    dialog.scrollTop=0;
    if (dialog.open) dialog.querySelector('[data-close]').focus({preventScroll:true});
  }
  function setTask() {
    const {bed,zone,items}=context(place.value);
    $('planBed').textContent=bed.number+' 号床';
    $('planSummary').textContent=[zone.w,zone.d,zone.h].join(' × ')+' cm · 已放 '+items.length+' 件';
    goal.value=drafts.get(place.value) ?? tasks[place.value][0];
    reply.value='';
    showReply(true);
    $('copyStatus').textContent='';
    sample=false;
  }
  for (const key of Object.keys(tasks)) place.add(new Option(context(key).zone.name,key));
  place.onchange=setTask;
  goal.oninput=()=>drafts.set(place.value,goal.value);
  function open() {
    const {view,selected}=context('desk');
    place.value=Object.hasOwn(tasks,selected) && context(selected).zone.view===view ? selected :
      Object.keys(tasks).find(k=>context(k).zone.view===view) || 'desk';
    setTask();
    page(0);
    dialog.showModal();
  }
  function build() {
    const key=place.value;
    const {bed,zone,items,obstacles}=context(key);
    const lines=[
      '请帮我规划寝室 '+bed.number+' 号床的'+zone.name+'。'+(goal.value.trim() || tasks[key][0]),
      '单位为厘米。摆放面宽 '+zone.w+'、深 '+zone.d+'、可用高度上限 '+zone.h+'。',
      '面向家具，x 从摆放面左边向右，z 从后边向前，y 从底面向上。坐标取物品左后下角。w/d/h 是摆好后的宽、深、高，计入底座和突出部分。',
      '保留已有物品原位。新增物品都落在底面上，不堆叠，不越界，避开障碍和其他物品。请留安装、开门及拿取余量。',
      '已有物品 '+JSON.stringify(items),
      '障碍物 '+JSON.stringify(obstacles)
    ];
    if (zone.entryHeight) lines.push('柜内入口净高 '+zone.entryHeight+' cm，请检查能否放入。');
    lines.push('先用简短中文解释为什么这样摆、哪些尺寸需要复核。如果放不下，请说明原因，不要擅自缩小物品。',
      '能放下时，再单独给出如下格式的 JSON，方便我回网站试摆。只列新增的 1 至 6 件物品。以下只是格式示范，请按实际方案替换名称与所有数字，最多保留一位小数。',
      '{"bed":'+bed.number+',"surface":"'+key+'","items":[{"name":"名称","w":15,"d":10,"h":8,"x":1,"z":2}]}');
    question.value=lines.join('\n\n');
    $('copyStatus').textContent='';
  }
  $('buildQuestion').onclick=()=>{build();page(1);};
  $('planRevise').onclick=()=>page(0);
  $('planBack').onclick=()=>page(1);
  $('copyQuestion').onclick=async()=>{
    try {
      await navigator.clipboard.writeText(question.value);
      $('copyStatus').textContent='已复制。去 AI 对话框粘贴，拿到回复后再回这里。';
    } catch {
      question.focus();question.select();question.setSelectionRange(0,question.value.length);
      $('copyStatus').textContent='已选中完整提问，请手动复制，或下载 TXT。';
    }
  };
  $('saveQuestion').onclick=()=>{
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob(['\ufeff',question.value],{type:'text/plain;charset=utf-8'}));
    link.download='hfit-'+context(place.value).bed.number+'-'+place.value+'.txt';
    document.body.append(link);
    link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  };
  function parse() {
    const {bed}=context(place.value);
    const text=reply.value.trim();
    if (!text) throw new Error('请粘贴方案，或先试试下方的示例。');
    let data;
    const fenced=text.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/i);
    try { data=JSON.parse(fenced ? fenced[1] : text.slice(text.indexOf('{'),text.lastIndexOf('}')+1)); }
    catch {throw new Error('没有读到完整 JSON。请让 AI 按上一步的格式重新输出。');}
    if (data.bed!==bed.number || data.surface!==place.value) throw new Error('方案的床号或摆放位置与当前选择不同，请先核对。');
    if (!Array.isArray(data.items) || !data.items.length || data.items.length>6) throw new Error('一次可新增 1 到 6 件物品。');
    return data.items.map((item,i)=>{
      const error=new Error('第 '+(i+1)+' 件需要名称、正数宽深高和非负的 x、z 坐标。');
      if (!item || typeof item.name!=='string' || !item.name.trim() || item.name.length>22) throw error;
      const clean={name:item.name.trim()};
      for (const key of ['w','d','h','x','z']) {
        const n=item[key];
        if (!Number.isFinite(n) || n>500 || n<('whd'.includes(key) ? .1 : 0)) throw error;
        clean[key]=Math.round(n*10)/10;
      }
      return clean;
    });
  }
  function check(previewValid=false) {
    $('applyPlan').disabled=true;
    try {
      const items=parse();
      const result=validate(place.value,items);
      if (result.error) throw new Error(result.error+'。把这条反馈发给 AI，请它重新摆放。');
      if (previewValid) {
        preview(items);
        showReply(false);
      }
      feedback.dataset.invalid='false';
      feedback.textContent='通过尺寸和重叠检查\n'+
        items.map(i=>i.name+' · '+i.w+' × '+i.d+' × '+i.h+' cm · 距左 '+i.x+'，距后 '+i.z).join('\n');
      $('applyPlan').disabled=false;
      return result.items;
    } catch (e) {
      feedback.dataset.invalid='true';
      feedback.textContent=e.message;
    }
  }
  function example() {
    const key=place.value,{bed,zone}=context(key);
    const [,name,w,d,h]=tasks[key];
    let item;
    for (const fx of [.83,.17,.5,1,0]) for (const fz of [.03,.65,.45,.85,1,0]) {
      if (item || zone.w<w || zone.d<d) continue;
      const margin=(length,f)=>Math.round((length>=2 ? 1+(length-2)*f : length*f)*10)/10;
      const test={name,w,d,h,x:margin(zone.w-w,fx),z:margin(zone.d-d,fz)};
      if (!validate(key,[test]).error) item=test;
    }
    if (!item) {
      feedback.dataset.invalid='true';
      feedback.textContent='当前布局没有为示例找到空位。可以换一个位置，或粘贴自己的方案。';
      $('applyPlan').disabled=true;
      return;
    }
    sample=true;
    reply.value=JSON.stringify({bed:bed.number,surface:key,items:[item]},null,2);
    check(true);
  }
  reply.oninput=event=>{sample=false;check(event.inputType==='insertFromPaste' || !event.inputType);};
  $('planReceived').onclick=()=>{page(2);check();};
  $('alreadyAsked').onclick=()=>{
    build();page(2);showReply(true);feedback.textContent='';
    if (reply.value.trim()) check();
    else $('applyPlan').disabled=true;
  };
  $('planExample').onclick=()=>{build();page(2);example();};
  $('tryExample').onclick=()=>{
    if (!showingPreview) {example();return;}
    showReply(true);
    reply.focus();
    reply.select();
  };
  $('applyPlan').onclick=()=>{
    const items=check();
    if (items) {dialog.close(); apply(items);}
  };
  return {open};
}
