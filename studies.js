'use strict';
const instrument = document.querySelector('.observatory');
const comparison = document.querySelector('#comparison');
comparison.addEventListener('input', () => instrument.style.setProperty('--cut', comparison.value + '%'));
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
  document.querySelector('.trace').classList.toggle('hit', cached);
  document.querySelector('#scan-result').textContent = cached
    ? 'Cache hit. Return the stored result for frame A.'
    : 'Cache miss. Run detection, classify the frame and save the result.';
  scan.textContent = cached ? 'Restart example' : 'Scan frame A again';
  cached = !cached;
});
const stageText = ['A document enters the pipeline as a job.',
  'SQS holds the job while a worker becomes available. Upload and processing can proceed independently.',
  'A worker parses the document and evaluates the profile. The result can be retrieved after processing.'];
document.querySelectorAll('[data-stage]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-stage]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  document.querySelector('#job-stage').textContent = stageText[Number(button.dataset.stage)];
}));
