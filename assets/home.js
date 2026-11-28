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

const canvas = document.querySelector('#signal');
const ctx = canvas.getContext('2d');
if (ctx) {
  const { width, height } = canvas;
  const cx = width / 2;
  const cy = height / 2;
  const teal = '#79efde';

  ctx.strokeStyle = '#26383d';
  ctx.setLineDash([3, 7]);
  ctx.beginPath();
  ctx.moveTo(40, cy); ctx.lineTo(width - 40, cy);
  ctx.moveTo(cx, 44); ctx.lineTo(cx, height - 44);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const radius of [65, 99, 134, 170]) {
    ctx.strokeStyle = radius === 170 ? '#3b6463' : '#315452';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let i = 0; i < 80; i += 1) {
    const angle = (i / 80) * Math.PI * 2;
    const major = i % 5 === 0;
    const radius = 170;
    const end = radius + (major ? 10 : 4);
    ctx.strokeStyle = major ? '#78a7a0' : '#3a5858';
    ctx.beginPath();
    ctx.moveTo(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle));
    ctx.lineTo(cx + end * Math.cos(angle), cy + end * Math.sin(angle));
    ctx.stroke();
  }

  for (const [radius, start, length, weight, opacity] of [
    [170, -1.9, 0.68, 3, 0.95], [170, 0.13, 0.66, 2, 0.75],
    [150, 1.74, 1.24, 17, 0.20], [150, -0.70, 0.48, 17, 0.20],
    [134, 2.24, 1.25, 2, 0.72], [134, -0.62, 0.76, 2, 0.70],
    [117, -2.3, 0.7, 13, 0.22], [117, 0.22, 0.8, 13, 0.19],
    [99, -1.4, 1.37, 2, 0.70], [99, 1.29, 0.84, 2, 0.65],
    [65, 0.76, 0.9, 2, 0.82], [65, 3.65, 0.4, 2, 0.62],
  ]) {
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = teal;
    ctx.lineWidth = weight;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start, start + length);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  for (const [x, y, k] of [[-111,-75,-1],[130,32,1],[-64,84,-1],[90,-100,1]]) {
    const rail = cx + k * 227;
    ctx.strokeStyle = '#54827e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + x, cy + y);
    ctx.lineTo(cx + x + k * 26, cy + y + k * 20);
    ctx.lineTo(rail, cy + y + k * 20);
    ctx.stroke();
    ctx.fillStyle = teal;
    ctx.fillRect(cx + x - 2, cy + y - 2, 4, 4);
    ctx.fillStyle = '#547571';
    ctx.fillRect(rail - 2, cy + y + k * 20 - 2, 4, 4);
  }

  ctx.fillStyle = '#0d171a';
  ctx.fillRect(cx - 35, cy - 35, 70, 70);
  ctx.strokeStyle = '#65b5a9';
  ctx.strokeRect(cx - 35, cy - 35, 70, 70);
  ctx.fillStyle = teal;
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('0x', cx, cy);
}
