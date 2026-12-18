const canvas=document.querySelector('#flow');
const ctx=canvas.getContext('2d');
const rpm=document.querySelector('#rpm'), pause=document.querySelector('#motion');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
let moving=!reducedMotion, inView=false, clock=0, angle=0, last=0, request, displaySpin=+rpm.value/100, spinVel=0, spinFloat=+rpm.value;
const tau=Math.PI*2;
function disk(radius,paint){
  ctx.fillStyle=paint;
  ctx.beginPath();ctx.arc(0,0,radius,0,tau);ctx.fill();
}
function drawWind(){
  const spin=reducedMotion?+rpm.value/100:displaySpin, w=canvas.width, absSpin=Math.abs(spin);
  ctx.setTransform(w/820,0,0,w/820,w/2,canvas.height/2);
  ctx.clearRect(-410,-280,820,560);
  // Real-time pressure differential field: cool blue low-pressure zone vs warm neutral high-pressure zone.
  if(absSpin>.02){
    const dir=Math.sign(spin);
    const lowY=-dir*122, highY=dir*122;
    const lowField=ctx.createRadialGradient(0,lowY,24,0,lowY,230);
    lowField.addColorStop(0,'rgba(0,113,227,'+(.17*absSpin).toFixed(3)+')');
    lowField.addColorStop(0.6,'rgba(0,113,227,'+(.05*absSpin).toFixed(3)+')');
    lowField.addColorStop(1,'rgba(0,113,227,0)');
    ctx.fillStyle=lowField;ctx.fillRect(-380,-260,760,520);
    const highField=ctx.createRadialGradient(0,highY,20,0,highY,210);
    highField.addColorStop(0,'rgba(212,112,42,'+(.13*absSpin).toFixed(3)+')');
    highField.addColorStop(0.6,'rgba(212,112,42,'+(.04*absSpin).toFixed(3)+')');
    highField.addColorStop(1,'rgba(212,112,42,0)');
    ctx.fillStyle=highField;ctx.fillRect(-380,-260,760,520);
  }
  // Each streamline is sampled in cylinder coordinates. Keep the wake outside the rotor.
  for(let i=-26;i<=26;i++){
    if(!i)continue;
    const y0=i*8, side=Math.sign(i), layer=Math.abs(i)/26;
    const speed=1-.44*spin*side*(1-layer);
    const path=new Path2D();
    for(let x=-412;x<=412;x+=4){
      const wake=spin*(1-layer)*36*(1+Math.tanh((x-145)/95));
      const y=y0+side*91*Math.pow(1-layer,1.65)*Math.exp(-x*x/17400)+wake;
      path.lineTo(x,y);
    }
    const strength=(1-layer*.88)*speed;
    ctx.lineWidth=.85;
    ctx.strokeStyle='rgba(29,29,31,'+(.15*strength)+')';
    ctx.stroke(path);
    ctx.setLineDash([2+Math.abs(i*17%22),80+Math.abs(i*33%81)]);
    ctx.lineDashOffset=i*97-clock*speed*102;
    ctx.lineWidth=1.55;
    ctx.strokeStyle='rgba(29,29,31,'+(.56*strength)+')';
    ctx.stroke(path);ctx.setLineDash([]);
  }
  const steel=ctx.createConicGradient(-.5,0,0);
  ['#a8aab0','#ffffff','#c8cad0','#7c7e85','#e4e5ea','#9a9ca3','#f7f7f9','#a8aab0'].forEach((c,i)=>steel.addColorStop(i/7,c));
  disk(89,steel);disk(85,'#1d1d1f');disk(81,steel);disk(78,'#ffffff');
  ctx.save();ctx.rotate(angle);
  for(let i=0;i<60;i++){
    ctx.rotate(tau/60);
    ctx.fillStyle=i%5?'#c7c7cc':'#1d1d1f';
    ctx.fillRect(-.7,65,1.4,i%5?4:9);
  }
  ctx.lineWidth=4.5;ctx.lineCap='round';ctx.strokeStyle='#c43227';
  for(const start of [0,Math.PI]){
    ctx.beginPath();ctx.arc(0,0,56,start,start+1.62);ctx.stroke();
  }
  ctx.restore();
  disk(39,steel);disk(35,'#ffffff');disk(22,'#1d1d1f');disk(13,'#2c2c2e');disk(5,'#c43227');
  // Subtle incoming freestream reference on the left edge.
  ctx.save();
  ctx.font='500 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
  ctx.fillStyle='rgba(29,29,31,.42)';
  ctx.fillText('Airflow →', -328, -206);
  ctx.restore();
  if(absSpin>.02){
    const dir=Math.sign(spin);
    const y=-dir*(132+78*absSpin);
    ctx.strokeStyle='#c43227';ctx.lineWidth=3.2;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(0,-dir*96);ctx.lineTo(0,y);ctx.lineTo(-10,y+dir*12);ctx.moveTo(0,y);ctx.lineTo(10,y+dir*12);ctx.stroke();
    // Subtle aerodynamic pressure annotations that flip naturally with spin direction.
    const alpha=Math.min(1,absSpin*1.65);
    ctx.save();
    ctx.font='500 13px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
    ctx.textAlign='left';
    ctx.fillStyle='rgba(0, 102, 204, '+(alpha*.82).toFixed(2)+')';
    ctx.fillText('Low pressure · Faster airflow', 112, -dir*174);
    ctx.fillStyle='rgba(154, 78, 28, '+(alpha*.74).toFixed(2)+')';
    ctx.fillText('High pressure · Slower airflow', 112, dir*184);
    ctx.restore();
  }
}
function renderWind(now){
  const dt=Math.min(.045,(now-last)/1000); last=now;
  if(!reducedMotion && Math.abs(spinVel)>.15){
    spinFloat=Math.max(-100,Math.min(100,spinFloat+spinVel*dt));
    spinVel*=Math.exp(-dt*4.2);
    if(Math.abs(spinVel)<=.15)spinVel=0;
    const rounded=Math.round(spinFloat);
    if(rounded!==+rpm.value){rpm.value=rounded;syncWindUI()}
  }
  const targetSpin=+rpm.value/100;
  displaySpin+=(targetSpin-displaySpin)*(reducedMotion?1:1-Math.exp(-dt*11));
  if(Math.abs(targetSpin-displaySpin)<.002)displaySpin=targetSpin;
  if(moving){clock+=dt;angle+=dt*displaySpin*4.5}
  drawWind();
  if(inView && (moving || Math.abs(spinVel)>.15 || Math.abs(targetSpin-displaySpin)>=.002))request=requestAnimationFrame(renderWind);
}
function startWind(){
  cancelAnimationFrame(request);
  pause.classList.toggle('playing',moving);
  pause.setAttribute('aria-label',moving?'Pause airflow':'Play airflow');
  if(inView)request=requestAnimationFrame(renderWind);
}
pause.onclick=()=>{moving=!moving;startWind()};
// Direct physical spin with damped flywheel coasting when released.
{
  let spinDrag=null;
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    spinVel=0;spinFloat=+rpm.value;
    spinDrag={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now()};
    canvas.classList.add('spinning');
    try{canvas.setPointerCapture(e.pointerId)}catch{}
  });
  canvas.addEventListener('pointermove',e=>{
    if(!spinDrag||e.pointerId!==spinDrag.id)return;
    const now=performance.now(), dt=Math.max(.008,(now-spinDrag.t)/1000);
    const rect=canvas.getBoundingClientRect();
    const cx=rect.left+rect.width/2, cy=rect.top+rect.height/2;
    const rx=e.clientX-cx, ry=e.clientY-cy;
    const dx=e.clientX-spinDrag.x, dy=e.clientY-spinDrag.y;
    spinDrag.x=e.clientX; spinDrag.y=e.clientY; spinDrag.t=now;
    const rawDist=Math.hypot(rx,ry);
    const torque=rawDist<32?dx:(rx*dy-ry*dx)/Math.max(48,rawDist);
    const delta=torque*.95;
    spinFloat=Math.max(-100,Math.min(100,spinFloat+delta));
    spinVel=Math.max(-220,Math.min(220,spinVel*.45+(delta/dt)*.55));
    const next=Math.round(spinFloat);
    if(next!==+rpm.value){rpm.value=next;syncWindUI();startWind()}
  });
  const endSpin=e=>{
    if(!spinDrag||e.pointerId!==spinDrag.id)return;
    spinDrag=null;canvas.classList.remove('spinning');
    if(Math.abs(spinVel)>.15)startWind();
  };
  canvas.addEventListener('pointerup',endSpin);
  canvas.addEventListener('pointercancel',endSpin);
  canvas.addEventListener('lostpointercapture',()=>{spinDrag=null;canvas.classList.remove('spinning')});
}
new ResizeObserver(()=>{
  canvas.width=Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2));
  canvas.height=Math.round(canvas.width*.62);
  drawWind();
}).observe(canvas);
new IntersectionObserver(([e])=>{inView=e.isIntersecting;startWind()}).observe(canvas);
function syncWindUI(){
  const value=Number(rpm.value);
  document.querySelector('#result').textContent=value>0?'Upward force':value<0?'Downward force':'No Magnus force';
  rpm.style.setProperty('--start',50+Math.min(0,value/2)+'%');
  rpm.style.setProperty('--end',50+Math.max(0,value/2)+'%');
  document.querySelectorAll('[data-rpm]').forEach(b=>b.setAttribute('aria-pressed',Math.sign(+b.dataset.rpm)===Math.sign(value)));
}
function changeWind(){
  spinVel=0;spinFloat=+rpm.value;
  syncWindUI();
  if(inView)startWind(); else drawWind();
}
rpm.oninput=changeWind;
document.querySelectorAll('[data-rpm]').forEach(b=>b.onclick=()=>{rpm.value=b.dataset.rpm;changeWind()});
changeWind();

