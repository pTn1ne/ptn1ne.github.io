const filters = document.querySelector('.filters');
const buttons = [...filters.querySelectorAll('button')];
const entries = [...document.querySelectorAll('[data-entry]')];
const empty = document.querySelector('.empty');
const count = document.querySelector('#result-count');

function showPosts() {
  const requested = new URLSearchParams(location.search).get('type');
  const active = buttons.find((button) => button.dataset.filter === requested) ?? buttons[0];
  for (const button of buttons) button.setAttribute('aria-pressed', String(button === active));
  let visible = 0;
  for (const entry of entries) {
    entry.hidden = active.dataset.filter !== 'all' && entry.dataset.entry.toLowerCase() !== active.dataset.filter;
    if (!entry.hidden) visible += 1;
  }
  empty.hidden = visible > 0;
  count.textContent = `${visible} ${visible === 1 ? 'post' : 'posts'} shown`;
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    const url = new URL(location.href);
    if (button.dataset.filter === 'all') url.searchParams.delete('type');
    else url.searchParams.set('type', button.dataset.filter);
    history.pushState(null, '', url);
    showPosts();
  });
}
addEventListener('popstate', showPosts);
filters.hidden = false;
showPosts();
