/* 只提示下一件事，不锁住画布，也不替用户改床位和物品。 */
function createTour({openPlan}) {
  const $=id=>document.getElementById(id);
  const seen='hfit-dorm-tour-1';
  const bar=$('tour');
  const steps=['seat','view','measure','place','ai'];
  let index=0,marked=null;
  function content() {
    const room=$('places').querySelector('[aria-pressed="true"]')?.dataset.placeView==='room';
    const sizing=$('toggleRulers').getAttribute('aria-pressed')==='true';
    return [
      room ? ['选择床位','点模型上的床号，进入自己的位置。','#bedPins'] :
        ['先找到你的床','点「换床」，在全屋选自己的床号。','#selectOnMap'],
      ['试试第一人称','点「过道」或「桌前」，调身高看房间。','#places'],
      sizing ? ['点数字看细节','完整数据在下方的尺寸表里。','#panelToggle'] :
        ['先量，再买','点「尺寸」看标尺，点数字拉近。','#toggleRulers'],
      sizing ? ['切回试摆','再点一次「尺寸」，就能添加物品。','#toggleRulers'] :
        ['试摆一件物品','点「添加」填尺寸，拖动物品调位置。','#add'],
      ['带模型去问 AI','下载模型，跟着教程布置自己的床位。','#download']
    ][index];
  }
  function render() {
    if (bar.hidden) return;
    if (marked) marked.classList.remove('tour-focus');
    if ($('stage').classList.contains('indoor')) return;
    const [title,note,selector]=content();
    marked=document.querySelector(selector);
    if (marked) marked.classList.add('tour-focus');
    $('tourStep').textContent=(index+1)+'/'+steps.length;
    $('tourTitle').textContent=title;
    $('tourNote').textContent=note;
    $('tourNext').textContent=index===steps.length-1 ? '去试试' : '下一步';
    bar.style.setProperty('--progress',(index+1)*100/steps.length+'%');
  }
  function close() {
    bar.hidden=true;
    marked?.classList.remove('tour-focus');
    marked=null;
    try { localStorage.setItem(seen,'1'); } catch { /* 私密浏览仍可使用本次引导。 */ }
  }
  function start() {
    index=0;
    bar.hidden=false;
    render();
  }
  $('tourNext').onclick=()=>{
    if (index===steps.length-1) {close();openPlan();return;}
    index++;
    render();
  };
  $('tourClose').onclick=close;
  $('replayTour').onclick=()=>{
    $('help').close();
    start();
    $('tourNext').focus({preventScroll:true});
  };
  if (!$('stage').classList.contains('indoor') && !new URLSearchParams(location.search).has('guide')) {
    try {if (localStorage.getItem(seen)!=='1') start();} catch {start();}
  }
  return {
    close,render,
    advance(key) {
      if (!bar.hidden && steps[index]===key && index<steps.length-1) index++;
      render();
    }
  };
}
