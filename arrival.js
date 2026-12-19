const $=selector=>document.querySelector(selector);
const mix=(a,b,t)=>a+(b-a)*t;
function ease(start,end,t) {
  const k=Math.max(0,Math.min(1,(t-start)/(end-start)));
  return k*k*(3-2*k);
}
function traceOrbit(canvas,amount,seconds) {
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h*.52);ctx.rotate(-.15);
  ctx.strokeStyle='#6380a060';ctx.lineWidth=1.5;
  for(const tilt of [-.09,.22]) {
    ctx.beginPath();ctx.ellipse(0,0,w*.34,h*.28,tilt,0,2*Math.PI);ctx.stroke();
  }
  const radius=h*.35;
  ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();
  for(const width of [.85,.47]){ctx.beginPath();ctx.ellipse(0,0,radius*width,radius,0,0,2*Math.PI);ctx.stroke();}
  for(const lat of [-.48,0,.48]){
    ctx.beginPath();ctx.ellipse(0,lat*radius,radius*Math.sqrt(1-lat*lat),radius*.15,0,0,2*Math.PI);ctx.stroke();
  }
  const end=Math.PI+2*Math.PI*amount;
  ctx.beginPath();ctx.ellipse(0,0,w*.39,h*.26,0,Math.PI,end);ctx.strokeStyle='#b8dbff';ctx.lineWidth=2;ctx.stroke();
  ctx.translate(Math.cos(end)*w*.39,Math.sin(end)*h*.26);
  ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fillStyle='#ffda9c';ctx.fill();
  ctx.beginPath();ctx.arc(0,0,9+4*Math.sin(seconds*4),0,Math.PI*2);ctx.strokeStyle='#ffe5acc0';ctx.stroke();
  ctx.restore();
}
let playing=false;
export async function playArrival({exhibitReady,getScene,canvas,replay,automatic}) {
  if(playing)return;
  playing=true;
  const dialog=$('#arrival'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const light=matchMedia('(max-width: 740px), (pointer: coarse)').matches || navigator.connection?.saveData || reduced.matches;
  const space=$('.arrival-space'),earth=$('#earth-film'),subject=$('.flyby'),loader=$('.acquisition');
  const holder=$('.stage'),insertBefore=canvas.nextElementSibling;
  const controller=new AbortController(), options={signal:controller.signal};
  let active=true,world=null,actor=null,frame=0,deadline=0;
  let progress=0,displayed=0,ready=false,elapsed=0,previous=null,flightTime=0,slow=0;
  let bounds,wide,tall;
  function layout() {
    bounds=holder.getBoundingClientRect();
    wide=dialog.clientWidth;tall=dialog.clientHeight;
    subject.style.width=bounds.width+'px';subject.style.height=bounds.height+'px';
  }
  function finish() {
    if(!active)return;
    active=false;playing=false;controller.abort();cancelAnimationFrame(frame);clearTimeout(deadline);
    if(canvas.parentNode===subject)holder.insertBefore(canvas,insertBefore);
    subject.replaceChildren();actor?.endFilm();world?.dispose();
    dialog.close();
    document.documentElement.removeAttribute('data-launch-pending');
    delete dialog.dataset.shot;
    if(automatic){const title=$('#name');title.tabIndex=-1;title.focus({preventScroll:true});}
    else replay.focus({preventScroll:true});
  }
  function report(percent){
    if(!active || ready)return;
    progress=percent;
  }
  function stageReady(){
    if(!active || ready)return;
    report(100);ready=true;
    actor=getScene();
    subject.append(actor?canvas:$('.poster').cloneNode());
    if(actor)actor.filmPose(1.42,.15,-.38,.91,0);
    layout();
  }
  function title(node,timeIn,timeOut,t) {
    const enter=ease(timeIn,timeIn+.092,t),leave=ease(timeOut,timeOut+.075,t);
    node.style.opacity=enter*(1-leave);
    node.style.transform='translateY('+((1-enter)*19-leave*9)+'px)';
    node.style.clipPath='inset(0 0 '+((1-enter)*72)+'% 0)';
  }
  const name=$('#title-name'),role=$('#title-role'),controls=$('.film-controls'),shade=$('.arrival-shade');
  const progressBar=loader.querySelector('progress'),percent=$('#load-number'),caption=$('#shot-caption');
  function flight(t){
    const pull=ease(.12,.64,t),meet=ease(.25,.73,t),dock=ease(.72,1,t);
    const fade=ease(.82,1,t),mobile=wide<740;
    const shot=t<.32?'sunrise':t<.76?'flyby':'arrival';
    if(dialog.dataset.shot!==shot){
      dialog.dataset.shot=shot;
      caption.textContent={sunrise:'01 / Orbital sunrise',flyby:'02 / Instrument acquisition',arrival:'03 / Arrival'}[shot];
    }
    if(world)world.draw(t*10,pull);
    else $('.earth-still').style.transform='scale('+mix(1.34,1.02,pull)+') translateX('+mix(-3,1,pull)+'%)';
    space.style.opacity=1-fade;
    shade.style.opacity=(1-fade)*ease(0,.09,t);
    controls.style.opacity=1-fade;
    loader.style.opacity=1-ease(0,.075,t);
    title(name,.025,.30,t);title(role,.39,.72,t);
    const x=mix(mix(wide*.22,wide*(mobile?.56:.72),meet),bounds.x+bounds.width/2,dock);
    const y=mix(mix(tall*.67,tall*(mobile?.67:.48),meet),bounds.y+bounds.height/2,dock);
    const scale=mix(mix(.12,mobile?.91:1.04,meet),1,dock);
    subject.style.transform='translate3d('+(x-bounds.width*scale/2)+'px,'+(y-bounds.height*scale/2)+'px,0) scale('+scale+')';
    subject.style.opacity=ease(.18,.34,t);
    actor?.filmPose(mix(1.42,-.34,ease(.22,.96,t)),mix(.15,.62,meet),mix(-.38,-.19,dock),1-ease(.35,.73,t),ease(.29,.64,t));
  }
  function draw(time){
    if(!active)return;
    const interval=previous===null?0:time-previous;
    previous=time;
    const dt=Math.min(interval/1000,.12);
    if(interval>36 && ++slow>10)world?.economical();
    elapsed+=dt;
    if(!flightTime){
      displayed=Math.min(progress,displayed+dt*95);
      const value=Math.round(displayed);percent.textContent=value+'%';progressBar.value=value;
      $('#load-detail').textContent=value===100?'Ready for first light':value>=78?'Lighting the Earth':value>=42?'Preparing the instrument':'Plotting the ground track';
      traceOrbit($('#orbit-trace'),displayed/100,elapsed);
      if(ready && displayed===100 && elapsed>1.35)flightTime=.001;
    }else {
      flightTime+=dt;
      const t=Math.min(1,flightTime/(light?7.2:10.5));
      flight(t);
      if(t===1){finish();return;}
    }
    frame=requestAnimationFrame(draw);
  }
  try {
    dialog.dataset.shot='loading';loader.style.opacity=1;controls.style.opacity=1;space.style.opacity=1;
    name.style.opacity=role.style.opacity=shade.style.opacity=subject.style.opacity=0;
    caption.textContent='Flight introduction';percent.textContent='0%';progressBar.value=0;
    earth.hidden=true;dialog.showModal();document.documentElement.removeAttribute('data-launch-pending');
    $('#skip-arrival').onclick=finish;
    dialog.addEventListener('cancel',event=>{event.preventDefault();finish();},options);
    window.addEventListener('pagehide',finish,options);
    window.addEventListener('resize',layout,options);
    earth.addEventListener('webglcontextlost',()=>{earth.hidden=true;world=null;},options);
    canvas.addEventListener('webglcontextlost',()=>{
      if(canvas.parentNode===subject){
        holder.insertBefore(canvas,insertBefore);
        subject.replaceChildren($('.poster').cloneNode());actor=null;
      }
    },options);
    reduced.addEventListener('change',finish,options);
    document.addEventListener('visibilitychange',()=>{previous=null;},options);
    if(reduced.matches){finish();return;}
    layout();frame=requestAnimationFrame(draw);
    // Show the lightweight sequence if a renderer or texture is slow to arrive.
    deadline=setTimeout(stageReady,4200);
    report(15);
    await exhibitReady;
    if(!active || ready)return;
    report(42);
    if(!light && getScene()){
      const texture=new Image();texture.src='imagery/earth-blue-marble.webp';
      const [earthModule]=await Promise.all([import('./earth-pass.js'),texture.decode()]);
      if(!active || ready)return;
      report(78);
      world=earthModule.makeEarthPass(earth,texture);
      if(world){earth.hidden=false;world.draw(0,0);}
    }else{
      const plate=new Image();plate.src='imagery/orbital-dawn.webp';
      await plate.decode();
    }
    stageReady();
  }catch(error){
    if(!dialog.open){finish();return;}
    stageReady();
  }
}