const comparisons=[
  ['Forward flight','A conventional wing generates lift through airflow over its surface. Fixed-wing aircraft provide a reference for efficient forward flight.',['Fixed wings','Propeller','Technology reference']],
  ['Our primary baseline','Camera multirotors can hover and perform slow inspection passes. They provide the baseline for our proposed comparative trials.',['Powered rotors','Tilted rotor thrust','Primary baseline']],
  ['Adjustable rotor spin','AeroLift uses a shared rotor shaft and a separate forward propeller. Its low-speed aerodynamic performance remains to be measured.',['Rotating vanes in airflow (proposed)','Separate propeller','Experimental prototype']]
];
const choices=[...document.querySelectorAll('.fleet button')];

const barNotes=[...document.querySelectorAll('[data-bar-note]')];
function selectComparison(i){
  choices.forEach((b,idx)=>b.setAttribute('aria-pressed',idx===i));
  document.querySelector('.tradeoff h3').textContent=comparisons[i][0];
  document.querySelector('.tradeoff p').textContent=comparisons[i][1];
  const [, , notes]=comparisons[i];

  barNotes.forEach((el,k)=>el.textContent=notes[k]);
}
choices.forEach((button,i)=>button.addEventListener('click',()=>selectComparison(i)));
const destinations = ['top','parts','background','principle','prototype','flight','research','team'].map(id=>({
  section: document.getElementById(id),
  link: document.querySelector('header a:not(.brand)[href="#'+id+'"]')
}));
const navHeader=document.querySelector('header');
const darkStartEl=document.getElementById('takeoff');
const darkEndEl=document.getElementById('flight');
function updateNavigation(){
  let active=destinations[document.querySelector('.showcase.expanded')?1:0];
  for (const item of destinations.slice(2)) {
    if(item.section.getBoundingClientRect().top<=innerHeight*.4) active=item;
  }
  if(scrollY+innerHeight>=document.documentElement.scrollHeight-3) active=destinations.at(-1);
  for(const item of destinations) {
    if(item===active)item.link.setAttribute('aria-current','location');
    else item.link.removeAttribute('aria-current');
  }
  if(navHeader&&darkStartEl&&darkEndEl){
    const h=navHeader.offsetHeight*.55;
    navHeader.classList.toggle('on-dark',darkStartEl.getBoundingClientRect().top<=h&&darkEndEl.getBoundingClientRect().bottom>h);
    const max=Math.max(1,document.documentElement.scrollHeight-innerHeight);
    navHeader.style.setProperty('--scroll',Math.min(1,Math.max(0,scrollY/max)).toFixed(4));
  }
}
document.querySelector('.showcase').addEventListener('assemblychange',updateNavigation);
addEventListener('scroll',updateNavigation,{passive:true});
addEventListener('resize',updateNavigation);
updateNavigation();

