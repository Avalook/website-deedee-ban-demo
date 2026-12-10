// Small progressive enhancements. Without JavaScript every item is visible and the menu is a plain list.

// Mobile menu
const button = document.querySelector('[data-menu-button]');
const nav = document.querySelector('[data-nav]');
if (button && nav) {
  button.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    button.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      nav.classList.remove('open');
      button.setAttribute('aria-expanded', 'false');
      button.focus();
    }
  });
}

// Hero video: the poster image is in the HTML; the MP4 is only requested after the page has loaded.
for (const video of document.querySelectorAll('video[data-src]')) {
  const saveData = navigator.connection?.saveData === true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (saveData || reduced) continue;
  const start = () => {
    video.src = video.dataset.src;
    video.play().catch(() => {});
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}

// Category tabs plus "show more". Markup: [data-filter] > [data-tab] buttons, [data-item][data-cats="A|B"], [data-more].
for (const root of document.querySelectorAll('[data-filter]')) {
  const tabs = [...root.querySelectorAll('[data-tab]')];
  const items = [...root.querySelectorAll('[data-item]')];
  const more = root.querySelector('[data-more]');
  const step = Number(root.dataset.step) || 12;
  const useQuery = root.hasAttribute('data-query-tab');
  let active = tabs[0]?.dataset.tab ?? 'all';
  let shown = step;

  const initial = useQuery ? Number(new URLSearchParams(location.search).get('tab')) : 0;
  if (initial >= 1 && initial <= tabs.length) active = tabs[initial - 1].dataset.tab;

  function render() {
    for (const tab of tabs) tab.setAttribute('aria-selected', String(tab.dataset.tab === active));
    const matching = items.filter((item) => active === 'all' || item.dataset.cats.split('|').includes(active));
    for (const item of items) item.hidden = true;
    matching.slice(0, shown).forEach((item) => { item.hidden = false; });
    if (more) more.hidden = matching.length <= shown;
    for (const picture of root.querySelectorAll('[data-item]:not([hidden]) img[loading="lazy"]')) picture.decoding = 'async';
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      active = tab.dataset.tab;
      shown = step;
      if (useQuery) {
        const url = new URL(location.href);
        url.searchParams.set('tab', String(tabs.indexOf(tab) + 1));
        history.replaceState(null, '', url);
      }
      render();
    });
  }
  more?.addEventListener('click', () => { shown += step; render(); });
  render();
}
