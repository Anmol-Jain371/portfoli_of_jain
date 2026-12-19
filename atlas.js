const entries=Array.from(document.querySelectorAll('.work-list a'),(link,index)=>({
  name:link.querySelector('h3').textContent,
  field:link.querySelector('small').textContent,
  id:link.dataset.id,
  href:'resume.html?study='+link.dataset.id+'#'+link.dataset.id,
  poster:'imagery/instrument-'+(index+1)+'.webp'
}));
const $=selector=>document.querySelector(selector);
const exhibit=$('.exhibit'), canvas=$('#instrument'), tools=$('.scene-tools'), stations=$('.stations');
let index=0, scene=null, isMap=false, expanded=false, paused=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const light=matchMedia('(max-width: 740px), (pointer: coarse)');
const canRender=()=>!reduced.matches && !light.matches && !navigator.connection?.saveData;
const number=n=>String(n+1).padStart(2,'0');

function select(i) {
  index=(i+entries.length)%entries.length;
  const entry=entries[index];
  isMap=false;expanded=false;
  stations.hidden=true;exhibit.classList.remove('map-mode');
  $('#overview').setAttribute('aria-pressed','false');
  $('#inspect').setAttribute('aria-pressed','false');
  $('#inspect').disabled=false;
  $('#inspect').textContent=index===0?'Fold panels':'Separate layers';
  $('#fig').textContent=number(index);
  $('#object-type').textContent=entry.field;
  const link=$('#object-link');
  link.replaceChildren(entry.name+' ',Object.assign(document.createElement('small'),{textContent:'↗'}));
  link.href=entry.href;
  $('.poster').src=entry.poster;
  scene?.inspect(false);scene?.select(index);
}
$('.transport').hidden=false;
$('#prev').onclick=()=>select(index-1);
$('#next').onclick=()=>select(index+1);
const pins=entries.map((entry,i)=>{
  const pin=document.createElement('button');
  pin.textContent=number(i)+' / '+['YLD','SentinelX','VisionGuard','Analyzer'][i];
  pin.setAttribute('aria-label','Fly to '+entry.name);
  pin.onclick=()=>{select(i);$('#object-link').focus({preventScroll:true});};
  stations.append(pin);
  return pin;
});
$('#overview').onclick=()=>{
  isMap=!isMap;
  $('#overview').setAttribute('aria-pressed',String(isMap));
  $('#inspect').disabled=isMap;
  stations.hidden=!isMap;
  exhibit.classList.toggle('map-mode',isMap);
  scene.overview(isMap);
};
$('#inspect').onclick=()=>{
  expanded=!expanded;
  $('#inspect').setAttribute('aria-pressed',String(expanded));scene.inspect(expanded);
  $('#inspect').textContent=expanded?(index===0?'Open panels':'Reassemble'):(index===0?'Fold panels':'Separate layers');
};
$('#pause').onclick=()=>{
  paused=!paused;
  $('#pause').setAttribute('aria-pressed',String(paused));
  $('#pause').textContent=paused?'Resume rotation':'Pause rotation';scene.pause(paused);
};
function usePoster() {
  exhibit.classList.remove('interactive','map-mode');
  tools.hidden=stations.hidden=true;canvas.hidden=true;
  $('#handling').textContent='Instrument collection';
  canvas.tabIndex=-1;
}
function fallback(){scene=null;usePoster();}
let initializing=false;
async function start() {
  if(!canRender()){usePoster();return;}
  if(initializing)return;
  initializing=true;
  try {
    const {mountExhibit}=await import('./exhibit.js');
    if(!canRender())return;
    canvas.hidden=false;canvas.tabIndex=0;
    scene??=mountExhibit(canvas,fallback,(i,x,y)=>{
      pins[i].style.left=x+'px';pins[i].style.top=y+'px';
    });
    if(!scene){fallback();return;}
    exhibit.classList.add('interactive');tools.hidden=false;
    $('#handling').textContent='Drag to orbit · arrow keys to turn';
    select(index);
  }catch(error){fallback();console.warn('Instrument view unavailable',error);}
  finally {initializing=false;}
}
// Re-evaluate the quality tier when the user changes their motion or device settings.
for(const preference of [light,reduced]) preference.addEventListener('change',start);
select(0);
const exhibitReady=start();
const replay=document.querySelector('#replay-arrival');
replay.hidden=false;
let openingModule;
async function openArrival(automatic) {
  openingModule??=import('./arrival.js');
  try {
    const {playArrival}=await openingModule;
    if(automatic && !document.documentElement.hasAttribute('data-launch-pending'))return;
    if(!automatic)select(0);
    await playArrival({exhibitReady,getScene:()=>scene,canvas,replay,automatic});
  }catch(error){
    document.documentElement.removeAttribute('data-launch-pending');
    document.querySelector('#arrival').close();
    console.warn('Opening unavailable',error);
  }
}
replay.onclick=()=>openArrival(false);
if(document.documentElement.hasAttribute('data-launch-pending'))openArrival(true);

const captions=['Sringeri · Sentinel-2 · 14 Feb 2025','Layered filter · instrument illustration','Optical barrel · instrument illustration','Relay stack · instrument illustration'];
function preview(i) {
  const img=$('.work-preview img');
  const src=i===0?'imagery/20250214.webp':entries[i].poster;
  if(img.getAttribute('src')!==src){
    img.src=src;img.alt=i===0?'Sentinel-2 view over Sringeri':captions[i];
    if(!reduced.matches) img.animate([{opacity:.48,transform:'scale(1.035)'},{opacity:1,transform:'scale(1)'}],{duration:330,easing:'ease-out'});
  }
  $('.crosshair').hidden=i!==0;
  $('#preview-caption').textContent=captions[i];$('#preview-index').textContent=number(i)+' / 04';
}
document.querySelectorAll('.work-list a').forEach((link,i)=>{
  link.href=entries[i].href;
  link.onfocus=link.onpointerenter=()=>preview(i);
});
// Preserve project bookmarks and the explicit film URL from the previous homepage.
if(new URLSearchParams(location.search).has('film')) location.replace('film.html?film=1'+location.hash);
else {
  const bookmarked=entries.find(entry=>location.hash==='#'+entry.id);
  if(bookmarked) location.replace(bookmarked.href);
}