// Preview a slider position without changing its value.
function enablePointerFeedback(){

  const preview=document.createElement('div');
  preview.className='range-preview';
  preview.setAttribute('aria-hidden','true');
  document.body.append(preview);
  const enabled=matchMedia('(any-hover:hover) and (any-pointer:fine) and (prefers-reduced-motion:no-preference)');
  let frame=0,x=0,y=0,target=null,active=null;
  function reset(){
    if(!active)return;
    active.style.removeProperty('--spot');
    active.style.removeProperty('--shift');
    active=null;
  }
  function hide(){
    cancelAnimationFrame(frame);
    frame=0;
    preview.classList.remove('lit');
    reset();
  }
  function paint(){
    frame=0;
    const control=target.closest('.launch,.transport,input[type=range]');
    const rect=control?.getBoundingClientRect();
    if(active!==control)reset();
    preview.classList.remove('lit');
    if(!control || !rect.width)return;
    active=control;
    const progress=Math.max(0,Math.min(1,(x-rect.left)/rect.width));
    control.style.setProperty('--spot',progress*100+'%');
    control.style.setProperty('--shift',(progress-.5)*7+'px');
    if(control.type!=='range')return;
    const thumb=control.id==='assembly'?6:8.5;
    const fraction=Math.max(0,Math.min(1,(x-rect.left-thumb)/(rect.width-2*thumb)));
    const value=Math.round(+control.min+fraction*(control.max-control.min));
    preview.classList.toggle('on-spin',control===rpm);
    preview.textContent=control.id==='rpm'?(value<0?'↶ ':value>0?'↷ ':'')+Math.abs(value)+'%':
      (control.id==='assembly'||control.classList.contains('explode-slider'))?value+'%':'0:'+String(value).padStart(2,'0');
    preview.style.transform='translate3d('+Math.max(36,Math.min(innerWidth-36,x))+'px,'+(rect.top+rect.height/2)+'px,0)';
    preview.classList.add('lit');
  }
  document.addEventListener('pointermove',e=>{
    if(!enabled.matches || e.pointerType!=='mouse' || e.buttons){hide();return}
    x=e.clientX;y=e.clientY;target=e.target;
    if(!frame)frame=requestAnimationFrame(paint);
  },{passive:true});
  for(const event of ['pointerdown','pointercancel','keydown','scroll'])document.addEventListener(event,hide,{passive:true});
  document.documentElement.addEventListener('pointerleave',hide);
  window.addEventListener('blur',hide);
  enabled.addEventListener('change',hide);
}
enablePointerFeedback();
const topNav=document.querySelector('.bar nav');
const indicator=document.createElement('span');
indicator.className='nav-indicator';
topNav.append(indicator);
function pointTo(link){
  indicator.style.width=(link?.offsetWidth||0)+'px';
  indicator.style.transform='translateX('+(link?.offsetLeft||0)+'px)';
}
function restoreIndicator(){pointTo(topNav.querySelector('[aria-current]'))}
topNav.querySelectorAll('a').forEach(link=>{
  link.onpointerenter=()=>pointTo(link);
  link.onfocus=()=>pointTo(link);
});
topNav.onpointerleave=topNav.onfocusout=restoreIndicator;
document.querySelector('.showcase').addEventListener('assemblychange',restoreIndicator);
addEventListener('scroll',restoreIndicator,{passive:true});
addEventListener('resize',restoreIndicator);
restoreIndicator();
if(matchMedia('(hover:none)').matches){
  const hint=document.querySelector('.fleet-hint');
  if(hint)hint.textContent='Tap an aircraft for 3D · Drag to rotate';
}
choices.forEach((b,i)=>{
  b.addEventListener('focus',()=>{if(b.matches(':focus-visible'))selectComparison(i)});
  b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')selectComparison(i)});
});
const credits=document.querySelector('.fleet-note details');
if(credits){
  document.addEventListener('pointerdown',e=>{if(credits.open&&!credits.contains(e.target))credits.open=false});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&credits.open)credits.open=false});
}


