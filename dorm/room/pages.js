// 教程有独立网址。切换时保留 WebGL 画布、视角和未完成的试摆，系统返回键与页内返回一致。
function createRoomPages() {
  const $=id=>document.getElementById(id);
  const article=$('aiGuide'),main=document.querySelector('main'),mast=document.querySelector('.mast');
  const title=document.title;
  const mobile=matchMedia('(max-width:730px), (max-height:520px), (pointer:coarse) and (max-width:1024px)');
  const query=()=>new URLSearchParams(location.search);
  let previousFocus,prepare;
  const agentButtons=article.querySelectorAll('[data-agent]');
  function showAgent(name) {
    for (const b of agentButtons) {
      const selected=name===b.dataset.agent;
      b.setAttribute('aria-pressed',String(selected));
      $(b.dataset.agent).hidden=!selected;
    }
  }
  for (const b of agentButtons) b.onclick=()=>{
    showAgent(b.dataset.agent);
    const url=new URL(location.href);
    url.searchParams.set('tool',b.dataset.agent);
    history.replaceState(history.state,'',url);
  };
  $('toPrompt').onclick=()=>{
    $('promptSection').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth'});
    $('copyStarter').focus({preventScroll:true});
  };
  $('copyStarter').onclick=async()=>{
    const node=$('starterText');
    try {
      await navigator.clipboard.writeText(node.textContent);
      $('starterStatus').textContent='已复制，粘贴到新建的任务里就好。';
    } catch {
      const range=document.createRange();
      range.selectNodeContents(node);
      const selection=window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      $('starterStatus').textContent='已选中开场白，可手动复制或下载 TXT。';
    }
  };
  $('saveStarter').onclick=()=>saveDormText('寝室布置开场白.txt',$('starterText').textContent);
  function render(visible) {
    if (visible===!article.hidden) return;
    if (visible) {
      previousFocus=document.activeElement;
      const bed=prepare?.() || DormLayout.beds.find(b=>b.number===Number(query().get('bed'))) || DormLayout.byKey.leftWindow;
      const position=DormLayout.title(bed.key);
      $('articleBed').textContent='寝室试摆　/　'+position;
      $('layoutNote').hidden=$('exportLayout').hidden;
      for (const b of agentButtons) {
        const id=b.dataset.agent;
        $(id).querySelector('.agent-links a').href='../../links/?bed='+bed.number+'#'+id;
      }
      $('starterText').textContent=[
        '我住合肥理工学院四人寝，按模型编号是 '+bed.number+' 号床（从门口面向阳台，'+bed.side+'侧靠'+(bed.window ? '窗' : '门')+'）。请先读工作区的 README.txt 和 dimensions.json，在 beds 中找到 '+bed.key+'。如果有 hfit-layout.json，优先用它的尺寸和现有布局。',
        '尺寸数据用厘米，GLB 用米。单床模型是 2 号床示例，请按我的床位方向规划。如果无法读取模型，就用尺寸数据。请保留原文件，标出估算值和要向我确认的尺寸。',
        '我想在显示器旁放一盏台灯，底座宽 14、深 15、高 34 cm。前沿要能摊开一本 A4 笔记本。请检查层板净高和走线，缺数据先问我，再把两种摆法画成能在浏览器打开的俯视图，标上间距，告诉我怎么选。'
      ].join('\n\n');
      $('starterStatus').textContent='';
      showAgent(query().get('tool')==='zcode' ? 'zcode' : 'workbuddy');
    }
    mast.inert=main.inert=visible;
    article.hidden=!visible;
    document.title=visible ? '用 AI 布置寝室 · 合肥理工学院指南' : title;
    if (visible) {
      article.scrollTop=0;
      $('returnStudio').focus({preventScroll:true});
    } else {
      (previousFocus?.closest('.mast,main') && previousFocus.offsetWidth ? previousFocus : $('download')).focus({preventScroll:true});
    }
  }
  function open() {
    const replace=history.state?.sheet==='help';
    $('help').close();
    const url=new URL(location.href);
    url.searchParams.set('guide','ai');
    const bed=$('bedPins').querySelector('[aria-current=true]');
    if (bed) url.searchParams.set('bed',DormLayout.byKey[bed.dataset.bed].number);
    if ($('stage').dataset.facing) url.searchParams.set('view',$('stage').dataset.facing);
    history[replace ? 'replaceState' : 'pushState']({fromStudio:true},'',url);
    render(true);
  }
  function close() {
    if (history.state?.fromStudio) history.back();
    else {
      const url=new URL(location.href);
      url.searchParams.delete('guide');
      url.searchParams.delete('tool');
      history.replaceState(null,'',url);
    }
    render(false);
  }
  function dialog(id) {
    const el=$(id);
    if (mobile.matches) history.pushState({sheet:id},'');
    el.showModal();
    el.scrollTop=0;
  }
  for (const el of document.querySelectorAll('dialog')) {
    el.querySelector('[data-close]').onclick=()=>el.close();
    el.addEventListener('close',()=>{
      if (history.state?.sheet===el.id) history.back();
    });
  }
  window.addEventListener('popstate',event=>{
    const sheet=event.state?.sheet;
    for (const el of document.querySelectorAll('dialog')) {
      if (el.id===sheet && !el.open) el.showModal();
      else if (el.open && el.id!==sheet) el.close();
    }
    render(query().get('guide')==='ai');
  });
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && !article.hidden) {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    }
  });
  $('download').onclick=open;
  $('guide').onclick=()=>dialog('help');
  $('finishReading').onclick=$('returnStudio').onclick=close;
  for (const link of document.querySelectorAll('[data-plan]')) link.onclick=open;
  return {open,close,dialog,start(fn){ prepare=fn;render(query().get('guide')==='ai'); }};
}

function saveDormText(name,text) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/plain;charset=utf-8'}));
  link.download=name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
