export function prepareOpening(manager, launch) {
  const counter = document.querySelector('#counter');
  const loader = document.querySelector('#loader');
  const progress = document.createElement('progress');
  progress.max = 100;
  progress.value = 0;
  progress.setAttribute('aria-label', 'Preparing portfolio');
  loader.append(progress);
  const status = document.createElement('p');
  status.className = 'loading-status';
  loader.append(status);
  let ready = false;
  let failed = false;
  const started = performance.now();
  manager.onLoad = () => { ready = true; };
  manager.onError = () => {
    failed = true;
    window.dispatchEvent(new Event('flight-failed'));
  };
  function tick(now) {
    if (failed || document.documentElement.classList.contains('flight-static')) return;
    const elapsed = now - started;
    const amount = Math.min(ready ? 100 : 95, elapsed / 50);
    counter.textContent = Math.floor(amount);
    progress.value = amount;
    if (elapsed >= 5000 && ready) {
      launch();
      return;
    }
    if (elapsed >= 5000) status.textContent = 'Preparing the scene…';
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