// Keep the previews until each real file has loaded successfully.
const media=window.aeroMedia||{};
const sheet=document.querySelector('.contact-sheet');
const film=document.querySelector('.film');
const movie=film.querySelector('video');
for(const frame of sheet.children){
  const file=media[frame.dataset.media];
  if(!file)continue;
  const photo=new Image();
  photo.alt=frame.querySelector('figcaption').textContent;
  photo.onload=()=>frame.querySelector('canvas').replaceWith(photo);
  photo.src='assets/'+file;
}
if(media.takeoff){
  let inView=false,manualPause=false;
  const title=document.querySelector('#takeoff .film-title');
  const preview=film.querySelector('.film-preview');
  function playback(){
    if(!inView||document.hidden)movie.pause();
    else if(!manualPause&&!reducedMotion&&!movie.ended)movie.play().catch(()=>{});
  }
  const observer=new IntersectionObserver(([entry])=>{
    inView=entry.intersectionRatio>=.6;
    playback();
  },{threshold:[0,.6]});
  const showVideo=()=>{
    if(!movie.hidden)return;
    preview.hidden=true;
    movie.hidden=false;
    title.querySelector('span').textContent='Outdoor footage';
    observer.observe(movie);
    ScrollTrigger.refresh();
  };
  movie.addEventListener('loadedmetadata',showVideo,{once:true});
  movie.addEventListener('loadeddata',showVideo,{once:true});
  movie.addEventListener('canplay',showVideo,{once:true});
  movie.onplaying=()=>{manualPause=false};
  movie.onpause=()=>{if(inView&&!document.hidden)manualPause=true};
  document.addEventListener('visibilitychange',playback);
  movie.onerror=()=>{
    observer.disconnect();inView=false;
    movie.hidden=true;preview.hidden=false;
    title.querySelector('span').textContent='Video preview · Illustration';title.querySelector('.test-scope').hidden=true;
    ScrollTrigger.refresh();
  };
  movie.muted=true;
  movie.src='assets/'+media.takeoff;
  if(movie.readyState>=1)showVideo();
}
if(!reducedMotion){
  gsap.fromTo(sheet.children,
    {y:44,opacity:.35,clipPath:'inset(10% 0% 0% 0% round 28px)'},
    {y:0,opacity:1,clipPath:'inset(0% 0% 0% 0% round 28px)',stagger:.14,ease:'power2.out',
      scrollTrigger:{trigger:sheet,start:'top 94%',end:'top 36%',scrub:.35}});
  gsap.fromTo(film,{scale:.9,y:28},{scale:1,y:0,ease:'power2.out',
    scrollTrigger:{trigger:'#takeoff',start:'top 90%',end:'top 26%',scrub:.35}});
  gsap.fromTo('.film-preview canvas',{yPercent:13},{yPercent:-18,ease:'power1.inOut',
    scrollTrigger:{trigger:'#takeoff',start:'top 65%',end:'bottom 75%',scrub:.35}});
}

