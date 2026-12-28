"use strict";
const $ = selector => document.querySelector(selector);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const navToggle = $('#nav-toggle'), nav = $('#navigation');
function menu(open) {
  navToggle.setAttribute('aria-expanded',String(open));
  navToggle.setAttribute('aria-label',open?'メニューを閉じる':'メニューを開く');
  nav.classList.toggle('open',open);
}
navToggle.onclick=()=>menu(!nav.classList.contains('open'));
document.addEventListener('click',e=>{if(!navToggle.contains(e.target)) menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape' && nav.classList.contains('open')){menu(false);navToggle.focus()}});
window.addEventListener('resize',()=>{if(innerWidth>900)menu(false)});
const navItems = [...nav.querySelectorAll('a')].map(el=>[el,$(el.hash)]);
function scrollProgress(){
  document.body.classList.toggle('scrolled',scrollY>40);
  const y = innerHeight*.38;
  for (const [link,part] of navItems) {
    const box=part.getBoundingClientRect();
    if(box.top<=y&&box.bottom>=y)link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',scrollProgress,{passive:true});scrollProgress();
const reveal=new IntersectionObserver(entries=>entries.forEach(e=>{
 if(e.isIntersecting){e.target.classList.add('seen');reveal.unobserve(e.target)}
}),{rootMargin:'0px 0px -4% 0px'});
document.querySelectorAll('.reveal').forEach(el=>{reveal.observe(el);el.classList.add('armed')});
function tabset(group,panel,activate) {
  const list=[...group.querySelectorAll('[role=tab]')];
  function select(i) {
    list.forEach((el,j)=>{
      el.setAttribute('aria-selected',String(i===j));el.tabIndex=i===j?0:-1;
    });
    panel.setAttribute('aria-labelledby',list[i].id);
    activate(i);
    if(!motion.matches)panel.animate([{opacity:.3,transform:'translateX(12px)'},{opacity:1,transform:'none'}],{duration:300,easing:'ease-out'});
  }
  list.forEach((el,i)=>{
    el.onclick=()=>select(i);
    el.onkeydown=e=>{
      const dest={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:list.length-1}[e.key];
      if(dest===undefined)return;
      e.preventDefault();const pos=(dest+list.length)%list.length;list[pos].focus();select(pos);
    };
  });
}
const featureInfo=[
 ['race','レース','勝負は、スタートの前から。','合図を見極めてマシンを放て。走り出したら、あとは自分のセッティングを信じるだけ。高架スパイラル、ダート、ジャンプ、縦360度ループが待ち受ける。'],
 ['tune','セッティング','速さを引き出す、ひと工夫。','モーターの慣らし運転で性能を引き出し、コースに合わせてギアとタイヤを交換。ジャンプで姿勢が乱れたら、ダンパーを試してみよう。'],
 ['town','町の探索','次の模型店を探しに行こう。','緑川町を歩いて、店主やライバルたちに話を聞こう。店ごとに違う品ぞろえとコース。レースで手にした賞金で、新しいパーツを買える。']
];
const sample=$('.sample'),sampleToggle=$('.sample-toggle'),movie=$('#pv'),cinema=$('#cinema'),player=$('.player');
let inView=false,stopSample=motion.matches;
function sampleButton() {
  const paused=sample.paused;
  sampleToggle.setAttribute('aria-label',paused?'映像を再生':'映像を一時停止');
  sampleToggle.querySelector('use').setAttribute('href', paused?'#play':'#pause');
}
function sampleState(){
  if(inView && !stopSample && movie.paused && !cinema.open && !document.hidden)sample.play().catch(sampleButton);
  else sample.pause();
  sampleButton();
}
sample.onplay=sample.onpause=sampleButton;
sampleToggle.onclick=()=>{stopSample=!sample.paused;sampleState()};
new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;sampleState()},{threshold:.15}).observe(sample);
document.addEventListener('visibilitychange',sampleState);
motion.addEventListener('change',()=>{stopSample=motion.matches;sampleState()});
tabset($('#features'),$('#details'),i=>{
 const [id,title,heading,copy]=featureInfo[i];
 $('#details h3').textContent=heading;$('#details p').textContent=copy;
 sample.poster='assets/'+id+'-mobile.jpg';sample.src='assets/'+id+'-mobile.mp4';
 sample.setAttribute('aria-label',title+'のスマホプレイ映像');sampleState();
});
const cast=[
 ['player','主人公','朝倉 湊','MINATO ASAKURA','チビ四駆に憧れ、緑川町にやってきた少年。こもれび模型店の作業台で、マシンを自分の手で速くする楽しさに出会う。','セイラン Vortex GT'],
 ['rival','模型店のライバル','早瀬 凪','NAGI HAYASE','こもれび模型店で湊と腕を競うレーサー。軽いホイールと、高トルクのモーターを組み合わせて、コーナーの立ち上がりを狙う。','グリットモーター','モーター'],
 ['owner','こもれび模型店の店主','小野寺 春夫','HARUO ONODERA','緑川町のレーサーが集まる、こもれび模型店の店主。初めてのパーツ選びも、レースへの参加も、まずはカウンターで声をかけてみよう。','こもれび模型店','お店'],
 ['guide','模型店の案内役','三浦 結衣','YUI MIURA','町の模型店やコースに詳しい女の子。初めて訪れたお店で結衣を見かけたら、どんなレースが待っているのか聞いてみよう。','コースの特徴','得意分野'],
 ['mechanic','マシンの整備役','佐伯 匠','TAKUMI SAEKI','走りに悩んだときに頼れる相談相手。今の装備と前回のレースを手がかりに、どのパーツを替えるといいか、一緒に考えてくれる。','セッティング','得意分野']
];
const roster=$('#roster');
cast.forEach(([id,,name],i)=>{
 const b=document.createElement('button');
 b.type='button';b.id='p-'+id;b.setAttribute('role','tab');b.tabIndex=i?-1:0;
 b.setAttribute('aria-controls','person');b.setAttribute('aria-selected',String(!i));b.setAttribute('aria-label', name);b.title=name;
 const portrait=document.createElement('img');portrait.src='assets/'+id+'-pop.webp';portrait.alt='';portrait.loading='lazy';b.append(portrait);roster.append(b);
});
tabset(roster,$('#person'),i=>{
 const [id,role,name,en,copy,value,label='愛用マシン']=cast[i];
 const im=$('.portrait img');im.src='assets/'+id+'-pop.webp';im.alt=name;
 if(!motion.matches)im.animate([{opacity:.2,transform:'translateX(-8%) scale(1.07)'},{opacity:1,transform:'none'}],{duration:280});
 $('#person .role').textContent=role;$('#person h3').textContent=name;$('#person b').textContent=en;
 $('#person p').textContent=copy;$('.spec strong').textContent=label;$('.spec span').textContent=value;
});
movie.controls=false;
const cover=$('.cover'),chapters=[...document.querySelectorAll('.chapters button')];
let playbackID=0, localClip=null;
const portraitView=matchMedia('(orientation: portrait) and (max-width: 1100px)');
let pvFile=movie.src;
function selectMovie(){
 const format=portraitView.matches?'portrait':'wide';
 const file=new URL('assets/pv-'+format+'.mp4',document.baseURI).href;
 if(file===pvFile)return;
 const time=movie.ended?0:movie.currentTime,playing=!movie.paused,showControls=movie.controls;
 const showing=movie.textTracks[0]?.mode==='showing';
 const request=++playbackID;
 player.classList.remove('loading');
 if(localClip)localClip.then(url=>URL.revokeObjectURL(url)).catch(()=>{});
 localClip=null;
 pvFile=file;
 movie.poster='assets/'+format+'.webp';
 movie.src=file;
 if(showControls || time>0 || playing){
  movie.addEventListener('loadedmetadata',()=>{
   if(request!==playbackID)return;
   if(showing && movie.textTracks[0])movie.textTracks[0].mode='showing';
   if(playing)playMovie(time);
   else if(time>0)movie.currentTime=time;
  },{once:true});
  movie.load();
 }
}
portraitView.addEventListener('change',selectMovie);
selectMovie();
function playMovie(from){
 const id=++playbackID;
 cover.hidden=true;movie.controls=true;
 const start=()=>{
  if(from!=null)movie.currentTime=from;
  movie.play().catch(()=>{if(id===playbackID && movie.paused && !player.classList.contains('loading'))cover.hidden=false});
 };
 async function ensureSeek(){
  if(id!==playbackID || !from || movie.src.startsWith('blob:') || location.protocol==='file:')return;
  if(movie.seekable.length && movie.seekable.end(movie.seekable.length-1)>=from)return;
  // Some static servers ignore byte ranges. Load a seekable local copy on demand.
  player.classList.add('loading');movie.pause();
  try{
   if(!localClip)localClip=fetch(pvFile+'?full=1').then(res=>{if(!res.ok)throw Error();return res.blob()}).then(blob=>URL.createObjectURL(blob));
   const url=await localClip;
   if(id===playbackID){movie.src=url;start()}
  }catch{localClip=null;if(id===playbackID)start()}
  finally{if(id===playbackID)player.classList.remove('loading')}
 }
 player.classList.remove('loading');
 if(from && movie.readyState>0 && (!movie.seekable.length || movie.seekable.end(movie.seekable.length-1)<from))ensureSeek();
 else{
  if(from && movie.readyState===0)movie.addEventListener('loadedmetadata',ensureSeek,{once:true});
  start();
 }
}
movie.onplay=()=>{cover.hidden=true;sample.pause()};
movie.onpause=sampleState;
movie.onended=()=>{movie.controls=false;cover.hidden=false;sampleState()};
movie.ontimeupdate=()=>{
 const current=chapters.filter(b=>movie.currentTime>=Number(b.dataset.time)).pop();
 for(const b of chapters)b.classList.toggle('active',b===current&&movie.currentTime>0&&!movie.ended);
};
cover.onclick=()=>playMovie(movie.ended?0:null);
chapters.forEach(b=>b.onclick=()=>playMovie(Number(b.dataset.time)));
$('.watch').onclick=()=>{
 cinema.append(player);cinema.showModal();document.body.classList.add('watching');sample.pause();
 playMovie(movie.ended?0:null);
};
$('#close-movie').onclick=()=>cinema.close();
cinema.onclick=e=>{if(e.target===cinema)cinema.close()};
cinema.onclose=()=>{
 ++playbackID;player.classList.remove("loading");
 movie.pause();$('#screen').append(player);document.body.classList.remove('watching');
 movie.controls=false;cover.hidden=false;sampleState();$('.watch').focus({preventScroll:true});
};
