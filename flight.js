const page = document.documentElement;
const menu = document.querySelector('#navbar-hamburger');
const trigger = document.querySelector('[aria-controls="navbar-hamburger"]');
function openMenu(open) {
  trigger.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-hidden', String(!open));
}
trigger.addEventListener('click', () => openMenu(trigger.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('click', () => openMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && trigger.getAttribute('aria-expanded') === 'true') {
    openMenu(false);
    trigger.focus();
  }
});
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const staticMode = new URLSearchParams(location.search).has('still');
if (['#name','#work','#contact'].includes(location.hash) || location.search.includes('film=')) {
  location.replace('atlas.html' + location.search + location.hash);
} else if (motion.matches || staticMode || navigator.connection?.saveData) {
  page.classList.add('flight-static');
} else {
  page.classList.add('flight-loading');
  // A failed model or graphics context must never strand a visitor behind the loader.
  const fallback = () => {
    if (!page.dataset.sceneReady) {
      const url = new URL(location.href);
      url.searchParams.set('still', '1');
      location.replace(url);
    }
  };
  window.addEventListener('flight-failed', fallback, {once:true});
  setTimeout(() => {
    if (page.dataset.sceneReady) return;
    const continueLink = document.createElement('a');
    continueLink.href = '?still=1';
    continueLink.className = 'loading-continue';
    continueLink.textContent = 'Continue to portfolio';
    document.querySelector('#loader').append(continueLink);
  }, 8000);
  import('/_astro/flight-scene.js').catch(fallback);
  import('./portrait.js').then(module => module.mountPortrait()).catch(() => {});
}

document.querySelectorAll('.mission-nav').forEach(nav => {
  nav.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const link = event.key === 'ArrowLeft' ? nav.firstElementChild :
      event.key === 'ArrowRight' ? nav.lastElementChild : null;
    if (!link) return;
    event.preventDefault();
    link.click();
    const heading = document.querySelector(link.hash)?.querySelector('h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    }
  });
});