// Hardware gallery specular cursor sheen & Apple frosted full-screen lightbox with prev/next navigation.
{
  const lb=document.querySelector('.lightbox');
  const lbImg=lb?.querySelector('img');
  const lbCap=lb?.querySelector('.lightbox-caption');
  const lbCount=lb?.querySelector('.lightbox-count');
  const lbClose=lb?.querySelector('.lightbox-close');
  const lbPrev=lb?.querySelector('.lightbox-nav.prev');
  const lbNext=lb?.querySelector('.lightbox-nav.next');
  const frames=[...sheet.children];
  let lbIndex=0;
  function showSlide(index){
    if(!lb||!lbImg||!frames.length)return;
    lbIndex=(index+frames.length)%frames.length;
    const frame=frames[lbIndex];
    const img=frame.querySelector('img'), cv=frame.querySelector('canvas');
    const src=img?img.currentSrc||img.src:cv?cv.toDataURL():'';
    if(!src)return;
    lbImg.src=src;
    lbImg.alt=frame.querySelector('figcaption')?.textContent||'AeroLift prototype';
    if(lbCap)lbCap.textContent=lbImg.alt;
    if(lbCount)lbCount.textContent=`${lbIndex+1} / ${frames.length}`;
  }
  function openLightbox(index){
    if(!lb)return;
    showSlide(index);
    lb.hidden=false;
    document.body.style.overflow='hidden';
    lbClose?.focus();
  }
  function closeLightbox(){
    if(!lb||lb.hidden)return;
    lb.hidden=true;
    document.body.style.overflow='';
  }
  frames.forEach((frame,i)=>{
    frame.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse')return;
      const r=frame.getBoundingClientRect();
      frame.style.setProperty('--mx',(e.clientX-r.left)+'px');
      frame.style.setProperty('--my',(e.clientY-r.top)+'px');
    },{passive:true});
    frame.addEventListener('click',()=>openLightbox(i));
    frame.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();openLightbox(i)}
    });
  });
  lbPrev?.addEventListener('click',()=>showSlide(lbIndex-1));
  lbNext?.addEventListener('click',()=>showSlide(lbIndex+1));
  lbClose?.addEventListener('click',closeLightbox);
  lb?.addEventListener('click',e=>{if(e.target===lb)closeLightbox()});
  document.addEventListener('keydown',e=>{
    if(!lb||lb.hidden)return;
    if(e.key==='Escape')closeLightbox();
    if(e.key==='ArrowLeft')showSlide(lbIndex-1);
    if(e.key==='ArrowRight')showSlide(lbIndex+1);
  });
}

