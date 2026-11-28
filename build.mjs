import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import MarkdownIt from 'markdown-it';
import matter from 'gray-matter';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const root = new URL('dist/', import.meta.url);
const site = JSON.parse(await read('site.json'));
const markdown = new MarkdownIt({ linkify: true });
const namedEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => namedEntities[char]);
const labels = { Blog: 'Blog', Writeup: 'Writeups' };
const formatDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

const posts = [];
for (const file of await readdir(new URL('posts/', import.meta.url))) {
  if (!file.endsWith('.md')) continue;
  const slug = file.slice(0, -3);
  const { data, content } = matter(await read('posts/' + file));
  const { title, date, type, tags, description } = data;
  const parsedDate = new Date(date);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      ![title, description].every((value) => typeof value === 'string' && value.trim()) ||
      typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date ||
      !Object.hasOwn(labels, type) || !Array.isArray(tags) ||
      !tags.every((tag) => typeof tag === 'string' && tag.trim())) {
    throw new Error(file + ' has invalid metadata. See the post template in README.md.');
  }
  posts.push({ slug, title, date, type, tags, description, content });
}
posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

function layout({ title, description, body, base = './' }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#0c1014">
  <meta name="description" content="${escape(description)}">
  <title>${escape(title)}</title>
  <link rel="stylesheet" href="${base}assets/style.css">
  <link rel="icon" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWMQ/vjhfzAHBcNO1qRbAAAAAElFTkSuQmCC">
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="top">
    <div class="wrap top-inner">
      <a href="${base}" class="brand"><span class="brand-mark" aria-hidden="true">&gt;_</span>${escape(site.name)}</a>
      <nav aria-label="Main navigation">
        <a href="${base}#posts">Archive</a>
        <a href="${base}#about">About</a>
        <a class="profile" href="${escape(site.github)}">GitHub</a>
      </nav>
    </div>
  </header>
  ${body}
  <footer class="wrap bottom"><span class="brand"><span class="footer-mark" aria-hidden="true">&gt;_</span>${escape(site.name)}</span><span>Written by <a href="${escape(site.github)}">${escape(site.author)}</a></span></footer>
</body>
</html>
`;
}

function meta(post) {
  return `<div class="meta"><span class="type" data-type="${post.type}">${post.type}</span><time datetime="${post.date}">${formatDate.format(new Date(post.date))}</time></div>`;
}

function tags(post) {
  return `<ul class="tags" aria-label="Topics">${post.tags.map((tag) => `<li>${escape(tag)}</li>`).join('')}</ul>`;
}

const archive = posts.map((post) => `
  <article class="card" data-entry="${post.type}">
    ${meta(post)}
    <h3><a href="./posts/${post.slug}/">${escape(post.title)}</a></h3>
    <p>${escape(post.description)}</p>
    ${tags(post)}
  </article>`).join('');

const home = layout({
  title: site.name + ' | Security research and CTF writeups',
  description: site.description,
  body: `<main id="main" class="wrap">
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-copy">
        <p class="eyebrow"><span></span> ${escape(site.author)}’s security journal</p>
        <h1 id="hero-title">Security<br><em>field notes.</em></h1>
        <p class="intro">${escape(site.description)}</p>
        <div class="hero-links"><a class="primary" href="#posts">Browse the archive</a><a class="secondary" href="?type=writeup#posts">CTF writeups</a></div>
      </div>
      <div class="instrument" aria-hidden="true"><canvas id="signal" width="640" height="440"></canvas><div class="instrument-top"><span>MEMORY MAP</span><span>0x0000—0x03FF</span></div><span class="instrument-bottom">STATIC ANALYSIS</span></div>
    </section>
    <section class="archive" id="posts" aria-labelledby="archive-title">
      <div class="section-header">
        <h2 id="archive-title">The archive</h2>
        <div class="filters" aria-label="Filter posts" hidden>
          <button type="button" data-filter="all" aria-pressed="true">All posts</button>
          <button type="button" data-filter="blog" aria-pressed="false">Blog</button>
          <button type="button" data-filter="writeup" aria-pressed="false">Writeups</button>
        </div>
      </div>
      <p class="sr-only" id="result-count" role="status"></p>
      <div class="cards">${archive}</div>
      <p class="empty" ${posts.length ? 'hidden' : ''}>No posts in this category yet.</p>
    </section>
    <section class="about" id="about">
      <h2>About</h2>
      <p>I’m ${escape(site.author)}. This is where I keep track of what I learn while inspecting binaries, investigating files, and solving CTF challenges.</p>
    </section>
  </main>
  <script type="module" src="./assets/home.js"></script>`
});

await rm(root, { recursive: true, force: true });
await mkdir(root, { recursive: true });
await cp(new URL('assets/', import.meta.url), new URL('assets/', root), { recursive: true });
await writeFile(new URL('index.html', root), home);

for (const post of posts) {
  const folder = new URL('posts/' + post.slug + '/', root);
  await mkdir(folder, { recursive: true });
  await writeFile(new URL('index.html', folder), layout({
    title: post.title + ' | ' + site.name,
    description: post.description,
    base: '../../',
    body: `<main id="main" class="wrap article-shell">
      <a class="back" href="../../#posts">Back to the archive</a>
      <article class="article">
        <header>${meta(post)}<h1>${escape(post.title)}</h1><p class="intro">${escape(post.description)}</p>${tags(post)}</header>
        <div class="prose">${markdown.render(post.content)}</div>
      </article>
    </main>`
  }));
}
console.log(`Built ${posts.length} posts in dist/.`);
