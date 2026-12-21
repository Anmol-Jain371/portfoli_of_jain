'use strict';
const requestedStudy = new URLSearchParams(location.search).get('study');
const architecture = {
  yld: ['Sentinel-2 and radar observations', 'Spectral features and canopy comparison', 'Model evaluation with field evidence'],
  sentinelx: ['Paste or form submission', 'Local detection rules', 'Warning and redaction', 'User submits reviewed text'],
  visionguard: ['Incoming image', 'Fingerprint and cache lookup', 'Object and landmark detection', 'Classification and stored result'],
  analyzer: ['Document upload', 'SQS job queue', 'Lambda parsing and evaluation', 'Retrievable screening result']
};
for (const [id, stages] of Object.entries(architecture)) {
  const article = document.getElementById(id);
  const figure = document.createElement('figure');
  figure.className = 'architecture';
  const caption = document.createElement('figcaption');
  caption.textContent = 'System flow';
  const flow = document.createElement('ol');
  for (const stage of stages) {
    const item = document.createElement('li');
    item.textContent = stage;
    flow.append(item);
  }
  figure.append(caption, flow);
  article.querySelector('.stack').after(figure);
}
const projects = Array.from(document.querySelectorAll('.rp'));
const activeStudy = projects.find(article => article.id === requestedStudy);
if (activeStudy) {
  document.body.classList.add('study-page');
  activeStudy.classList.add('current');
  activeStudy.querySelector('h3').setAttribute('aria-level','1');
  document.title = activeStudy.querySelector('h3').textContent + ' — Anmol Jain P';
  const nav = document.createElement('nav');
  nav.className='study-nav';nav.setAttribute('aria-label','Case study navigation');
  const back=document.createElement('a');back.href='./#work';back.textContent='← Selected work';
  const next=projects[(projects.indexOf(activeStudy)+1)%projects.length];
  const forward=document.createElement('a');
  forward.href='resume.html?study='+next.id+'#'+next.id;
  forward.textContent=next.querySelector('h3').textContent+' →';
  nav.append(back,forward);activeStudy.after(nav);
}
const instrument = document.querySelector('.observatory');
const comparison = document.querySelector('#comparison');
comparison.addEventListener('input', () => instrument.style.setProperty('--cut', comparison.value + '%'));
const tile=instrument.querySelector('.tile');
function swipeAt(event) {
  const bounds=tile.getBoundingClientRect();
  comparison.value=Math.round(100*(event.clientX-bounds.left)/bounds.width);
  comparison.dispatchEvent(new Event('input'));
}
tile.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  tile.setPointerCapture(event.pointerId);swipeAt(event);
});
tile.addEventListener('pointermove',event=>{
  if(tile.hasPointerCapture(event.pointerId)) swipeAt(event);
  const bounds=tile.getBoundingClientRect();
  const clamp=value=>Math.max(0,Math.min(1,value));
  const longitude=75.15+.2*clamp((event.clientX-bounds.left)/bounds.width);
  const latitude=13.5-.15*clamp((event.clientY-bounds.top)/bounds.height);
  document.querySelector('#coordinates').textContent=longitude.toFixed(3)+'° E · '+latitude.toFixed(3)+'° N';
});
document.querySelector('#bands').addEventListener('change', event => {
  const band = event.target.value;
  instrument.querySelectorAll('img').forEach((image, i) => {
    image.src = 'imagery/' + ['20250214','20250306'][i] + band + '.webp';
  });
  document.querySelector('#interpretation').textContent = band
    ? 'Near infrared appears red. Vegetation often reflects strongly in this band. Each date is contrast-stretched for display.'
    : 'True colour combines red, green and blue reflectance.';
});
document.querySelector('#town').addEventListener('change', event => {
  instrument.querySelector('.town').hidden = !event.target.checked;
});
const sample = document.querySelector('#paste-sample');
function showRedaction() {
  document.querySelector('#redacted').textContent = sample.value.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[email redacted]');
}
sample.addEventListener('input', showRedaction);
showRedaction();
const scan = document.querySelector('#scan');
let cached = false;
scan.addEventListener('click', () => {
  const trace=document.querySelector('.trace');
  trace.classList.toggle('hit', cached);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    Array.from(trace.children).slice(0,cached?1:3).forEach((step,i)=>{
      step.animate([{backgroundColor:'#bdccd8',color:'#14212a'},{backgroundColor:'transparent',color:'#f2eee4'}],{duration:650,delay:i*140});
    });
  }
  document.querySelector('#scan-result').textContent = cached
    ? 'Cache hit. Return the stored result for frame A.'
    : 'Cache miss. Run detection, classify the frame and save the result.';
  scan.textContent = cached ? 'Run a fresh scan' : 'Scan frame A again';
  cached = !cached;
});
const stageText = ['A document enters the pipeline as a job.',
  'SQS holds the job while a worker becomes available. Upload and processing can proceed independently.',
  'A worker parses the document and evaluates the profile. The result can be retrieved after processing.'];
document.querySelectorAll('[data-stage]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-stage]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  document.querySelector('#job-stage').textContent = stageText[Number(button.dataset.stage)];
  document.querySelector('.pipeline-track').style.setProperty('--job-position',Number(button.dataset.stage)*50+'%');
}));

const inspection = document.querySelector('#inspection');
const inspectionNotes = [
  'YOLOv8 locates objects in the frame for inspection.',
  'MediaPipe tracks landmark positions to describe the geometry of a detected subject.',
  'MobileNetV3 classifies the frame for anomalies. This walkthrough illustrates the pipeline.'
];
inspection.addEventListener('change', () => {
  document.querySelector('#inspection-result').textContent = inspectionNotes[inspection.selectedIndex];
});