// Spring contextual cursor pill & subtle magnetic button pull on desktop fine pointers.
if(matchMedia('(any-hover:hover) and (any-pointer:fine) and (prefers-reduced-motion:no-preference)').matches){
  const pill=document.createElement('div');
  pill.className='smart-cursor';
  pill.setAttribute('aria-hidden','true');
  document.body.append(pill);
  let mx=0,my=0,cx=0,cy=0,shown=false,curRaf=0,curLast=0,curTarget=null;
  function detectLabel(el){
    if(!el)return '';
    const vp=el.closest('.exhibit .model-viewport');
    if(vp){
      if(vp.classList.contains('part-hover'))return '';
      return vp.dataset.dragging?'Rotating':'Drag 360°';
    }
    const fl=el.closest('#flow');
    if(fl)return fl.classList.contains('spinning')?'Spinning':'Spin rotor';
    if(el.closest('.contact-sheet figure'))return 'Inspect';
    const af=el.closest('#comparison .airframe');
    if(af){
      const btn=af.closest('button');
      return btn?.classList.contains('viewing')?'Drag 3D':'View 3D';
    }
    return '';
  }
  function tickCursor(now){
    curRaf=0;
    const dt=curLast?Math.min(.05,(now-curLast)/1000):.016;
    curLast=now;
    const k=1-Math.exp(-dt*18);
    cx+=(mx-cx)*k; cy+=(my-cy)*k;
    pill.style.transform='translate3d('+cx.toFixed(1)+'px,'+(cy-26).toFixed(1)+'px,0)';
    if(shown&&(Math.abs(mx-cx)>.35||Math.abs(my-cy)>.35))curRaf=requestAnimationFrame(tickCursor);
    else curLast=0;
  }
  document.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return;
    mx=e.clientX; my=e.clientY; curTarget=e.target;
    const label=detectLabel(curTarget);
    if(label){
      if(!shown){cx=mx;cy=my}
      shown=true;
      pill.textContent=label;
      pill.classList.add('visible');
      pill.classList.toggle('on-dark',!!curTarget.closest('#takeoff,#flight,.bg-hero-card'));
      if(!curRaf)curRaf=requestAnimationFrame(tickCursor);
    }else if(shown){
      shown=false;pill.classList.remove('visible');
    }
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{shown=false;pill.classList.remove('visible')});
  window.addEventListener('scroll',()=>{if(shown){shown=false;pill.classList.remove('visible')}},{passive:true});

  // Subtle magnetic pull on key action buttons.
  document.querySelectorAll('.launch,.transport,.hero-btn').forEach(btn=>{
    btn.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse')return;
      const r=btn.getBoundingClientRect();
      const dx=((e.clientX-r.left)/r.width-.5)*8;
      const dy=((e.clientY-r.top)/r.height-.5)*6;
      btn.style.transform='translate3d('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px,0)';
    },{passive:true});
    btn.addEventListener('pointerleave',()=>{btn.style.transform=''});
  });
}

// Single-trigger Apple scroll-reveal choreography across editorial sections.
if(!reducedMotion && 'IntersectionObserver' in window){
  const revealGroups=[
    ['#background .bg-head', 0],
    ['#background .bg-card, #background .bg-hero-card', 90],
    ['#principle .physics-copy, #principle .wind', 90],
    ['#prototype h2, #takeoff .film-title', 0],
    ['#research .page-heading, #metrics #plan-title', 0],
    ['#comparison .fleet > button', 70],
    ['#metrics .test-row', 65],
    ['.research-outlook > .outlook-card', 100],
    ['#team .page-heading', 0],
    ['#team .portrait', 95],
    ['#contact.contact-card', 0],
  ];
  const targets=[];
  for(const [selector, step] of revealGroups){
    document.querySelectorAll(selector).forEach((el, idx)=>{
      el.setAttribute('data-reveal', '');
      if(step) el.style.setProperty('--reveal-delay', `${idx * step}ms`);
      targets.push(el);
    });
  }
  document.documentElement.classList.add('js-reveal');
  const ro=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting || entry.boundingClientRect.top < innerHeight * .95){
        entry.target.classList.add('revealed');
        ro.unobserve(entry.target);
      }
    }
  },{threshold:.08, rootMargin:'0px 0px -6% 0px'});
  requestAnimationFrame(()=>{
    for(const el of targets){
      if(el.getBoundingClientRect().top < innerHeight * .96) el.classList.add('revealed');
      else ro.observe(el);
    }
  });
}

// Silky inertial smooth wheel scroll (Lenis-style damping, synced with GSAP ScrollTrigger).
if(!reducedMotion&&matchMedia('(pointer:fine)').matches){
  let targetY=scrollY, currentY=scrollY, wheelRaf=0, wheelLast=0, wheelActive=false;
  const maxY=()=>Math.max(0,document.documentElement.scrollHeight-innerHeight);
  function stopWheel(){
    wheelActive=false;
    if(wheelRaf){cancelAnimationFrame(wheelRaf);wheelRaf=0}
    wheelLast=0;
    targetY=currentY=scrollY;
  }
  function stepWheel(now){
    wheelRaf=0;
    if(!wheelActive)return;
    const dt=wheelLast?Math.min(.05,(now-wheelLast)/1000):.016;
    wheelLast=now;
    const diff=targetY-currentY;
    if(Math.abs(diff)<.45){
      currentY=targetY;
      window.scrollTo({top:currentY,behavior:'instant'});
      if(window.ScrollTrigger)ScrollTrigger.update();
      wheelActive=false;wheelLast=0;
      return;
    }
    currentY+=diff*(1-Math.exp(-dt*10.5));
    window.scrollTo({top:currentY,behavior:'instant'});
    if(window.ScrollTrigger)ScrollTrigger.update();
    wheelRaf=requestAnimationFrame(stepWheel);
  }
  window.addEventListener('wheel',e=>{
    if(e.ctrlKey||document.querySelector('.lightbox:not([hidden])'))return;
    const lb=e.target.closest('details[open]');
    if(lb&&lb.scrollHeight>lb.clientHeight)return;
    e.preventDefault();
    if(!wheelActive){targetY=currentY=scrollY;wheelActive=true}
    const mult=e.deltaMode===1?32:e.deltaMode===2?innerHeight*.85:1;
    targetY=Math.max(0,Math.min(maxY(),targetY+e.deltaY*mult));
    if(!wheelRaf)wheelRaf=requestAnimationFrame(stepWheel);
  },{passive:false});
  for(const ev of ['mousedown','touchstart','keydown'])window.addEventListener(ev,stopWheel,{passive:true});
  document.addEventListener('click',e=>{if(e.target.closest('a[href^="#"],[data-chapter],.pin'))stopWheel()},{passive:true});
}

// One-click email copy with offline file:// fallback.
{
  const copyBtn=document.querySelector('[data-copy-email]');
  const mailLink=document.querySelector('.contact-mail');
  let timer=0;
  copyBtn?.addEventListener('click',()=>{
    const email=(mailLink?.textContent||'').trim();
    if(!email)return;
    const finish=()=>{
      clearTimeout(timer);
      copyBtn.textContent='Copied ✓';
      copyBtn.classList.add('copied');
      timer=setTimeout(()=>{copyBtn.textContent='Copy email';copyBtn.classList.remove('copied')},2200);
    };
    if(navigator.clipboard?.writeText){
      navigator.clipboard.writeText(email).then(finish).catch(()=>{
        const ta=document.createElement('textarea');
        ta.value=email;ta.style.position='fixed';ta.style.opacity='0';
        document.body.append(ta);ta.select();
        try{document.execCommand('copy')}catch{}
        ta.remove();finish();
      });
    }else{
      const ta=document.createElement('textarea');
      ta.value=email;ta.style.position='fixed';ta.style.opacity='0';
      document.body.append(ta);ta.select();
      try{document.execCommand('copy')}catch{}
      ta.remove();finish();
    }
  });
}
